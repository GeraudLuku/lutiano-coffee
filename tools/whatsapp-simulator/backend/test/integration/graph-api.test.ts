import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestEnv, adminAgent, fixture, graphSend, customer, drainJobs, resetAsyncState, type TestEnv, type Fixture } from "./helpers.js";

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

const textBody = (to = "15551234567") => ({ messaging_product: "whatsapp", to, type: "text", text: { body: "Hello" } });

describe("Graph API: authentication and routing", () => {
  it("rejects a missing or unknown access token with Meta's 190 error", async () => {
    const res = await graphSend(env.app, f, textBody(), "SIMEAAunknown");
    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({ code: 190, type: "OAuthException" });
  });

  it("rejects a phone number that belongs to another project", async () => {
    const other = await fixture(agent, null, "Other Shop");
    const res = await request(env.app)
      .post(`/v21.0/${other.phoneNumberId}/messages`)
      .set("Authorization", `Bearer ${f.accessToken}`)
      .send(textBody());
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe(100);
  });

  it("rejects unsupported API versions", async () => {
    const res = await request(env.app)
      .post(`/v19.0/${f.phoneNumberId}/messages`)
      .set("Authorization", `Bearer ${f.accessToken}`)
      .send(textBody());
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/version/i);
  });

  it("refuses requests for a disabled project with a 403", async () => {
    const disabled = await fixture(agent, null, "Disabled Shop");
    await agent.patch(`/api/projects/${disabled.projectId}`).send({ status: "disabled" }).expect(200);
    const res = await graphSend(env.app, disabled, textBody());
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe(10);
  });

  it("returns a structured error for invalid JSON bodies", async () => {
    const res = await request(env.app)
      .post(`/v21.0/${f.phoneNumberId}/messages`)
      .set("Authorization", `Bearer ${f.accessToken}`)
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe(100);
  });
});

