import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { contacts, conversations, phoneNumbers, type Conversation, type PhoneNumber, type Contact } from "../../database/schema/index.js";
import type { Db } from "../../database/connection.js";
import { notFound } from "../../shared/errors.js";
import { audit } from "../audit.js";

export async function findOrCreateConversation(db: Db, projectId: string, phone: PhoneNumber, contact: Contact): Promise<Conversation> {
  const [row] = await db
    .insert(conversations)
    .values({ projectId, phoneNumberId: phone.id, contactId: contact.id })
    .onConflictDoUpdate({
      target: [conversations.phoneNumberId, conversations.contactId],
      set: { updatedAt: sql`now()` },
    })
    .returning();
  return row!;
}

export async function listConversations(ctx: AppContext, projectId: string, search?: string) {
  const term = search?.trim();
  const rows = await ctx.db
    .select({
      id: conversations.id,
      phoneNumberId: conversations.phoneNumberId,
      contactId: conversations.contactId,
      lastInboundAt: conversations.lastInboundAt,
      clearedAt: conversations.clearedAt,
      updatedAt: conversations.updatedAt,
      contactName: contacts.displayName,
      waId: contacts.waId,
      phoneDisplayName: phoneNumbers.displayName,
      phoneNumber: phoneNumbers.phoneNumberId,
      lastMessageType: sql<string | null>`(
        select m.type from messages m
        where m.conversation_id = ${conversations.id}
        order by m.created_at desc limit 1
      )`,
    })
    .from(conversations)
    .innerJoin(contacts, eq(contacts.id, conversations.contactId))
    .innerJoin(phoneNumbers, eq(phoneNumbers.id, conversations.phoneNumberId))
    .where(
      term
        ? and(
            eq(conversations.projectId, projectId),
            or(ilike(contacts.displayName, `%${term}%`), ilike(contacts.waId, `%${term}%`)),
          )
        : eq(conversations.projectId, projectId),
    )
    .orderBy(desc(conversations.updatedAt))
    .limit(500);
  return rows;
}

export async function loadConversation(ctx: AppContext, projectId: string, id: string): Promise<Conversation> {
  const [row] = await ctx.db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.projectId, projectId)))
    .limit(1);
  if (!row) throw notFound("Conversation");
  return row;
}

/**
 * Resets the chat view. Messages stay in the database (API logs and webhook history
 * reference them); the chat simply starts from the reset instant, and the
 * customer-service window is closed until the customer writes again.
 */
export async function resetConversation(ctx: AppContext, actor: string, conv: Conversation): Promise<void> {
  await ctx.db
    .update(conversations)
    .set({ clearedAt: new Date(), lastInboundAt: null, updatedAt: new Date() })
    .where(eq(conversations.id, conv.id));
  await audit(ctx.db, conv.projectId, actor, "conversation.reset", { conversationId: conv.id });
  ctx.realtime.emit(conv.projectId, "conversation.updated", { conversationId: conv.id });
}

export async function countMessages(db: Db, projectId: string) {
  const [row] = await db.execute<{ n: number }>(sql`select count(*)::int as n from messages where project_id = ${projectId}`).then((r) => r.rows);
  return row?.n ?? 0;
}

