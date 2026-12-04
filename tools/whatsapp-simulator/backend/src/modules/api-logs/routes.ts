import { Router } from "express";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { asyncRoute, paramOf } from "../../shared/http.js";
import { notFound } from "../../shared/errors.js";
import { paginationSchema, pageMeta, pageOf } from "../../shared/pagination.js";
import { apiLogs } from "../../database/schema/index.js";
import { currentUser } from "../auth/middleware.js";
import { loadAccessibleProject } from "../projects/access.js";

/** API inspector: every Graph API request and response, with filters. */
export function apiLogRoutes(ctx: AppContext): Router {
  const r = Router();

  r.get("/projects/:id/api-logs", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    const page = paginationSchema.parse(req.query);
    const conditions = [eq(apiLogs.projectId, project.id)];
    if (typeof req.query.method === "string" && req.query.method) conditions.push(eq(apiLogs.method, req.query.method.toUpperCase()));
    if (typeof req.query.status === "string" && /^\d{3}$/.test(req.query.status)) conditions.push(eq(apiLogs.responseStatus, Number(req.query.status)));
    if (typeof req.query.q === "string" && req.query.q.trim()) {
      const q = `%${req.query.q.trim()}%`;
      conditions.push(or(ilike(apiLogs.path, q), sql`${apiLogs.responseBody}::text ilike ${q}`, sql`${apiLogs.requestBody}::text ilike ${q}`)!);
    }
    const where = and(...conditions);
    const [countRow] = await ctx.db.select({ n: sql<number>`count(*)::int` }).from(apiLogs).where(where);
    const rows = await ctx.db
      .select({
        id: apiLogs.id,
        method: apiLogs.method,
        path: apiLogs.path,
        phoneNumberId: apiLogs.phoneNumberId,
        responseStatus: apiLogs.responseStatus,
        errorCode: apiLogs.errorCode,
        durationMs: apiLogs.durationMs,
        createdAt: apiLogs.createdAt,
      })
      .from(apiLogs)
      .where(where)
      .orderBy(desc(apiLogs.createdAt))
      .limit(pageOf(page).limit)
      .offset(pageOf(page).offset);
    res.json({ items: rows, ...pageMeta(page, countRow?.n ?? 0) });
  }));

  r.get("/api-logs/:id", asyncRoute(async (req, res) => {
    const [row] = await ctx.db.select().from(apiLogs).where(eq(apiLogs.id, paramOf(req, "id"))).limit(1);
    if (!row || !row.projectId) throw notFound("API log");
    await loadAccessibleProject(ctx, currentUser(res), row.projectId);
    res.json({ log: row });
  }));

  return r;
}
