import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { asyncRoute, paramOf, parse } from "../../shared/http.js";
import { badRequest, forbidden } from "../../shared/errors.js";
import { currentUser } from "../auth/middleware.js";
import { loadAccessibleProject } from "./access.js";
import * as svc from "./service.js";
import { audit } from "../audit.js";
import { projectSettingsSchema } from "./settings.js";

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).optional(),
  apiVersion: z.string().optional(),
});

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  webhookUrl: z.string().url().max(2048).nullable().optional(),
  settings: projectSettingsSchema.partial().optional(),
});

const deleteSchema = z.object({ confirmName: z.string() });
const secretKinds = z.enum(["access_token", "app_secret", "verify_token"]);

/** Public shape of a project. Credentials are always masked here. */
export function presentProject(p: Record<string, any>) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    status: p.status,
    apiVersion: p.apiVersion,
    wabaId: p.wabaId,
    webhookUrl: p.webhookUrl,
    webhookVerifiedAt: p.webhookVerifiedAt,
    clockOffsetMs: p.clockOffsetMs,
    settings: p.settings,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export function projectRoutes(ctx: AppContext): Router {
  const r = Router();

  r.get("/", asyncRoute(async (_req, res) => {
    const rows = await svc.listProjects(ctx);
    res.json({ items: rows.map(presentProject) });
  }));

  r.post("/", asyncRoute(async (_req, res) => {
    const user = currentUser(res);
    const body = parse(createSchema, res.req.body);
    const project = await svc.createProject(ctx, user.email, user.id, body);
    res.status(201).json({ project: presentProject(project) });
  }));

  r.get("/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const credentials = await svc.readMaskedCredentials(ctx, project.id);
    const counts = await svc.projectCounts(ctx, project.id);
    res.json({
      project: presentProject(project),
      credentials,
      counts,
      apiBaseUrl: publicBaseUrl(req, ctx),
    });
  }));

  r.patch("/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const body = parse(updateSchema, req.body);
    const updated = await svc.updateProject(ctx, user.email, project, body);
    res.json({ project: presentProject(updated) });
  }));

  r.delete("/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const body = parse(deleteSchema, req.body);
    if (body.confirmName !== project.name) throw badRequest("confirmName must match the project name");
    await svc.deleteProject(ctx, user.email, project);
    res.status(204).end();
  }));

  r.get("/:id/secrets", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const credentials = await svc.readCredentials(ctx, project.id);
    await audit(ctx.db, project.id, user.email, "secret.revealed", {});
    res.json({ credentials });
  }));

  r.post("/:id/secrets/:kind/rotate", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const kind = secretKinds.safeParse(paramOf(req, "kind"));
    if (!kind.success) throw forbidden("Unknown secret kind");
    const value = await svc.rotateSecret(ctx, user.email, project.id, kind.data);
    res.json({ kind: kind.data, value });
  }));

  return r;
}

export function publicBaseUrl(req: { protocol: string; get(name: string): string | undefined }, ctx: AppContext): string {
  const configured = process.env.PUBLIC_BASE_URL;
  if (configured) return configured.replace(/\/$/, "");
  return `${req.protocol}://${req.get("host") ?? `localhost:${ctx.config.port}`}`;
}
