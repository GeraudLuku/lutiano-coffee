import { and, asc, eq, gt, sql } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import type { Db } from "../../database/connection.js";
import { contacts, conversations, messages, phoneNumbers, projects, webhookEvents, type Conversation, type Message, type PhoneNumber, type Project, type Contact } from "../../database/schema/index.js";
import { HttpError, notFound } from "../../shared/errors.js";
import { newWamid } from "../../shared/ids.js";
import { isValidTransition, type MessageStatus } from "@wa-sim/contracts";
import { ERROR_CATALOGUE } from "@wa-sim/contracts";
import { createWebhookEvent } from "../webhooks/events.js";
import { messagesEnvelope, statusObject, inboundMessageObject, type InboundBody } from "../webhooks/payloads.js";
import { enqueueJob } from "../../workers/job-queue.js";

export function phoneRef(phone: PhoneNumber) {
  return { displayNumber: phone.displayNumber.replace(/^\+/, ""), phoneNumberId: phone.phoneNumberId };
}

export async function createOutboundMessage(
  db: Db,
  input: { projectId: string; conversationId: string; wamid: string; type: string; payload: unknown },
): Promise<Message> {
  const [row] = await db
    .insert(messages)
    .values({
      projectId: input.projectId,
      conversationId: input.conversationId,
      wamid: input.wamid,
      direction: "outbound",
      type: input.type,
      payload: input.payload as object,
      status: "accepted",
    })
    .returning();
  await db.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, input.conversationId));
  return row!;
}

export async function listMessages(db: Db, conv: Conversation, opts: { limit: number; before?: Date }) {
  const conditions = [eq(messages.conversationId, conv.id)];
  if (conv.clearedAt) conditions.push(gt(messages.createdAt, conv.clearedAt));
  if (opts.before) conditions.push(sql`${messages.createdAt} < ${opts.before.toISOString()}`);
  const rows = await db
    .select()
    .from(messages)
    .where(and(...conditions))
    .orderBy(asc(messages.createdAt))
    .limit(opts.limit);
  return rows;
}

export async function loadMessage(db: Db, projectId: string, id: string): Promise<Message> {
  const [row] = await db.select().from(messages).where(and(eq(messages.id, id), eq(messages.projectId, projectId))).limit(1);
  if (!row) throw notFound("Message");
  return row;
}

export type ErrorDetail = { code: number; title: string; message?: string; details?: string };

/**
 * Moves an outbound message to a new simulated status and emits the matching
 * `statuses` webhook. Invalid transitions are refused unless `override` is set.
 */
export async function transitionMessageStatus(
  ctx: AppContext,
  message: Message,
  to: MessageStatus,
  opts: { override?: boolean; errors?: ErrorDetail[] } = {},
): Promise<Message> {
  const from = message.status as MessageStatus;
  if (from === to) return message;
  if (!opts.override && !isValidTransition(from, to)) {
    throw new HttpError(409, "INVALID_STATUS_TRANSITION", `Cannot move a message from '${from}' to '${to}' (use override to force it)`);
  }
  const [project] = await ctx.db.select().from(projects).where(eq(projects.id, message.projectId)).limit(1);
  const [conv] = await ctx.db.select().from(conversations).where(eq(conversations.id, message.conversationId)).limit(1);
  if (!project || !conv) return message;
  const [contact] = await ctx.db.select().from(contacts).where(eq(contacts.id, conv.contactId)).limit(1);
  const [phone] = await ctx.db.select().from(phoneNumbers).where(eq(phoneNumbers.id, conv.phoneNumberId)).limit(1);
  if (!contact || !phone) return message;

  const now = new Date();
  const errors = to === "failed" ? (opts.errors ?? [{ code: ERROR_CATALOGUE.MESSAGE_UNDELIVERABLE.code, title: ERROR_CATALOGUE.MESSAGE_UNDELIVERABLE.title, details: "Simulated delivery failure" }]) : undefined;
  const [updated] = await ctx.db
    .update(messages)
    .set({ status: to, error: errors ? { errors } : null, statusUpdatedAt: now, updatedAt: now })
    .where(eq(messages.id, message.id))
    .returning();

  if (to !== "accepted") {
    const envelope = messagesEnvelope({
      wabaId: project.wabaId,
      phone: phoneRef(phone),
      statuses: [statusObject({ wamid: message.wamid, status: to as "sent" | "delivered" | "read" | "failed", at: now, recipientWaId: contact.waId, errors })],
    });
    await createWebhookEvent(ctx, {
      projectId: message.projectId,
      eventType: "statuses",
      envelope,
      messageWamid: message.wamid,
      contactWaId: contact.waId,
    });
  }
  ctx.realtime.emit(message.projectId, "message.updated", { messageId: message.id, conversationId: message.conversationId, status: to });
  return updated!;
}

