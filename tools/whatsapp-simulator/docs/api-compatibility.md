# API compatibility (profile v21.0)

The simulator pins one profile, **v21.0**, defined in `packages/contracts/src/profiles/v21-0.ts`.
Requests with any other version in the path return an `UNSUPPORTED_API_VERSION` error.

Limits and error codes in the profile were written from Meta's public WhatsApp Cloud API reference. They
are not verified against a live Meta test environment, which was not available when this profile was
written. Re-check them against Meta's documentation when the profile is re-pinned.

## Endpoints

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/{version}/{phone-number-id}/messages` | Send text, image, interactive (button, list) and template messages. |
| `POST` | `/{version}/{phone-number-id}/media` | Upload an image (JPEG, PNG or WebP). Returns `{"id": ...}`. |
| `GET` | `/{version}/{media-id}` | Media metadata. |
| `GET` | `/{version}/{media-id}/download` | Media bytes. |

Authenticate with `Authorization: Bearer <access token>` from the project's Configuration page.

## Outbound message types

| Type | Supported | Limits |
| --- | --- | --- |
| `text` | yes | body up to 4096 characters |
| `image` | yes | `id` or `link`; caption up to 1024 characters |
| `interactive` `button` | yes | up to 3 buttons; button title up to 20 characters; body up to 1024 characters |
| `interactive` `list` | yes | up to 10 sections and 10 rows in total; row title up to 24 characters; button text up to 20 characters |
| `template` | yes | name and language must match an approved template in the project |
| anything else | no | returns `UNSUPPORTED_MESSAGE_TYPE` (131051) |

## Inbound webhooks

Deliveries use the `whatsapp_business_account` envelope with `messages` and `statuses` changes.

- Signed with `X-Hub-Signature-256: sha256=<hex HMAC-SHA256 of the exact raw body>`, keyed with the
  project's app secret.
- Inbound types: `text`, `image`, `button`, `interactive` (`button_reply`, `list_reply`).
- Status values: `sent`, `delivered`, `read`, `failed`. The API validates transitions; the override flag
  (`{"override": true}` on `POST /api/messages/:id/status`) bypasses the check.

## Error codes

| HTTP | Code | Meaning |
| --- | --- | --- |
| 401 | 190 | Invalid access token |
| 400 | 100 | Invalid parameter |
| 404 | 100 | Unknown phone number ID |
| 403 | 10 | Phone number or project disabled in the simulator |
| 400 | 131047 | Outside the 24-hour window; send a template |
| 400 | 131051 | Unsupported message type |
| 400 | 131052 | Media download error |
| 400 | 131053 | Media upload error |
| 400 | 131026 | Message undeliverable (simulated failure) |
| 400 | 132001 | Template not found |
| 400 | 132015 | Template not approved or paused |

## Management API

The UI uses a JSON management API under `/api` (session cookie, not the access token). Examples:
`POST /api/projects/:id/test-webhook`, `POST /api/webhook-events/:id/retry`,
`POST /api/webhook-events/:id/replay`, `POST /api/projects/:id/clock`. Management endpoints are for the
UI and scripted test setup; they are not part of the emulated Cloud API.

## Known differences from Meta

- A single administrator account; no per-project roles.
- Template approval is simulated. Approval state is set in the simulator, not by Meta.
- Media links are not fetched. Use uploaded media IDs.
- Webhook SSRF checks resolve DNS at validation and at delivery. They do not defend against DNS
  rebinding.
