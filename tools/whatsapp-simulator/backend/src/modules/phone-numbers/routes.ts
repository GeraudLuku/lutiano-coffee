import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { asyncRoute, paramOf, parse } from "../../shared/http.js";
import { HttpError } from "../../shared/errors.js";
import { currentUser } from "../auth/middleware.js";
import { loadAccessibleProject } from "../projects/access.js";
import * as svc from "./service.js";

const createSchema = z.object({
  displayNumber: z.string().regex(/^\+?\d{7,15}$/, "must be a phone number"),
  displayName: z.string().trim().min(1).max(120),
  phoneNumberId: z.string().regex(/^\d{6,20}$/).optional(),
});

const updateSchema = z.object({
  displayNumber: z.string().regex(/^\+?\d{7,15}$/).optional(),
  displayName: z.string().trim().min(1).max(120).optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

/** Project-scoped list/create. Mounted at /api/projects/:id/phone-numbers. */
export function projectPhoneNumberRoutes(ctx: AppContext): Router {
  const r = Router({ mergeParams: true });
  r.get("/", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    res.json({ items: await svc.listPhoneNumbers(ctx, project.id) });
  }));
  r.post("/", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const body = parse(createSchema, req.body);
    const row = await svc.createPhoneNumber(ctx, user.email, project.id, body);
    res.status(201).json({ phoneNumber: row });
  }));
  return r;
}

/** Item routes by phone-number row id. Mounted at /api/phone-numbers. */
export function phoneNumberItemRoutes(ctx: AppContext): Router {
  const r = Router();
  const access = async (req: any, res: any) => {
    const user = currentUser(res);
    const row = await ctx.db.query.phoneNumbers.findFirst({ where: (t, { eq: e }) => e(t.id, paramOf(req, "id")) });
    if (!row) throw new HttpError(404, "NOT_FOUND", "Phone number not found");
    await loadAccessibleProject(ctx, user, row.projectId);
    return row;
  };
  r.patch("/:id", asyncRoute(async (req, res) => {
    const row = await access(req, res);
    const body = parse(updateSchema, req.body);
    const updated = await svc.updatePhoneNumber(ctx, currentUser(res).email, row, body);
    res.json({ phoneNumber: updated });
  }));
  r.delete("/:id", asyncRoute(async (req, res) => {
    const row = await access(req, res);
    await svc.deletePhoneNumber(ctx, currentUser(res).email, row);
    res.status(204).end();
  }));
  return r;
}
