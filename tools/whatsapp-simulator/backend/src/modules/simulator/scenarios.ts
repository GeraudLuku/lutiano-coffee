import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { AppContext } from "../../context.js";
import { simulatorScenarios } from "../../database/schema/index.js";
import { badRequest } from "../../shared/errors.js";

/**
 * Failure simulation. Scenarios are disabled by default and configured per project.
 * A webhook scenario can also be supplied per delivery (retry / duplicate actions).
 */
export const SCENARIO_KINDS = {
  message_failure: z.object({
    errorKey: z.enum(["MESSAGE_UNDELIVERABLE"]).default("MESSAGE_UNDELIVERABLE"),
    /** Only fail messages to these recipients (digits). Empty = all recipients. */
    recipients: z.array(z.string().regex(/^\d{7,15}$/)).default([]),
  }),
  media_unavailable: z.object({}),
  webhook_response: z.object({
    statusCode: z.union([z.literal(400), z.literal(401), z.literal(403), z.literal(404), z.literal(500)]),
    body: z.string().max(2000).default(""),
  }),
  webhook_timeout: z.object({}),
  webhook_delay: z.object({ delayMs: z.number().int().min(0).max(10 * 60 * 1000) }),
  webhook_duplicate: z.object({ copies: z.number().int().min(1).max(5).default(1) }),
} as const;

export type ScenarioKind = keyof typeof SCENARIO_KINDS;
export const scenarioKinds = Object.keys(SCENARIO_KINDS) as ScenarioKind[];

export function parseScenarioConfig(kind: string, config: unknown): Record<string, unknown> {
  const schema = SCENARIO_KINDS[kind as ScenarioKind];
  if (!schema) throw badRequest(`kind: unknown scenario '${kind}'`);
  const parsed = schema.safeParse(config ?? {});
  if (!parsed.success) throw badRequest(`configuration: ${parsed.error.issues[0]?.message ?? "invalid"}`);
  return parsed.data as Record<string, unknown>;
}

export type EnabledScenario = { id: string; kind: ScenarioKind; config: Record<string, unknown> };

export async function enabledScenarios(ctx: AppContext, projectId: string): Promise<EnabledScenario[]> {
  const rows = await ctx.db
    .select()
    .from(simulatorScenarios)
    .where(and(eq(simulatorScenarios.projectId, projectId), eq(simulatorScenarios.enabled, true)));
  return rows.map((r) => ({ id: r.id, kind: r.kind as ScenarioKind, config: r.configuration as Record<string, unknown> }));
}

export function findScenario(list: EnabledScenario[], kind: ScenarioKind): EnabledScenario | undefined {
  return list.find((s) => s.kind === kind);
}

/** Per-delivery override supplied by the developer (for example "retry as a 500"). */
export type DeliveryScenario =
  | { kind: "webhook_response"; config: { statusCode: number; body: string } }
  | { kind: "webhook_timeout"; config: Record<string, never> };

export function deliveryEffectFromScenario(s: EnabledScenario | DeliveryScenario | undefined): DeliveryScenario | undefined {
  if (!s) return undefined;
  if (s.kind === "webhook_response" || s.kind === "webhook_timeout") return s as DeliveryScenario;
  return undefined;
}
