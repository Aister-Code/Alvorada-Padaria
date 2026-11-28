import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type * as Native from "./native";
import type { SharedChatScope } from "./nativeContracts";
type Api = ApiFromModules<{ native: typeof Native }>["native"];
const queryRef = <N extends keyof Api>(name: N) =>
  makeFunctionReference<"query", Api[N]["_args"], Api[N]["_returnType"]>(
    `chat/native:${name}`,
  );
const mutationRef = <N extends keyof Api>(name: N) =>
  makeFunctionReference<"mutation", Api[N]["_args"], Api[N]["_returnType"]>(
    `chat/native:${name}`,
  );
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./chat/native.ts": () => import("./native"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  const data = await t.run(async (ctx) => {
    const contexts = [];
    for (let i = 1; i <= 2; i++)
      contexts.push(
        await ctx.db.insert("catalogCustomerContexts", {
          credentialHash: await sessionDigest(nonce(i + 100)),
          unit: "matriz",
          version: 1,
          contact: { name: `Cliente ${i}`, phone: "69999999999" },
          addresses: [],
          selectedAddressId: null,
          ruralCustomer: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }),
      );
    const operators = [];
    for (let i = 1; i <= 6; i++) {
      const role =
        i === 1
          ? "gerente"
          : i >= 4 && i <= 5
            ? "delivery"
            : i === 6
              ? "producao"
              : "atendente";
      const id = await ctx.db.insert("operators", {
        operatorId: `N338-${i}`,
        name: `Colaborador ${i}`,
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
        whatsappAttendance: i !== 3,
        version: 1,
        updatedBy: id,
        updatedAt: Date.now(),
      });
      operators.push(id);
    }
    return { contexts, operators };
  });
  const customer: SharedChatScope = {
      audience: "customer",
      credential: nonce(101),
    },
    other: SharedChatScope = { audience: "customer", credential: nonce(102) },
    manager: SharedChatScope = {
      audience: "operator",
      credential: nonce(1),
      unit: "matriz",
    },
    colleague: SharedChatScope = {
      audience: "operator",
      credential: nonce(2),
      unit: "matriz",
    },
    denied: SharedChatScope = {
      audience: "operator",
      credential: nonce(3),
      unit: "matriz",
    };
  const addOrder = (contextIndex = 0) =>
    t.run(async (ctx) => {
      const unit = "matriz" as const,
        now = Date.now(),
        contextId = data.contexts[contextIndex],
        contact = (await ctx.db.get(contextId))!.contact;
      const bagProjection = {
        contractVersion: "catalog-checkout-bag-v2" as const,
        unit,
        contextVersion: 1,
        items: [],
        issues: [],
        subtotalCents: 1000,
        conditionsHash: "fixture",
        priceChanged: false,
      };
      const deliveryProjection = {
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
        ...bagProjection,
        contextId,
        inputs: [],
        requestId: nonce(800),
        fingerprint: "fixture",
        issuedAt: now,
      });
      const deliveryQuoteId = await ctx.db.insert("catalogDeliveryQuotes", {
        ...deliveryProjection,
        contextId,
        requestId: nonce(801),
        fingerprint: "fixture",
        issuedAt: now,
      });
      const requestId = await ctx.db.insert("catalogOrderRequests", {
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
        bag: {
          ...bagProjection,
          quoteId: bagQuoteId,
          issuedAt: now,
          confirmedAt: now,
        },
        delivery: {
          ...deliveryProjection,
          quoteId: deliveryQuoteId,
          issuedAt: now,
          confirmedAt: now,
        },
        subtotalCents: 1000,
        deliveryCents: 0,
        totalCents: 1000,
        payment: {
          method: "credit",
          cashChange: null,
          cashTenderCents: null,
          collectionAt: "counter",
          changeCents: null,
        },
        origin: "catalog",
        submittedAt: now,
      });
      return { kind: "catalog" as const, requestId };
    });
  return { t, data, customer, other, manager, colleague, denied, addOrder };
}
describe(
  "DEC-338 chat ERP autenticação, cursores e atendimento",
  { timeout: 30000 },
  () => {
    it("snapshot cumulativo conta somente o outro autor e mantém alerta de leitura parcial", async () => {
      const f = await fixture(),
        first = await f.t.mutation(mutationRef("send"), {
          scope: f.customer,
          target: { kind: "help" },
          text: "Ajuda",
          operationId: nonce(900),
        });
      const target = { kind: "thread" as const, threadId: first.threadId };
      await f.t.mutation(mutationRef("send"), {
        scope: f.manager,
        target,
        text: "Primeira resposta",
        operationId: nonce(901),
      });
      await f.t.mutation(mutationRef("send"), {
        scope: f.manager,
        target,
        text: "Segunda resposta",
        operationId: nonce(902),
      });
      await f.t.mutation(mutationRef("send"), {
        scope: f.customer,
        target,
        text: "Minha própria mensagem",
        operationId: nonce(903),
      });
      expect(
        await f.t.query(queryRef("context"), { scope: f.customer }),
      ).toMatchObject({ unreadCount: 2, arrivals: [{ lastIncomingSeq: 3 }] });
      await f.t.mutation(mutationRef("markRead"), {
        scope: f.customer,
        threadId: first.threadId,
        throughSeq: 2,
      });
      expect(
        await f.t.query(queryRef("context"), { scope: f.customer }),
      ).toMatchObject({ unreadCount: 1, arrivals: [{ lastReadSeq: 2 }] });
      await f.t.mutation(mutationRef("markRead"), {
        scope: f.customer,
        threadId: first.threadId,
        throughSeq: 4,
      });
      expect(
        await f.t.query(queryRef("context"), { scope: f.customer }),
      ).toMatchObject({ unreadCount: 0, arrivals: [] });
      await f.t.mutation(mutationRef("send"), {
        scope: f.manager,
        target,
        text: "Resposta final",
        operationId: nonce(904),
      });
      await f.t.mutation(mutationRef("setStatus"), {
        scope: f.manager,
        threadId: first.threadId,
        status: "done",
        expectedVersion: 5,
      });
      expect(
        await f.t.query(queryRef("context"), { scope: f.manager }),
      ).toMatchObject({ unreadCount: 0, arrivals: [] });
      expect(
        await f.t.query(queryRef("context"), { scope: f.customer }),
      ).toMatchObject({
        unreadCount: 1,
        arrivals: [{ status: "done", pending: true }],
      });
      expect(
        (
          await f.t.query(queryRef("inbox"), {
            scope: f.manager,
            paginationOpts: { numItems: 20, cursor: null },
          })
        ).page,
      ).toHaveLength(1);
    });
    it("oferece Ajuda virtual sem escrever, sem WhatsApp ativo e sem autenticar por telefone", async () => {
      const f = await fixture();
      expect(
        await f.t.query(queryRef("conversation"), {
          scope: f.customer,
          target: { kind: "help" },
        }),
      ).toMatchObject({
        threadId: null,
        name: "Cliente 1",
        pending: false,
        status: null,
      });
      expect(
        await f.t.run((ctx) => ctx.db.query("erpChatThreads").collect()),
      ).toHaveLength(0);
      expect(
        await f.t.query(queryRef("context"), { scope: f.manager }),
      ).toMatchObject({ available: true, arrivals: [], orders: [] });
      expect(
        await f.t.query(queryRef("context"), { scope: f.denied }),
      ).toMatchObject({ available: false });
      const sent = await f.t.mutation(mutationRef("send"), {
        scope: f.customer,
        target: { kind: "help" },
        text: "Olá",
        operationId: nonce(500),
      });
      const target = { kind: "thread" as const, threadId: sent.threadId };
      expect(
        await f.t.query(queryRef("conversation"), { scope: f.other, target }),
      ).toBeNull();
      await expect(
        f.t.query(queryRef("messages"), {
          scope: f.other,
          threadId: sent.threadId,
          paginationOpts: { numItems: 20, cursor: null },
        }),
      ).rejects.toThrow();
      await expect(
        f.t.mutation(mutationRef("send"), {
          scope: f.denied,
          target,
          text: "Não autorizado",
          operationId: nonce(501),
        }),
      ).rejects.toThrow();
      expect(
        await f.t.query(queryRef("conversation"), { scope: f.manager, target }),
      ).toMatchObject({ pending: true, unreadCount: 1 });
    });
    it("repete envio de forma idempotente e recusa reaproveitamento para outro conteúdo", async () => {
      const f = await fixture(),
        input = {
          scope: f.customer,
          target: { kind: "help" as const },
          text: "Pedido de ajuda",
          operationId: nonce(510),
        };
      const first = await f.t.mutation(mutationRef("send"), input);
      expect(await f.t.mutation(mutationRef("send"), input)).toEqual(first);
      await expect(
        f.t.mutation(mutationRef("send"), { ...input, text: "Outro conteúdo" }),
      ).rejects.toThrow(/chat_operation_conflict/);
      expect(
        await f.t.run((ctx) => ctx.db.query("erpChatMessages").collect()),
      ).toHaveLength(1);
      await expect(
        f.t.mutation(mutationRef("send"), {
          ...input,
          operationId: nonce(511),
          text: " ",
        }),
      ).rejects.toThrow();
    });
    it("ler não resolve, cursores atrasados não retrocedem e mensagem nova reabre o atendimento", async () => {
      const f = await fixture(),
        first = await f.t.mutation(mutationRef("send"), {
          scope: f.customer,
          target: { kind: "help" },
          text: "Ajuda",
          operationId: nonce(520),
        });
      const target = { kind: "thread" as const, threadId: first.threadId };
      await f.t.mutation(mutationRef("markRead"), {
        scope: f.manager,
        threadId: first.threadId,
        throughSeq: 1,
      });
      expect(
        await f.t.query(queryRef("context"), { scope: f.manager }),
      ).toMatchObject({
        unreadCount: 0,
        arrivals: [{ pending: true, status: "pending" }],
      });
      await expect(
        f.t.mutation(mutationRef("setStatus"), {
          scope: f.manager,
          threadId: first.threadId,
          status: "done",
          expectedVersion: 1,
        }),
      ).rejects.toThrow(/chat_assume_required/);
      const reply = await f.t.mutation(mutationRef("send"), {
        scope: f.manager,
        target,
        text: "Estou atendendo",
        operationId: nonce(521),
      });
      await f.t.mutation(mutationRef("send"), {
        scope: f.colleague,
        target,
        text: "Também posso responder",
        operationId: nonce(522),
      });
      const view = await f.t.query(queryRef("conversation"), {
        scope: f.customer,
        target,
      });
      expect(view).toMatchObject({ unreadCount: 2, lastIncomingSeq: 3 });
      await f.t.mutation(mutationRef("markRead"), {
        scope: f.customer,
        threadId: first.threadId,
        throughSeq: 3,
      });
      await f.t.mutation(mutationRef("markRead"), {
        scope: f.customer,
        threadId: first.threadId,
        throughSeq: 1,
      });
      expect(
        await f.t.query(queryRef("conversation"), {
          scope: f.customer,
          target,
        }),
      ).toMatchObject({ lastReadSeq: 3, unreadCount: 0 });
      await expect(
        f.t.mutation(mutationRef("markRead"), {
          scope: f.customer,
          threadId: first.threadId,
          throughSeq: 4,
        }),
      ).rejects.toThrow();
      await expect(
        f.t.mutation(mutationRef("setStatus"), {
          scope: f.manager,
          threadId: first.threadId,
          status: "done",
          expectedVersion: reply.version,
        }),
      ).rejects.toThrow(/chat_conflict/);
      await f.t.mutation(mutationRef("setStatus"), {
        scope: f.manager,
        threadId: first.threadId,
        status: "done",
        expectedVersion: 3,
      });
      expect(
        await f.t.query(queryRef("context"), { scope: f.manager }),
      ).toMatchObject({ arrivals: [] });
      await f.t.mutation(mutationRef("send"), {
        scope: f.customer,
        target,
        text: "Nova dúvida",
        operationId: nonce(523),
      });
      expect(
        await f.t.query(queryRef("conversation"), { scope: f.manager, target }),
      ).toMatchObject({ status: "pending", pending: true, unreadCount: 1 });
    });
    it("revogação e credenciais inválidas retornam indisponível nas consultas globais", async () => {
      const f = await fixture();
      for (const scope of [
        { audience: "customer" as const, credential: "inválida" },
        {
          audience: "operator" as const,
          credential: "inválida",
          unit: "matriz",
        },
        { ...f.manager, unit: "filial" },
      ])
        expect(await f.t.query(queryRef("context"), { scope })).toMatchObject({
          available: false,
        });
      await f.t.run(async (ctx) => {
        await ctx.db.patch(f.data.contexts[0], { revokedAt: Date.now() });
        await ctx.db.patch(f.data.operators[0], { active: false });
      });
      expect(
        await f.t.query(queryRef("conversation"), {
          scope: f.customer,
          target: { kind: "help" },
        }),
      ).toBeNull();
      expect(
        await f.t.query(queryRef("context"), { scope: f.manager }),
      ).toMatchObject({ available: false });
      await expect(
        f.t.mutation(mutationRef("send"), {
          scope: f.customer,
          target: { kind: "help" },
          text: "Negado",
          operationId: nonce(530),
        }),
      ).rejects.toThrow();
    });
    it("vínculo do pedido usa contexto real e entregador vê somente a própria designação", async () => {
      const f = await fixture(),
        order = await f.addOrder(),
        secondOrder = await f.addOrder(1);
      const target = { kind: "order" as const, order };
      expect(
        await f.t.query(queryRef("conversation"), { scope: f.other, target }),
      ).toBeNull();
      const own: SharedChatScope = {
          audience: "operator",
          credential: nonce(4),
          unit: "matriz",
        },
        foreign: SharedChatScope = {
          audience: "operator",
          credential: nonce(5),
          unit: "matriz",
        },
        station: SharedChatScope = {
          audience: "operator",
          credential: nonce(6),
          unit: "matriz",
        };
      expect(
        await f.t.query(queryRef("conversation"), { scope: own, target }),
      ).toBeNull();
      await f.t.run(async (ctx) => {
        const actor = {
          operatorId: f.data.operators[0],
          name: "Colaborador 1",
          role: "gerente",
        };
        for (const [index, candidate] of [order, secondOrder].entries())
          await ctx.db.insert("orderDispatches", {
            unit: "matriz",
            order: candidate,
            orderKey: `catalog:${candidate.requestId}`,
            state: "assigned",
            version: 1,
            assignedTo: f.data.operators[index + 3],
            assignedName: `Colaborador ${index + 4}`,
            assigned: { actor, at: Date.now() },
          });
      });
      expect(
        await f.t.query(queryRef("conversation"), { scope: own, target }),
      ).toMatchObject({ name: "Cliente 1", threadId: null });
      expect(
        await f.t.query(queryRef("conversation"), { scope: foreign, target }),
      ).toBeNull();
      expect(
        await f.t.query(queryRef("conversation"), { scope: station, target }),
      ).toBeNull();
      await f.t.mutation(mutationRef("send"), {
        scope: f.customer,
        target,
        text: "Como está a entrega?",
        operationId: nonce(540),
      });
      await f.t.mutation(mutationRef("send"), {
        scope: f.other,
        target: { kind: "order", order: secondOrder },
        text: "Outro pedido",
        operationId: nonce(541),
      });
      const inbox = await f.t.query(queryRef("inbox"), {
        scope: own,
        paginationOpts: { numItems: 20, cursor: null },
      });
      expect(inbox.page).toHaveLength(1);
      expect(inbox.page[0].target).toEqual(target);
      expect(
        await f.t.query(queryRef("context"), { scope: own }),
      ).toMatchObject({
        orders: [{ orderKey: `catalog:${order.requestId}`, status: "pending" }],
      });
    });
  },
);

