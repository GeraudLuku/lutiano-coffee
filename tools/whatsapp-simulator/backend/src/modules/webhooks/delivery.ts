import { eq, sql } from "drizzle-orm";
import { signPayload, SIGNATURE_HEADER } from "@wa-sim/contracts";
import type { AppContext } from "../../context.js";
import { decryptSecret } from "../../shared/crypto.js";
import { projects, projectSecrets, webhookDeliveries, webhookEvents } from "../../database/schema/index.js";
import { enqueueJob } from "../../workers/job-queue.js";
import { callWebhook } from "./http.js";
import { backoffMs, maxAttempts } from "./retry-policy.js";
import { deliveryEffectFromScenario, type DeliveryScenario } from "../simulator/scenarios.js";
import { enabledScenarios, findScenario } from "../simulator/scenarios.js";

export type DeliveryJob = { eventId: string; scenario?: DeliveryScenario; duplicate?: boolean };

/**
 * One delivery attempt for a stored event. Records the attempt, updates the event
 * state and schedules the next attempt with exponential backoff when needed.
 */
export async function attemptDelivery(ctx: AppContext, job: DeliveryJob): Promise<void> {
  const [event] = await ctx.db.select().from(webhookEvents).where(eq(webhookEvents.id, job.eventId)).limit(1);
  if (!event) return;
  const [project] = await ctx.db.select().from(projects).where(eq(projects.id, event.projectId)).limit(1);
  if (!project) return;

  const [secrets] = await ctx.db.select().from(projectSecrets).where(eq(projectSecrets.projectId, project.id)).limit(1);
  const attemptNumber = event.attempts + 1;
  await ctx.db
    .update(webhookEvents)
    .set({ status: "delivering", attempts: sql`${webhookEvents.attempts} + 1`, updatedAt: new Date() })
    .where(eq(webhookEvents.id, event.id));

  const url = project.webhookUrl;
  const policy = { allowHttp: ctx.config.webhookAllowHttp, allowPrivateDestinations: ctx.config.webhookAllowPrivateDestinations };
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "WhatsAppDeveloperSimulator/1.0",
    "X-Simulator-Event-Id": event.id,
    "X-Simulator-Attempt": String(attemptNumber),
  };
  if (secrets) {
    const appSecret = decryptSecret(secrets.encryptedAppSecret, ctx.config.encryptionKey);
    headers[SIGNATURE_HEADER] = signPayload(appSecret, event.bodyText);
  }

  let scenario = job.scenario;
  if (!scenario) {
    const enabled = await enabledScenarios(ctx, project.id);
    const response = findScenario(enabled, "webhook_response");
    const timeout = findScenario(enabled, "webhook_timeout");
    scenario = deliveryEffectFromScenario(
      response ? { kind: "webhook_response", config: response.config as any } : timeout ? { kind: "webhook_timeout", config: {} } : undefined,
    );
  }

  let result: { status: number | null; body: string | null; error: string | null; durationMs: number };
  let simulated = false;
  if (!url) {
    result = { status: null, body: null, error: "No webhook URL configured for this project", durationMs: 0 };
  } else if (scenario?.kind === "webhook_response") {
    simulated = true;
    result = { status: scenario.config.statusCode, body: scenario.config.body, error: null, durationMs: 0 };
  } else if (scenario?.kind === "webhook_timeout") {
    simulated = true;
    result = { status: null, body: null, error: `Timed out after ${ctx.config.webhookTimeoutMs} ms (simulated)`, durationMs: ctx.config.webhookTimeoutMs };
  } else {
    result = await callWebhook({
      url,
      method: "POST",
      headers,
      body: event.bodyText,
      timeoutMs: ctx.config.webhookTimeoutMs,
      maxBytes: ctx.config.webhookResponseMaxBytes,
      policy,
    });
  }

  const succeeded = result.status !== null && result.status >= 200 && result.status < 300;
  // A missing URL is a configuration problem, so retrying will not help.
  const retryable = !succeeded && Boolean(url) && attemptNumber < maxAttempts(ctx.config.webhookMaxRetries);

  await ctx.db.insert(webhookDeliveries).values({
    eventId: event.id,
    attemptNumber,
    destinationUrl: url ?? "",
    requestHeaders: { ...headers },
    responseStatus: result.status,
    responseBody: result.body,
    error: result.error,
    simulated,
    durationMs: result.durationMs,
  });

  await ctx.db
    .update(webhookEvents)
    .set({
      status: succeeded ? "delivered" : retryable ? "pending" : "failed",
      lastError: result.error ?? (succeeded ? null : `HTTP ${result.status}`),
      deliveredAt: succeeded ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(webhookEvents.id, event.id));

  if (retryable) {
    await enqueueJob(ctx.db, "webhook.deliver", { eventId: event.id }, backoffMs(attemptNumber));
  }
  ctx.realtime.emit(project.id, "webhook.updated", { eventId: event.id, status: succeeded ? "delivered" : retryable ? "pending" : "failed" });
}

export { DeliveryScenario };
