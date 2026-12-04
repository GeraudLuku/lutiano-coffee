/**
 * Simulated outbound message status model.
 *
 * `accepted` is an internal simulator state (the Graph API request was accepted
 * but not yet processed). The other states are the Meta status values that are
 * emitted in `statuses` webhooks.
 */

export const MESSAGE_STATUSES = ["accepted", "sent", "delivered", "read", "failed"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export const WEBHOOK_STATUSES = ["sent", "delivered", "read", "failed"] as const;
export type WebhookStatus = (typeof WEBHOOK_STATUSES)[number];

const ALLOWED: Record<MessageStatus, readonly MessageStatus[]> = {
  accepted: ["sent", "failed"],
  sent: ["delivered", "read", "failed"],
  delivered: ["read", "failed"],
  read: [],
  failed: [],
};

export function isValidTransition(from: MessageStatus, to: MessageStatus): boolean {
  return ALLOWED[from].includes(to);
}

/** Rank used to decide whether a status is "later" than another one. */
export const STATUS_RANK: Record<MessageStatus, number> = {
  accepted: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  failed: 4,
};
