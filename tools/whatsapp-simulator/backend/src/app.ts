import express, { type Express } from "express";
import helmet from "helmet";
import cors from "cors";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { AppContext } from "./context.js";
import { authRoutes } from "./modules/auth/routes.js";
import { requireAuth } from "./modules/auth/middleware.js";
import { projectRoutes } from "./modules/projects/routes.js";
import { projectPhoneNumberRoutes, phoneNumberItemRoutes } from "./modules/phone-numbers/routes.js";
import { conversationRoutes } from "./modules/conversations/routes.js";
import { templateRoutes } from "./modules/templates/routes.js";
import { mediaRoutes } from "./modules/media/routes.js";
import { webhookRoutes } from "./modules/webhooks/routes.js";
import { apiLogRoutes } from "./modules/api-logs/routes.js";
import { simulatorRoutes, dashboardRoutes } from "./modules/simulator/routes.js";
import { graphApiRouter } from "./modules/graph-api/router.js";
import { managementErrorHandler } from "./shared/management-error.js";
import { sql } from "drizzle-orm";

/** Builds the Express application. Routes receive the explicit context; nothing is global. */
export function createApp(ctx: AppContext): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "same-origin" } }));
  if (ctx.config.nodeEnv !== "production") {
    app.use(cors({ origin: ctx.config.frontendUrl, credentials: true }));
  }

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/ready", async (_req, res) => {
    try {
      await ctx.db.execute(sql`select 1`);
      res.json({ status: "ready", database: "ok" });
    } catch (err) {
      ctx.logger.error({ err }, "readiness check failed");
      res.status(503).json({ status: "unavailable", database: "unreachable" });
    }
  });

  // Management API (cookie-authenticated, JSON).
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/auth", authRoutes(ctx));
  const guard = requireAuth(ctx);
  app.use("/api/projects", guard, projectRoutes(ctx));
  app.use("/api/projects/:id/phone-numbers", guard, projectPhoneNumberRoutes(ctx));
  app.use("/api/phone-numbers", guard, phoneNumberItemRoutes(ctx));
  app.use("/api", guard, conversationRoutes(ctx), templateRoutes(ctx), mediaRoutes(ctx), webhookRoutes(ctx), apiLogRoutes(ctx), simulatorRoutes(ctx), dashboardRoutes(ctx));
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Unknown API route" } });
  });

  // Meta-compatible Graph API emulator (token-authenticated, Graph error shape).
  app.use(graphApiRouter(ctx));

  if (ctx.config.serveFrontend) {
    const dist = resolve(ctx.config.frontendDistPath);
    if (existsSync(dist)) {
      app.use(express.static(dist, { index: false }));
      app.get(/^\/(?!api\/|socket\.io).*/, (_req, res) => {
        res.sendFile(join(dist, "index.html"));
      });
    }
  }

  app.use(managementErrorHandler(ctx.logger));
  return app;
}