describe("Graph API: message validation and session window", () => {
  it("refuses free-form messages before the customer has replied (131047)", async () => {
    const res = await graphSend(env.app, f, textBody());
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe(131047);
  });

  it("rejects unsupported message types with 131051", async () => {
    const res = await graphSend(env.app, f, { messaging_product: "whatsapp", to: "15551234567", type: "sticker", sticker: { id: "x" } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe(131051);
  });

  it("rejects invalid interactive payloads with a validation error", async () => {
    const res = await graphSend(env.app, f, {
      messaging_product: "whatsapp", to: "15551234567", type: "interactive",
      interactive: { type: "button", body: { text: "x" }, action: { buttons: [{ type: "reply", reply: { id: "a", title: "A title that is far too long" } }] } },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe(100);
  });

  it("does not return HTTP 200 for a missing recipient", async () => {
    const res = await graphSend(env.app, f, { messaging_product: "whatsapp", type: "text", text: { body: "x" } });
    expect(res.status).toBe(400);
  });
});

describe("Graph API: accepted messages", () => {
  it("accepts a text reply after a customer message, returns Meta's response shape and delivers the status lifecycle", async () => {
    await customer(agent, f.conversationId, { type: "text", body: "Hi" }).expect(201);
    const res = await graphSend(env.app, f, textBody());
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      messaging_product: "whatsapp",
      contacts: [{ input: "15551234567", wa_id: "15551234567" }],
      messages: [{ id: expect.stringMatching(/^wamid\.SIM/) }],
    });
    await drainJobs(env.ctx);
    const msgs = (await agent.get(`/api/conversations/${f.conversationId}/messages`)).body.items;
    const out = msgs.find((m: any) => m.wamid === res.body.messages[0].id);
    expect(out.status).toBe("delivered");
    expect(out.payload.text.body).toBe("Hello");
  });

  it("accepts interactive buttons and lists once the window is open", async () => {
    const button = await graphSend(env.app, f, {
      messaging_product: "whatsapp", to: "15551234567", type: "interactive",
      interactive: { type: "button", body: { text: "Confirm?" }, action: { buttons: [{ type: "reply", reply: { id: "yes", title: "Yes" } }] } },
    });
    expect(button.status).toBe(200);
    const list = await graphSend(env.app, f, {
      messaging_product: "whatsapp", to: "15551234567", type: "interactive",
      interactive: { type: "list", body: { text: "Pick" }, action: { button: "Menu", sections: [{ rows: [{ id: "r1", title: "Row 1" }] }] } },
    });
    expect(list.status).toBe(200);
  });

  it("rejects list payloads with more than 10 rows across sections", async () => {
    const rows = Array.from({ length: 11 }, (_, i) => ({ id: `r${i}`, title: `Row ${i}` }));
    const res = await graphSend(env.app, f, {
      messaging_product: "whatsapp", to: "15551234567", type: "interactive",
      interactive: { type: "list", body: { text: "Pick" }, action: { button: "Menu", sections: [{ rows }] } },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/10 rows/);
  });

  it("records every request and response in the API inspector without leaking the token", async () => {
    const logs = (await agent.get(`/api/projects/${f.projectId}/api-logs?pageSize=200`)).body;
    expect(logs.total).toBeGreaterThan(5);
    const first = (await agent.get(`/api/api-logs/${logs.items[0].id}`)).body.log;
    expect(JSON.stringify(first)).not.toContain(f.accessToken);
    expect(first.requestHeaders.authorization).toMatch(/^Bearer \*\*\*\*/);
  });
});

describe("Graph API: media", () => {
  it("uploads, describes and downloads media through the Graph endpoints", async () => {
    const png = Buffer.from("89504e470d0a1a0a", "hex");
    const up = await request(env.app)
      .post(`/v21.0/${f.phoneNumberId}/media`)
      .set("Authorization", `Bearer ${f.accessToken}`)
      .field("messaging_product", "whatsapp")
      .field("type", "image/png")
      .attach("file", png, { filename: "menu.png", contentType: "image/png" });
    expect(up.status).toBe(200);
    const id = up.body.id as string;

    const meta = await request(env.app).get(`/v21.0/${id}`).set("Authorization", `Bearer ${f.accessToken}`);
    expect(meta.body).toMatchObject({ id, mime_type: "image/png", file_size: png.length });

    const dl = await request(env.app).get(`/v21.0/${id}/download`).set("Authorization", `Bearer ${f.accessToken}`).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    expect(Buffer.from(dl.body).equals(png)).toBe(true);

    const send = await graphSend(env.app, f, { messaging_product: "whatsapp", to: "15551234567", type: "image", image: { id, caption: "Menu" } });
    expect(send.status).toBe(200);
  });

  it("rejects unknown media IDs and unsupported MIME types", async () => {
    const send = await graphSend(env.app, f, { messaging_product: "whatsapp", to: "15551234567", type: "image", image: { id: "999" } });
    expect(send.status).toBe(400);
    expect(send.body.error.code).toBe(131053);

    const bad = await request(env.app)
      .post(`/v21.0/${f.phoneNumberId}/media`)
      .set("Authorization", `Bearer ${f.accessToken}`)
      .field("type", "application/pdf")
      .attach("file", Buffer.from("%PDF"), { filename: "x.pdf", contentType: "application/pdf" });
    expect(bad.status).toBe(400);
  });
});

describe("Graph API: templates", () => {
  beforeAll(async () => {
    await agent.post(`/api/projects/${f.projectId}/templates`).send({
      name: "order_update", language: "en_US", category: "UTILITY", status: "approved",
      components: [{ type: "BODY", text: "Order {{1}} is ready" }],
    }).expect(201);
    await agent.post(`/api/projects/${f.projectId}/templates`).send({
      name: "promo", language: "en_US", category: "MARKETING", status: "pending",
      components: [{ type: "BODY", text: "Sale!" }],
    }).expect(201);
  });

  it("sends an approved template with matching parameters, even outside the window", async () => {
    const res = await graphSend(env.app, f, {
      messaging_product: "whatsapp", to: "15551234567", type: "template",
      template: { name: "order_update", language: { code: "en_US" }, components: [{ type: "body", parameters: [{ type: "text", text: "A1" }] }] },
    });
    expect(res.status).toBe(200);
  });

  it("refuses unknown templates (132001) and templates that are not approved (132015)", async () => {
    const unknown = await graphSend(env.app, f, { messaging_product: "whatsapp", to: "15551234567", type: "template", template: { name: "nope", language: { code: "en_US" } } });
    expect(unknown.body.error.code).toBe(132001);
    const pending = await graphSend(env.app, f, { messaging_product: "whatsapp", to: "15551234567", type: "template", template: { name: "promo", language: { code: "en_US" } } });
    expect(pending.body.error.code).toBe(132015);
  });

  it("checks the number of template parameters", async () => {
    const res = await graphSend(env.app, f, { messaging_product: "whatsapp", to: "15551234567", type: "template", template: { name: "order_update", language: { code: "en_US" } } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe(100);
  });
});
