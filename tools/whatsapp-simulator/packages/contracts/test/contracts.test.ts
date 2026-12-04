import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { parseOutboundMessage, webhookEnvelopeSchema, isValidTransition, signPayload, verifySignature, PROFILE_V21_0 } from "../src/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (folder: string) => {
  const dir = join(here, "..", "fixtures", folder);
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ name: f, json: JSON.parse(readFileSync(join(dir, f), "utf8")) as unknown }));
};

describe("outbound request fixtures (profile v21.0)", () => {
  for (const { name, json } of fixture("requests")) {
    it(`accepts ${name}`, () => {
      const result = parseOutboundMessage(json);
      expect(result.ok, JSON.stringify(result)).toBe(true);
    });
  }
  for (const { name, json } of fixture("invalid")) {
    it(`rejects ${name}`, () => {
      const result = parseOutboundMessage(json);
      expect(result.ok).toBe(false);
    });
  }
  it("reports unsupported types separately from validation errors", () => {
    const result = parseOutboundMessage(fixture("invalid").find((f) => f.name === "unsupported-type.json")!.json);
    expect(result).toMatchObject({ ok: false, kind: "unsupported_type", type: "sticker" });
  });
  it("enforces the button title limit from the profile", () => {
    const result = parseOutboundMessage(fixture("invalid").find((f) => f.name === "button-title-too-long.json")!.json);
    expect(result).toMatchObject({ ok: false, kind: "validation" });
  });
  it("pins a profile with the documented button limit", () => {
    expect(PROFILE_V21_0.limits.buttonsMax).toBe(3);
  });
});

describe("webhook fixtures", () => {
  for (const { name, json } of fixture("webhooks")) {
    it(`matches the envelope schema: ${name}`, () => {
      expect(webhookEnvelopeSchema.safeParse(json).success).toBe(true);
    });
  }
});

describe("status transitions", () => {
  it("allows the normal lifecycle", () => {
    expect(isValidTransition("accepted", "sent")).toBe(true);
    expect(isValidTransition("sent", "delivered")).toBe(true);
    expect(isValidTransition("delivered", "read")).toBe(true);
  });
  it("rejects regressions and transitions out of terminal states", () => {
    expect(isValidTransition("read", "delivered")).toBe(false);
    expect(isValidTransition("failed", "sent")).toBe(false);
    expect(isValidTransition("delivered", "sent")).toBe(false);
  });
});

describe("X-Hub-Signature-256", () => {
  const secret = "app-secret";
  const body = '{"object":"whatsapp_business_account","entry":[]}';
  it("produces sha256= plus HMAC-SHA256 of the raw body", () => {
    const expected = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
    expect(signPayload(secret, body)).toBe(expected);
  });
  it("verifies the exact raw bytes only", () => {
    const header = signPayload(secret, body);
    expect(verifySignature(secret, body, header)).toBe(true);
    expect(verifySignature(secret, JSON.stringify(JSON.parse(body), null, 2), header)).toBe(false);
    expect(verifySignature("other", body, header)).toBe(false);
    expect(verifySignature(secret, body, undefined)).toBe(false);
  });
});
