/** Customer-service window: free-form messages allowed for `hours` after the customer's last inbound message. */
export function isWithinSessionWindow(lastInboundAt: Date | null | undefined, now: Date, hours: number): boolean {
  if (!lastInboundAt) return false;
  return now.getTime() - lastInboundAt.getTime() <= hours * 60 * 60 * 1000;
}

/** Counts `{{n}}` placeholders in a template body and returns the number of parameters required. */
export function requiredBodyParameters(bodyText: string): number {
  const indexes = new Set<number>();
  for (const m of bodyText.matchAll(/\{\{(\d+)\}\}/g)) indexes.add(Number(m[1]));
  return indexes.size;
}
