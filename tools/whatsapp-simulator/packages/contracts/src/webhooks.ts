import { z } from "zod";

/**
 * Webhook envelope types for the `messages` webhook field. The simulator
 * builds these payloads for the profile; the schemas let contract tests and
 * consumers validate what is delivered.
 */

export const webhookEnvelopeSchema = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z
    .array(
      z.object({
        id: z.string(),
        changes: z.array(
          z.object({
            field: z.literal("messages"),
            value: z.object({
              messaging_product: z.literal("whatsapp"),
              metadata: z.object({
                display_phone_number: z.string(),
                phone_number_id: z.string(),
              }),
              contacts: z
                .array(z.object({ profile: z.object({ name: z.string() }), wa_id: z.string() }))
                .optional(),
              messages: z.array(z.record(z.unknown())).optional(),
              statuses: z.array(z.record(z.unknown())).optional(),
              errors: z.array(z.record(z.unknown())).optional(),
            }),
          }),
        ),
      }),
    )
    .min(1),
});

export type WebhookEnvelope = z.infer<typeof webhookEnvelopeSchema>;