it("DEC383: autoria real e leitura do cliente independem de responsável e leitura do operador", async () => {
  const f = await fixture();
  const target = { kind: "help" as const };
  const first = await f.t.mutation(mutationRef("send"), {
    scope: f.customer,
    target,
    text: "Ajuda",
    operationId: nonce(38300),
  });
  const threadTarget = { kind: "thread" as const, threadId: first.threadId };
  await f.t.mutation(mutationRef("send"), {
    scope: f.manager,
    target: threadTarget,
    text: "Resposta inicial",
    operationId: nonce(38301),
  });
  await f.t.mutation(mutationRef("send"), {
    scope: f.colleague,
    target: threadTarget,
    text: "Resposta da colega",
    operationId: nonce(38302),
  });
  const read = () =>
    f.t.query(queryRef("conversation"), {
      scope: f.manager,
      target: threadTarget,
    });
  expect(await read()).toMatchObject({
    lastReply: { authorName: "Colaborador 2", seen: false },
  });
  await f.t.mutation(mutationRef("markRead"), {
    scope: f.manager,
    threadId: first.threadId,
    throughSeq: 3,
  });
  expect(await read()).toMatchObject({
    lastReply: { authorName: "Colaborador 2", seen: false },
  });
  await f.t.mutation(mutationRef("markRead"), {
    scope: f.customer,
    threadId: first.threadId,
    throughSeq: 2,
  });
  expect(await read()).toMatchObject({ lastReply: { seen: false } });
  await f.t.mutation(mutationRef("markRead"), {
    scope: f.customer,
    threadId: first.threadId,
    throughSeq: 3,
  });
  expect(await read()).toMatchObject({
    lastReply: { authorName: "Colaborador 2", seen: true },
  });
  await f.t.mutation(mutationRef("send"), {
    scope: f.manager,
    target: threadTarget,
    text: "Nova resposta",
    operationId: nonce(38303),
  });
  expect(await read()).toMatchObject({
    lastReply: { authorName: "Colaborador 1", seen: false },
  });
  expect(
    await f.t.query(queryRef("conversation"), {
      scope: f.other,
      target: threadTarget,
    }),
  ).toBeNull();
});
