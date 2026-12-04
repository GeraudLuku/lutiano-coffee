import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestEnv, adminAgent, fixture, graphSend, customer, drainJobs, resetAsyncState, startReceiver, expectedSignature, type TestEnv, type Fixture, type Receiver } from "./helpers.js";
import { webhookEnvelopeSchema } from "@wa-sim/contracts";

let env: TestEnv;
let agent: Awaited<ReturnType<typeof adminAgent>>;
let f: Fixture;
let receiver: Receiver;

beforeAll(async () => {
  env = await createTestEnv();
  agent = await adminAgent(env.app);
  receiver = await startReceiver("verify-token-123");
  f = await fixture(agent, receiver.url);
  // The receiver verifies with the project's verify token.
  receiver.verifyToken = (await agent.get(`/api/projects/${f.projectId}/secrets`)).body.credentials.verifyToken;
});
afterAll(async () => {
  await receiver.close();
  await env.close();
});
beforeEach(async () => {
  await resetAsyncState(env);
  receiver.received.length = 0;
  receiver.status = null;
});

describe("webhook verification handshake", () => {
  it("passes when the receiver echoes the challenge for the right verify token", async () => {
    const res = await agent.post(`/api/projects/${f.projectId}/test-webhook`).expect(200);
    expect(res.body.ok).toBe(true);
    const project = (await agent.get(`/api/projects/${f.projectId}`)).body.project;
    expect(project.webhookVerifiedAt).not.toBeNull();
  });

  it("fails with the HTTP status recorded when the verify token is wrong", async () => {
    const saved = receiver.verifyToken;
    receiver.verifyToken = "wrong";
    const res = await agent.post(`/api/projects/${f.projectId}/test-webhook`);
    receiver.verifyToken = saved;
    expect(res.status).toBe(422);
    expect(res.body.status).toBe(403);
  });

  it("never stores the verify token in the event history", async () => {
    const events = (await agent.get(`/api/projects/${f.projectId}/webhook-events?type=verification`)).body.items;
    expect(events.length).toBeGreaterThan(0);
    const detail = (await agent.get(`/api/webhook-events/${events[0].id}`)).body;
    expect(JSON.stringify(detail)).not.toContain(receiver.verifyToken);
  });
});

describe("inbound webhooks", () => {
  it("delivers a text message signed with X-Hub-Signature-256 over the exact body", async () => {
    await customer(agent, f.conversationId, { type: "text", body: "Hello there" }).expect(201);
    await drainJobs(env.ctx);
    const hit = receiver.received.at(-1)!;
    const sig = hit.headers["x-hub-signature-256"] as string;
    expect(sig).toBe(expectedSignature(f.appSecret, hit.raw));
    expect(hit.headers["x-simulator-event-id"]).toBeTruthy();
    expect(() => webhookEnvelopeSchema.parse(hit.body)).not.toThrow();
    const msg = hit.body.entry[0].changes[0].value.messages[0];
    expect(msg).toMatchObject({ type: "text", text: { body: "Hello there" } });
    expect(hit.body.entry[0].changes[0].value.contacts[0].wa_id).toBe("15551234567");
  });

  it("delivers button replies with the context pointing at the original business message", async () => {
    const sent = await graphSend(env.app, f, {
      messaging_product: "whatsapp", to: "15551234567", type: "interactive",
      interactive: { type: "button", body: { text: "Confirm?" }, action: { buttons: [{ type: "reply", reply: { id: "confirm", title: "Confirm" } }, { type: "reply", reply: { id: "cancel", title: "Cancel" } }] } },
    }).expect(200);
    await drainJobs(env.ctx);
    const before = receiver.received.length;
    const pick = await customer(agent, f.conversationId, { type: "button_reply", replyToWamid: sent.body.messages[0].id, buttonId: "confirm" });
    expect(pick.status).toBe(201);
    await drainJobs(env.ctx);
    expect(receiver.received.length).toBe(before + 1);
    const msg = receiver.received.at(-1)!.body.entry[0].changes[0].value.messages[0];
    expect(msg.context.id).toBe(sent.body.messages[0].id);
    expect(msg.interactive).toEqual({ type: "button_reply", button_reply: { id: "confirm", title: "Confirm" } });
  });

  it("delivers list replies with the selected row id and title", async () => {
    const sent = await graphSend(env.app, f, {
      messaging_product: "whatsapp", to: "15551234567", type: "interactive",
      interactive: { type: "list", body: { text: "Pick" }, action: { button: "Menu", sections: [{ title: "Hot", rows: [{ id: "latte", title: "Latte", description: "Espresso" }] }] } },
    }).expect(200);
    await customer(agent, f.conversationId, { type: "list_reply", replyToWamid: sent.body.messages[0].id, rowId: "latte" }).expect(201);
    await drainJobs(env.ctx);
    const inbound = receiver.received.filter((r) => r.body.entry[0].changes[0].value.messages).at(-1)!;
    const msg = inbound.body.entry[0].changes[0].value.messages[0];
    expect(msg.interactive).toEqual({ type: "list_reply", list_reply: { id: "latte", title: "Latte", description: "Espresso" } });
  });

  it("rejects a button reply whose button id is not on the referenced message", async () => {
    const sent = await graphSend(env.app, f, {
      messaging_product: "whatsapp", to: "15551234567", type: "interactive",
      interactive: { type: "button", body: { text: "Q" }, action: { buttons: [{ type: "reply", reply: { id: "a", title: "A" } }] } },
    }).expect(200);
    const res = await customer(agent, f.conversationId, { type: "button_reply", replyToWamid: sent.body.messages[0].id, buttonId: "zzz" });
    expect(res.status).toBe(400);
  });
});

