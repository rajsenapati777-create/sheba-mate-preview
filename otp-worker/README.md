# Sheba Mate Preview — Fast2SMS WhatsApp Smart OTP (isolated setup)

This folder contains a server-side proxy draft for the Fast2SMS Smart OTP API.
It is **not enabled in the customer app** and does not change Firebase login, guest booking,
the Preview main branch, or the Main App.

## Provider prerequisites

1. In Fast2SMS, confirm that an OTP template is configured for the **WhatsApp Channel**.
2. Confirm that the WhatsApp Business Number is selected and the template is assigned.
3. Obtain the resulting Smart OTP Template ID (OTP ID).
4. Confirm with Fast2SMS that the template is approved/active and can send WhatsApp OTP.
   Merely adding a WhatsApp number is not enough.

Fast2SMS Smart OTP endpoints:
- Send: POST https://www.fast2sms.com/dev/otp/send
- Verify: POST https://www.fast2sms.com/dev/otp/verify

The send endpoint requires `mobile` and `otp_id`; the verify endpoint requires
`mobile` and `otp`. Both require the Authorization header. The selected OTP template
determines the configured channel; this Worker cannot convert an SMS-only template into
a WhatsApp template.

## Cloudflare Worker configuration

Create a Worker on Cloudflare's Free plan, then deploy `worker.js`.
Configure these values in the Worker:

- Secret `FAST2SMS_API_KEY`: Fast2SMS API key. Add it as a Secret, never as plain text.
- Variable `FAST2SMS_OTP_ID`: the confirmed Smart OTP Template ID.
- Variable `ALLOWED_ORIGIN`: exact Preview origin, no trailing slash:
  `https://rajsenapati777-create.github.io`

Do not put the API key or OTP ID into public frontend code or GitHub Pages.
Before real users use this, configure Cloudflare rate limiting/WAF protection.

## Worker endpoints

- `POST /api/send-otp` with JSON: `{"mobile":"9876543210"}`
- `POST /api/verify-otp` with JSON: `{"mobile":"9876543210","otp":"123456"}`

Requests must include the exact Preview Origin. Do not test by placing secrets in a URL.

## Integration status

This is backend preparation only. The customer Preview UI still uses Firebase Phone Auth
scaffolding. Do not switch the UI to Fast2SMS until:
1. Fast2SMS confirms the WhatsApp template and OTP ID;
2. the Worker is deployed and both send/verify endpoints pass a real test;
3. the existing Firebase/guest booking flow is regression-tested.

The current production Preview branch and Main App remain untouched.
