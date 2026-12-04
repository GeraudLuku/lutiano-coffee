import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").notNull().default("admin"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_uq").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the opaque session token; the raw token only lives in the browser cookie.
    id: text("id").primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    status: text("status").notNull().default("active"),
    apiVersion: text("api_version").notNull().default("v21.0"),
    wabaId: text("waba_id").notNull(),
    webhookUrl: text("webhook_url"),
    webhookVerifiedAt: timestamp("webhook_verified_at", { withTimezone: true }),
    // Simulated clock offset (ms) used for the customer-service window tests.
    clockOffsetMs: bigint("clock_offset_ms", { mode: "number" }).notNull().default(0),
    settings: jsonb("settings").notNull().default(sql`'{}'::jsonb`),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("projects_status_idx").on(t.status)],
);

export const projectSecrets = pgTable(
  "project_secrets",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    encryptedAccessToken: text("encrypted_access_token").notNull(),
    accessTokenHash: text("access_token_hash").notNull(),
    encryptedAppSecret: text("encrypted_app_secret").notNull(),
    encryptedVerifyToken: text("encrypted_verify_token").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("project_secrets_project_uq").on(t.projectId),
    uniqueIndex("project_secrets_token_hash_uq").on(t.accessTokenHash),
  ],
);

export const phoneNumbers = pgTable(
  "phone_numbers",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    phoneNumberId: text("phone_number_id").notNull(),
    displayNumber: text("display_number").notNull(),
    displayName: text("display_name").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("phone_numbers_phone_id_uq").on(t.phoneNumberId),
    index("phone_numbers_project_idx").on(t.projectId),
  ],
);

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    waId: text("wa_id").notNull(),
    displayName: text("display_name").notNull().default(""),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("contacts_project_wa_uq").on(t.projectId, t.waId)],
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    phoneNumberId: uuid("phone_number_row_id").notNull().references(() => phoneNumbers.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
    lastInboundAt: timestamp("last_inbound_at", { withTimezone: true }),
    // Messages created before this instant are hidden from the chat after a reset.
    clearedAt: timestamp("cleared_at", { withTimezone: true }),
    status: text("status").notNull().default("open"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("conversations_phone_contact_uq").on(t.phoneNumberId, t.contactId),
    index("conversations_project_idx").on(t.projectId),
    index("conversations_contact_idx").on(t.contactId),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
    wamid: text("wamid").notNull(),
    direction: text("direction").notNull(), // 'outbound' (business) | 'inbound' (customer)
    type: text("type").notNull(),
    // Original request payload (outbound) or customer message payload (inbound).
    payload: jsonb("payload").notNull(),
    status: text("status").notNull(),
    error: jsonb("error"),
    statusUpdatedAt: timestamp("status_updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("messages_wamid_uq").on(t.wamid),
    index("messages_conversation_idx").on(t.conversationId, t.createdAt),
    index("messages_project_idx").on(t.projectId, t.createdAt),
  ],
);

export const media = pgTable(
  "media",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    mediaId: text("media_id").notNull(),
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull(),
    fileSize: integer("file_size").notNull(),
    sha256: text("sha256").notNull(),
    originalFilename: text("original_filename").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("media_media_id_uq").on(t.mediaId), index("media_project_idx").on(t.projectId)],
);

export const templates = pgTable(
  "templates",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    language: text("language").notNull(),
    category: text("category").notNull(),
    components: jsonb("components").notNull().default(sql`'[]'::jsonb`),
    // Simulated approval state only; it never represents Meta approval.
    status: text("status").notNull().default("pending"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("templates_project_name_lang_uq").on(t.projectId, t.name, t.language)],
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(), // messages | statuses | verification
    // Canonical serialized body. The signature is computed over these exact bytes.
    bodyText: text("body_text").notNull(),
    payload: jsonb("payload").notNull(),
    status: text("status").notNull().default("pending"), // pending | delivering | delivered | failed
    attempts: integer("attempts").notNull().default(0),
    messageWamid: text("message_wamid"),
    contactWaId: text("contact_wa_id"),
    originEventId: uuid("origin_event_id"),
    isReplay: boolean("is_replay").notNull().default(false),
    lastError: text("last_error"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("webhook_events_project_idx").on(t.projectId, t.createdAt),
    index("webhook_events_status_idx").on(t.status),
    index("webhook_events_wamid_idx").on(t.messageWamid),
    index("webhook_events_contact_idx").on(t.projectId, t.contactWaId),
  ],
);

