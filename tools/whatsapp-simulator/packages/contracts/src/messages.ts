import { z } from "zod";
import { PROFILE_V21_0 } from "./profiles/v21-0.js";

/**
 * Versioned request schemas for the outbound `POST /{version}/{phone-number-id}/messages`
 * endpoint. They mirror the Cloud API structure: nothing is translated into an
 * internal format. Limits come from the pinned profile.
 */

const L = PROFILE_V21_0.limits;

export const waNumberSchema = z
  .string()
  .regex(/^\d{7,15}$/, "must be digits only, including the country code");

const textBodySchema = z.object({
  body: z.string().min(1, "must not be empty").max(L.textBodyMax, `must be at most ${L.textBodyMax} characters`),
  preview_url: z.boolean().optional(),
});

const imageObjectSchema = z
  .object({
    id: z.string().min(1).optional(),
    link: z.string().url("must be a valid URL").optional(),
    caption: z.string().max(L.captionMax, `caption must be at most ${L.captionMax} characters`).optional(),
  })
  .refine((v) => (v.id ? 1 : 0) + (v.link ? 1 : 0) === 1, {
    message: "exactly one of 'id' or 'link' is required",
  });

const buttonSchema = z.object({
  type: z.literal("reply"),
  reply: z.object({
    id: z.string().min(1).max(L.buttonIdMax, `button id must be at most ${L.buttonIdMax} characters`),
    title: z.string().min(1).max(L.buttonTitleMax, `button title must be at most ${L.buttonTitleMax} characters`),
  }),
});

const interactiveButtonSchema = z.object({
  type: z.literal("button"),
  header: z.object({ type: z.literal("text"), text: z.string().max(L.interactiveHeaderTextMax) }).optional(),
  body: z.object({ text: z.string().min(1).max(L.interactiveBodyMax, `body must be at most ${L.interactiveBodyMax} characters`) }),
  footer: z.object({ text: z.string().max(L.interactiveFooterMax) }).optional(),
  action: z.object({
    buttons: z
      .array(buttonSchema)
      .min(1, "at least one button is required")
      .max(L.buttonsMax, `at most ${L.buttonsMax} buttons are allowed`),
  }),
});

const listRowSchema = z.object({
  id: z.string().min(1).max(L.listRowIdMax),
  title: z.string().min(1).max(L.listRowTitleMax, `row title must be at most ${L.listRowTitleMax} characters`),
  description: z.string().max(L.listRowDescriptionMax, `row description must be at most ${L.listRowDescriptionMax} characters`).optional(),
});

const interactiveListSchema = z.object({
    type: z.literal("list"),
    header: z.object({ type: z.literal("text"), text: z.string().max(L.interactiveHeaderTextMax) }).optional(),
    body: z.object({ text: z.string().min(1).max(L.interactiveBodyMax) }),
    footer: z.object({ text: z.string().max(L.interactiveFooterMax) }).optional(),
    action: z.object({
      button: z.string().min(1).max(L.listButtonTextMax, `list button text must be at most ${L.listButtonTextMax} characters`),
      sections: z
        .array(
          z.object({
            title: z.string().max(L.listSectionTitleMax).optional(),
            rows: z.array(listRowSchema).min(1, "each section needs at least one row"),
          }),
        )
        .min(1, "at least one section is required")
        .max(L.listSectionsMax, `at most ${L.listSectionsMax} sections are allowed`),
    }),
});

const interactiveSchema = z.discriminatedUnion("type", [interactiveButtonSchema, interactiveListSchema]);

const templateSchema = z.object({
  name: z.string().min(1),
  language: z.object({ code: z.string().min(2) }),
  components: z
    .array(
      z.object({
        type: z.enum(["header", "body", "button"]),
        sub_type: z.string().optional(),
        index: z.union([z.string(), z.number()]).optional(),
        parameters: z.array(z.record(z.unknown())).optional(),
      }),
    )
    .optional(),
});

const baseSchema = z
  .object({
    messaging_product: z.literal("whatsapp", {
      errorMap: () => ({ message: "must be 'whatsapp'" }),
    }),
    recipient_type: z.literal("individual").optional(),
    to: waNumberSchema,
    type: z.string({ required_error: "is required" }).min(1, "is required"),
  })
  .passthrough();

const perTypeSchemas = {
  text: baseSchema.extend({ text: textBodySchema }),
  image: baseSchema.extend({ image: imageObjectSchema }),
  interactive: baseSchema.extend({ interactive: interactiveSchema }),
  template: baseSchema.extend({ template: templateSchema }),
} as const;

export type OutboundMessageType = keyof typeof perTypeSchemas;

/** Parsed request, narrowed by `type` so callers can read type-specific fields safely. */
export type OutboundMessageRequest = {
  [K in OutboundMessageType]: { type: K; data: z.infer<(typeof perTypeSchemas)[K]> & Record<string, unknown> };
}[OutboundMessageType];

export type OutboundParseResult =
  | ({ ok: true } & OutboundMessageRequest)
  | { ok: false; kind: "validation"; message: string; issues: string[] }
  | { ok: false; kind: "unsupported_type"; message: string; type: string };

export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.join(".");
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}

/**
 * Validates an outbound message request against the pinned profile.
 * Unsupported types are reported separately from validation failures so that
 * the emulator can return the correct Graph API error.
 */
export function parseOutboundMessage(input: unknown): OutboundParseResult {
  const base = baseSchema.safeParse(input);
  if (!base.success) {
    const issues = formatIssues(base.error);
    return { ok: false, kind: "validation", message: issues[0] ?? "invalid request", issues };
  }

  const type = base.data.type;
  if (!(PROFILE_V21_0.supportedOutboundTypes as readonly string[]).includes(type)) {
    return {
      ok: false,
      kind: "unsupported_type",
      type,
      message: `Message type '${type}' is not supported by API profile ${PROFILE_V21_0.version}`,
    };
  }

  const schema = perTypeSchemas[type as OutboundMessageType];
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = formatIssues(parsed.error);
    return { ok: false, kind: "validation", message: issues[0] ?? "invalid request", issues };
  }
  const data = parsed.data as Record<string, any>;
  if (type === "interactive" && data.interactive?.type === "list") {
    const total = (data.interactive.action.sections as { rows: unknown[] }[]).reduce((n, s) => n + s.rows.length, 0);
    if (total > L.listRowsTotalMax) {
      const message = `action.sections: at most ${L.listRowsTotalMax} rows are allowed across all sections`;
      return { ok: false, kind: "validation", message, issues: [message] };
    }
  }
  return { ok: true, type: type as OutboundMessageType, data } as OutboundParseResult;
}

/** Optional `context` block that makes an outbound message a reply to an inbound one. */
export const replyContextSchema = z.object({ message_id: z.string().min(1) });
