import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { asyncRoute, paramOf, parse } from "../../shared/http.js";
import { HttpError, notFound } from "../../shared/errors.js";
import { simulatedNow } from "../../shared/time.js";
import { currentUser } from "../auth/middleware.js";
import { loadAccessibleProject } from "../projects/access.js";
import { loadContact, createContact, listContacts, updateContact } from "../contacts/service.js";
import { listMessages, receiveCustomerMessage, loadMessage, transitionMessageStatus } from "../messages/service.js";
import { findOrCreateConversation, listConversations, loadConversation, resetConversation } from "./service.js";
import { presentMessage } from "../messages/present.js";
import { phoneNumbers } from "../../database/schema/index.js";
import { eq } from "drizzle-orm";
import { loadPhoneNumber } from "../phone-numbers/service.js";
import { STATUS_RANK_ORDER } from "../messages/status-order.js";

const customerInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), body: z.string().min(1).max(4096) }),
  z.object({ type: z.literal("image"), mediaId: z.string().min(1), caption: z.string().max(1024).optional() }),
  z.object({ type: z.literal("button_reply"), replyToWamid: z.string().min(1), buttonId: z.string().min(1) }),
  z.object({ type: z.literal("list_reply"), replyToWamid: z.string().min(1), rowId: z.string().min(1), description: z.string().optional() }),
]);

export function conversationRoutes(ctx: AppContext): Router {
  const r = Router();

  // ---- contacts -------------------------------------------------------
  r.get("/projects/:id/contacts", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    res.json({ items: await listContacts(ctx, project.id, search) });
  }));

  r.post("/projects/:id/contacts", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const body = parse(
      z.object({ waId: z.string().regex(/^\d{7,15}$/, "must be digits including country code"), displayName: z.string().trim().max(120).default("") }),
      req.body,
    );
    res.status(201).json({ contact: await createContact(ctx, user.email, project.id, body) });
  }));

  r.patch("/contacts/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const contact = await ctx.db.query.contacts.findFirst({ where: (t, { eq: e }) => e(t.id, paramOf(req, "id")) });
    if (!contact) throw notFound("Contact");
    await loadAccessibleProject(ctx, user, contact.projectId);
    const body = parse(z.object({ displayName: z.string().trim().max(120) }), req.body);
    res.json({ contact: await updateContact(ctx, contact.projectId, contact.id, body.displayName) });
  }));

  // ---- conversations ----------------------------------------------------
  r.get("/projects/:id/conversations", asyncRoute(async (req, res) => {
    const project = await loadAccessibleProject(ctx, currentUser(res), paramOf(req, "id"));
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    res.json({ items: await listConversations(ctx, project.id, search) });
  }));

  /** Start a conversation with a contact on a simulated business number (customer opens the chat). */
  r.post("/projects/:id/conversations", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const project = await loadAccessibleProject(ctx, user, paramOf(req, "id"));
    const body = parse(z.object({ phoneNumberId: z.string().uuid(), contactId: z.string().uuid() }), req.body);
    const phone = await loadPhoneNumber(ctx, project.id, body.phoneNumberId);
    const contact = await loadContact(ctx, project.id, body.contactId);
    const conv = await findOrCreateConversation(ctx.db, project.id, phone, contact);
    ctx.realtime.emit(project.id, "conversation.updated", { conversationId: conv.id });
    res.status(201).json({ conversation: conv });
  }));

  r.get("/conversations/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const conv = await loadConversationForUser(ctx, user, paramOf(req, "id"));
    const contact = await loadContact(ctx, conv.projectId, conv.contactId);
    const phone = await ctx.db.select().from(phoneNumbers).where(eq(phoneNumbers.id, conv.phoneNumberId)).limit(1);
    res.json({ conversation: conv, contact, phoneNumber: phone[0] ?? null });
  }));

  r.get("/conversations/:id/messages", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const conv = await loadConversationForUser(ctx, user, paramOf(req, "id"));
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const before = typeof req.query.before === "string" ? new Date(req.query.before) : undefined;
    const rows = await listMessages(ctx.db, conv, { limit, before });
    res.json({ items: rows.map(presentMessage) });
  }));

  /** Customer actions: text, image, button reply or list reply. Generates the inbound webhook. */
  r.post("/conversations/:id/customer-messages", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const conv = await loadConversationForUser(ctx, user, paramOf(req, "id"));
    const input = parse(customerInput, req.body);
    const project = await loadAccessibleProject(ctx, user, conv.projectId);
    const [phone] = await ctx.db.select().from(phoneNumbers).where(eq(phoneNumbers.id, conv.phoneNumberId)).limit(1);
    const contact = await loadContact(ctx, conv.projectId, conv.contactId);
    if (!phone) throw notFound("Phone number");
    const now = simulatedNow(project.clockOffsetMs);
    const result = await receiveCustomerMessage(ctx, project, phone, { ...conv, contact }, input, now);
    res.status(201).json({ message: presentMessage(result.message), eventId: result.eventId });
  }));

  r.post("/conversations/:id/reset", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const conv = await loadConversationForUser(ctx, user, paramOf(req, "id"));
    const body = parse(z.object({ confirm: z.literal(true, { errorMap: () => ({ message: "confirm must be true" }) }) }), req.body);
    void body;
    await resetConversation(ctx, user.email, conv);
    res.json({ ok: true, resetAt: new Date().toISOString() });
  }));

  /** Manually move an outbound message through its simulated lifecycle. */
  r.post("/messages/:id/status", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const id = paramOf(req, "id");
    const msg = await ctx.db.query.messages.findFirst({ where: (t, { eq: e }) => e(t.id, id) });
    if (!msg) throw notFound("Message");
    await loadAccessibleProject(ctx, user, msg.projectId);
    if (msg.direction !== "outbound") throw new HttpError(400, "BAD_REQUEST", "Only outbound messages have simulated statuses");
    const body = parse(
      z.object({
        status: z.enum(["sent", "delivered", "read", "failed"]),
        override: z.boolean().default(false),
      }),
      req.body,
    );
    const updated = await transitionMessageStatus(ctx, msg, body.status as any, { override: body.override });
    res.json({ message: presentMessage(updated), statusOrder: STATUS_RANK_ORDER });
  }));

  r.get("/messages/:id", asyncRoute(async (req, res) => {
    const user = currentUser(res);
    const id = paramOf(req, "id");
    const msg = await ctx.db.query.messages.findFirst({ where: (t, { eq: e }) => e(t.id, id) });
    if (!msg) throw notFound("Message");
    await loadAccessibleProject(ctx, user, msg.projectId);
    res.json({ message: presentMessage(await loadMessage(ctx.db, msg.projectId, id)) });
  }));

  return r;
}

async function loadConversationForUser(ctx: AppContext, user: ReturnType<typeof currentUser>, id: string) {
  const conv = await ctx.db.query.conversations.findFirst({ where: (t, { eq: e }) => e(t.id, id) });
  if (!conv) throw notFound("Conversation");
  await loadAccessibleProject(ctx, user, conv.projectId);
  return loadConversation(ctx, conv.projectId, id);
}

