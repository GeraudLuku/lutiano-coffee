# Troubleshooting

## The container exits on start

- `ENCRYPTION_KEY is required in production`: set `ENCRYPTION_KEY` to 32 base64-encoded bytes.
- `ENCRYPTION_KEY must be a base64-encoded 32-byte key`: regenerate it with `openssl rand -base64 32`.
- `DATABASE_URL is required`: check the `simulator` service environment in `docker-compose.yml`.

Check the logs with `docker compose logs simulator`.

## Migrations fail

Run them by hand to see the full error:

```bash
npm run db:migrate
```

If you changed the database password after first start, the volume still has the old one. Either
restore the old password or remove the volume with `docker compose down -v` (this deletes data).

## Cannot sign in

V1 has one administrator account, created on the first visit to the UI. If you forgot its password,
there is no reset command yet: remove the database volume and start again (this deletes data). Failed
sign-ins are rate limited (see `LOGIN_RATE_LIMIT_PER_15_MIN`); wait 15 minutes or raise the limit.

## A webhook delivery fails

Open **Webhooks** in the project and select the event.

- `HTTP 401`, `403`, `404`, `500`: your application responded with that status. Check the response body
  in the attempts list and fix the handler, then press **Retry**.
- `Timed out after N ms`: the response took longer than `WEBHOOK_TIMEOUT_MS`.
- `Loopback destinations are blocked ...` or `... resolves to a private or loopback address ...`: the
  callback points at a private address. For local development set
  `WEBHOOK_ALLOW_PRIVATE_DESTINATIONS=true`. From Docker, your application must be reachable from the
  container (for example `host.docker.internal`) and that flag must be enabled.
- `Webhook URL is not a valid URL` / HTTPS errors: the callback URL must be `https://`, or `http://` with
  `WEBHOOK_ALLOW_HTTP=true` for development.
- `No webhook URL configured for this project`: set the callback URL on the **Configuration** page.
- Verification failed with `Challenge mismatch` or `HTTP n or challenge mismatch`: your application did not
  echo `hub.challenge` for the verify token shown on the Configuration page.

## The application gets `131047` (outside the window)

The customer has not written in the last 24 hours. Send a template, or use the simulated customer
composer to send a message first. Change the window in project settings only for testing.

## The application gets `190` (invalid token)

Copy the access token again from **Configuration**. Rotating a secret invalidates the old value.

## The chat is empty or shows an error

Reload the page. Request problems are returned as HTTP 400 with `VALIDATION_ERROR` and the offending
field. Check the browser console and the API logs.

## Port already in use

Set a different port: `SIMULATOR_PORT=3100 docker compose up -d` for Compose, or `PORT=3100` locally.
Remember to point `SIMULATOR_API_URL` at the same port for the Vite dev server.

## Reset everything

```bash
docker compose down -v
docker compose up --build -d
```

This deletes all projects, messages, webhook history and media.
