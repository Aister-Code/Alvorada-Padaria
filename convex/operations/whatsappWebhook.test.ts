import { createHmac } from "node:crypto";
import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";

const modules = {
  "../_generated/api.js": () => import("../_generated/api.js"),
  "../_generated/server.js": () => import("../_generated/server.js"),
  "../http.ts": () => import("../http"),
  "../ojc/whatsapp.ts": () => import("../ojc/whatsapp"),
};
const path = "/integrations/whatsapp";
const secret = "fake-app-secret";
const sender = "5569999990000";
const phone = "12345";
const event = (number = phone) => JSON.stringify({
  object: "whatsapp_business_account",
  entry: [{ changes: [{ field: "messages", value: {
    metadata: { phone_number_id: number },
    contacts: [{ wa_id: sender, profile: { name: "Cliente de teste" } }],
    messages: [{ from: sender, id: "wamid.test", timestamp: "1780000000", type: "text", text: { body: "Quero um misto quente" } }],
  } }] }],
});
const signature = (body: string) => "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

afterEach(() => vi.unstubAllEnvs());

describe("DEC-CATALOGO-615: webhook oficial", () => {
  it("verifica a inscrição, rejeita adulteração e grava uma vez apenas para o número ativo", async () => {
    const t = convexTest(schema, modules);
    const configuration = {
      ALVORADA_WHATSAPP_ENABLED: "true",
      META_WHATSAPP_PHONE_NUMBER_ID: phone,
      META_WHATSAPP_APP_SECRET: secret,
      META_WHATSAPP_VERIFY_TOKEN: "fake-verify-token",
      META_WHATSAPP_ACCESS_TOKEN: "fake-access-token",
      META_GRAPH_VERSION: "v23.0",
      META_WHATSAPP_RECEIVED_TEMPLATE: "pedido_recebido",
      META_WHATSAPP_READY_TEMPLATE: "pedido_pronto",
    };
    for (const [key, value] of Object.entries(configuration)) vi.stubEnv(key, value);
    const query = path + "?hub.mode=subscribe&hub.challenge=123";
    expect((await t.fetch(query + "&hub.verify_token=wrong")).status).toBe(403);
    expect(await (await t.fetch(query + "&hub.verify_token=fake-verify-token")).text()).toBe("123");
    const post = (body: string, signed = signature(body)) => t.fetch(path, {
      method: "POST", body, headers: { "x-hub-signature-256": signed },
    });
    const read = () => t.run(async (ctx) => ({
      messages: await ctx.db.query("mensagensWhatsApp").collect(),
      conversations: await ctx.db.query("conversasWhatsApp").collect(),
    }));
    expect((await post(event(), signature("tampered"))).status).toBe(401);
    expect((await post(event())).status).toBe(200);
    expect((await read()).messages).toHaveLength(0);
    const customer = await t.run(async (ctx) => {
      const operatorId = await ctx.db.insert("operators", {
        operatorId: "wa-test", name: "Gerente teste", role: "gerente",
        units: ["matriz"], pinHash: "fixture", active: true,
      });
      await ctx.db.insert("receivingSetup", {
        unit: "matriz", version: 1, channels: [], whatsappFlow: "odoo",
        services: [{
          service: "whatsapp", state: "active", evidence: "validado em teste",
          fact: { at: Date.now(), actor: { operatorId, name: "Gerente teste", role: "gerente" } },
        }],
      });
      return ctx.db.insert("clientes", {
        unit: "matriz", nome: "Cliente local", telefone: "69999990000",
        telefoneNormalizado: "69999990000", statusEntidade: "ativo",
      });
    });
    expect((await post(event("8765"))).status).toBe(200);
    expect((await read()).messages).toHaveLength(0);
    expect((await post(event())).status).toBe(200);
    expect((await post(event())).status).toBe(200);
    const { messages, conversations } = await read();
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ unit: "matriz", texto: "Quero um misto quente", direcao: "entrada" });
    expect(conversations).toHaveLength(1);
    expect(conversations[0]).toMatchObject({ unit: "matriz", clienteId: customer, naoLidas: 1, whatsappChatId: sender, whatsappProvider: "meta" });
    const credential = "c".repeat(64);
    await t.run(async (ctx) => {
      const operator = await ctx.db.query("operators").first();
      await ctx.db.insert("operatorSessions", {
        operatorRef: operator!._id, credentialHash: await sessionDigest(credential),
        baseRole: "gerente", units: ["matriz"], authVersion: 0,
        createdAt: Date.now(), expiresAt: Date.now() + 60_000,
      });
    });
    const scope = { credential, unit: "matriz", paginationOpts: { cursor: null, numItems: 20 } };
    const inbox = await t.query(api.ojc.whatsapp.metaInbox, scope);
    expect(inbox.page).toHaveLength(1);
    const thread = await t.query(api.ojc.whatsapp.metaMessages, { ...scope, conversaId: inbox.page[0]._id });
    expect(thread.page).toMatchObject([{ texto: "Quero um misto quente" }]);
    await expect(t.query(api.ojc.whatsapp.metaInbox, { ...scope, unit: "filial" })).rejects.toThrow("client_forbidden");

    const unreadScope = { credential, unit: "matriz" };
    const original = conversations[0];
    await t.run(async (ctx) => {
      const { _id, _creationTime, ...row } = original;
      await ctx.db.insert("conversasWhatsApp", { ...row, whatsappChatId: "legacy", whatsappProvider: undefined, naoLidas: 9 });
      await ctx.db.insert("conversasWhatsApp", { ...row, whatsappChatId: "closed", status: "encerrada", naoLidas: 9 });
      await ctx.db.insert("conversasWhatsApp", { ...row, whatsappChatId: "other-unit", unit: "filial", naoLidas: 9 });
    });
    expect(await t.query(api.ojc.whatsapp.metaUnread, unreadScope)).toBe(1);
    await expect(t.query(api.ojc.whatsapp.metaUnread, { ...unreadScope, unit: "filial" })).rejects.toThrow("client_forbidden");
    await t.run((ctx) => ctx.db.patch(original._id, { naoLidas: 105 }));
    expect(await t.query(api.ojc.whatsapp.metaUnread, unreadScope)).toBe(100);
    await t.mutation(api.ojc.whatsapp.marcarConversaLida, { ...unreadScope, conversaId: original._id });
    expect(await t.query(api.ojc.whatsapp.metaUnread, unreadScope)).toBe(0);
  });
});
