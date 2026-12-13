# ShebaMate Preview — WhatsApp Smart OTP

This Worker is a **server-side proxy** for Fast2SMS Smart OTP. It is intentionally isolated on the `feature/whatsapp-smart-otp` branch; the Main App and the Preview `main` branch are untouched.

## Required setup

1. In Fast2SMS, create and test a Smart OTP template using the approved WhatsApp Authentication/Utility template. Copy its OTP ID.
2. Create a Cloudflare Worker and deploy `worker.js`.
3. Add these Worker settings:
   - Secret `FAST2SMS_API_KEY`: your Fast2SMS Authorization key (never put it in GitHub or browser code).
   - Variable `FAST2SMS_OTP_ID`: the OTP ID shown on the Smart OTP template card.
   - Variable `ALLOWED_ORIGIN`: the exact HTTPS origin serving the ShebaMate Preview, with no trailing slash (for example, the GitHub Pages preview origin).
4. Test the Worker endpoints before connecting the customer UI:
   - `POST /api/send-otp` with JSON `{"mobile":"10-digit-number"}`
   - `POST /api/verify-otp` with JSON `{"mobile":"10-digit-number","otp":"123456"}`

## Security notes

- The Fast2SMS key is read only from the Worker secret and is never returned to the browser.
- The Worker accepts requests only from the configured Preview origin.
- Fast2SMS Smart OTP generates and verifies the OTP; the Worker does not store OTP codes.
- Add Cloudflare rate limiting/WAF rules before production to reduce abuse. Do not use this Preview Worker for production traffic.
- The customer app must call these endpoints from its UI only after the Worker URL and approved OTP ID are configured.
- The current Preview login UI has Firebase phone-auth test scaffolding. It is not yet connected to Fast2SMS Smart OTP; do not assume real WhatsApp OTP is active until the Worker and provider test both pass.

## API behavior

Fast2SMS endpoints:
- Send: `POST https://www.fast2sms.com/dev/otp/send`
- Verify: `POST https://www.fast2sms.com/dev/otp/verify`

The app should send the same 10-digit mobile number to both endpoints. Never call Fast2SMS directly from browser JavaScript or an APK.
