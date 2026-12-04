import { and, desc, eq } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { templates, type Template } from "../../database/schema/index.js";
import { conflict, notFound } from "../../shared/errors.js";
import { audit } from "../audit.js";

export const TEMPLATE_STATUSES = ["approved", "pending", "rejected", "paused"] as const;

export type TemplateInput = {
  name: string;
  language: string;
  category: "UTILITY" | "MARKETING" | "AUTHENTICATION";
  components: Record<string, unknown>[];
  status?: (typeof TEMPLATE_STATUSES)[number];
};

export async function listTemplates(ctx: AppContext, projectId: string) {
  return ctx.db.select().from(templates).where(eq(templates.projectId, projectId)).orderBy(desc(templates.createdAt));
}

export async function createTemplate(ctx: AppContext, actor: string, projectId: string, input: TemplateInput): Promise<Template> {
  const [existing] = await ctx.db
    .select({ id: templates.id })
    .from(templates)
    .where(and(eq(templates.projectId, projectId), eq(templates.name, input.name), eq(templates.language, input.language)))
    .limit(1);
  if (existing) throw conflict("A template with this name and language already exists");
  const [row] = await ctx.db
    .insert(templates)
    .values({ projectId, name: input.name, language: input.language, category: input.category, components: input.components, status: input.status ?? "pending" })
    .returning();
  await audit(ctx.db, projectId, actor, "template.created", { name: input.name, language: input.language });
  return row!;
}

export async function updateTemplate(ctx: AppContext, actor: string, projectId: string, id: string, patch: Partial<TemplateInput>): Promise<Template> {
  const [row] = await ctx.db
    .update(templates)
    .set({
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.components !== undefined ? { components: patch.components } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(templates.id, id), eq(templates.projectId, projectId)))
    .returning();
  if (!row) throw notFound("Template");
  await audit(ctx.db, projectId, actor, "template.updated", { name: row.name, fields: Object.keys(patch) });
  return row;
}

export async function deleteTemplate(ctx: AppContext, actor: string, projectId: string, id: string) {
  const [row] = await ctx.db.delete(templates).where(and(eq(templates.id, id), eq(templates.projectId, projectId))).returning();
  if (!row) throw notFound("Template");
  await audit(ctx.db, projectId, actor, "template.deleted", { name: row.name });
}
