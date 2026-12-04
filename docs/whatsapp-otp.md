# WhatsApp one-time codes

One-time codes (sign-in, checkout, sign-up, MFA, password reset, payout number, phone change) are sent by WhatsApp first.
If WhatsApp does not accept the message, the same code is sent by SMS.

## How it fits together

The same three layers apply to every outside provider:

- **Provider client** (`proxy/`): the only class that calls the provider, and it never throws. `proxy/WhatsAppClient`
  sends any approved template with any parameters (`sendTemplate`); it knows nothing about codes or orders. `proxy/SmsClient`
  sends SMS. Both return the same `proxy/SendResult`.
- **Message helpers** (`service/notification/`): choose the approved template and its parameters for one message.
  `WhatsAppMessages.sendOtp` is the one-time code message: it picks the template for the app language and puts the code in
  the body and in the copy-code button. A new WhatsApp message gets a method here, not a new HTTP call.
- **NotificationService.sendCode** decides the channel order: WhatsApp, then SMS if WhatsApp fails. Other messages
  (order updates, payout notices) use SMS only.
- A successful WhatsApp response means Meta accepted the message. It does not mean the phone received it. The
  webhook (`/api/v1/webhooks/whatsapp`) receives delivery reports, but only for the shopping bot's replies
  (`whatsapp_outbound_message`); one-time code sends are not tracked by them yet.
- The shopping bot links a WhatsApp number to an account with a one-time code of its own purpose, `whatsapp-link`. It is
  limited per hour like checkout codes. See [whatsapp-shopping.md](whatsapp-shopping.md).
- Each delivery row records the channel that sent it (`notification_delivery.channel`).

## Configuration

Set these environment variables for live sending. The Graph API host and version are constants in
`WhatsAppClient` (`BASE_URL`, `API_VERSION`), so change them there when Meta retires a version.

| Variable | Purpose |
|---|---|
| `LUTIANO_WHATSAPP_MODE` | `dev` (default, logs the code) or `live` |
| `WHATSAPP_ACCESS_TOKEN` | Meta access token. Secret; never committed |
| `WHATSAPP_PHONE_NUMBER_ID` | The WhatsApp Business phone number id |
| `WHATSAPP_OTP_TEMPLATE_EN` | English authentication template name. Default `lutiano_otp_en` |
| `WHATSAPP_OTP_TEMPLATE_FR` | French authentication template name. Default `lutiano_otp_fr` |

Live mode refuses to start while `LUTIANO_OTP_DEV_CODE` is set.

## Templates

- Create one **Authentication** template per language in Meta Business Manager: `lutiano_otp_en` and `lutiano_otp_fr`.
- The template is chosen by the person's saved language: English for `en`, French for anything else (the same rule
  SMS codes use). The language code sent to Meta must match the language the template was approved in.
- The saved language comes from the device: the customer app sends its language at sign-up and checkout, and when the
  request leaves it out the API uses the `Accept-Language` header (`Validate.requestLanguage`). It is French only when
  the device is French; any other language is English.
- Meta fixes the wording of authentication templates. Our code does not contain the message text, so changing the
  wording means submitting a new template.

## Dev mode

With `LUTIANO_WHATSAPP_MODE=dev` nothing is sent. The code is written to the log, and the dev code
(`LUTIANO_OTP_DEV_CODE`, `123456` by default) is accepted while no channel is live.
