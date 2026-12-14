# Email delivery and authentication

This document covers the delivery path for **password reset OTP** emails and
how to verify **SPF, DKIM and DMARC** for the sending domain.

## 1. Delivery paths

`sendTransactionalEmail()` in `src/lib/email.ts` selects a provider at runtime:

| Priority | Provider | Required env | From address |
|---|---|---|---|
| 1 | Resend | `RESEND_API_KEY` + `RESEND_FROM_EMAIL` | The verified address in `RESEND_FROM_EMAIL` |
| 2 | Gmail SMTP | `EMAIL_USER` + `EMAIL_PASS` (App Password) | The `EMAIL_USER` mailbox |

Notes:

- `RESEND_FROM_EMAIL` is now **required** whenever `RESEND_API_KEY` is set.
  The previous fallback (`onboarding@resend.dev`) is Resend's shared test domain:
  it only delivers to the Resend account owner and is not authenticated for the
  Lumos Store brand, so the send now fails loudly instead of silently looking
  unverified.
- `EMAIL_REPLY_TO` (optional) sets the `Reply-To` header for both providers.
- `STORE_TIME_ZONE` (optional, default `Asia/Colombo`) controls the timezone used
  to render the OTP expiry time in the email.

## 2. Does Gmail show its native "Copy code" button?

Gmail decides on its own whether to show the native **Copy code** action next to
a one-time code. There is no supported markup, meta tag or header that requests
it, so this project deliberately does **not** add one and does not include a fake
HTML "Copy Code" button.

What the template does to give Gmail the best chance of detecting the code:

- Exactly one 6-digit code, as normal selectable text (not an image, not a link).
- The code is isolated in its own block, on its own line in the plain-text part.
- The code is not repeated in the subject or hidden preheader.
- The email is sent from a domain whose SPF, DKIM and DMARC authenticate.

Gmail can still choose not to show the button. That is expected and outside the
application's control; the code remains copyable as text either way.

## 3. Sending domain authentication

### Current default (Gmail SMTP)

With `EMAIL_USER="noreply.sysmail.lk@gmail.com"` the effective sending domain is
`gmail.com`. Google publishes SPF and DMARC for `gmail.com` and signs outbound
mail with DKIM on its own domain, so those checks pass — but you cannot add or
change records for `gmail.com`, and the From address is not a Lumos Store
domain. This is fine for transactional delivery, not ideal for branding.

### Branded sending domain (recommended)

`lumosstore.vercel.app` is owned by Vercel and cannot carry custom DNS records.
To have a Lumos Store sending domain you need to own a domain, add it to Resend
(or another ESP), and publish its records at your DNS provider.

Typical records (always use the exact host/value the provider dashboard generates;
Resend commonly puts SPF/MX on a `send` subdomain and DKIM on `resend._domainkey`):

| Type | Name | Value | Purpose |
|---|---|---|---|
| TXT | sending subdomain shown by the provider | `v=spf1 include:amazonses.com ~all` | SPF: authorises the provider's servers |
| TXT | `resend._domainkey` | `p=MIGf...` (provider value) | DKIM: signs the message body/headers |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com` | DMARC: policy + aggregate reports |
| MX | bounce subdomain shown by the provider | `feedback-smtp.<region>.amazonses.com` (10) | Receives bounces/complaints |

Then set:

```env
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL="Lumos Store <no-reply@yourdomain.com>"
EMAIL_REPLY_TO="support@yourdomain.com"
STORE_TIME_ZONE="Asia/Colombo"
```

Alignment matters: send from the same domain that carries the DKIM key, so the
`From:` domain aligns with DKIM (and SPF). Start DMARC at `p=none`, review the
reports, then move to `p=quarantine` and eventually `p=reject`.

## 4. Verify the configuration

Check the public DNS records:

```powershell
node scripts/check-email-auth.mjs yourdomain.com --selector resend
```

The script reports SPF, DMARC, DKIM (for the given selector) and MX, and exits
non-zero when SPF/DMARC/DKIM are missing or malformed.

Check an actual delivered message in Gmail:

1. Open the OTP email in Gmail.
2. Use **More (⋮) → Show original**.
3. Confirm `SPF: PASS`, `DKIM: PASS` (with your domain) and `DMARC: PASS`.

DNS changes can take a few minutes to propagate; DMARC aggregate reports can take
up to a day.

## 5. OTP email contents

- Subject: `Your Lumos Store Password Reset Verification Code`
- One 6-digit code, plain selectable text, near the top.
- Fixed description: *Use this verification code to reset your Lumos Store password.*
- Real expiry taken from the same timestamp persisted with the OTP
  (`new Date(now + OTP_TTL_MS)`), rendered as a relative duration and a local
  time, e.g. *"This code expires in 5 minutes (at 3:42 PM GMT+5:30)"*.
- Security line: *If you did not request this password reset, please ignore this email.*
- Matching `text/plain` alternative with the same code and wording.
- Black, white and grey design only.

OTP generation, hashing, verification, attempt limits, rate limits and expiry are
unchanged.
