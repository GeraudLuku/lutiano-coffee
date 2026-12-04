import { and, eq } from "drizzle-orm";
import { parseOutboundMessage } from "@wa-sim/contracts";
import type { AppContext } from "../../context.js";
import { conversations, media, templates, type PhoneNumber, type Project } from "../../database/schema/index.js";
import { GraphApiError } from "../../shared/errors.js";
import { newWamid } from "../../shared/ids.js";
import { simulatedNow } from "../../shared/time.js";
import { upsertContact } from "../contacts/service.js";
import { findOrCreateConversation } from "../conversations/service.js";
import { isWithinSessionWindow, requiredBodyParameters } from "../conversations/window.js";
import { createOutboundMessage, enqueueMessageProcessing } from "../messages/service.js";
import { enabledScenarios, findScenario } from "../simulator/scenarios.js";

/**
 * Accepts one outbound message: validates it against the profile, checks template
 * and session-window rules, persists it and queues simulated processing. It does
 * not wait for delivery, so the API response reflects acceptance only.
 */
export async function acceptOutboundMessage(
  ctx: AppContext,
  project: Project,
  phone: PhoneNumber,
  rawBody: unknown,
): Promise<{ wamid: string; to: string }> {
  const parsed = parseOutboundMessage(rawBody);
  if (!parsed.ok) {
    if (parsed.kind === "unsupported_type") throw new GraphApiError("UNSUPPORTED_MESSAGE_TYPE", parsed.message);
    throw new GraphApiError("INVALID_PARAMETER", parsed.message);
  }
  const to = parsed.data.to;
  const scenarios = await enabledScenarios(ctx, project.id);

  if (parsed.type === "image") {
    if (findScenario(scenarios, "media_unavailable")) {
      throw new GraphApiError("MEDIA_UNAVAILABLE", "Simulated unavailable media");
    }
    const mediaId = parsed.data.image.id;
    if (mediaId) {
      const [m] = await ctx.db.select({ id: media.id }).from(media).where(and(eq(media.projectId, project.id), eq(media.mediaId, mediaId))).limit(1);
      if (!m) throw new GraphApiError("MEDIA_NOT_FOUND", `Media ID ${mediaId} does not exist`);
    }
  }

  if (parsed.type === "template") {
    const t = parsed.data.template;
    const [tpl] = await ctx.db
      .select()
      .from(templates)
      .where(and(eq(templates.projectId, project.id), eq(templates.name, t.name), eq(templates.language, t.language.code)))
      .limit(1);
    if (!tpl) throw new GraphApiError("TEMPLATE_NOT_FOUND", `Template '${t.name}' (${t.language.code}) does not exist`);
    if (tpl.status !== "approved") throw new GraphApiError("TEMPLATE_NOT_APPROVED", `Template '${t.name}' is ${tpl.status} (simulated status)`);
    const bodyComponent = (tpl.components as any[]).find((c) => String(c.type).toUpperCase() === "BODY");
    const needed = requiredBodyParameters(String(bodyComponent?.text ?? ""));
    const supplied = (t.components ?? []).filter((c: { type: string }) => c.type === "body").flatMap((c: { parameters?: unknown[] }) => c.parameters ?? []).length;
    if (supplied !== needed) {
      throw new GraphApiError("INVALID_PARAMETER", `Template '${t.name}' expects ${needed} body parameter(s), received ${supplied}`);
    }
  }

  const contact = await upsertContact(ctx, project.id, to);
  const conv = await findOrCreateConversation(ctx.db, project.id, phone, contact);

  if (parsed.type !== "template" && project.settings && (project.settings as any).enforceSessionWindow !== false) {
    const hours = Number((project.settings as any).sessionWindowHours ?? ctx.config.sessionWindowHours);
    const [fresh] = await ctx.db.select({ lastInboundAt: conversations.lastInboundAt }).from(conversations).where(eq(conversations.id, conv.id));
    if (!isWithinSessionWindow(fresh?.lastInboundAt, simulatedNow(project.clockOffsetMs), hours)) {
      throw new GraphApiError(
        "OUTSIDE_SESSION_WINDOW",
        `More than ${hours} hours have passed since the customer last replied. Send an approved template instead.`,
      );
    }
  }

  const wamid = newWamid();
  const message = await createOutboundMessage(ctx.db, {
    projectId: project.id,
    conversationId: conv.id,
    wamid,
    type: parsed.type,
    payload: rawBody,
  });
  await enqueueMessageProcessing(ctx, message.id);
  ctx.realtime.emit(project.id, "message.created", { messageId: message.id, conversationId: conv.id, direction: "outbound" });
  return { wamid, to };
}

