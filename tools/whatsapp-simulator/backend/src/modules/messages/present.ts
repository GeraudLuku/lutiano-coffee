import type { Message } from "../../database/schema/index.js";

/** Public message shape used by the chat UI and the inspector. */
export function presentMessage(m: Message) {
  return {
    id: m.id,
    conversationId: m.conversationId,
    wamid: m.wamid,
    direction: m.direction,
    type: m.type,
    status: m.status,
    payload: m.payload,
    error: m.error,
    statusUpdatedAt: m.statusUpdatedAt,
    createdAt: m.createdAt,
  };
}
