# WhatsApp shopping (V1)

Customers can browse a sales point's menu, build a cart, place a cash order for collection, and track their orders, all in a
WhatsApp chat with the Lutiano number. It is rule-based: every screen is a fixed set of reply buttons or a list, and the
bot uses no AI. The order itself goes through the same `OrderService` as the app.

## What a customer can do

- **Browse**: choose a sales point (by name), then a category, then products (5 per page). Each product shows its photo
  (or its category's photo) with **Add to cart** and **Details**. Products with sizes and add-ons are asked for them.
- **Search** by product name.
- **Cart**: see the lines and total, change a quantity (1 to 50), remove a line, or move the cart to another sales point.
  A move is shown first with every line checked there; nothing moves without a tap, and lines that do not fit are removed
  only when the customer agrees.
- **Checkout**: every price and stock level is checked again. A changed price is shown and must be accepted. Placing the
  order needs a verified link (below).
- **Track**: the customer's orders, ongoing ones first. An order shows its status, lines, pickup code when it is accepted or
  ready, collection details when it is ready, and the reason when it was refused or cancelled. **Cancel** is offered only
  while the order is still waiting to be accepted.
- Screens are in French by default; the **English / Francais** item in the menu switches the language.

Not in V1: proactive status messages, home delivery, online payment, a Meta catalogue or carousel, and collection photos.

## Setup

1. **Webhook.** In the Meta app, set the callback URL to `https://<api host>/api/v1/webhooks/whatsapp`, with the verify token
   from `WHATSAPP_VERIFY_TOKEN`, and subscribe to the `messages` field.
2. **Environment** (see `.env.example`):

   | Variable | Purpose |
   |---|---|
   | `WHATSAPP_APP_SECRET` | The app secret. Each webhook POST must carry a valid `X-Hub-Signature-256`. Secret. |
   | `WHATSAPP_VERIFY_TOKEN` | Answers Meta's subscription check. Secret. |
   | `WHATSAPP_CONVERSATION_TIMEOUT_MINUTES` | Quiet time after which a chat returns to the menu. Default 60. The cart is kept. |
   | `WHATSAPP_LINK_TTL_DAYS` | How long a number stays linked before it must verify again. Default 90. |
   | `LUTIANO_TERMS_URL`, `LUTIANO_PRIVACY_URL` | The terms and privacy pages linked in the sign-up. The customer app reads the same names at build time. Defaults are the app's placeholders on lutiano.com. |

3. **Modes.** In `live` mode the API refuses to start without the app secret and the verify token. In `dev` mode, webhook
   posts without a signature are accepted only when no app secret is set, so local testing needs no Meta account.

The Graph API version is pinned in `proxy/WhatsAppClient` (`API_VERSION`). Meta retires Graph versions on a schedule; check
its changelog before the pinned version's removal date and change the constant as a separate, tested change.

## How a message flows

```
Meta POST /webhooks/whatsapp
  -> WhatsAppWebhookController   verifies the signature on the raw bytes
  -> WhatsAppInbox               stores each new message once (by wamid); applies delivery statuses
  -> WhatsAppProcessor           per message, in the same request: one transaction, per-number row lock
  -> WhatsAppBot + flows         ShopFlow, CartFlow, OrdersFlow; the state is in whatsapp_conversation
  -> whatsapp_outbound_message   replies are queued in the same transaction as the state change
  -> WhatsAppOutbox              sends that number's replies to Meta, in order, before the webhook answers
```

There is no background job: nothing is handled later, so a message's replies are sent in the request that brought it.

Status updates from Meta (sent, delivered, read, failed) are stored on the outbound row by message id. "Sent" means
Meta accepted the message; "delivered" and "read" come from later updates.

### Tables

| Table | Holds | Lifetime |
|---|---|---|
| `whatsapp_conversation` | Current screen (state), navigation details, language, expiry | Reset by the timeout |
| `whatsapp_cart`, `whatsapp_cart_line`, `whatsapp_cart_line_addon` | The cart and its checkout key | Kept until checkout or an explicit removal |
| `whatsapp_customer_link` | The verified link between a number and a customer account | Expires after the link TTL |
| `whatsapp_inbound_message` | Received messages and their status | Kept (no automatic purge yet) |
| `whatsapp_outbound_message` | Replies, send status, Meta message id, delivery status | Kept (no automatic purge yet) |

## Rules that protect customers and orders

**Identity.** A message from a WhatsApp number does not prove who sent it. Orders, pickup codes, tracking and cancellation
need a verified link:

- A new number gives its first name, accepts the terms, and receives a one-time code by WhatsApp (SMS if WhatsApp fails),
  the same code the app uses. The code is typed back in the chat. Existing limits apply: expiry, five tries, cooldown, and an
  hourly limit for this purpose.
- An existing customer with that phone is linked after the code. A suspended or deleted account is refused.
- A link is valid only while it is not revoked or expired, the account is active, the account's phone still matches, and the
  customer has not signed out everywhere since the link was made. An invalid link is revoked, and the customer verifies again.
- A number that was linked to another account loses its cart.
- The terms version is recorded on the account and on the link. The terms step links the same terms and privacy pages as
  the customer app, from `LUTIANO_TERMS_URL` and `LUTIANO_PRIVACY_URL`. Set them to the values the customer app is built
  with, so both show the same pages.

**Carts and checkout.** Every change to a cart (add, quantity, remove, move, accepted prices) issues a new checkout key. The
checkout button carries that key. Placing the order with the current key creates the order once, keyed by `wa-<key>` through
`OrderService.place`. A second tap with the same key shows the order that was already placed, and never orders twice. A tap
with an old key is answered with the current screen.

**Stale buttons.** A button from an earlier screen does not change anything. It is answered with "That option is no longer
current" and the current screen. A line no longer in the cart, or a product not at the current sales point, is refused the
same way. An order id that is not the customer's own gets a "not found" message, as the order service answers it.

**Failures.** A business refusal (for example a closed sales point, a wrong code, a sold-out product) rolls back the whole
message and is answered with its message; the state is unchanged. Any other failure marks the message FAILED (its `error`
column names the exception class, never the message content) and the customer gets an apology with a Menu button. Nothing
retries a handled message automatically.

**Outbound sends.** A send is classified by Meta's answer. A temporary failure is tried once more straight away, and then the
reply is recorded as failed:

| Outcome | Examples | Action |
|---|---|---|
| Accepted | 200 with a message id | Marked SENT |
| Retry | Connection refused, 429, 5xx, Meta codes 130429, 131000, 131016 | One more try at once; if that fails too, FAILED |
| Unknown | Timeout after the request was sent | Not retried (Meta may already have it); FAILED |
| Refused | Other 4xx, 131047 (outside the 24-hour window) | FAILED with the Meta code; later replies to that number are SKIPPED; logged |
| Token | 401 or code 190 | FAILED; logged as a token problem |

A reply is never sent twice by this. Orders are never duplicated either, because placing an order is keyed (above).

**Logs** record ids, flow, outcome and timing. They never record the access token, one-time codes, message text or full
phone numbers.

## Operations

- **Crashes**: if the API stops in the middle of a request, that message is left RECEIVED and its replies are not sent. Meta's
  redelivery is ignored, because the message is already stored. The customer can send the message again. A row in the outbox
  left SENDING by a crash is never sent; it is visible in the table and can be cleaned up by hand.
- **Failed messages**: a FAILED inbound row is the one to look at; its `error` column names the exception class.
- **Housekeeping**: nothing is purged automatically yet. Add a clean-up when the tables grow.

## Tests

- `WhatsAppShoppingTest` (integration, real database): a full journey from the menu to one placed order, a double tap that
  must not order twice, a cart that survives a conversation timeout, a stale button, and a wrong one-time code.
- `WhatsAppWebhookTest`, `WhatsAppInboxTest`, `WhatsAppSignatureTest`, `WhatsAppClientClassifyTest`, `WhatsAppRepliesTest`,
  `ShopFlowParseQuantityTest`: webhook storage and duplicates, signatures, Meta error classes, message limits, quantity input.

Not yet verified: a real Meta test number. Sending each message type on the pinned API version to a phone, checking that
delivery and read updates arrive, and an end-to-end run with a real OTP template need Meta credentials and a public
webhook URL. Until they are done, the behaviour above is verified only against the local stubs.
