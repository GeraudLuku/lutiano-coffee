import { assertSafeWebhookUrl, UnsafeDestinationError, type DestinationPolicy } from "../../shared/ssrf.js";

export type HttpCallResult = {
  status: number | null;
  body: string | null;
  error: string | null;
  durationMs: number;
};

export type HttpCallOptions = {
  url: string;
  method: "GET" | "POST";
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
  maxBytes: number;
  policy: DestinationPolicy;
};

/**
 * Performs one outbound webhook request with SSRF checks, a timeout, redirects
 * disabled and a bounded response body. Never throws: failures are returned.
 */
export async function callWebhook(opts: HttpCallOptions): Promise<HttpCallResult> {
  const started = Date.now();
  try {
    await assertSafeWebhookUrl(opts.url, opts.policy);
  } catch (err) {
    const message = err instanceof UnsafeDestinationError ? err.message : "Webhook destination rejected";
    return { status: null, body: null, error: message, durationMs: Date.now() - started };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const res = await fetch(opts.url, {
      method: opts.method,
      headers: opts.headers,
      body: opts.body,
      redirect: "manual",
      signal: controller.signal,
    });
    const text = await readLimited(res, opts.maxBytes);
    return { status: res.status, body: text, error: null, durationMs: Date.now() - started };
  } catch (err) {
    const aborted = (err as { name?: string })?.name === "AbortError";
    return {
      status: null,
      body: null,
      error: aborted ? `Timed out after ${opts.timeoutMs} ms` : `Network error: ${(err as Error).message}`,
      durationMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function readLimited(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    chunks.push(value);
  }
  await reader.cancel().catch(() => undefined);
  const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return buf.subarray(0, maxBytes).toString("utf8");
}
