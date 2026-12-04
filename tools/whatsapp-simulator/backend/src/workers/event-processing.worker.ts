import { eq } from "drizzle-orm";
import { ERROR_CATALOGUE, type MessageStatus } from "@wa-sim/contracts";
import type { AppContext } from "../context.js";
import { conversations, contacts, messages, projects } from "../database/schema/index.js";
import { transitionMessageStatus } from "../modules/messages/service.js";
import { enabledScenarios, findScenario } from "../modules/simulator/scenarios.js";
import { resolveSettings } from "../modules/projects/settings.js";
import { enqueueJob, type ClaimedJob } from "./job-queue.js";

/**
 * Processes outbound messages asynchronously: the Graph API has already returned
 * "accepted". Here the simulator decides whether the message is sent or failed,
 * emits the status webhook, and optionally advances it to delivered.
 */
export async function handleEventJob(ctx: AppContext, job: ClaimedJob): Promise<void> {
  if (job.type === "message.process") return processOutbound(ctx, String(job.payload.messageId));
  if (job.type === "message.advance") {
    const to = String(job.payload.to) as MessageStatus;
    const [m] = await ctx.db.select().from(messages).where(eq(messages.id, String(job.payload.messageId))).limit(1);
    if (!m) return;
    // Auto-advance is best effort: an invalid transition (e.g. already read) is ignored.
    if (m.status === "accepted" || m.status === "sent" || m.status === "delivered") {
      try {
        await transitionMessageStatus(ctx, m, to);
      } catch (err) {
        ctx.logger.debug({ err }, "auto status advance skipped");
      }
    }
  }
}

async function processOutbound(ctx: AppContext, messageId: string): Promise<void> {
  const [message] = await ctx.db.select().from(messages).where(eq(messages.id, messageId)).limit(1);
  if (!message || message.status !== "accepted") return;
  const [project] = await ctx.db.select().from(projects).where(eq(projects.id, message.projectId)).limit(1);
  if (!project) return;
  const [conv] = await ctx.db.select().from(conversations).where(eq(conversations.id, message.conversationId)).limit(1);
  const [contact] = conv ? await ctx.db.select().from(contacts).where(eq(contacts.id, conv.contactId)).limit(1) : [];

  const scenarios = await enabledScenarios(ctx, project.id);
  const failure = findScenario(scenarios, "message_failure");
  const recipients = (failure?.config.recipients as string[] | undefined) ?? [];
  const targeted = !failure ? false : recipients.length === 0 || recipients.includes(contact?.waId ?? "");

  if (failure && targeted) {
    const def = ERROR_CATALOGUE.MESSAGE_UNDELIVERABLE;
    await transitionMessageStatus(ctx, message, "failed", {
      override: true,
      errors: [{ code: def.code, title: def.title, message: def.title, details: "Simulated delivery failure" }],
    });
    return;
  }

  const settings = resolveSettings(project.settings, ctx.config.sessionWindowHours);
  const sent = await transitionMessageStatus(ctx, message, "sent");
  if (settings.autoAdvanceStatuses) {
    await enqueueJob(ctx.db, "message.advance", { messageId: sent.id, to: "delivered" }, settings.deliveryDelayMs);
  }
}

