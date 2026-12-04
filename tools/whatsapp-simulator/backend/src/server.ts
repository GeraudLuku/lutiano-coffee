import { createServer } from "node:http";
import { Server as IOServer } from "socket.io";
import { loadConfig } from "./config/env.js";
import { createDb, createPool } from "./database/connection.js";
import { runMigrations } from "./database/migrate.js";
import { createContext } from "./context.js";
import { createLogger } from "./shared/logger.js";
import { createApp } from "./app.js";
import { readCookie, SESSION_COOKIE } from "./modules/auth/middleware.js";
import { userForSession } from "./modules/auth/service.js";
import { loadAccessibleProject } from "./modules/projects/access.js";
import { startWorkers } from "./workers/index.js";

/**
 * Process entry point: applies migrations, builds the HTTP and Socket.IO servers,
 * and starts the background workers. Each concern can be disabled by configuration.
 */
async function main() {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);

  if (process.env.MIGRATE_ON_START !== "false") {
    await runMigrations(config.databaseUrl);
    logger.info("database migrations applied");
  }

  const pool = createPool(config.databaseUrl, config.databasePoolMax);
  const db = createDb(pool);
  const httpServer = createServer();
  const io = new IOServer(httpServer, { path: "/socket.io", cors: { origin: config.frontendUrl, credentials: true } });

  // Browser sessions only. Subscribing to a project re-checks authorization.
  io.use(async (socket, next) => {
    try {
      const token = readCookie(socket.handshake.headers.cookie, SESSION_COOKIE);
      const user = token ? await userForSession(db, token) : null;
      if (!user) return next(new Error("unauthorized"));
      socket.data.user = user;
      next();
    } catch (err) {
      next(err as Error);
    }
  });
  const ctx = createContext({ config, pool, db, logger, io });

  io.on("connection", (socket) => {
    socket.on("subscribe", async (projectId: string, ack?: (r: unknown) => void) => {
      try {
        await loadAccessibleProject(ctx, socket.data.user, projectId);
        await socket.join(`project:${projectId}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false });
      }
    });
    socket.on("unsubscribe", (projectId: string) => void socket.leave(`project:${projectId}`));
  });

  const app = createApp(ctx);
  // Socket.IO answers /socket.io itself; Express must not also respond to those requests.
  httpServer.on("request", (req, res) => {
    if (req.url?.startsWith("/socket.io")) return;
    app(req, res);
  });
  httpServer.listen(config.port, () => logger.info({ port: config.port }, "WhatsApp Developer Simulator listening"));

  const workers = config.workersEnabled ? startWorkers(ctx) : null;
  if (!config.workersEnabled) logger.warn("background workers disabled (WORKERS_ENABLED=false)");

  const shutdown = async () => {
    logger.info("shutting down");
    await workers?.stop();
    io.close();
    httpServer.close();
    await pool.end();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
