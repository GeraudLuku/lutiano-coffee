import { describe, expect, it } from "vitest";
import { backoffMs, maxAttempts, shouldRetry } from "../../src/modules/webhooks/retry-policy.js";
import { isPrivateAddress, assertSafeWebhookUrl, UnsafeDestinationError } from "../../src/shared/ssrf.js";
import { isWithinSessionWindow, requiredBodyParameters } from "../../src/modules/conversations/window.js";
import { backoffMs as _b } from "../../src/modules/webhooks/retry-policy.js";
import { parseScenarioConfig } from "../../src/modules/simulator/scenarios.js";

describe("retry policy", () => {
  it("allows 1 + max retries attempts in total", () => {
    expect(maxAttempts(5)).toBe(6);
    expect(shouldRetry(5, 5)).toBe(true);
    expect(shouldRetry(6, 5)).toBe(false);
  });
  it("doubles the backoff and caps it", () => {
    expect(backoffMs(1)).toBe(1000);
    expect(backoffMs(2)).toBe(2000);
    expect(backoffMs(3)).toBe(4000);
    expect(backoffMs(20)).toBe(5 * 60 * 1000);
    expect(_b(0)).toBe(0);
  });
});

describe("SSRF guard", () => {
  it("classifies private, loopback and link-local addresses", () => {
    for (const a of ["10.1.2.3", "127.0.0.1", "192.168.0.9", "172.20.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) {
      expect(isPrivateAddress(a), a).toBe(true);
    }
    for (const a of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) {
      expect(isPrivateAddress(a), a).toBe(false);
    }
  });
  it("requires HTTPS for remote destinations by default", async () => {
    await expect(assertSafeWebhookUrl("http://8.8.8.8/hook", { allowHttp: false, allowPrivateDestinations: false })).rejects.toBeInstanceOf(UnsafeDestinationError);
  });
  it("blocks loopback unless local development is allowed", async () => {
    await expect(assertSafeWebhookUrl("https://127.0.0.1/hook", { allowHttp: false, allowPrivateDestinations: false })).rejects.toThrow(/blocked|private|Loopback/i);
    await expect(assertSafeWebhookUrl("http://localhost:4000/hook", { allowHttp: true, allowPrivateDestinations: true })).resolves.toBeDefined();
  });
  it("rejects credentials embedded in the URL", async () => {
    await expect(assertSafeWebhookUrl("https://user:pw@8.8.8.8/hook", { allowHttp: false, allowPrivateDestinations: false })).rejects.toThrow(/credentials/);
  });
});

describe("customer-service window", () => {
  const now = new Date("2026-01-02T12:00:00Z");
  it("is open for 24 hours after the last inbound message", () => {
    expect(isWithinSessionWindow(new Date("2026-01-01T12:00:01Z"), now, 24)).toBe(true);
    expect(isWithinSessionWindow(new Date("2026-01-01T11:59:59Z"), now, 24)).toBe(false);
  });
  it("is closed when the customer never replied", () => {
    expect(isWithinSessionWindow(null, now, 24)).toBe(false);
  });
});

describe("template parameters", () => {
  it("counts distinct placeholders", () => {
    expect(requiredBodyParameters("Hi {{1}}, order {{2}} is ready {{1}}")).toBe(2);
    expect(requiredBodyParameters("No placeholders")).toBe(0);
  });
});

describe("failure scenario configuration", () => {
  it("accepts only supported webhook status codes", () => {
    expect(parseScenarioConfig("webhook_response", { statusCode: 500 })).toEqual({ statusCode: 500, body: "" });
    expect(() => parseScenarioConfig("webhook_response", { statusCode: 302 })).toThrow();
  });
  it("rejects unknown scenario kinds", () => {
    expect(() => parseScenarioConfig("nope", {})).toThrow();
  });
});
