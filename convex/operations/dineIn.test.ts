import { describe, it, expect, vi } from "vitest";
import { convexTest } from "convex-test";
import { anyApi } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { BagInput } from "../catalog/bagContracts";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { configuredItemFields } from "../venda/configuredItems";
import { enqueueConference } from "./fulfillment";
const dine = anyApi.operations.dineIn,
  pay = anyApi.operations.itemPayments;
const modules = {
  "./_generated/api.js": () => import("../_generated/api"),
  "./_generated/server.js": () => import("../_generated/server"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./operations/dineIn.ts": () => import("./dineIn"),
  "./operations/orderNotifications.ts": () => import("./orderNotifications"),
  "./operations/orderNotificationsSender.ts": () => import("./orderNotificationsSender"),
  "./operations/itemPayments.ts": () => import("./itemPayments"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
};
const key = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules),
    credential = key(5251),
    attendant = key(5252),
    other = key(5253);
  const rows = await t.run(async (ctx) => {
    const managerId = await ctx.db.insert("operators", {
      operatorId: "525M",
      name: "Gestora fictícia",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    const attendantId = await ctx.db.insert("operators", {
      operatorId: "525A",
      name: "Atendente fictício",
      role: "atendente",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    await ctx.db.insert("operators", {
      operatorId: "525B",
      name: "Outro atendente",
      role: "atendente",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Misto fictício",
      price: 10,
      basePrice: 10,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    await ctx.db.insert("presencialTableSettings", {
      unit: "matriz",
      activeKeys: ["salao:7"],
      groups: [],
      version: 1,
      updatedAt: Date.now(),
      updatedBy: managerId,
    });
    return { managerId, attendantId, productId };
  });
  for (const [operatorId, token] of [
    ["525M", credential],
    ["525A", attendant],
    ["525B", other],
  ])
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId,
      pinHash: "pin_4826",
      credential: token,
    });
  const scope = { credential, unit: "matriz" },
    cash = { ...scope, mode: "atendimento" as const };
  const where = await t.mutation(dine.saveLocation, {
    ...scope,
    token: key(525100),
    key: "salao:7",
    responsibleId: rows.attendantId,
    enabled: true,
    expectedVersion: 0,
  });
  const input: BagInput = {
    itemKey: "misto",
    productKey: String(rows.productId),
    quantity: 3,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Bem assado",
    expectedUnitCents: 1000,
    pizza: null,
  };
  async function submit(phone: number, operation: number, quantity = 3, whatsappOptInPhone?: string) {
    const items = [{ ...input, quantity }],
      quote = await t.query(dine.guestPreview, {
        token: where.token,
        credential: key(phone),
        items,
      });
    return t.mutation(dine.guestSubmit, {
      token: where.token,
      credential: key(phone),
      operationId: key(operation),
      items,
      expectedConditionsHash: quote.conditionsHash,
      ...(whatsappOptInPhone ? { whatsappOptInPhone } : {}),
    });
  }
  async function native() {
    const order = await t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: "000525",
        canalOrigem: "balcao",
        modalidadeAtendimento: "consumo_local",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: rows.managerId,
        operadorAberturaNomeSnapshot: "Gestora fictícia",
        clienteNomeSnapshot: "Consumidor final",
        totalBruto: 30,
        totalLiquido: 30,
        dataAbertura: new Date().toISOString(),
      });
      const p = (await ctx.db.get(pedidoId))!;
      const resolved = await resolveOperationalItem(ctx, input);
      const itemId = await ctx.db.insert(
        "itensPedido",
        configuredItemFields(p, resolved),
      );
      return { pedidoId, itemId };
    });
    return {
      order: { kind: "presencial" as const, pedidoId: order.pedidoId },
      itemId: order.itemId,
    };
  }
  return {
    t,
    scope,
    cash,
    credential,
    attendant,
    other,
    where,
    input,
    submit,
    native,
    ...rows,
  };
}
describe("DEC525 QR e consumos", () => {
  it("DEC526 resumo é factual, somente leitura e não é exposto sem autorização", async () => {
    const f = await fixture(),
      { order } = await f.native();
    const first = await f.t.query(dine.summary, { ...f.scope, order });
    expect(first).toMatchObject({ pending: 3, served: 0, serverNow: 0 });
    expect(await f.t.query(dine.summary, { ...f.scope, order })).toEqual(first);
    expect(
      await f.t.query(dine.summary, {
        ...f.scope,
        credential: key(9999999),
        order,
      }),
    ).toBeNull();
    expect((await f.t.run((ctx) => ctx.db.get(order.pedidoId)))?.status).toBe(
      "aberto",
    );
  });
  it("preserva a entrega anterior ao confirmar uma nova rodada no mesmo atendimento", async () => {
    const f = await fixture(),
      { order, itemId } = await f.native();
    await f.t.run(async (ctx) => {
      const actor = (await ctx.db.get(f.managerId))!;
      await ctx.db.patch(itemId, {
        dataAdicionado: new Date(Date.now() - 20000).toISOString(),
        presencialSentAt: Date.now() - 20000,
        presencialCompletedAt: Date.now() - 15000,
        statusProducao: "pronto",
      });
      await ctx.db.patch(order.pedidoId, { status: "entregue" });
      await enqueueConference(ctx, "matriz", order, actor);
      const conference = (await ctx.db
        .query("orderConferences")
        .withIndex("by_order", (q) =>
          q.eq("unit", "matriz").eq("orderKey", `presencial:${order.pedidoId}`),
        )
        .unique())!;
      await ctx.db.patch(conference._id, {
        service: {
          at: Date.now() - 10000,
          actor: { operatorId: actor._id, name: actor.name, role: actor.role },
        },
        state: "served",
      });
    });
    const qr = await f.t.mutation(dine.visitForOrder, {
        ...f.scope,
        pedidoId: order.pedidoId,
        token: key(525105),
      }),
      items = [{ ...f.input, quantity: 1 }],
      quote = await f.t.query(dine.guestPreview, {
        token: qr.token,
        credential: key(86),
        items,
      });
    const request = await f.t.mutation(dine.guestSubmit, {
      token: qr.token,
      credential: key(86),
      operationId: key(87),
      items,
      expectedConditionsHash: quote.conditionsHash,
    });
    await f.t.mutation(dine.decide, {
      ...f.scope,
      requestId: request.requestId,
      accept: true,
    });
    const view = await f.t.query(dine.detail, { ...f.scope, order });
    expect(
      view.items.find((i: { key: string }) => i.key === itemId).servedQuantity,
    ).toBe(3);
    expect(view.summary.served).toBe(3);
    expect(view.summary.pending).toBe(1);
    const history = await f.t.query(dine.history, { ...f.scope, order });
    expect(history.map((entry: { action: string }) => entry.action)).toContain(
      "qr_accepted",
    );
    expect(history.map((entry: { action: string }) => entry.action)).toContain(
      "qr_requested",
    );
  });
  it("distingue celulares anônimos no QR geral do Balcão antes da confirmação", async () => {
    const f = await fixture(),
      where = await f.t.mutation(dine.saveLocation, {
        ...f.scope,
        key: "balcao",
        responsibleId: f.attendantId,
        enabled: true,
        expectedVersion: 0,
        token: key(525101),
      });
    const names = [];
    for (const phone of [91, 92]) {
      const quote = await f.t.query(dine.guestPreview, {
        token: where.token,
        credential: key(phone),
        items: [f.input],
      });
      const sent = await f.t.mutation(dine.guestSubmit, {
        token: where.token,
        credential: key(phone),
        operationId: key(phone + 10),
        items: [f.input],
        expectedConditionsHash: quote.conditionsHash,
      });
      names.push(sent.name);
    }
    expect(names).toEqual(["Consumo 01", "Consumo 02"]);
    expect(
      await f.t.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toHaveLength(0);
  });
  it("não cria consumo ao abrir, vários celulares compartilham a mesa sem ver dados alheios", async () => {
    const f = await fixture();
    await f.t.query(dine.guestRead, {
      token: f.where.token,
      credential: key(1),
    });
    expect(
      await f.t.run((ctx) => ctx.db.query("dineInConsumptions").collect()),
    ).toHaveLength(0);
    const a = await f.submit(1, 11),
      b = await f.submit(2, 12);
    expect(a.name).toBe("Consumo 01");
    expect(b.name).toBe("Consumo 02");
    const own = await f.t.query(dine.guestRead, {
      token: f.where.token,
      credential: key(1),
    });
    expect(own.requests).toHaveLength(1);
    expect(own.requests[0].id).toBe(a.requestId);
    expect(JSON.stringify(own)).not.toContain(b.requestId);
    expect(
      await f.t.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toHaveLength(1);
  });
  it("DEC-ERP-717 encaminha cada rodada da mesa no mesmo envio e não duplica no reenvio", async () => {
    const f = await fixture();
    const a = await f.submit(1, 11);
    expect(a.preparing).toBe(true);
    const first = await f.t.run(async ctx => ({
      round: await ctx.db.query("presencialRounds").unique(),
      item: await ctx.db.query("itensPedido").unique(),
      request: await ctx.db.get(a.requestId as Id<"dineInRequests">),
    }));
    expect(first.round?.registeredAt).toBeGreaterThan(0);
    expect(first.item?.presencialSentAt).toBeGreaterThan(0);
    expect(first.request).toMatchObject({ state: "accepted", guestAcceptedAt: expect.any(Number) });
    expect(first.request?.decision).toBeUndefined();
    expect(await f.submit(1, 11)).toEqual(a);
    expect(await f.t.query(dine.inbox, { credential: f.other })).toHaveLength(
      0,
    );
    await expect(
      f.t.mutation(dine.decide, {
        ...f.scope,
        credential: f.other,
        requestId: a.requestId,
        accept: true,
      }),
    ).rejects.toThrow();
    const accepted = await f.t.mutation(dine.decide, {
      ...f.scope,
      credential: f.attendant,
      requestId: a.requestId,
      accept: true,
    });
    await f.t.mutation(dine.decide, {
      ...f.scope,
      credential: f.attendant,
      requestId: a.requestId,
      accept: true,
    });
    const b = await f.submit(2, 12, 1);
    expect(b.preparing).toBe(true);
    const second = await f.t.mutation(dine.decide, {
      ...f.scope,
      credential: f.attendant,
      requestId: b.requestId,
      accept: true,
    });
    expect(second.pedidoId).toBe(accepted.pedidoId);
    const items = await f.t.run((ctx) => ctx.db.query("itensPedido").collect());
    expect(items).toHaveLength(2);
    expect(items.every((i) => i.presencialSentAt !== undefined)).toBe(true);
    const own = await f.t.query(dine.guestRead, {
      token: f.where.token,
      credential: key(1),
    });
    expect(own.items).toHaveLength(1);
    expect(own.items[0].quantity).toBe(3);
    expect(new Set(items.map((i) => i.presencialRoundId)).size).toBe(2);
  });
  it("DEC-ERP-717 prepara um aviso privado somente com consentimento, sem repetir no reenvio", async () => {
    vi.useFakeTimers();
    for (const [name, value] of Object.entries({
      ALVORADA_WHATSAPP_ENABLED: "true", META_WHATSAPP_PHONE_NUMBER_ID: "123", META_WHATSAPP_ACCESS_TOKEN: "test",
      META_GRAPH_VERSION: "v1.0", META_WHATSAPP_APP_SECRET: "test", META_WHATSAPP_VERIFY_TOKEN: "test",
      META_WHATSAPP_PREPARING_TEMPLATE: "preparo", META_WHATSAPP_DEPARTED_TEMPLATE: "saída",
    })) vi.stubEnv(name, value);
    try {
      const f = await fixture();
      await f.t.run(ctx => ctx.db.insert("receivingSetup", {
        unit: "matriz", version: 1, channels: [], whatsappFlow: "delivery",
        services: [{ service: "whatsapp", state: "active", evidence: "Homologação",
          fact: { at: Date.now(), actor: { operatorId: f.managerId, name: "Gestora fictícia", role: "gerente" } } }],
      }));
      expect(await f.t.query(dine.publicLocation, { token: f.where.token })).toMatchObject({ whatsappAvailable: true });
      expect((await f.submit(1, 20)).preparing).toBe(true);
      const sent = await f.submit(2, 21, 1, "(92) 99999-0101");
      expect(await f.submit(2, 21, 1, "(92) 99999-0101")).toEqual(sent);
      const notifications = await f.t.run(ctx => ctx.db.query("orderStatusNotifications").collect());
      expect(notifications).toHaveLength(1);
      expect(notifications[0]).toMatchObject({ stage: "preparing", phone: "5592999990101", dineInRequestId: sent.requestId });
      const another = await f.t.query(dine.guestRead, { token: f.where.token, credential: key(1) });
      expect(JSON.stringify(another)).not.toContain("5592999990101");
    } finally {
      vi.unstubAllEnvs();
      vi.useRealTimers();
    }
  });
  it("rejeita QR desativado e não permite configurar prazos a um atendente", async () => {
    const f = await fixture();
    await expect(
      f.t.mutation(dine.saveSettings, {
        ...f.scope,
        credential: f.attendant,
        expectedVersion: 0,
        limits: {
          confirmationMinutes: 2,
          preparationMinutes: 10,
          deliveryMinutes: 5,
          warningMinutes: 1,
        },
        categories: [],
      }),
    ).rejects.toThrow();
    await f.t.mutation(dine.saveLocation, {
      ...f.scope,
      key: "salao:7",
      responsibleId: f.attendantId,
      enabled: false,
      expectedVersion: 1,
    });
    await expect(f.submit(1, 11)).rejects.toThrow();
  });
});
describe("DEC525 pagamento por itens", () => {
  it("respeita uma divisão já registrada na mesa e não usa crédito de outra pessoa", async () => {
    const f = await fixture(),
      request = await f.submit(1, 81),
      accepted = await f.t.mutation(dine.decide, {
        ...f.scope,
        requestId: request.requestId,
        accept: true,
      }),
      order = { kind: "presencial" as const, pedidoId: accepted.pedidoId };
    await f.t.mutation(api.operations.finance.change, {
      ...f.cash,
      order,
      action: "split_account",
      operationId: key(82),
      expectedVersion: 0,
      participants: [
        { id: "person-1", name: "Pessoa 1", amountCents: 1500 },
        { id: "person-2", name: "Pessoa 2", amountCents: 1500 },
      ],
    });
    const c = await f.t.query(pay.context, {
      ...f.cash,
      order,
      participantId: "person-1",
    });
    expect(c.blocked).toBe(false);
    expect(c.balanceCents).toBe(1500);
    await f.t.mutation(pay.receive, {
      ...f.cash,
      order,
      participantId: "person-1",
      operationId: key(83),
      expectedVersion: c.version,
      expectedFingerprint: c.fingerprint,
      choices: [{ key: c.lines[0].key, quantity: 1 }],
      creditCents: 0,
      payments: [
        { method: "pix", amountCents: 1000, participantId: "person-1" },
      ],
    });
    const p1 = await f.t.query(pay.context, {
        ...f.cash,
        order,
        participantId: "person-1",
      }),
      p2 = await f.t.query(pay.context, {
        ...f.cash,
        order,
        participantId: "person-2",
      });
    expect(p1.balanceCents).toBe(500);
    expect(p2.balanceCents).toBe(1500);
    expect(p2.creditCents).toBe(0);
    expect(p2.lines[0].paidQuantity).toBe(1);
    await expect(
      f.t.mutation(pay.receive, {
        ...f.cash,
        order,
        participantId: "person-2",
        operationId: key(84),
        expectedVersion: p2.version,
        expectedFingerprint: p2.fingerprint,
        choices: [{ key: p2.lines[0].key, quantity: 1 }],
        creditCents: 1000,
        payments: [],
      }),
    ).rejects.toThrow();
  });
  it("permite pagamento por unidade na mesa aberta sem exigir nome do participante nem fechar a comanda", async () => {
    const f = await fixture(),
      request = await f.submit(1, 61);
    const accepted = await f.t.mutation(dine.decide, {
      ...f.scope,
      requestId: request.requestId,
      accept: true,
    });
    const order = { kind: "presencial" as const, pedidoId: accepted.pedidoId };
    const c = await f.t.query(pay.context, { ...f.cash, order });
    await f.t.mutation(pay.receive, {
      ...f.cash,
      order,
      operationId: key(62),
      expectedVersion: c.version,
      expectedFingerprint: c.fingerprint,
      choices: [{ key: c.lines[0].key, quantity: 1 }],
      creditCents: 0,
      payments: [{ method: "pix", amountCents: 1000 }],
    });
    const next = await f.t.query(pay.context, { ...f.cash, order });
    expect(next.balanceCents).toBe(2000);
    expect(
      (await f.t.run((ctx) => ctx.db.query("presencialComandas").first()))
        ?.state,
    ).toBe("aberta");
  });
  it("serve uma parte da quantidade mesmo com pagamento parcial, preservando recebimento e o restante a entregar", async () => {
    const f = await fixture(),
      { order, itemId } = await f.native();
    await f.t.run(async (ctx) => {
      await ctx.db.patch(itemId, {
        statusProducao: "pronto",
        presencialSentAt: Date.now() - 10000,
        presencialCompletedAt: Date.now(),
        presencialWorkSector: "cozinha",
      });
      await ctx.db.patch(order.pedidoId, {
        status: "pronto",
        conferenceRequired: true,
      });
      await enqueueConference(
        ctx,
        "matriz",
        order,
        (await ctx.db.get(f.managerId))!,
      );
    });
    await f.t.mutation(api.operations.finance.change, {
      ...f.cash,
      order,
      operationId: key(71),
      expectedVersion: 0,
      action: "receive",
      payment: { method: "pix", amountCents: 1000 },
    });
    const context = await f.t.query(
      api.operations.fulfillment.serviceDeliveryContext,
      { ...f.scope, order, includePaid: true },
    );
    expect(context?.items[0].quantity).toBe(3);
    const args = {
      ...f.scope,
      order,
      includePaid: true,
      operationId: key(72),
      expectedFingerprint: context!.fingerprint,
      keys: [String(itemId)],
      quantities: [{ key: String(itemId), quantity: 1 }],
    };
    await f.t.mutation(api.operations.fulfillment.deliverServiceItems, args);
    await f.t.mutation(api.operations.fulfillment.deliverServiceItems, args);
    const next = await f.t.query(
      api.operations.fulfillment.serviceDeliveryContext,
      { ...f.scope, order, includePaid: true },
    );
    expect(next?.items[0].quantity).toBe(2);
    const service = await f.t.query(dine.detail, { ...f.scope, order });
    expect(service.summary.served).toBe(1);
    expect(service.summary.ready).toBe(2);
    expect(
      (await f.t.query(pay.context, { ...f.cash, order })).balanceCents,
    ).toBe(2000);
  });
  it("recebe só uma unidade, não muda preparo, reenvia sem duplicar e recusa cotação antiga concorrente", async () => {
    const f = await fixture(),
      { order, itemId } = await f.native(),
      context = await f.t.query(pay.context, { ...f.cash, order });
    const args = {
      ...f.cash,
      order,
      operationId: key(21),
      expectedVersion: context.version,
      expectedFingerprint: context.fingerprint,
      choices: [{ key: itemId, quantity: 1 }],
      creditCents: 0,
      payments: [{ method: "pix", amountCents: 1000 }],
    };
    const result = await f.t.mutation(pay.receive, args);
    expect(await f.t.mutation(pay.receive, args)).toEqual(result);
    await expect(
      f.t.mutation(pay.receive, { ...args, operationId: key(22) }),
    ).rejects.toThrow();
    const next = await f.t.query(pay.context, { ...f.cash, order });
    expect(next.lines[0].paidQuantity).toBe(1);
    expect(next.balanceCents).toBe(2000);
    expect((await f.t.run((ctx) => ctx.db.get(order.pedidoId)))?.status).toBe(
      "aberto",
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("orderItemSettlements").collect()),
    ).toHaveLength(1);
  });
  it("aplica crédito recebido sem novo recebimento e sem falsa quitação", async () => {
    const f = await fixture(),
      { order, itemId } = await f.native();
    await f.t.mutation(api.operations.finance.change, {
      ...f.cash,
      order,
      operationId: key(31),
      expectedVersion: 0,
      action: "receive",
      payment: { method: "pix", amountCents: 1000 },
    });
    const c = await f.t.query(pay.context, { ...f.cash, order });
    expect(c.creditCents).toBe(1000);
    const result = await f.t.mutation(pay.receive, {
      ...f.cash,
      order,
      operationId: key(32),
      expectedVersion: c.version,
      expectedFingerprint: c.fingerprint,
      choices: [{ key: itemId, quantity: 1 }],
      creditCents: 1000,
      payments: [],
    });
    expect(result.version).toBe(c.version);
    const next = await f.t.query(pay.context, { ...f.cash, order });
    expect(next.creditCents).toBe(0);
    expect(next.balanceCents).toBe(2000);
  });
  it("separa gorjeta do consumo e inclui no dinheiro a conferir", async () => {
    const f = await fixture(),
      { order } = await f.native();
    await f.t.mutation(api.operations.finance.change, {
      ...f.cash,
      order,
      operationId: key(41),
      expectedVersion: 0,
      action: "receive",
      payment: {
        method: "cash",
        amountCents: 1000,
        tenderCents: 1200,
        changeCents: 0,
        tipCents: 200,
        changeDestination: "tip",
      },
    });
    const data = await f.t.query(api.operations.finance.detail, {
      ...f.cash,
      order,
    });
    expect(data.balanceCents).toBe(2000);
    expect(data.record?.receipt?.tipCents).toBe(200);
    expect(data.record?.receipt?.amountCents).toBe(1000);
  });
});