describe("delivery engine", () => {
  it("retries failed deliveries, records every attempt, and recovers on manual retry", async () => {
    const saved = env.ctx.config.webhookMaxRetries;
    env.ctx.config.webhookMaxRetries = 0;
    receiver.status = 500;
    const sent = await customer(agent, f.conversationId, { type: "text", body: "Will fail" }).expect(201);
    await drainJobs(env.ctx);
    const failed = { id: sent.body.eventId };
    const detail = (await agent.get(`/api/webhook-events/${failed.id}`)).body;
    expect(detail.deliveries[0]).toMatchObject({ attemptNumber: 1, responseStatus: 500 });

    env.ctx.config.webhookMaxRetries = saved;
    receiver.status = null;
    await agent.post(`/api/webhook-events/${failed.id}/retry`).expect(202);
    await drainJobs(env.ctx);
    const after = (await agent.get(`/api/webhook-events/${failed.id}`)).body;
    expect(after.event.status).toBe("delivered");
    expect(after.deliveries.map((d: any) => d.attemptNumber)).toEqual([1, 2]);
  });

  it("replays an event with identical bytes and without creating a new customer message", async () => {
    const before = (await agent.get(`/api/conversations/${f.conversationId}/messages`)).body.items.length;
    const events = (await agent.get(`/api/projects/${f.projectId}/webhook-events?type=messages`)).body.items;
    const original = events[0];
    const originalDetail = (await agent.get(`/api/webhook-events/${original.id}`)).body;
    const replay = (await agent.post(`/api/webhook-events/${original.id}/replay`).expect(201)).body.event;
    expect(replay.isReplay).toBe(true);
    expect(replay.originEventId).toBe(original.id);
    await drainJobs(env.ctx);
    const replayed = (await agent.get(`/api/webhook-events/${replay.id}`)).body;
    expect(replayed.bodyText).toBe(originalDetail.bodyText);
    const hit = receiver.received.at(-1)!;
    expect(hit.headers["x-hub-signature-256"]).toBe(expectedSignature(f.appSecret, hit.raw));
    const after = (await agent.get(`/api/conversations/${f.conversationId}/messages`)).body.items.length;
    expect(after).toBe(before);
  });

  it("delivers the same event again when a duplicate is requested", async () => {
    const events = (await agent.get(`/api/projects/${f.projectId}/webhook-events?type=messages`)).body.items;
    const target = events[0];
    const before = receiver.received.filter((r) => r.headers["x-simulator-event-id"] === target.id).length;
    await agent.post(`/api/webhook-events/${target.id}/duplicate`).send({}).expect(202);
    await drainJobs(env.ctx);
    const after = receiver.received.filter((r) => r.headers["x-simulator-event-id"] === target.id).length;
    expect(after).toBe(before + 1);
  });

  it("simulates a webhook HTTP failure through a scenario without calling the receiver", async () => {
    const scenario = (await agent.post(`/api/projects/${f.projectId}/scenarios`).send({
      name: "Receiver 401", kind: "webhook_response", configuration: { statusCode: 401 }, enabled: true,
    })).body.scenario;
    const callsBefore = receiver.received.length;
    await customer(agent, f.conversationId, { type: "text", body: "Simulated" }).expect(201);
    await drainJobs(env.ctx);
    expect(receiver.received.length).toBe(callsBefore);
    const events = (await agent.get(`/api/projects/${f.projectId}/webhook-events?type=messages&pageSize=1`)).body.items;
    const detail = (await agent.get(`/api/webhook-events/${events[0].id}`)).body;
    expect(detail.deliveries[0]).toMatchObject({ responseStatus: 401, simulated: true });
    await agent.patch(`/api/scenarios/${scenario.id}`).send({ enabled: false }).expect(200);
  });

});

describe("project scoping", () => {
  it("keeps list endpoints restricted to the requested project", async () => {
    const other = await fixture(agent, null, "Isolated Shop");
    const events = (await agent.get(`/api/projects/${other.projectId}/webhook-events`)).body.items;
    expect(events.every((e: any) => e.projectId === other.projectId)).toBe(true);
    const logs = (await agent.get(`/api/projects/${other.projectId}/api-logs`)).body.items;
    expect(logs.length).toBe(0);
    const contacts = (await agent.get(`/api/projects/${other.projectId}/contacts`)).body.items;
    expect(contacts.every((c: any) => c.waId !== undefined)).toBe(true);
    expect(contacts.length).toBe(1);
  });
});
