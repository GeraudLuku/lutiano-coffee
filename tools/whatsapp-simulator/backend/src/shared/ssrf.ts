import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type DestinationPolicy = {
  allowHttp: boolean;
  allowPrivateDestinations: boolean;
};

/** True for loopback, private, link-local, CGNAT, unspecified and multicast addresses. */
export function isPrivateAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a, b] = address.split(".").map(Number) as [number, number, number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  if (version === 6) {
    const lower = address.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // unique local
    if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) return true;
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]!);
    return false;
  }
  return true; // not an IP: treat as unsafe
}

export class UnsafeDestinationError extends Error {}

/**
 * Validates a webhook destination before any request is made. Remote deployments
 * require HTTPS and public addresses; local development must opt in explicitly.
 * Returns the resolved addresses so the caller can log them.
 */
export async function assertSafeWebhookUrl(rawUrl: string, policy: DestinationPolicy): Promise<string[]> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new UnsafeDestinationError("Webhook URL is not a valid URL");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && policy.allowHttp)) {
    throw new UnsafeDestinationError(
      url.protocol === "http:"
        ? "Webhook URL must use HTTPS (set WEBHOOK_ALLOW_HTTP=true for local development)"
        : "Webhook URL must use HTTPS",
    );
  }
  if (url.username || url.password) throw new UnsafeDestinationError("Webhook URL must not contain credentials");

  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (policy.allowPrivateDestinations) return [host];

  if (host === "localhost" || host.endsWith(".localhost")) {
    throw new UnsafeDestinationError("Loopback destinations are blocked (set WEBHOOK_ALLOW_PRIVATE_DESTINATIONS=true for local development)");
  }
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
  if (addresses.length === 0) throw new UnsafeDestinationError("Webhook host did not resolve");
  const blocked = addresses.find((a) => isPrivateAddress(a));
  if (blocked) {
    throw new UnsafeDestinationError(`Webhook destination resolves to a private or loopback address (${blocked}); blocked by default`);
  }
  return addresses;
}
