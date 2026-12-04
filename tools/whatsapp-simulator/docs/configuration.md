# Configuration

All settings are environment variables. Defaults are shown in brackets.

## Core

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` or `production`. In production `ENCRYPTION_KEY` is required. |
| `PORT` | `3000` | HTTP port of the API, UI and Graph API. |
| `DATABASE_URL` | – (required) | PostgreSQL connection string. |
| `DATABASE_POOL_MAX` | `10` | Maximum connections in the pool. |
| `MIGRATE_ON_START` | `true` | Apply migrations when the server starts. Set `false` to manage migrations yourself with `npm run db:migrate`. |
| `LOG_LEVEL` | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent`. |

## Security

| Variable | Default | Description |
| --- | --- | --- |
| `ENCRYPTION_KEY` | – | Base64 of 32 bytes. Encrypts project secrets at rest (AES-256-GCM). Required in production. Keep a backup: losing it makes stored secrets unreadable. |
| `LOGIN_RATE_LIMIT_PER_15_MIN` | `20` | Login attempts allowed per 15 minutes. |

## Frontend

| Variable | Default | Description |
| --- | --- | --- |
| `SERVE_FRONTEND` | `false` | Serve the built UI from the backend. The Docker image sets this to `true`. |
| `FRONTEND_DIST_PATH` | `../frontend/dist` | Location of the built UI, relative to the backend working directory. |
| `FRONTEND_URL` | `http://localhost:5173` | UI origin used for CORS in development. |
| `SIMULATOR_API_URL` | `http://localhost:3000` | Used only by the Vite dev server to proxy `/api` and `/socket.io`. |

## Webhooks

| Variable | Default | Description |
| --- | --- | --- |
| `WEBHOOK_TIMEOUT_MS` | `10000` | Time to wait for your application to respond. |
| `WEBHOOK_MAX_RETRIES` | `5` | Retries after the first attempt. Backoff doubles each time and is capped at 5 minutes. |
| `WEBHOOK_RESPONSE_MAX_BYTES` | `65536` | Maximum response body stored per delivery attempt. |
| `WEBHOOK_ALLOW_HTTP` | `false` | Allow `http://` callback URLs. Development only. |
| `WEBHOOK_ALLOW_PRIVATE_DESTINATIONS` | `false` | Allow loopback and private-network callback addresses (for example `localhost`). Development only. |

Callback URLs must use HTTPS and must not point at loopback or private addresses unless the two flags
above are enabled. This blocks the simulator from being used to reach internal services.

## Messaging

| Variable | Default | Description |
| --- | --- | --- |
| `SESSION_WINDOW_HOURS` | `24` | Customer-service window. WhatsApp's default is 24 hours. |
| `MEDIA_STORAGE_PATH` | `./storage/media` | Directory for uploaded media. |
| `MEDIA_MAX_UPLOAD_BYTES` | `16777216` | Maximum upload size (16 MB, the profile limit). |
| `WORKERS_ENABLED` | `true` | Run the background workers that process messages and deliver webhooks. Set `false` to run only the API. |

Per-project settings (window enforcement, automatic status progression, delivery delay) are changed in
the UI under **Configuration** and do not need environment variables.

## Example `.env`

```bash
POSTGRES_PASSWORD=change-me
ENCRYPTION_KEY=put-the-output-of-openssl-rand-base64-32-here
SIMULATOR_PORT=3000
LOG_LEVEL=info
# Leave the two webhook flags at false unless your receiver runs on a private network.
WEBHOOK_ALLOW_PRIVATE_DESTINATIONS=false
WEBHOOK_ALLOW_HTTP=false
```
