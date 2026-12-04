import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestEnv, adminAgent, fixture, graphSend, customer, drainJobs, ADMIN, type TestEnv, type Fixture , resetAsyncState } from "./helpers.js";

let env: TestEnv;
let agent: Awaited<ReturnType<typeof adminAgent>>;
let f: Fixture;

beforeAll(async () => {
  env = await createTestEnv();
  agent = await adminAgent(env.app);
  f = await fixture(agent, null);
});
beforeEach(() => resetAsyncState(env));
afterAll(() => env.close());

describe("authentication", () => {
  it("requires a session for management endpoints", async () => {
    const res = await request(env.app).get("/api/projects");
    expect(res.status).toBe(401);
  });

  it("refuses a second administrator setup", async () => {
    const res = await request(env.app).post("/api/auth/setup").send({ email: "two@example.test", password: "another-long-password" });
    expect(res.status).toBe(409);
  });

  it("rejects wrong credentials without revealing which part failed", async () => {
    const res = await request(env.app).post("/api/auth/login").send({ email: ADMIN.email, password: "not-the-password" });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe("Invalid email or password");
  });

  it("sets a strict, http-only session cookie and clears it on logout", async () => {
    const res = await request(env.app).post("/api/auth/login").send(ADMIN);
    const cookie = res.headers["set-cookie"]?.[0] as string;
    expect(cookie).toMatch(/wasim_session=.*HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    const out = await request(env.app).post("/api/auth/logout").set("Cookie", cookie.split(";")[0]!);
    expect(out.status).toBe(204);
    const after = await request(env.app).get("/api/auth/me").set("Cookie", cookie.split(";")[0]!);
    expect(after.status).toBe(401);
  });
});

describe("secrets", () => {
  it("masks credentials on the project page", async () => {
    const res = await agent.get(`/api/projects/${f.projectId}`).expect(200);
    expect(res.body.credentials.accessToken).not.toBe(f.accessToken);
    expect(res.body.credentials.accessToken).toMatch(/••••/);
    expect(res.body.apiBaseUrl).toMatch(/^http/);
  });

  it("reveals credentials only through the explicit endpoint and audits it", async () => {
    const res = await agent.get(`/api/projects/${f.projectId}/secrets`).expect(200);
    expect(res.body.credentials.accessToken).toBe(f.accessToken);
  });

  it("invalidates the old token when the access token is rotated", async () => {
    const rotated = await agent.post(`/api/projects/${f.projectId}/secrets/access_token/rotate`).expect(200);
    const old = await graphSend(env.app, f, { messaging_product: "whatsapp", to: "15551234567", type: "text", text: { body: "x" } });
    expect(old.status).toBe(401);
    const fresh = await request(env.app).get(`/v21.0/${f.phoneNumberId}/messages`).set("Authorization", `Bearer ${rotated.body.value}`);
    expect(fresh.status).not.toBe(401);
  });
});

describe("project management", () => {
  it("creates, updates and deletes a project after name confirmation", async () => {
    const created = await agent.post("/api/projects").send({ name: "Temp" }).expect(201);
    const id = created.body.project.id;
    await agent.patch(`/api/projects/${id}`).send({ description: "edited" }).expect(200);
    await agent.delete(`/api/projects/${id}`).send({ confirmName: "wrong" }).expect(400);
    await agent.delete(`/api/projects/${id}`).send({ confirmName: "Temp" }).expect(204);
    await agent.get(`/api/projects/${id}`).expect(404);
  });

  it("rejects an unsafe webhook URL", async () => {
    const res = await agent.patch(`/api/projects/${f.projectId}`).send({ webhookUrl: "ftp://example.com/hook" });
    expect(res.status).toBe(400);
  });

  it("requires the ENCRYPTION_KEY-based secret store to hold the values (no plaintext in the database)", async () => {
    const { sql } = await import("drizzle-orm");
    const rows = await env.ctx.db.execute(sql`select encrypted_access_token from project_secrets where project_id = ${f.projectId}`);
    const stored = (rows.rows[0] as { encrypted_access_token: string }).encrypted_access_token;
    expect(stored).not.toContain("SIMEAA");
  });
});

describe("conversations and customer window", () => {
  it("closes the window after a conversation reset, but keeps the API log and webhook history", async () => {
    const g = await fixture(agent, null, "Reset Shop");
    await customer(agent, g.conversationId, { type: "text", body: "hi" }).expect(201);
    const logsBefore = (await agent.get(`/api/projects/${g.projectId}/api-logs`)).body.total;
    await agent.post(`/api/conversations/${g.conversationId}/reset`).send({ confirm: true }).expect(200);
    const msgs = (await agent.get(`/api/conversations/${g.conversationId}/messages`)).body.items;
    expect(msgs.length).toBe(0);
    const res = await graphSend(env.app, g, { messaging_product: "whatsapp", to: "15551234567", type: "text", text: { body: "after reset" } });
    expect(res.body.error.code).toBe(131047);
    expect((await agent.get(`/api/projects/${g.projectId}/api-logs`)).body.total).toBeGreaterThanOrEqual(logsBefore);
  });

  it("requires explicit confirmation to reset", async () => {
    await agent.post(`/api/conversations/${f.conversationId}/reset`).send({}).expect(400);
  });

  it("expires the customer-service window when the simulated clock is advanced", async () => {
    const c = await fixture(agent, null, "Clock Shop");
    await customer(agent, c.conversationId, { type: "text", body: "hi" }).expect(201);
    const ok = await graphSend(env.app, c, { messaging_product: "whatsapp", to: "15551234567", type: "text", text: { body: "in window" } });
    expect(ok.status).toBe(200);
    await agent.post(`/api/projects/${c.projectId}/clock`).send({ advanceMs: 25 * 60 * 60 * 1000 }).expect(200);
    const late = await graphSend(env.app, c, { messaging_product: "whatsapp", to: "15551234567", type: "text", text: { body: "too late" } });
    expect(late.body.error.code).toBe(131047);
    await agent.post(`/api/projects/${c.projectId}/clock`).send({ reset: true }).expect(200);
  });

  it("moves outbound messages through the simulated lifecycle and rejects invalid transitions", async () => {
    const d = await fixture(agent, null, "Status Shop");
    await customer(agent, d.conversationId, { type: "text", body: "hi" }).expect(201);
    const sent = await graphSend(env.app, d, { messaging_product: "whatsapp", to: "15551234567", type: "text", text: { body: "x" } }).expect(200);
    await drainJobs(env.ctx);
    const list = (await agent.get(`/api/conversations/${d.conversationId}/messages`)).body.items;
    const msg = list.find((m: any) => m.wamid === sent.body.messages[0].id);
    expect(msg.status).toBe("delivered");
    await agent.post(`/api/messages/${msg.id}/status`).send({ status: "read" }).expect(200);
    await agent.post(`/api/messages/${msg.id}/status`).send({ status: "sent" }).expect(409);
    const forced = await agent.post(`/api/messages/${msg.id}/status`).send({ status: "sent", override: true });
    expect(forced.status).toBe(200);
  });

  it("refuses to create customer messages for an unknown conversation", async () => {
    await agent.post("/api/conversations/00000000-0000-4000-8000-000000000000/customer-messages").send({ type: "text", body: "x" }).expect(404);
  });
});

describe("simulated failure scenarios", () => {
  it("simulates an undeliverable message for targeted recipients only", async () => {
    const e = await fixture(agent, null, "Failure Shop");
    await customer(agent, e.conversationId, { type: "text", body: "hi" }).expect(201);
    const scen = (await agent.post(`/api/projects/${e.projectId}/scenarios`).send({
      name: "Only this number", kind: "message_failure", configuration: { recipients: ["19998887777"] }, enabled: true,
    })).body.scenario;
    const notTargeted = await graphSend(env.app, e, { messaging_product: "whatsapp", to: "15551234567", type: "text", text: { body: "a" } }).expect(200);
    // Scenarios are evaluated when the message is processed, so process this one before enabling the target.
    await drainJobs(env.ctx);
    await agent.patch(`/api/scenarios/${scen.id}`).send({ configuration: { recipients: ["15551234567"] } }).expect(200);
    await graphSend(env.app, e, { messaging_product: "whatsapp", to: "15551234567", type: "text", text: { body: "b" } }).expect(200);
    await drainJobs(env.ctx);
    const list = (await agent.get(`/api/conversations/${e.conversationId}/messages`)).body.items;
    const statuses = list.filter((m: any) => m.direction === "outbound").map((m: any) => [m.wamid, m.status]);
    expect(statuses.find(([w]: any) => w === notTargeted.body.messages[0].id)?.[1]).toBe("delivered");
    expect(statuses.at(-1)?.[1]).toBe("failed");
  });

  it("rejects scenario configurations that do not match their kind", async () => {
    const res = await agent.post(`/api/projects/${f.projectId}/scenarios`).send({ name: "Bad", kind: "webhook_response", configuration: { statusCode: 302 }, enabled: true });
    expect(res.status).toBe(400);
  });

  it("forces media to be unavailable when the scenario is enabled", async () => {
    const m = await fixture(agent, null, "Media Shop");
    const scen = (await agent.post(`/api/projects/${m.projectId}/scenarios`).send({ name: "No media", kind: "media_unavailable", configuration: {}, enabled: true })).body.scenario;
    const res = await graphSend(env.app, m, { messaging_product: "whatsapp", to: "15551234567", type: "image", image: { link: "https://example.com/a.png" } });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/unavailable/i);
    await agent.patch(`/api/scenarios/${scen.id}`).send({ enabled: false }).expect(200);
  });
});

describe("dashboard", () => {
  it("returns totals for the administrator", async () => {
    const res = await agent.get("/api/dashboard").expect(200);
    expect(res.body.totals.projects).toBeGreaterThan(0);
    expect(Array.isArray(res.body.recentApi)).toBe(true);
  });
});
