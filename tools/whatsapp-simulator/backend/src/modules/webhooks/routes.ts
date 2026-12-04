import { Router } from "express";
import { and, desc, eq, ilike, or, sql, gte, lte, inArray } from "drizzle-orm";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { asyncRoute, paramOf, parse } from "../../shared/http.js";
import { HttpError, conflict, notFound } from "../../shared/errors.js";
import { paginationSchema, pageMeta, pageOf } from "../../shared/pagination.js";
import { currentUser } from "../auth/middleware.js";
import { loadAccessibleProject } from "../projects/access.js";
import { webhookDeliveries, webhookEvents } from "../../database/schema/index.js";
import { enqueueJob } from "../../workers/job-queue.js";
import { runVerification } from "./verification.js";
import { createWebhookEvent } from "./events.js";
import { parseScenarioConfig } from "../simulator/scenarios.js";

const deliveryScenarioSchema = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("webhook_response"), configuration: z.object({ statusCode: z.union([z.literal(400), z.literal(401), z.literal(403), z.literal(404), z.literal(500)]), body: z.string().max(2000).optional() }) }),
    z.object({ kind: z.literal("webhook_timeout") }),
  ])
  .optional();

/** Event list and actions: retry, replay, duplicate, and the connection test. */
export function webhookRoutes(ctx: AppContext): Router {
  const r = Router();

  r.get("/projects/:id/webhook-events", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    const page = paginationSchema.parse(req.query);
    const conditions = [eq(webhookEvents.projectId, project.id)];
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (typeof req.query.type === "string" && req.query.type) conditions.push(eq(webhookEvents.eventType, req.query.type));
    if (typeof req.query.status === "string" && req.query.status) conditions.push(eq(webhookEvents.status, req.query.status));
    if (typeof req.query.contact === "string" && req.query.contact) conditions.push(eq(webhookEvents.contactWaId, req.query.contact));
    if (typeof req.query.from === "string") conditions.push(gte(webhookEvents.createdAt, new Date(req.query.from)));
    if (typeof req.query.to === "string") conditions.push(lte(webhookEvents.createdAt, new Date(req.query.to)));
    if (q) conditions.push(or(ilike(webhookEvents.messageWamid, `%${q}%`), sql`${webhookEvents.id}::text = ${q}`)!);
    const where = and(...conditions);
    const [countRow] = await ctx.db.select({ n: sql<number>`count(*)::int` }).from(webhookEvents).where(where);
    const rows = await ctx.db
      .select()
      .from(webhookEvents)
      .where(where)
      .orderBy(desc(webhookEvents.createdAt))
      .limit(pageOf(page).limit)
      .offset(pageOf(page).offset);
    res.json({ items: rows.map(presentEvent), ...pageMeta(page, countRow?.n ?? 0) });
  }));

  r.get("/webhook-events/:id", asyncRoute(async (req, res) => {
    const event = await loadEventForUser(ctx, currentUser(res), paramOf(req, "id"));
    const deliveries = await ctx.db
      .select()
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.eventId, event.id))
      .orderBy(webhookDeliveries.attemptNumber);
    res.json({ event: presentEvent(event), bodyText: event.bodyText, deliveries });
  }));

  /** Re-queues a failed event. Retries reuse the stored bytes and continue attempt numbering. */
  r.post("/webhook-events/:id/retry", asyncRoute(async (req, res) => {
    const event = await loadEventForUser(ctx, currentUser(res), paramOf(req, "id"));
    if (event.status !== "failed") throw conflict("Only failed deliveries can be retried");
    const scenario = parse(z.object({ scenario: deliveryScenarioSchema }).default({}), req.body).scenario;
    await ctx.db.update(webhookEvents).set({ status: "pending", updatedAt: new Date() }).where(eq(webhookEvents.id, event.id));
    await enqueueJob(ctx.db, "webhook.deliver", { eventId: event.id, scenario: scenario ? { kind: scenario.kind, config: (scenario as any).configuration ?? {} } : undefined });
    ctx.realtime.emit(event.projectId, "webhook.updated", { eventId: event.id, status: "pending" });
    res.status(202).json({ ok: true });
  }));

  /** Creates a new event with the same body (no new logical customer message). */
  r.post("/webhook-events/:id/replay", asyncRoute(async (req, res) => {
    const original = await loadEventForUser(ctx, currentUser(res), paramOf(req, "id"));
    if (original.eventType === "verification") throw conflict("Verification handshakes cannot be replayed");
    const body = parse(z.object({ delayMs: z.number().int().min(0).max(600000).optional() }).default({}), req.body);
    const copy = await createWebhookEvent(ctx, {
      projectId: original.projectId,
      eventType: original.eventType as "messages" | "statuses",
      envelope: original.payload,
      rawBody: original.bodyText,
      messageWamid: original.messageWamid,
      contactWaId: original.contactWaId,
      originEventId: original.id,
      isReplay: true,
      delayMs: body.delayMs,
    });
    res.status(201).json({ event: presentEvent(copy) });
  }));

  /** Delivers the same event again, immediately or later, with an optional failure scenario. */
  r.post("/webhook-events/:id/duplicate", asyncRoute(async (req, res) => {
    const event = await loadEventForUser(ctx, currentUser(res), paramOf(req, "id"));
    if (event.eventType === "verification") throw conflict("Verification handshakes cannot be duplicated");
    const body = parse(z.object({ delayMs: z.number().int().min(0).max(600000).default(0), scenario: deliveryScenarioSchema }).default({}), req.body);
    await enqueueJob(
      ctx.db,
      "webhook.deliver",
      { eventId: event.id, duplicate: true, scenario: body.scenario ? { kind: body.scenario.kind, config: (body.scenario as any).configuration ?? {} } : undefined },
      body.delayMs,
    );
    res.status(202).json({ ok: true });
  }));

  r.post("/projects/:id/test-webhook", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const result = await runVerification(ctx, project.id, user.email);
    res.status(result.ok ? 200 : 422).json(result);
  }));

  void inArray; void parseScenarioConfig; void HttpError; void notFound;
  return r;
}

export function presentEvent(e: { id: string; projectId: string; eventType: string; status: string; attempts: number; messageWamid: string | null; contactWaId: string | null; originEventId: string | null; isReplay: boolean; lastError: string | null; deliveredAt: Date | null; createdAt: Date; updatedAt: Date; payload: unknown }) {
  return {
    id: e.id,
    projectId: e.projectId,
    eventType: e.eventType,
    status: e.status,
    attempts: e.attempts,
    messageWamid: e.messageWamid,
    contactWaId: e.contactWaId,
    originEventId: e.originEventId,
    isReplay: e.isReplay,
    lastError: e.lastError,
    deliveredAt: e.deliveredAt,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    payload: e.payload,
  };
}

async function loadEventForUser(ctx: AppContext, user: ReturnType<typeof currentUser>, id: string) {
  const [event] = await ctx.db.select().from(webhookEvents).where(eq(webhookEvents.id, id)).limit(1);
  if (!event) throw notFound("Webhook event");
  await loadAccessibleProject(ctx, user, event.projectId);
  return event;
}
