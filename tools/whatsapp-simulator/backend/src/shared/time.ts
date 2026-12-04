/**
 * Simulated clock. Each project may carry a clock offset so developers can move
 * time forward to test the customer-service window and retry schedules.
 */
export function simulatedNow(offsetMs = 0): Date {
  return new Date(Date.now() + offsetMs);
}
