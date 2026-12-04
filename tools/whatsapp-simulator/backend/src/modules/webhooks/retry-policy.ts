/**
 * Retry policy for webhook delivery. Total attempts = 1 + max retries.
 * Backoff doubles from `baseMs` and is capped at `capMs`.
 */
export function maxAttempts(maxRetries: number): number {
  return 1 + Math.max(0, maxRetries);
}

export function backoffMs(attemptNumber: number, baseMs = 1000, capMs = 5 * 60 * 1000): number {
  if (attemptNumber < 1) return 0;
  return Math.min(capMs, baseMs * 2 ** (attemptNumber - 1));
}

export function shouldRetry(attemptsMade: number, maxRetries: number): boolean {
  return attemptsMade < maxAttempts(maxRetries);
}
