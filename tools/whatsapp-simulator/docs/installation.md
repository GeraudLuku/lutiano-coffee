# Installation

## Requirements

- Docker with Compose v2 (recommended), **or**
- Node.js 20.11 or newer and PostgreSQL 16 (the version in docker-compose.yml) for local development.

PostgreSQL is required. SQLite is not supported.

## Docker (recommended)

```bash
cp .env.example .env
```

Edit `.env` and set at least:

- `POSTGRES_PASSWORD` – password for the bundled PostgreSQL.
- `ENCRYPTION_KEY` – base64 of 32 random bytes. Generate one with:

  ```bash
  openssl rand -base64 32
  ```

Start the stack:

```bash
docker compose up --build -d
docker compose ps
curl http://localhost:3000/health
```

The API, the UI and the Graph API are all served on `http://localhost:3000` (change with
`SIMULATOR_PORT`). Migrations run automatically when the container starts.

Data is kept in two named volumes: `pgdata` (database) and `media` (uploaded media). Removing them
(`docker compose down -v`) deletes all simulator data.

### Upgrading

```bash
git pull
docker compose up --build -d
```

Migrations are applied on start and are safe to re-run.

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start PostgreSQL, for example:

   ```bash
   docker run -d --name wa-sim-pg -p 5432:5432 \
     -e POSTGRES_USER=wasim -e POSTGRES_PASSWORD=wasim -e POSTGRES_DB=whatsapp_simulator \
     postgres:16-alpine
   ```

3. Export the development settings. The backend reads environment variables from the shell:

   ```bash
   export DATABASE_URL=postgresql://wasim:wasim@localhost:5432/whatsapp_simulator
   export NODE_ENV=development
   export WEBHOOK_ALLOW_HTTP=true
   export WEBHOOK_ALLOW_PRIVATE_DESTINATIONS=true
   ```

   In development `ENCRYPTION_KEY` may be left empty, which uses a fixed development key. Do not do
   this in production.

4. Run the backend and the frontend in two terminals:

   ```bash
   npm run dev:backend     # http://localhost:3000
   npm run dev:frontend    # http://localhost:5173 (proxies /api and /socket.io to the backend)
   ```

Open http://localhost:5173 and create the administrator account.

## First run

The first visit shows **Create the administrator account**. V1 supports a single administrator. After
sign-in:

1. Create a project (for example "Demo Shop").
2. Add a simulated business phone number on the project's **Phone Numbers** page.
3. On **Configuration**, copy the base URL, access token and app secret.
4. Set your application's webhook callback URL and press **Test connection**.

Then point your application's WhatsApp client at the simulator base URL, for example
`http://localhost:3000/v21.0/<PHONE_NUMBER_ID>/messages`.

## Building for production without Docker

```bash
npm run build
cd backend
NODE_ENV=production SERVE_FRONTEND=true FRONTEND_DIST_PATH=../frontend/dist \
  ENCRYPTION_KEY=... DATABASE_URL=... node dist/server.js
```
