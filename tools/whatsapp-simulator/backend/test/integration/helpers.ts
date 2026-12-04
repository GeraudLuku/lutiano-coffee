import { createServer, type Server } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac } from "node:crypto";
import request from "supertest";
import type { Express } from "express";
import { loadConfig, type AppConfig } from "../../src/config/env.js";
import { createDb, createPool } from "../../src/database/connection.js";
import { runMigrations } from "../../src/database/migrate.js";
import { createContext, type AppContext } from "../../src/context.js";
import { createLogger } from "../../src/shared/logger.js";
import { createApp } from "../../src/app.js";
import { drainJobs } from "../../src/workers/index.js";
import { sql } from "drizzle-orm";

export const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://wasim:wasim@localhost:55432/whatsapp_simulator_test";
export const ADMIN = { email: "admin@example.test", password: "a-very-long-password" };

export type TestEnv = {
  ctx: AppContext;
  app: Express;
  config: AppConfig;
  close(): Promise<void>;
};

/** Builds the full application against the test database and clears all data. */
export async function createTestEnv(overrides: Record<string, string> = {}): Promise<TestEnv> {
  const env = {
    NODE_ENV: "test",
    DATABASE_URL: TEST_DB,
    WEBHOOK_ALLOW_HTTP: "true",
    WEBHOOK_ALLOW_PRIVATE_DESTINATIONS: "true",
    WEBHOOK_TIMEOUT_MS: "3000",
    WEBHOOK_MAX_RETRIES: "2",
    MEDIA_STORAGE_PATH: mkdtempSync(join(tmpdir(), "wasim-test-media-")),
    LOGIN_RATE_LIMIT_PER_15_MIN: "1000",
    ...overrides,
  };
  const config = loadConfig(env);
  await runMigrations(TEST_DB);
  const pool = createPool(TEST_DB, 5);
  const db = createDb(pool);
  await db.execute(sql`truncate table audit_logs, jobs, api_logs, webhook_deliveries, webhook_events, media, templates, simulator_scenarios, messages, conversations, contacts, phone_numbers, project_secrets, projects, sessions, users restart identity cascade`);
  const ctx = createContext({ config, pool, db, logger: createLogger("silent") });
  const app = createApp(ctx);
  return { ctx, app, config, close: () => pool.end() };
}

/** Logged-in management agent (cookie jar kept across requests). */
export async function adminAgent(app: Express) {
  const agent = request.agent(app);
  await agent.post("/api/auth/setup").send(ADMIN).expect(201);
  await agent.post("/api/auth/login").send(ADMIN).expect(200);
  return agent;
}

export type Fixture = {
  projectId: string;
  accessToken: string;
  appSecret: string;
  verifyToken: string;
  phoneNumberId: string;
  phoneRowId: string;
  conversationId: string;
  contactId: string;
};

/** Creates a project (with a webhook URL), a phone number, a contact and a conversation. */
export async function fixture(agent: ReturnType<typeof request.agent>, webhookUrl: string | null, name = "Test Shop"): Promise<Fixture> {
  const project = (await agent.post("/api/projects").send({ name })).body.project;
  const secrets = (await agent.get(`/api/projects/${project.id}/secrets`)).body.credentials;
  await agent.patch(`/api/projects/${project.id}`).send({ webhookUrl, settings: { deliveryDelayMs: 0 } }).expect(200);
  const phone = (await agent.post(`/api/projects/${project.id}/phone-numbers`).send({ displayNumber: "15550001111", displayName: name })).body.phoneNumber;
  const contact = (await agent.post(`/api/projects/${project.id}/contacts`).send({ waId: "15551234567", displayName: "Ada" })).body.contact;
  const conv = (await agent.post(`/api/projects/${project.id}/conversations`).send({ phoneNumberId: phone.id, contactId: contact.id })).body.conversation;
  return {
    projectId: project.id,
    accessToken: secrets.accessToken,
    appSecret: secrets.appSecret,
    verifyToken: secrets.verifyToken,
    phoneNumberId: phone.phoneNumberId,
    phoneRowId: phone.id,
    contactId: contact.id,
    conversationId: conv.id,
  };
}

export function graphSend(app: Express, f: Fixture, body: unknown, token = f.accessToken) {
  return request(app).post(`/v21.0/${f.phoneNumberId}/messages`).set("Authorization", `Bearer ${token}`).send(body as object);
}

export function customer(agent: ReturnType<typeof request.agent>, conversationId: string, body: unknown) {
  return agent.post(`/api/conversations/${conversationId}/customer-messages`).send(body as object);
}

/** Minimal "connected application" that records webhooks and can be told to fail. */
export type Receiver = {
  url: string;
  received: { headers: Record<string, string | string[] | undefined>; raw: string; body: any }[];
  status: number | null;
  verifyToken: string;
  close(): Promise<void>;
};

export async function startReceiver(verifyToken: string): Promise<Receiver> {
  const receiver: Receiver = { url: "", received: [], status: null, verifyToken, close: async () => undefined };
  const server: Server = createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://x");
    if (req.method === "GET") {
      const ok = u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === receiver.verifyToken;
      res.statusCode = ok ? 200 : 403;
      return res.end(ok ? u.searchParams.get("hub.challenge") : "forbidden");
    }
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      receiver.received.push({ headers: req.headers, raw, body: raw ? JSON.parse(raw) : null });
      res.statusCode = receiver.status ?? 200;
      res.end("ok");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const port = (server.address() as { port: number }).port;
  receiver.url = `http://127.0.0.1:${port}/webhook`;
  receiver.close = () => new Promise<void>((resolve) => server.close(() => resolve()));
  return receiver;
}

export function expectedSignature(appSecret: string, raw: string): string {
  return "sha256=" + createHmac("sha256", appSecret).update(raw).digest("hex");
}

/**
 * Clears async state left by earlier tests: queued jobs (retries with backoff) and
 * simulator scenarios, so neither can fire in a later test of the same file.
 */
export async function resetAsyncState(env: TestEnv): Promise<void> {
  await env.ctx.db.execute(sql`delete from jobs where status = 'queued'`);
  await env.ctx.db.execute(sql`delete from simulator_scenarios`);
}

export { drainJobs };
