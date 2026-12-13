/**
 * ShebaMate Preview — Fast2SMS Smart OTP proxy
 *
 * Deploy as a Cloudflare Worker. Keep FAST2SMS_API_KEY as a Worker secret.
 * Never expose the Fast2SMS key in browser code, GitHub Pages, or an APK.
 */
const json = (body, status = 200, origin = "*") => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "Content-Type"
  }
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "";
    if (!allowedOrigin || origin !== allowedOrigin) {
      return json({ ok: false, error: "Origin not allowed" }, 403, allowedOrigin || "null");
    }
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": allowedOrigin,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "Content-Type",
          "access-control-max-age": "86400"
        }
      });
    }
    if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405, allowedOrigin);
    if (!env.FAST2SMS_API_KEY || !env.FAST2SMS_OTP_ID) {
      return json({ ok: false, error: "OTP service is not configured" }, 503, allowedOrigin);
    }

    const url = new URL(request.url);
    if (url.pathname !== "/api/send-otp" && url.pathname !== "/api/verify-otp") {
      return json({ ok: false, error: "Not found" }, 404, allowedOrigin);
    }

    let body;
    try { body = await request.json(); }
    catch { return json({ ok: false, error: "Invalid JSON" }, 400, allowedOrigin); }

    const mobile = String(body.mobile || "").replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      return json({ ok: false, error: "Enter a valid 10-digit Indian mobile number" }, 400, allowedOrigin);
    }

    const isVerify = url.pathname === "/api/verify-otp";
    if (isVerify && !/^\d{4,10}$/.test(String(body.otp || ""))) {
      return json({ ok: false, error: "Enter the OTP" }, 400, allowedOrigin);
    }

    const endpoint = isVerify
      ? "https://www.fast2sms.com/dev/otp/verify"
      : "https://www.fast2sms.com/dev/otp/send";
    const payload = isVerify
      ? { mobile, otp: String(body.otp) }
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
        // Do not forward provider internals, credentials, or submitted OTP values.
        return json({
          ok: false,
          error: isVerify ? "OTP verification failed. Check the code or request a new one." : "Could not send OTP. Please try again.",
          provider_status: Number(data.status_code || upstream.status)
        }, upstream.status >= 500 ? 502 : 400, allowedOrigin);
      }
      return json({
        ok: true,
        message: isVerify ? "Phone number verified successfully" : "OTP sent successfully",
        request_id: isVerify ? undefined : data.request_id
      }, 200, allowedOrigin);
    } catch {
      return json({ ok: false, error: "OTP service temporarily unavailable" }, 502, allowedOrigin);
    }
  }
};
