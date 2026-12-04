import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { decryptSecret, encryptSecret, hashPassword, verifyPassword } from "../../src/shared/crypto.js";
import { loadConfig } from "../../src/config/env.js";
import { messagesEnvelope, statusObject } from "../../src/modules/webhooks/payloads.js";
import { GraphApiError } from "../../src/shared/errors.js";

describe("secrets at rest", () => {
  const key = randomBytes(32);
  it("round-trips and does not expose plaintext", () => {
    const enc = encryptSecret("SIMEAAsecret", key);
    expect(enc).not.toContain("SIMEAAsecret");
    expect(decryptSecret(enc, key)).toBe("SIMEAAsecret");
  });
  it("fails authentication when tampered with or decrypted with another key", () => {
    const enc = encryptSecret("value", key);
    expect(() => decryptSecret(enc, randomBytes(32))).toThrow();
    const parts = enc.split(":");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decryptSecret(parts.join(":"), key)).toThrow();
  });
});

describe("passwords", () => {
  it("verifies the right password only", async () => {
    const hash = await hashPassword("a-long-password");
    expect(await verifyPassword("a-long-password", hash)).toBe(true);
    expect(await verifyPassword("wrong-password!", hash)).toBe(false);
  });
});

describe("configuration", () => {
  it("requires an encryption key in production", () => {
    expect(() => loadConfig({ DATABASE_URL: "postgres://x", NODE_ENV: "production" })).toThrow(/ENCRYPTION_KEY/);
  });
  it("rejects a key of the wrong length", () => {
    expect(() => loadConfig({ DATABASE_URL: "postgres://x", ENCRYPTION_KEY: Buffer.alloc(8).toString("base64") })).toThrow(/32-byte/);
  });
  it("defaults to the documented values", () => {
    const c = loadConfig({ DATABASE_URL: "postgres://x" });
    expect(c.webhookMaxRetries).toBe(5);
    expect(c.webhookTimeoutMs).toBe(10000);
    expect(c.webhookAllowHttp).toBe(false);
    expect(c.webhookAllowPrivateDestinations).toBe(false);
  });
});

describe("webhook payload builders", () => {
  it("builds a messages envelope in the documented structure", () => {
    const env = messagesEnvelope({
      wabaId: "WABA1",
      phone: { displayNumber: "15550001111", phoneNumberId: "PN1" },
      statuses: [statusObject({ wamid: "wamid.X", status: "failed", at: new Date(0), recipientWaId: "1555", errors: [{ code: 131026, title: "Message undeliverable" }] })],
    });
    expect(env.object).toBe("whatsapp_business_account");
    expect(env.entry[0]!.changes[0]!.field).toBe("messages");
    const status = (env.entry[0]!.changes[0]!.value as any).statuses[0];
    expect(status.status).toBe("failed");
    expect(status.errors[0].code).toBe(131026);
    expect(status.errors[0].error_data.details).toBeDefined();
  });
});

describe("Graph error shape", () => {
  it("returns Meta's error object with status from the catalogue", () => {
    const err = new GraphApiError("INVALID_TOKEN");
    expect(err.status).toBe(401);
    expect(err.body.error.code).toBe(190);
    expect(typeof err.body.error.fbtrace_id).toBe("string");
  });
});
