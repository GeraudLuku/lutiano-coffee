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
  -> WhatsAppWebhookController   verifies the signature on the raw bytes, stores each message once (by wamid)
  -> whatsapp_inbound_message    status RECEIVED
  -> WhatsAppScheduler (2 s)     WhatsAppProcessor, one message per transaction, per-number row lock
  -> WhatsAppBot + flows         ShopFlow, CartFlow, OrdersFlow; the state is in whatsapp_conversation
  -> whatsapp_outbound_message   replies are queued in the same transaction as the state change
  -> WhatsAppScheduler (1 s)     WhatsAppOutbox sends them to Meta, one number at a time, in order
```

Status updates from Meta (sent, delivered, read, failed) are stored on the outbound row by message id. "Sent" means
Meta accepted the message; "delivered" and "read" come from later updates.

### Tables

| Table | Holds | Lifetime |
|---|---|---|
| `whatsapp_conversation` | Current screen (state), navigation details, language, expiry | Reset by the timeout |
| `whatsapp_cart`, `whatsapp_cart_line`, `whatsapp_cart_line_addon` | The cart and its checkout key | Kept; purged after 30 days untouched |
| `whatsapp_customer_link` | The verified link between a number and a customer account | Expires after the link TTL |
| `whatsapp_inbound_message` | Received messages, status and attempts | Processed rows purged after 30 days |
| `whatsapp_outbound_message` | Replies, send status, Meta message id, delivery status | Finished rows purged after 30 days |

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
message and is answered with its message; the state is unchanged. Any other failure is retried after 5, 10 and so on seconds,
and after three attempts the customer gets an apology with a Menu button and the row is marked FAILED.

**Outbound retries.** A send is classified by Meta's answer:

| Outcome | Examples | Action |
|---|---|---|
| Accepted | 200 with a message id | Marked SENT |
| Retry | 429, 5xx, timeouts, Meta codes 130429, 131000, 131016 | Retried with a growing pause, up to five attempts, then FAILED |
| Refused | Other 4xx, 131047 (outside the 24-hour window) | FAILED with the Meta code; later replies to that number are SKIPPED; logged |
| Token | 401 or code 190 | FAILED; logged as a token problem |

A timeout after the request was sent is treated as a retry, so a customer may receive a duplicate chat message in rare
cases. Orders are not duplicated by this, because placing an order is keyed (above).

**Logs** record ids, flow, outcome and timing. They never record the access token, one-time codes, message text or full
phone numbers.

## Operations

- **Housekeeping** runs at 03:45 (Africa/Douala): processed inbound rows, finished outbound rows and carts untouched for 30
  days are deleted.
- **Stuck messages**: a row still RECEIVED is picked up by the next sweep. A FAILED inbound row is the one to look at; its
  `error` column names the exception class (not the message content).
- **Outbox**: a PENDING row with a past `next_attempt_at` is retried by the sweep. A row left SENDING past its lease (a
  crashed instance) is taken over by the next worker.

## Tests

- `WhatsAppShoppingTest` (integration, real database): a full journey from the menu to one placed order, a double tap that
  must not order twice, a cart that survives a conversation timeout, a stale button, and a wrong one-time code.
- `WhatsAppWebhookTest`, `WhatsAppInboxTest`, `WhatsAppSignatureTest`, `WhatsAppClientClassifyTest`, `WhatsAppRepliesTest`,
  `ShopFlowParseQuantityTest`: webhook storage and duplicates, signatures, Meta error classes, message limits, quantity input.

Not yet verified: a real Meta test number. Sending each message type on the pinned API version to a phone, checking that
delivery and read updates arrive, and an end-to-end run with a real OTP template need Meta credentials and a public
webhook URL. Until they are done, the behaviour above is verified only against the local stubs.
