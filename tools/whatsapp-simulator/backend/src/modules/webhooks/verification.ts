import { eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import type { AppContext } from "../../context.js";
import { projects, projectSecrets, webhookDeliveries, webhookEvents } from "../../database/schema/index.js";
import { decryptSecret } from "../../shared/crypto.js";
import { conflict } from "../../shared/errors.js";
import { audit } from "../audit.js";
import { callWebhook } from "./http.js";

export type VerificationResult = {
  ok: boolean;
  status: number | null;
  error: string | null;
  responseBody: string | null;
  eventId: string;
};

/**
 * Meta-style verification handshake: GET <webhookUrl>?hub.mode=subscribe&hub.challenge=X&hub.verify_token=T.
 * Success requires an HTTP 2xx response whose body equals the challenge. The attempt
 * is recorded as a `verification` event so failures can be inspected like any other.
 */
export async function runVerification(ctx: AppContext, projectId: string, actor: string): Promise<VerificationResult> {
  const [project] = await ctx.db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) throw conflict("Project not found");
  if (!project.webhookUrl) throw conflict("Configure a webhook URL before testing the connection");

  const [secrets] = await ctx.db.select().from(projectSecrets).where(eq(projectSecrets.projectId, projectId)).limit(1);
  const verifyToken = decryptSecret(secrets!.encryptedVerifyToken, ctx.config.encryptionKey);
  const challenge = randomBytes(12).toString("hex");

  const url = new URL(project.webhookUrl);
  url.searchParams.set("hub.mode", "subscribe");
  url.searchParams.set("hub.challenge", challenge);
  url.searchParams.set("hub.verify_token", verifyToken);

  const result = await callWebhook({
    url: url.toString(),
    method: "GET",
    headers: { "User-Agent": "WhatsAppDeveloperSimulator/1.0" },
    timeoutMs: ctx.config.webhookTimeoutMs,
    maxBytes: ctx.config.webhookResponseMaxBytes,
    policy: { allowHttp: ctx.config.webhookAllowHttp, allowPrivateDestinations: ctx.config.webhookAllowPrivateDestinations },
  });

  const ok = result.status !== null && result.status >= 200 && result.status < 300 && result.body?.trim() === challenge;
  // Record the handshake without the verify token value (the URL is stored with the token redacted).
  const redactedUrl = project.webhookUrl;
  const [event] = await ctx.db
    .insert(webhookEvents)
    .values({
      projectId,
      eventType: "verification",
      bodyText: "",
      payload: { hub: { mode: "subscribe", challenge, verify_token: "[redacted]" } },
      status: ok ? "delivered" : "failed",
      attempts: 1,
      lastError: ok ? null : result.error ?? `HTTP ${result.status} or challenge mismatch`,
      deliveredAt: ok ? new Date() : null,
    })
    .returning();

  await ctx.db.insert(webhookDeliveries).values({
    eventId: event!.id,
    attemptNumber: 1,
    destinationUrl: redactedUrl,
    requestHeaders: { "User-Agent": "WhatsAppDeveloperSimulator/1.0" },
    responseStatus: result.status,
    responseBody: result.body,
    error: result.error ?? (ok ? null : "Challenge mismatch"),
    durationMs: result.durationMs,
  });

  if (ok) {
    await ctx.db.update(projects).set({ webhookVerifiedAt: new Date() }).where(eq(projects.id, projectId));
  }
  await audit(ctx.db, projectId, actor, "webhook.verification", { ok, status: result.status });
  ctx.realtime.emit(projectId, "webhook.updated", { eventId: event!.id });
  return { ok, status: result.status, error: result.error, responseBody: result.body, eventId: event!.id };
}
