import { and, eq, ilike, or, sql, desc } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { contacts, type Contact } from "../../database/schema/index.js";
import { notFound } from "../../shared/errors.js";
import { audit } from "../audit.js";

/** Find-or-create a contact by WhatsApp ID within a project. Name is updated when a non-empty one is supplied. */
export async function upsertContact(ctx: AppContext, projectId: string, waId: string, displayName?: string): Promise<Contact> {
  const [row] = await ctx.db
    .insert(contacts)
    .values({ projectId, waId, displayName: displayName ?? "" })
    .onConflictDoUpdate({
      target: [contacts.projectId, contacts.waId],
      set: displayName ? { displayName, updatedAt: new Date() } : { updatedAt: new Date() },
    })
    .returning();
  return row!;
}

export async function listContacts(ctx: AppContext, projectId: string, search?: string) {
  const where = search
    ? and(eq(contacts.projectId, projectId), or(ilike(contacts.displayName, `%${search}%`), ilike(contacts.waId, `%${search}%`)))
    : eq(contacts.projectId, projectId);
  return ctx.db.select().from(contacts).where(where).orderBy(desc(contacts.createdAt));
}

export async function createContact(ctx: AppContext, actor: string, projectId: string, input: { waId: string; displayName: string }) {
  const row = await upsertContact(ctx, projectId, input.waId, input.displayName);
  await audit(ctx.db, projectId, actor, "contact.saved", { waId: input.waId });
  return row;
}

export async function loadContact(ctx: AppContext, projectId: string, id: string): Promise<Contact> {
  const [row] = await ctx.db.select().from(contacts).where(and(eq(contacts.id, id), eq(contacts.projectId, projectId))).limit(1);
  if (!row) throw notFound("Contact");
  return row;
}

export async function updateContact(ctx: AppContext, projectId: string, id: string, displayName: string) {
  await loadContact(ctx, projectId, id);
  const [row] = await ctx.db
    .update(contacts)
    .set({ displayName, updatedAt: sql`now()` })
    .where(eq(contacts.id, id))
    .returning();
  return row!;
}
