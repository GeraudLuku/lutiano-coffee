import { z } from "zod";

export const projectSettingsSchema = z.object({
  /** Customer-service window in hours. WhatsApp's documented default is 24. */
  sessionWindowHours: z.number().positive().max(24 * 30).default(24),
  /** Enforce the window for free-form messages (templates are always allowed). */
  enforceSessionWindow: z.boolean().default(true),
  /** Automatically move sent messages to delivered after `deliveryDelayMs`. Read is always manual. */
  autoAdvanceStatuses: z.boolean().default(true),
  deliveryDelayMs: z.number().int().min(0).max(60_000).default(800),
});

export type ProjectSettings = z.infer<typeof projectSettingsSchema>;

export function resolveSettings(raw: unknown, sessionWindowFallback: number): ProjectSettings {
  const merged = { sessionWindowHours: sessionWindowFallback, ...(raw && typeof raw === "object" ? raw : {}) };
  return projectSettingsSchema.parse(merged);
}
