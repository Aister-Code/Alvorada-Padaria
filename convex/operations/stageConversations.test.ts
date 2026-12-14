import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type * as StageApi from "./stageConversations";
type Api = ApiFromModules<{ stage: typeof StageApi }>["stage"];
const page = makeFunctionReference<
  "query",
  Api["page"]["_args"],
  Api["page"]["_returnType"]
>("operations/stageConversations:page");
const available = makeFunctionReference<
  "query",
  Api["available"]["_args"],
  Api["available"]["_returnType"]
>("operations/stageConversations:available");
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./operations/stageConversations.ts": () => import("./stageConversations"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
  "./catalog/operationalOverview.ts": () =>
    import("../catalog/operationalOverview"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./venda/presencial.ts": () => import("../venda/presencial"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  const data = await t.run(async (ctx) => {
    const operators = [];
    for (let i = 1; i <= 2; i++) {
      const role = i === 1 ? "gerente" : "atendente";
      const id = await ctx.db.insert("operators", {
        operatorId: `S338-${i}`,
        name: `Pessoa ${i}`,
        role,
        units: ["matriz"],
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(nonce(i)),
        baseRole: role,
        units: ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 600000,
      });
      await ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: id,
        stations: [],
        functions: [],
        whatsappAttendance: false,
        shareCatalog: true,
        version: 1,
        updatedBy: id,
        updatedAt: Date.now(),
      });
      operators.push(id);
    }
    const contexts = [];
    for (let i = 1; i <= 2; i++)
      contexts.push(
        await ctx.db.insert("catalogCustomerContexts", {
          credentialHash: await sessionDigest(nonce(100 + i)),
          unit: "matriz",
          version: 1,
          contact: { name: `Ana ${i}`, phone: "69999999999" },
          addresses: [],
          selectedAddressId: null,
          ruralCustomer: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }),
      );
    return { contexts, operators };
  });
  const add = (index = 0, time = Date.now()) =>
    t.run(async (ctx) => {
      const unit = "matriz" as const,
        contextId = data.contexts[index],
        contact = (await ctx.db.get(contextId))!.contact;
      const bag = {
        contractVersion: "catalog-checkout-bag-v2" as const,
        unit,
        contextVersion: 1,
        items: [],
        issues: [],
        subtotalCents: 0,
        conditionsHash: "fixture",
        priceChanged: false,
      };
      const delivery = {
        unit,
        contextVersion: 1,
        ratesVersion: 1,
        fulfillment: "pickup" as const,
        destination: null,
        rule: "pickup" as const,
        ruleSource: "pickup" as const,
        amountCents: 0,
      };
      const bagQuoteId = await ctx.db.insert("catalogBagQuotes", {
        ...bag,
        contextId,
        inputs: [],
        requestId: nonce(800),
        fingerprint: "fixture",
        issuedAt: time,
      });
      const deliveryQuoteId = await ctx.db.insert("catalogDeliveryQuotes", {
        ...delivery,
        contextId,
        requestId: nonce(801),
        fingerprint: "fixture",
        issuedAt: time,
      });
      return ctx.db.insert("catalogOrderRequests", {
        contractVersion: "catalog-order-request-v1",
        unit,
        version: 1,
        contextVersion: 1,
        status: "aguardando_atendente",
        contact,
        contextId,
        bagQuoteId,
        deliveryQuoteId,
        fingerprint: "fixture",
        bag: { ...bag, quoteId: bagQuoteId, issuedAt: time, confirmedAt: time },
        delivery: {
          ...delivery,
          quoteId: deliveryQuoteId,
          issuedAt: time,
          confirmedAt: time,
        },
        subtotalCents: 0,
        deliveryCents: 0,
        totalCents: 0,
        payment: {
          method: "credit",
          cashChange: null,
          cashTenderCents: null,
          collectionAt: "counter",
          changeCents: null,
        },
        origin: "catalog",
        submittedAt: time,
      });
    });
  const scope = { credential: nonce(1), unit: "matriz" },
    options = { numItems: 20, cursor: null };
  return { t, data, add, scope, options };
}
describe("DEC-338 diretório nativo da etapa", { timeout: 30000 }, () => {
  it("DEC362 percorre as duas origens da jornada sem criar conversas e preserva acesso", async () => {
    const f = await fixture();
    for (const view of ["ready", "delivery", "completed"] as const) {
      const result = await f.t.query(page, {
        ...f.scope,
        selection: { kind: "journey", view },
        paginationOpts: f.options,
      });
      expect(result.page).toEqual([]);
      expect(result.isDone).toBe(true);
    }
    expect(
      (
        await f.t.query(page, {
          ...f.scope,
          unit: "filial",
          selection: { kind: "journey", view: "delivery" },
          paginationOpts: f.options,
        })
      ).page,
    ).toEqual([]);
    expect(
      await f.t.run((ctx) => ctx.db.query("erpChatThreads").collect()),
    ).toEqual([]);
  });
  it("usa identidade de contexto, retorna somente nomes e destino e consulta sem criar chats", async () => {
    const f = await fixture(),
      first = await f.add(),
      second = await f.add(1);
    const result = await f.t.query(page, {
      ...f.scope,
      selection: { kind: "catalog", view: "received" },
      paginationOpts: f.options,
    });
    expect(result.page).toHaveLength(2);
    expect(result.page.map((row) => row.recipientKey).sort()).toEqual(
      f.data.contexts.map(String).sort(),
    );
    expect(result.page.map((row) => row.target)).toEqual(
      expect.arrayContaining([
        { kind: "order", order: { kind: "catalog", requestId: first } },
        { kind: "order", order: { kind: "catalog", requestId: second } },
      ]),
    );
    expect(
      result.page.every((row) => row.threadId === null && row.status === null),
    ).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(
      /phone|credential|pinHash|receipt|items|address|payment|total/,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("erpChatThreads").collect()),
    ).toEqual([]);
  });
  it("permissão digital é necessária e WhatsApp externo/configuração de telefone não interfere", async () => {
    const f = await fixture();
    expect(await f.t.query(available, f.scope)).toBe(true);
    expect(
      await f.t.query(available, { ...f.scope, credential: nonce(2) }),
    ).toBe(false);
    expect(
      await f.t.query(available, { ...f.scope, credential: "inválida" }),
    ).toBe(false);
    expect(await f.t.query(available, { ...f.scope, unit: "filial" })).toBe(
      false,
    );
    await f.t.run((ctx) =>
      ctx.db.patch(f.data.operators[0], { active: false }),
    );
    expect(await f.t.query(available, f.scope)).toBe(false);
  });
  it("paginação conserva clientes depois de vinte e não mistura etapas", async () => {
    const f = await fixture();
    for (let i = 0; i < 25; i++) await f.add(i % 2, Date.now() + i);
    const first = await f.t.query(page, {
      ...f.scope,
      selection: { kind: "catalog", view: "received" },
      paginationOpts: f.options,
    });
    expect(first.page).toHaveLength(20);
    expect(first.isDone).toBe(false);
    const second = await f.t.query(page, {
      ...f.scope,
      selection: { kind: "catalog", view: "received" },
      paginationOpts: { numItems: 20, cursor: first.continueCursor },
    });
    expect(second.page).toHaveLength(5);
    expect(
      new Set([...first.page, ...second.page].map((row) => row.protocol)).size,
    ).toBe(25);
    expect(
      (
        await f.t.query(page, {
          ...f.scope,
          selection: { kind: "catalog", view: "accepted" },
          paginationOpts: f.options,
        })
      ).page,
    ).toEqual([]);
    await expect(
      f.t.query(page, {
        ...f.scope,
        selection: { kind: "catalog", view: "accepted" },
        paginationOpts: { numItems: 20, cursor: first.continueCursor },
      }),
    ).rejects.toThrow();
  });
  it("pedido presencial com telefone sem contexto público comprovado não inventa conversa", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: "338001",
        canalOrigem: "balcao",
        modalidadeAtendimento: "retirada",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: f.data.operators[0],
        operadorAberturaNomeSnapshot: "Pessoa 1",
        clienteNomeSnapshot: "Ana 1",
        clienteTelefoneSnapshot: "69999999999",
        totalBruto: 20,
        totalLiquido: 20,
        dataAbertura: new Date().toISOString(),
      }),
    );
    expect(
      (
        await f.t.query(page, {
          ...f.scope,
          selection: { kind: "presencial", view: "open", section: "balcao" },
          paginationOpts: f.options,
        })
      ).page,
    ).toEqual([]);
  });
});
