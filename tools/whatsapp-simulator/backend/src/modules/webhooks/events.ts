import { eq } from "drizzle-orm";
import type { AppContext } from "../../context.js";
import { webhookEvents, type WebhookEvent } from "../../database/schema/index.js";
import { enqueueJob } from "../../workers/job-queue.js";
import { enabledScenarios, findScenario } from "../simulator/scenarios.js";

export type NewEvent = {
  projectId: string;
  eventType: "messages" | "statuses" | "verification";
  /** Envelope object. Serialized exactly once here; the stored bytes are what gets signed and sent. */
  envelope: unknown;
  messageWamid?: string | null;
  contactWaId?: string | null;
  originEventId?: string | null;
  isReplay?: boolean;
  /** Exact bytes to store and sign (replays reuse the original body unchanged). */
  rawBody?: string;
  /** Overrides the delay from scenarios (used by the developer's "deliver later" action). */
  delayMs?: number;
};

/**
 * Persists a webhook event and queues its delivery. The event is stored before
 * any HTTP call, so a crash never loses it. Enabled delay / duplicate scenarios
 * are applied here so they are visible in the event's delivery history.
 */
export async function createWebhookEvent(ctx: AppContext, input: NewEvent): Promise<WebhookEvent> {
  const bodyText = input.rawBody ?? JSON.stringify(input.envelope);
  const [row] = await ctx.db
    .insert(webhookEvents)
    .values({
      projectId: input.projectId,
      eventType: input.eventType,
      bodyText,
      payload: (input.envelope ?? {}) as object,
      messageWamid: input.messageWamid ?? null,
      contactWaId: input.contactWaId ?? null,
      originEventId: input.originEventId ?? null,
      isReplay: input.isReplay ?? false,
    })
    .returning();
  const event = row!;

  if (input.eventType !== "verification") {
    const scenarios = await enabledScenarios(ctx, input.projectId);
    const delayScenario = findScenario(scenarios, "webhook_delay");
    const delayMs = input.delayMs ?? (delayScenario?.config.delayMs as number | undefined) ?? 0;
    const duplicate = findScenario(scenarios, "webhook_duplicate");
    const copies = (duplicate?.config.copies as number | undefined) ?? 0;
    await enqueueJob(ctx.db, "webhook.deliver", { eventId: event.id }, delayMs);
    for (let i = 0; i < copies; i++) {
      await enqueueJob(ctx.db, "webhook.deliver", { eventId: event.id, duplicate: true }, delayMs);
    }
  }

  ctx.realtime.emit(input.projectId, "webhook.updated", { eventId: event.id });
  return event;
}

export async function getEvent(ctx: AppContext, id: string) {
  const [row] = await ctx.db.select().from(webhookEvents).where(eq(webhookEvents.id, id)).limit(1);
  return row ?? null;
}
