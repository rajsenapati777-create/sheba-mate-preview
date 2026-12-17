/**
 * ShebaMate Preview — Fast2SMS Smart OTP proxy
 * Deploy only as a Cloudflare Worker after a WhatsApp OTP template exists.
 * Keep FAST2SMS_API_KEY as a Worker Secret. Never expose it in browser code.
 */
const respond = (body, status, allowedOrigin) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": allowedOrigin,
    "vary": "Origin"
  }
});

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || "";
    const origin = request.headers.get("Origin") || "";

    if (!allowedOrigin || origin !== allowedOrigin) {
      return respond({ ok: false, error: "Origin not allowed" }, 403, allowedOrigin || "null");
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": allowedOrigin,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "Content-Type",
          "access-control-max-age": "86400",
          "vary": "Origin"
        }
      });
    }

    if (request.method !== "POST") {
      return respond({ ok: false, error: "Method not allowed" }, 405, allowedOrigin);
    }

    if (!env.FAST2SMS_API_KEY || !env.FAST2SMS_OTP_ID) {
      return respond({ ok: false, error: "OTP service is not configured" }, 503, allowedOrigin);
    }

    const path = new URL(request.url).pathname;
    const isVerify = path === "/api/verify-otp";
    if (!isVerify && path !== "/api/send-otp") {
      return respond({ ok: false, error: "Not found" }, 404, allowedOrigin);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return respond({ ok: false, error: "Invalid JSON" }, 400, allowedOrigin);
    }

    const mobile = String(body.mobile || "").replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      return respond({ ok: false, error: "Enter a valid 10-digit Indian mobile number" }, 400, allowedOrigin);
    }

    const otp = String(body.otp || "").trim();
    if (isVerify && !/^\d{4,10}$/.test(otp)) {
      return respond({ ok: false, error: "Enter the OTP" }, 400, allowedOrigin);
    }

    const endpoint = isVerify
      ? "https://www.fast2sms.com/dev/otp/verify"
      : "https://www.fast2sms.com/dev/otp/send";

    const payload = isVerify
      ? { mobile, otp }
      : { mobile, otp_id: env.FAST2SMS_OTP_ID, otp_expiry: 5, otp_length: 6 };

    try {
      const upstream = await fetch(endpoint, {
        method: "POST",
        headers: {
          "authorization": env.FAST2SMS_API_KEY,
          "accept": "application/json",
          "content-type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const data = await upstream.json().catch(() => ({}));
      const success = upstream.ok && data.return === true;

      if (!success) {
        return respond({
          ok: false,
          error: isVerify
            ? "OTP verification failed. Check the code or request a new one."
            : "Could not send OTP. Please try again.",
          provider_status: Number(data.status_code || upstream.status)
        }, upstream.status >= 500 ? 502 : 400, allowedOrigin);
      }

      return respond({
        ok: true,
        message: isVerify ? "Phone number verified successfully" : "OTP sent successfully",
        request_id: isVerify ? undefined : data.request_id
      }, 200, allowedOrigin);
    } catch {
      return respond({ ok: false, error: "OTP service temporarily unavailable" }, 502, allowedOrigin);
    }
  }
};
