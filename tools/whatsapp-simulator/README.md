# WhatsApp Developer Simulator

A self-hosted simulator of the WhatsApp Cloud API for developing and testing WhatsApp integrations
without Meta. It exposes a Graph API endpoint compatible with the pinned profile **v21.0**, delivers
signed webhooks to your application, and gives you a UI to act as a customer, inspect every request,
webhook and status, and inject failures.

> Simulated only. Credentials, template approvals, statuses and deliveries never reach WhatsApp or Meta.

## What it does

- **Graph API emulation** – `POST /v21.0/{phone-number-id}/messages`, media upload and download, with
  Meta-shaped responses and errors (`{"error":{"message","type","code","fbtrace_id"}}`).
- **Webhooks** – verification handshake (`hub.mode` / `hub.challenge` / `hub.verify_token`), signed
  deliveries (`X-Hub-Signature-256` over the exact raw body), retries with exponential backoff,
  replay, duplicate delivery and manual retry.
- **Conversation simulator** – contacts, conversations, the 24-hour customer-service window, customer
  text/image/button/list replies, and a simulated clock.
- **Developer inspectors** – API logs, webhook event history, message payloads and status lifecycle.
- **Failure simulation** – scenarios for undeliverable messages, media errors, webhook HTTP errors,
  timeouts, delays and duplicates.
- **Templates and media** – simulated template approval states and uploaded media.

## Quick start (Docker)

```bash
cp .env.example .env
# Set POSTGRES_PASSWORD and ENCRYPTION_KEY (see docs/configuration.md)
docker compose up --build
```

Open http://localhost:3000, create the administrator account, then create a project. The Configuration
page shows the simulated base URL and credentials.

## Local development

See [docs/installation.md](docs/installation.md).

## Documentation

- [Installation](docs/installation.md) – Docker, local development, first run
- [Configuration](docs/configuration.md) – every environment variable
- [API compatibility](docs/api-compatibility.md) – what is emulated, limits and error codes
- [Troubleshooting](docs/troubleshooting.md)

## Repository layout

| Path | Purpose |
| --- | --- |
| `packages/contracts` | Versioned API profile, request schemas, webhook envelope, signatures, fixtures |
| `backend` | Express API, Graph API emulation, webhook engine, job workers, PostgreSQL (Drizzle) |
| `frontend` | React management UI (Vite, Tailwind) |
| `docs` | Installation, configuration, compatibility and troubleshooting |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm install` | Install all workspaces |
| `npm run typecheck` | Type-check contracts, backend and frontend |
| `npm test` | Contract tests, backend unit and integration tests (needs PostgreSQL) |
| `npm run build` | Build all packages, including the frontend |
| `npm run db:migrate` | Apply database migrations |
| `npm run dev:backend` / `npm run dev:frontend` | Development servers |
