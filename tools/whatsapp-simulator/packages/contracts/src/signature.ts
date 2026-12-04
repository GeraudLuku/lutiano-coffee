import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Meta signs webhook POST bodies with HMAC-SHA256 using the app secret and sends
 * the result in `X-Hub-Signature-256: sha256=<hex>`. The signature covers the
 * exact raw bytes of the body, so callers must sign the serialized string they
 * send and must never re-serialize it.
 */
export const SIGNATURE_HEADER = "X-Hub-Signature-256";
export const SIGNATURE_PREFIX = "sha256=";

export function signPayload(appSecret: string, rawBody: string | Buffer): string {
  const digest = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  return `${SIGNATURE_PREFIX}${digest}`;
}

export function verifySignature(appSecret: string, rawBody: string | Buffer, header: string | undefined): boolean {
  if (!header) return false;
  const expected = Buffer.from(signPayload(appSecret, rawBody));
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
