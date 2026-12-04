import { Router } from "express";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { asyncRoute, paramOf, parse } from "../../shared/http.js";
import { notFound, badRequest } from "../../shared/errors.js";
import { currentUser } from "../auth/middleware.js";
import { loadAccessibleProject } from "../projects/access.js";
import { projects, simulatorScenarios, phoneNumbers, conversations, messages, webhookEvents, apiLogs } from "../../database/schema/index.js";
import { parseScenarioConfig, scenarioKinds, type ScenarioKind } from "./scenarios.js";
import { audit } from "../audit.js";

const MAX_CLOCK_SHIFT_MS = 30 * 24 * 60 * 60 * 1000;

export function simulatorRoutes(ctx: AppContext): Router {
  const r = Router();

  /** Failure simulation scenarios (disabled by default). */
  r.get("/projects/:id/scenarios", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    const rows = await ctx.db.select().from(simulatorScenarios).where(eq(simulatorScenarios.projectId, project.id)).orderBy(simulatorScenarios.createdAt);
    res.json({ items: rows, kinds: scenarioKinds });
  }));

  r.post("/projects/:id/scenarios", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const body = parse(
      z.object({
        name: z.string().trim().min(1).max(120),
        kind: z.enum(scenarioKinds as [ScenarioKind, ...ScenarioKind[]]),
        configuration: z.record(z.unknown()).default({}),
        enabled: z.boolean().default(false),
      }),
      req.body,
    );
    const configuration = parseScenarioConfig(body.kind, body.configuration);
    const [row] = await ctx.db
      .insert(simulatorScenarios)
      .values({ projectId: project.id, name: body.name, kind: body.kind, configuration, enabled: body.enabled })
      .returning();
    await audit(ctx.db, project.id, user.email, "scenario.created", { kind: body.kind, enabled: body.enabled });
    res.status(201).json({ scenario: row });
  }));

  r.patch("/scenarios/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const [current] = await ctx.db.select().from(simulatorScenarios).where(eq(simulatorScenarios.id, paramOf(req, "id"))).limit(1);
    if (!current) throw notFound("Scenario");
    await loadAccessibleProject(ctx, user, current.projectId);
    const body = parse(
      z.object({
        name: z.string().trim().min(1).max(120).optional(),
        configuration: z.record(z.unknown()).optional(),
        enabled: z.boolean().optional(),
      }),
      req.body,
    );
    const configuration = body.configuration !== undefined ? parseScenarioConfig(current.kind, body.configuration) : undefined;
    const [row] = await ctx.db
      .update(simulatorScenarios)
      .set({ name: body.name ?? current.name, configuration: configuration ?? current.configuration, enabled: body.enabled ?? current.enabled, updatedAt: new Date() })
      .where(eq(simulatorScenarios.id, current.id))
      .returning();
    await audit(ctx.db, current.projectId, user.email, "scenario.updated", { kind: current.kind, enabled: row!.enabled });
    res.json({ scenario: row });
  }));

  r.delete("/scenarios/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const [current] = await ctx.db.select().from(simulatorScenarios).where(eq(simulatorScenarios.id, paramOf(req, "id"))).limit(1);
    if (!current) throw notFound("Scenario");
    await loadAccessibleProject(ctx, user, current.projectId);
    await ctx.db.delete(simulatorScenarios).where(eq(simulatorScenarios.id, current.id));
    res.status(204).end();
  }));

  /** Simulated time: advance the project's clock (e.g. to expire the 24-hour window) or reset it. */
  r.post("/projects/:id/clock", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const body = parse(
      z.object({
        advanceMs: z.number().int().min(-MAX_CLOCK_SHIFT_MS).max(MAX_CLOCK_SHIFT_MS).optional(),
        reset: z.boolean().optional(),
      }),
      req.body,
    );
    if (body.advanceMs === undefined && !body.reset) throw badRequest("Provide advanceMs or reset: true");
    const offset = body.reset ? 0 : project.clockOffsetMs + (body.advanceMs ?? 0);
    const [row] = await ctx.db.update(projects).set({ clockOffsetMs: offset, updatedAt: new Date() }).where(eq(projects.id, project.id)).returning({ clockOffsetMs: projects.clockOffsetMs });
    await audit(ctx.db, project.id, user.email, "clock.changed", { offsetMs: offset });
    ctx.realtime.emit(project.id, "project.updated");
    res.json({ clockOffsetMs: row!.clockOffsetMs, simulatedNow: new Date(Date.now() + row!.clockOffsetMs).toISOString() });
  }));

  return r;
}

/** Dashboard statistics for every project the user can access. */
export function dashboardRoutes(ctx: AppContext): Router {
  const r = Router();
  r.get("/dashboard", asyncRoute(async (res0, res) => {
    const user = currentUser(res);
    void res0;
    const [counts] = (
      await ctx.db.execute<Record<string, number>>(sql`
        select
          (select count(*)::int from projects) as projects,
          (select count(*)::int from phone_numbers) as phone_numbers,
          (select count(*)::int from conversations) as conversations,
          (select count(*)::int from messages) as messages,
          (select count(*)::int from webhook_events where status = 'delivered') as webhook_delivered,
          (select count(*)::int from webhook_events where status = 'failed') as webhook_failed,
          (select count(*)::int from api_logs) as api_requests
      `)
    ).rows;
    const recentApi = await ctx.db
      .select({ id: apiLogs.id, projectId: apiLogs.projectId, method: apiLogs.method, path: apiLogs.path, responseStatus: apiLogs.responseStatus, createdAt: apiLogs.createdAt })
      .from(apiLogs)
      .orderBy(desc(apiLogs.createdAt))
      .limit(8);
    const recentEvents = await ctx.db
      .select({ id: webhookEvents.id, projectId: webhookEvents.projectId, eventType: webhookEvents.eventType, status: webhookEvents.status, createdAt: webhookEvents.createdAt })
      .from(webhookEvents)
      .orderBy(desc(webhookEvents.createdAt))
      .limit(8);
    res.json({
      user: { email: user.email },
      totals: {
        projects: counts?.projects ?? 0,
        phoneNumbers: counts?.phone_numbers ?? 0,
        conversations: counts?.conversations ?? 0,
        messages: counts?.messages ?? 0,
        webhookDelivered: counts?.webhook_delivered ?? 0,
        webhookFailed: counts?.webhook_failed ?? 0,
        apiRequests: counts?.api_requests ?? 0,
      },
      recentApi,
      recentEvents,
    });
  }));
  void and; void phoneNumbers; void conversations; void messages;
  return r;
}
