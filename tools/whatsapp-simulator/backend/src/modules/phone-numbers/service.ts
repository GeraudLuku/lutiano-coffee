import { and, eq } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { phoneNumbers, projects, type PhoneNumber } from "../../database/schema/index.js";
import { conflict, notFound } from "../../shared/errors.js";
import { newPhoneNumberId } from "../../shared/ids.js";
import { audit } from "../audit.js";

export async function listPhoneNumbers(ctx: AppContext, projectId: string) {
  return ctx.db.select().from(phoneNumbers).where(eq(phoneNumbers.projectId, projectId)).orderBy(phoneNumbers.createdAt);
}

export async function createPhoneNumber(
  ctx: AppContext,
  actor: string,
  projectId: string,
  input: { displayNumber: string; displayName: string; phoneNumberId?: string },
): Promise<PhoneNumber> {
  const phoneNumberId = input.phoneNumberId ?? newPhoneNumberId();
  const [existing] = await ctx.db.select({ id: phoneNumbers.id }).from(phoneNumbers).where(eq(phoneNumbers.phoneNumberId, phoneNumberId)).limit(1);
  if (existing) throw conflict("phoneNumberId is already in use");
  const [row] = await ctx.db
    .insert(phoneNumbers)
    .values({ projectId, phoneNumberId, displayNumber: input.displayNumber, displayName: input.displayName })
    .returning();
  await audit(ctx.db, projectId, actor, "phone_number.created", { phoneNumberId });
  return row!;
}

/** Loads a phone number and checks that it belongs to the given project. */
export async function loadPhoneNumber(ctx: AppContext, projectId: string, id: string): Promise<PhoneNumber> {
  const [row] = await ctx.db
    .select()
    .from(phoneNumbers)
    .where(and(eq(phoneNumbers.id, id), eq(phoneNumbers.projectId, projectId)))
    .limit(1);
  if (!row) throw notFound("Phone number");
  return row;
}

export async function updatePhoneNumber(
  ctx: AppContext,
  actor: string,
  row: PhoneNumber,
  patch: Partial<Pick<PhoneNumber, "displayNumber" | "displayName" | "status">>,
) {
  const [updated] = await ctx.db
    .update(phoneNumbers)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(phoneNumbers.id, row.id))
    .returning();
  await audit(ctx.db, row.projectId, actor, "phone_number.updated", { phoneNumberId: row.phoneNumberId, fields: Object.keys(patch) });
  return updated!;
}

export async function deletePhoneNumber(ctx: AppContext, actor: string, row: PhoneNumber) {
  await audit(ctx.db, row.projectId, actor, "phone_number.deleted", { phoneNumberId: row.phoneNumberId });
  await ctx.db.delete(phoneNumbers).where(eq(phoneNumbers.id, row.id));
}

export async function projectExists(ctx: AppContext, projectId: string): Promise<boolean> {
  const [row] = await ctx.db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
  return Boolean(row);
}
