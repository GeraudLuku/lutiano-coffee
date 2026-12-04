import type { WebhookEnvelope } from "@wa-sim/contracts";

/**
 * Builds Meta-compatible `messages` webhook envelopes. Field names and nesting
 * follow the profile's documented webhook structures; nothing is translated
 * into an internal format.
 */
export type PhoneRef = { displayNumber: string; phoneNumberId: string };

export function messagesEnvelope(opts: {
  wabaId: string;
  phone: PhoneRef;
  contacts?: { profile: { name: string }; wa_id: string }[];
  messages?: Record<string, unknown>[];
  statuses?: Record<string, unknown>[];
}): WebhookEnvelope {
  const value: Record<string, unknown> = {
    messaging_product: "whatsapp",
    metadata: {
      display_phone_number: opts.phone.displayNumber,
      phone_number_id: opts.phone.phoneNumberId,
    },
  };
  if (opts.contacts) value.contacts = opts.contacts;
  if (opts.messages) value.messages = opts.messages;
  if (opts.statuses) value.statuses = opts.statuses;
  return {
    object: "whatsapp_business_account",
    entry: [{ id: opts.wabaId, changes: [{ field: "messages", value: value as any }] }],
  } as WebhookEnvelope;
}

export function unixSeconds(date: Date): string {
  return String(Math.floor(date.getTime() / 1000));
}

export function inboundMessageObject(opts: {
  from: string;
  wamid: string;
  at: Date;
  body: InboundBody;
  context?: { from: string; id: string };
}): Record<string, unknown> {
  const base: Record<string, unknown> = {
    from: opts.from,
    id: opts.wamid,
    timestamp: unixSeconds(opts.at),
    type: opts.body.kind === "button_reply" || opts.body.kind === "list_reply" ? "interactive" : opts.body.kind,
  };
  if (opts.context) base.context = opts.context;
  switch (opts.body.kind) {
    case "text":
      base.text = { body: opts.body.body };
      break;
    case "image":
      base.image = {
        ...(opts.body.caption ? { caption: opts.body.caption } : {}),
        mime_type: opts.body.mimeType,
        sha256: opts.body.sha256,
        id: opts.body.mediaId,
      };
      break;
    case "button_reply":
      base.interactive = { type: "button_reply", button_reply: { id: opts.body.buttonId, title: opts.body.title } };
      break;
    case "list_reply":
      base.interactive = {
        type: "list_reply",
        list_reply: {
          id: opts.body.rowId,
          title: opts.body.title,
          ...(opts.body.description ? { description: opts.body.description } : {}),
        },
      };
      break;
  }
  return base;
}

export type InboundBody =
  | { kind: "text"; body: string }
  | { kind: "image"; mediaId: string; mimeType: string; sha256: string; caption?: string }
  | { kind: "button_reply"; buttonId: string; title: string }
  | { kind: "list_reply"; rowId: string; title: string; description?: string };

export function statusObject(opts: {
  wamid: string;
  status: "sent" | "delivered" | "read" | "failed";
  at: Date;
  recipientWaId: string;
  errors?: { code: number; title: string; message?: string; details?: string }[];
}): Record<string, unknown> {
  const obj: Record<string, unknown> = {
    id: opts.wamid,
    status: opts.status,
    timestamp: unixSeconds(opts.at),
    recipient_id: opts.recipientWaId,
  };
  if (opts.status === "failed" && opts.errors) {
    obj.errors = opts.errors.map((e) => ({
      code: e.code,
      title: e.title,
      message: e.message ?? e.title,
      error_data: { details: e.details ?? e.title },
    }));
  }
  return obj;
}