/** Customer-side input accepted from the simulator UI or the API. */
export type CustomerInput =
  | { type: "text"; body: string }
  | { type: "image"; mediaId: string; caption?: string }
  | { type: "button_reply"; replyToWamid: string; buttonId: string }
  | { type: "list_reply"; replyToWamid: string; rowId: string; description?: string };

/**
 * Records a customer message in the conversation, refreshes the customer-service
 * window and emits the inbound `messages` webhook. The webhook is stored before
 * delivery is attempted.
 */
export async function receiveCustomerMessage(
  ctx: AppContext,
  project: Project,
  phone: PhoneNumber,
  conv: Conversation & { contact: Contact },
  input: CustomerInput,
  now: Date,
): Promise<{ message: Message; eventId: string }> {
  let body: InboundBody;
  let context: { from: string; id: string } | undefined;
  let type: string;
  if (input.type === "text") {
    body = { kind: "text", body: input.body };
    type = "text";
  } else if (input.type === "image") {
    const [m] = await ctx.db.execute<{ media_id: string; mime_type: string; sha256: string }>(sql`
      select media_id, mime_type, sha256 from media where project_id = ${project.id} and media_id = ${input.mediaId} limit 1`).then((r) => r.rows);
    if (!m) throw new HttpError(400, "MEDIA_NOT_FOUND", "Media not found in this project");
    body = { kind: "image", mediaId: m.media_id, mimeType: m.mime_type, sha256: m.sha256, caption: input.caption };
    type = "image";
  } else {
    const [original] = await ctx.db
      .select()
      .from(messages)
      .where(and(eq(messages.projectId, project.id), eq(messages.wamid, input.replyToWamid)))
      .limit(1);
    if (!original || original.conversationId !== conv.id) throw new HttpError(400, "BAD_REQUEST", "replyToWamid must reference a message in this conversation");
    const payload = original.payload as any;
    if (input.type === "button_reply") {
      const buttons: any[] = payload?.interactive?.action?.buttons ?? [];
      const button = buttons.find((b) => b.reply?.id === input.buttonId);
      if (!button) throw new HttpError(400, "BAD_REQUEST", `buttonId '${input.buttonId}' is not one of the message's buttons`);
      body = { kind: "button_reply", buttonId: button.reply.id, title: button.reply.title };
    } else {
      const rows: any[] = (payload?.interactive?.action?.sections ?? []).flatMap((s: any) => s.rows ?? []);
      const row = rows.find((r) => r.id === input.rowId);
      if (!row) throw new HttpError(400, "BAD_REQUEST", `rowId '${input.rowId}' is not one of the list's rows`);
      body = { kind: "list_reply", rowId: row.id, title: row.title, description: row.description };
    }
    context = { from: phone.displayNumber.replace(/^\+/, ""), id: original.wamid };
    type = "interactive";
  }

  const wamid = newWamid();
  const inbound = inboundMessageObject({ from: conv.contact.waId, wamid, at: now, body, context });
  const [message] = await ctx.db
    .insert(messages)
    .values({
      projectId: project.id,
      conversationId: conv.id,
      wamid,
      direction: "inbound",
      type,
      payload: inbound,
      status: "received",
    })
    .returning();
  await ctx.db
    .update(conversations)
    .set({ lastInboundAt: now, updatedAt: now })
    .where(eq(conversations.id, conv.id));

  const envelope = messagesEnvelope({
    wabaId: project.wabaId,
    phone: phoneRef(phone),
    contacts: [{ profile: { name: conv.contact.displayName }, wa_id: conv.contact.waId }],
    messages: [inbound],
  });
  const event = await createWebhookEvent(ctx, {
    projectId: project.id,
    eventType: "messages",
    envelope,
    messageWamid: wamid,
    contactWaId: conv.contact.waId,
  });
  ctx.realtime.emit(project.id, "message.created", { messageId: message!.id, conversationId: conv.id, direction: "inbound" });
  return { message: message!, eventId: event.id };
}

export async function enqueueMessageProcessing(ctx: AppContext, messageId: string) {
  await enqueueJob(ctx.db, "message.process", { messageId });
}

export async function latestEventsForMessage(db: Db, wamid: string) {
  return db.select().from(webhookEvents).where(eq(webhookEvents.messageWamid, wamid));
}
