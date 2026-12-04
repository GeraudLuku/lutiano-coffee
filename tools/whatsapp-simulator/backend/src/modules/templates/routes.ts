import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { asyncRoute, paramOf, parse } from "../../shared/http.js";
import { notFound } from "../../shared/errors.js";
import { currentUser } from "../auth/middleware.js";
import { loadAccessibleProject } from "../projects/access.js";
import * as svc from "./service.js";
import { templates } from "../../database/schema/index.js";

const componentSchema = z.object({ type: z.string().min(1), text: z.string().optional(), format: z.string().optional() }).passthrough();

const createSchema = z.object({
  name: z.string().regex(/^[a-z0-9_]{1,512}$/, "use lowercase letters, digits and underscores"),
  language: z.string().regex(/^[a-z]{2}(_[A-Z]{2})?$/, "use a locale such as en_US"),
  category: z.enum(["UTILITY", "MARKETING", "AUTHENTICATION"]),
  components: z.array(componentSchema).min(1),
  status: z.enum(svc.TEMPLATE_STATUSES).optional(),
});

const patchSchema = z.object({
  status: z.enum(svc.TEMPLATE_STATUSES).optional(),
  components: z.array(componentSchema).optional(),
  category: z.enum(["UTILITY", "MARKETING", "AUTHENTICATION"]).optional(),
});

export function templateRoutes(ctx: AppContext): Router {
  const r = Router();
  r.get("/projects/:id/templates", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    res.json({ items: await svc.listTemplates(ctx, project.id) });
  }));
  r.post("/projects/:id/templates", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const body = parse(createSchema, req.body);
    res.status(201).json({ template: await svc.createTemplate(ctx, user.email, project.id, body) });
  }));
  r.patch("/templates/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const tpl = await ctx.db.query.templates.findFirst({ where: (t, { eq: e }) => e(t.id, paramOf(req, "id")) });
    if (!tpl) throw notFound("Template");
    await loadAccessibleProject(ctx, user, tpl.projectId);
    const body = parse(patchSchema, req.body);
    res.json({ template: await svc.updateTemplate(ctx, user.email, tpl.projectId, tpl.id, body) });
  }));
  r.delete("/templates/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const tpl = await ctx.db.query.templates.findFirst({ where: (t, { eq: e }) => e(t.id, paramOf(req, "id")) });
    if (!tpl) throw notFound("Template");
    await loadAccessibleProject(ctx, user, tpl.projectId);
    await svc.deleteTemplate(ctx, user.email, tpl.projectId, tpl.id);
    res.status(204).end();
  }));
  void templates;
  return r;
}