export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    eventId: uuid("event_id").notNull().references(() => webhookEvents.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull(),
    destinationUrl: text("destination_url").notNull(),
    requestHeaders: jsonb("request_headers").notNull().default(sql`'{}'::jsonb`),
    responseStatus: integer("response_status"),
    responseBody: text("response_body"),
    error: text("error"),
    simulated: boolean("simulated").notNull().default(false),
    durationMs: integer("duration_ms").notNull().default(0),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("webhook_deliveries_event_attempt_uq").on(t.eventId, t.attemptNumber)],
);

export const apiLogs = pgTable(
  "api_logs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    method: text("method").notNull(),
    path: text("path").notNull(),
    phoneNumberId: text("phone_number_id"),
    requestHeaders: jsonb("request_headers").notNull().default(sql`'{}'::jsonb`),
    requestBody: jsonb("request_body"),
    responseStatus: integer("response_status").notNull(),
    responseBody: jsonb("response_body"),
    errorCode: integer("error_code"),
    durationMs: integer("duration_ms").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    index("api_logs_project_idx").on(t.projectId, t.createdAt),
    index("api_logs_phone_idx").on(t.phoneNumberId),
  ],
);

export const simulatorScenarios = pgTable(
  "simulator_scenarios",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").notNull(), // message_failure | webhook_response | webhook_timeout | webhook_delay | media_unavailable
    configuration: jsonb("configuration").notNull().default(sql`'{}'::jsonb`),
    enabled: boolean("enabled").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("simulator_scenarios_project_idx").on(t.projectId)],
);

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    status: text("status").notNull().default("queued"), // queued | running | done | failed
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("jobs_due_idx").on(t.status, t.runAt)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    actor: text("actor").notNull(),
    action: text("action").notNull(),
    details: jsonb("details").notNull().default(sql`'{}'::jsonb`),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_project_idx").on(t.projectId, t.createdAt)],
);

export const schema = {
  users,
  sessions,
  projects,
  projectSecrets,
  phoneNumbers,
  contacts,
  conversations,
  messages,
  media,
  templates,
  webhookEvents,
  webhookDeliveries,
  apiLogs,
  simulatorScenarios,
  jobs,
  auditLogs,
};

export const projectsRelations = relations(projects, ({ many }) => ({
  phoneNumbers: many(phoneNumbers),
  contacts: many(contacts),
  conversations: many(conversations),
}));

export const phoneNumbersRelations = relations(phoneNumbers, ({ one }) => ({
  project: one(projects, { fields: [phoneNumbers.projectId], references: [projects.id] }),
}));

export const contactsRelations = relations(contacts, ({ one }) => ({
  project: one(projects, { fields: [contacts.projectId], references: [projects.id] }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  contact: one(contacts, { fields: [conversations.contactId], references: [contacts.id] }),
  phoneNumber: one(phoneNumbers, { fields: [conversations.phoneNumberId], references: [phoneNumbers.id] }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
}));

export const webhookEventsRelations = relations(webhookEvents, ({ many }) => ({
  deliveries: many(webhookDeliveries),
}));

export const webhookDeliveriesRelations = relations(webhookDeliveries, ({ one }) => ({
  event: one(webhookEvents, { fields: [webhookDeliveries.eventId], references: [webhookEvents.id] }),
}));

export type Project = typeof projects.$inferSelect;
export type ProjectSecret = typeof projectSecrets.$inferSelect;
export type PhoneNumber = typeof phoneNumbers.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Media = typeof media.$inferSelect;
export type Template = typeof templates.$inferSelect;
export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type WebhookDelivery = typeof webhookDeliveries.$inferSelect;
export type ApiLog = typeof apiLogs.$inferSelect;
export type SimulatorScenario = typeof simulatorScenarios.$inferSelect;
