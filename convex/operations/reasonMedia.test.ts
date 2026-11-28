import { confirmFixtureOrder } from "./testConferenceFlow";
import { beforeAll, describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import {
  anyApi,
  makeFunctionReference,
  type ApiFromModules,
} from "convex/server";
import { api } from "../_generated/api";
import schema from "../schema";
import type * as mediaModule from "./reasonMedia";
import type { ReasonMediaScope } from "./reasonMediaContracts";
import type { Id } from "../_generated/dataModel";
import type * as returnsModule from "./returns";
import type * as preparationModule from "./preparationReturns";
import type { BasketOrder } from "./basketContracts";
import { ensureRegistry } from "../clients/registry";

const returnApi = (
  anyApi as unknown as ApiFromModules<{
    "operations/returns": typeof returnsModule;
  }>
).operations.returns;
const preparationApi = (
  anyApi as unknown as ApiFromModules<{
    "operations/preparationReturns": typeof preparationModule;
  }>
).operations.preparationReturns;
const modules = {
  "./operations/preparationReturns.ts": () => import("./preparationReturns"),
  "./http.ts": () => import("../http"),
  "./operations/reasonMedia.ts": () => import("./reasonMedia"),
  "./operations/returns.ts": () => import("./returns"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/baskets.ts": () => import("./baskets"),
  "./venda/mesas.ts": () => import("../venda/mesas"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
  "./catalog/preparation.ts": () => import("../catalog/preparation"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
};
beforeAll(async () => {
  await Promise.all(Object.values(modules).map((load) => load()));
});
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const basic = (scope: { credential: string; unit: string }) => ({
  credential: scope.credential,
  unit: scope.unit,
});
async function fixture() {
  const t = convexTest(schema, modules);
  let sequence = 100;
  async function person(code: string, role: string, units = ["matriz"]) {
    const id = await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: code,
        name: code,
        role,
        units,
        active: true,
        pinHash: "pin_4826",
      }),
    );
    const credential = nonce(++sequence);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: code,
      pinHash: "pin_4826",
      credential,
    });
    return {
      id,
      scope: { credential, unit: "matriz", mode: "atendimento" as const },
    };
  }
  const manager = await person("Gerente fictício", "gerente");
  const attendant = await person("Atendente fictício", "atendente");
  const producer = await person("Produção fictícia", "producao");
  const otherUnit = await person("Outra unidade", "gerente", ["filial"]);
  const products = await t.run(async (ctx) => {
    const { generalId } = await ensureRegistry(ctx);
    const kitchen = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const bread = await ctx.db.insert("categories", {
      name: "Padaria",
      slug: "padaria",
      icon: "food",
      active: true,
      order: 2,
    });
    const kitchenId = await ctx.db.insert("products", {
      name: "Misto quente",
      description: "Pão e queijo",
      subcategory: "Tradicionais",
      documentKey: "misto",
      categoryId: kitchen,
      basePrice: 9,
      price: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    const breadId = await ctx.db.insert("products", {
      name: "Pão fictício",
      description: "Pão",
      documentKey: "pao",
      categoryId: bread,
      basePrice: 5,
      price: 5,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return { kitchenId, breadId, clientId: generalId };
  });
  async function catalog(ready = true, keys?: string[]) {
    const customer = nonce(++sequence);
    const context = await t.mutation(api.catalog.customerContexts.open, {
      credential: customer,
      initialData: {
        contact: { name: "Cliente confidencial", phone: "69999990000" },
        addresses: [],
        selectedAddressId: null,
      },
    });
    const inputs = [
      { key: "misto", cents: 900 },
      { key: "pao", cents: 500 },
    ]
      .filter(({ key }) => !keys || keys.includes(key))
      .map(({ key, cents }) => ({
        itemKey: key,
        productKey: key,
        quantity: 1,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "Escolhas preservadas",
        expectedUnitCents: cents,
        pizza: null,
      }));
    const preview = (await t.query(api.catalog.bag.preview, {
      credential: customer,
      items: inputs,
    }))!;
    const bag = await t.mutation(api.catalog.bag.quote, {
      credential: customer,
      requestId: nonce(++sequence),
      expectedContextVersion: context.version,
      items: inputs,
      confirm: true,
      expectedConditionsHash: preview.conditionsHash,
    });
    expect(bag.issues).toEqual([]);
    const deliveryPreview = (await t.query(api.catalog.delivery.preview, {
      credential: customer,
      fulfillment: "pickup",
      addressId: null,
    }))!;
    const delivery = await t.mutation(api.catalog.delivery.quote, {
      credential: customer,
      fulfillment: "pickup",
      addressId: null,
      requestId: nonce(++sequence),
      expectedContextVersion: context.version,
      confirm: true,
      expectedRatesVersion: deliveryPreview.ratesVersion,
      expectedAmountCents: deliveryPreview.amountCents,
    });
    const sent = await t.mutation(api.catalog.requests.submit, {
      credential: customer,
      operationId: nonce(++sequence),
      expectedContextVersion: context.version,
      bagQuoteId: bag.quoteId,
      deliveryQuoteId: delivery.quoteId,
      expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
      payment: { method: "credit", cashChange: null, cashTenderCents: null },
    });
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...manager.scope,
      unit: "matriz",
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    if (ready) await release(order);
    return { order, orderId: accepted.orderId };
  }
  async function command(
    order: BasketOrder,
    action: "claim" | "number" | "prepare" | "check" | "release",
    extra: { key?: string; checked?: boolean; numbers?: string[] } = {},
  ) {
    const fixtureScope = { ...basic(manager.scope), order };
    const detail =
      action === "release"
        ? await confirmFixtureOrder(t, fixtureScope)
        : (await t.query(api.operations.fulfillment.detail, fixtureScope))!;
    await t.mutation(api.operations.fulfillment.change, {
      ...basic(manager.scope),
      order,
      action,
      expectedVersion: detail.version,
      operationId: nonce(++sequence),
      ...extra,
    });
  }
  async function release(order: BasketOrder) {
    await command(order, "claim");

    const detail = (await t.query(api.operations.fulfillment.detail, {
      ...basic(manager.scope),
      order,
    }))!;
    for (const item of detail.items) {
      if (!item.prepared) await command(order, "prepare", { key: item.key });
      await command(order, "check", { key: item.key, checked: true });
    }
    const correctionScope = { ...basic(manager.scope), order };
    let corrected = (await t.query(
      api.operations.fulfillment.detail,
      correctionScope,
    ))!;
    for (const issue of corrected.corrections.filter((i) => i.canCorrect)) {
      await t.mutation(api.operations.fulfillment.correctionChange, {
        ...correctionScope,
        action: "correct",
        correctionId: issue.id,
        expectedVersion: corrected.version,
        expectedFingerprint: corrected.reviewFingerprint,
        operationId: nonce(++sequence),
      });
      corrected = (await t.query(
        api.operations.fulfillment.detail,
        correctionScope,
      ))!;
    }
    await command(order, "release");
  }
  async function available(order: BasketOrder, scope = manager.scope) {
    return t.query(returnApi.availability, { ...scope, order });
  }
  async function payload(
    order: BasketOrder,
    target: "cozinha" | "atendimento" | "separacao",
    reason = "Refazer preparo solicitado",
  ) {
    return {
      ...manager.scope,
      order,
      target,
      reason,
      expectedFingerprint: (await available(order)).fingerprint,
      operationId: nonce(++sequence),
    };
  }
  async function table() {
    await t.mutation(api.venda.mesas.saveSettings, {
      ...basic(manager.scope),
      expectedVersion: 0,
      requestId: nonce(++sequence),
      activeKeys: ["salao:01"],
      groups: [],
    });
    const opened = await t.mutation(api.venda.mesas.openComanda, {
      ...basic(manager.scope),
      expectedVersion: 1,
      requestId: nonce(++sequence),
      tableKey: "salao:01",
      clientId: products.clientId,
    });
    const detail = () =>
      t.query(api.venda.mesas.detail, {
        ...basic(manager.scope),
        comandaId: opened.comandaId!,
      });
    await t.mutation(api.venda.mesas.addItem, {
      ...basic(manager.scope),
      comandaId: opened.comandaId!,
      expectedVersion: (await detail()).version,
      requestId: nonce(++sequence),
      productId: products.kitchenId,
    });
    await t.mutation(api.venda.mesas.registerRound, {
      ...basic(manager.scope),
      comandaId: opened.comandaId!,
      expectedVersion: (await detail()).version,
      requestId: nonce(++sequence),
    });
    const order = {
      kind: "presencial" as const,
      pedidoId: (await detail()).pedidoId,
    };
    await release(order);
    return { order, comandaId: opened.comandaId! };
  }
  return {
    t,
    manager,
    attendant,
    producer,
    otherUnit,
    products,
    catalog,
    table,
    available,
    payload,
    release,
    command,
  };
}

const mediaApi = (
  anyApi as unknown as ApiFromModules<{
    "operations/reasonMedia": typeof mediaModule;
  }>
).operations.reasonMedia;
const expire = makeFunctionReference<
  "mutation",
  { attachmentId: Id<"operationalReasonAttachments"> },
  null
>("operations/reasonMedia:expireUpload");
type Fixture = Awaited<ReturnType<typeof fixture>>;
function scopeFor(
  f: Fixture,
  order: BasketOrder,
  purpose: "return" | "report" = "return",
): ReasonMediaScope {
  return { ...f.manager.scope, order, purpose };
}
const png = new Blob(
  [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])],
  { type: "image/png" },
);
async function upload(
  f: Fixture,
  scope: ReasonMediaScope,
  blob = png,
  kind: "image" | "audio" | "video" = "image",
) {
  const ticket = await f.t.mutation(mediaApi.prepareUpload, {
    scope,
    kind,
    contentType: blob.type,
    size: blob.size,
    fileName: "../evidencia",
  });
  const metadata = new TextEncoder().encode(
    JSON.stringify({
      scope,
      attachmentId: ticket.attachmentId,
      operationId: nonce(999),
      contentType: blob.type,
    }),
  );
  const length = new ArrayBuffer(4);
  new DataView(length).setUint32(0, metadata.length, false);
  const response = await f.t.fetch("/operations/reason-media", {
    method: "POST",
    headers: { "Content-Type": "application/x-alvorada-chat-upload" },
    body: new Blob([length, metadata, blob]),
  });
  return { ticket, response };
}
function read(
  f: Fixture,
  scope: ReasonMediaScope,
  id: Id<"operationalReasonAttachments">,
) {
  return f.t.fetch("/operations/reason-media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scope, attachmentId: id }),
  });
}
it("DEC639 anexa foto, vídeo e áudio ao problema registrado em Prontos do Delivery", async () => {
  const f = await fixture();
  const { order } = await f.catalog();
  await f.t.run(async ctx => {
    const request = (await ctx.db.get(order.requestId))!;
    await ctx.db.patch(request._id, { delivery: { ...request.delivery, fulfillment: "delivery" } });
    const conference = (await ctx.db.query("orderConferences").unique())!;
    await ctx.db.patch(conference._id, { state: "claimed", released: undefined, service: undefined });
  });
  const reviewScope = { ...basic(f.manager.scope), order };
  const mediaScope = { ...reviewScope, mode: "separacao", purpose: "report", readyDeliveryReport: true } as const;
  const files = [
    ["image", png],
    ["video", new Blob([new Uint8Array([0, 0, 0, 0]), "ftypconteudo"], { type: "video/mp4" })],
    ["audio", new Blob(["OggSconteudo"], { type: "audio/ogg" })],
  ] as const;
  const ids: Id<"operationalReasonAttachments">[] = [];
  for (const [kind, file] of files) {
    const { ticket, response } = await upload(f, mediaScope, file, kind);
    expect(response.status).toBe(200);
    ids.push(ticket.attachmentId);
  }
  const report = (anyApi as unknown as ApiFromModules<{
    "operations/fulfillment": typeof import("./fulfillment");
  }>).operations.fulfillment.reportReadyDeliveryProblem;
  const current = (await f.t.query(api.operations.fulfillment.detail, reviewScope))!;
  const operationId = nonce(895);
  await f.t.mutation(report, { ...reviewScope, operationId, expectedVersion: current.version,
    expectedFingerprint: current.reviewFingerprint, code: "package", itemKey: "misto", quantity: 1, attachmentIds: ids });
  const updated = (await f.t.query(api.operations.fulfillment.detail, reviewScope))!;
  expect(updated.corrections.find(issue => issue.id === operationId)?.attachmentIds).toEqual(ids);
  for (const [index, [, file]] of files.entries()) {
    const opened = await read(f, mediaScope, ids[index]);
    expect(opened.status).toBe(200);
    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(new Uint8Array(await file.arrayBuffer()));
  }
  const { order: otherOrder } = await f.catalog(false);
  await expect(upload(f, { ...mediaScope, order: otherOrder })).rejects.toThrow("reason_media_unavailable");
});
describe("DEC627: retorno de pedido pago com foto", () => {
  async function paidDelivery(stage: "preparing" | "ready" = "preparing") {
    const f = await fixture();
    const { order, orderId } = await f.catalog();
    const financialId = await f.t.run(async ctx => {
      const request = (await ctx.db.get(order.requestId))!;
      await ctx.db.patch(request._id, { delivery: { ...request.delivery, fulfillment: "delivery" } });
      if (stage === "preparing") {
        const conference = (await ctx.db.query("orderConferences").unique())!;
        await ctx.db.patch(conference._id, { state: "pending", released: undefined });
      }
      const fact = { actor: { operatorId: f.manager.id, name: "Gerente fictício", role: "gerente" }, at: Date.now() };
      return ctx.db.insert("orderFinancialRecords", {
        unit: "matriz", order, orderKey: `catalog:${order.requestId}`, state: "pending", version: 1, updatedAt: fact.at,
        receipt: { method: "pix", amountCents: 1400, tenderCents: null, changeCents: null, terminal: null, reference: "Pix preservado", fact },
      });
    });
    const scope = scopeFor(f, order);
    return { ...f, order, orderId, financialId, scope };
  }
  it.each(["preparing", "ready"] as const)("reserva e envia a foto por HTTP, retorna para %s e preserva Pix, histórico e replay", async stage => {
    const f = await paidDelivery(stage);
    const before = await f.t.run(async ctx => ({ finance: await ctx.db.get(f.financialId), accepted: await ctx.db.get(f.orderId) }));
    const { ticket, response } = await upload(f, f.scope);
    expect(response.status).toBe(200);
    expect((await read(f, f.scope, ticket.attachmentId)).status).toBe(403);
    expect((await f.t.run(ctx => ctx.db.get(ticket.attachmentId)))!.state).toBe("ready");
    expect(await f.t.run(ctx => ctx.db.get(f.financialId))).toEqual(before.finance);
    const target = stage === "ready" ? "separacao" : "cozinha";
    const command = { ...(await f.payload(f.order, target, "Teste de sistema com foto")), itemKey: "misto", requiresReturn: true,
      returnStage: stage, returnTarget: target, attachmentIds: [ticket.attachmentId] };
    const saved = await f.t.mutation(returnApi.apply, command);
    expect(await f.t.mutation(returnApi.apply, command)).toEqual(saved);
    const after = await f.t.run(async ctx => ({ finance: await ctx.db.get(f.financialId), accepted: await ctx.db.get(f.orderId),
      media: await ctx.db.get(ticket.attachmentId), events: await ctx.db.query("orderSectorReturnEvents").collect() }));
    expect(after.finance).toEqual(before.finance);
    expect(after.accepted!.receipt).toEqual(before.accepted!.receipt);
    expect(after.accepted!.workItems!.find(item => item.itemKey === "pao")).toEqual(before.accepted!.workItems!.find(item => item.itemKey === "pao"));
    expect(after.accepted!.workItems!.find(item => item.itemKey === "misto")!.state).toBe(stage === "preparing" ? "pending" : "complete");
    expect(after.media!.state).toBe("attached");
    expect(after.events).toHaveLength(1);
    expect(JSON.parse(after.events[0].before).finance).toEqual(JSON.parse(after.events[0].after).finance);
    const history = await f.t.query(returnApi.history, { ...f.manager.scope, order: f.order, paginationOpts: { cursor: null, numItems: 20 } });
    expect(history.page).toHaveLength(1);
    expect(history.page[0]).toMatchObject({ reason: "Teste de sistema com foto", attachmentIds: [ticket.attachmentId], fact: { actor: { operatorId: f.manager.id } } });
    const file = await read(f, f.scope, ticket.attachmentId);
    expect(file.status).toBe(200);
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array(await png.arrayBuffer()));
    expect(file.headers.get("Cache-Control")).toContain("no-store");
    const unavailable = await f.available(f.order);
    expect(unavailable.stage).toBe(stage === "preparing" ? "Em preparo" : "Prontos");
  });
  it("não vincula ao pedido pago uma foto de outro pedido", async () => {
    const f = await paidDelivery();
    const { order: otherOrder } = await f.catalog(false, ["misto"]);
    const { ticket, response } = await upload(f, scopeFor(f, otherOrder));
    expect(response.status).toBe(200);
    const before = await f.t.run(ctx => ctx.db.get(f.financialId));
    await expect(f.t.mutation(returnApi.apply, { ...(await f.payload(f.order, "cozinha")), itemKey: "misto", requiresReturn: true,
      returnStage: "preparing", returnTarget: "cozinha", attachmentIds: [ticket.attachmentId] })).rejects.toThrow("reason_media_unavailable");
    expect(await f.t.run(ctx => ctx.db.get(f.financialId))).toEqual(before);
    expect(await f.t.run(ctx => ctx.db.query("orderSectorReturnEvents").collect())).toEqual([]);
    expect((await f.t.run(ctx => ctx.db.get(ticket.attachmentId)))!.state).toBe("ready");
  });
  it.each(["permission", "unit", "finalized", "departed"])("mantém a recusa de anexos no pedido pago: %s", async blocked => {
    const f = await paidDelivery();
    const scope = { ...f.scope, ...(blocked === "permission" ? { credential: f.attendant.scope.credential } : {}),
      ...(blocked === "unit" ? { unit: "filial" } : {}) };
    if (blocked === "finalized" || blocked === "departed") await f.t.run(async ctx => {
      const finance = (await ctx.db.get(f.financialId))!;
      const fact = finance.receipt!.fact;
      if (blocked === "finalized") await ctx.db.patch(finance._id, { finalized: fact });
      else await ctx.db.insert("orderDispatches", { unit: "matriz", order: f.order, orderKey: `catalog:${f.order.requestId}`, state: "en_route", version: 1,
        assignedTo: f.manager.id, assignedName: "Gerente fictício", assigned: fact, departed: fact });
    });
    const before = await f.t.run(ctx => ctx.db.get(f.financialId));
    await expect(f.t.mutation(mediaApi.prepareUpload, { scope, kind: "image", fileName: "foto.png", contentType: png.type, size: png.size })).rejects.toThrow();
    expect(await f.t.run(ctx => ctx.db.query("operationalReasonAttachments").collect())).toEqual([]);
    expect(await f.t.run(ctx => ctx.db.get(f.financialId))).toEqual(before);
  });
  it("revalida saída entre reserva e envio e impede confirmar o retorno", async () => {
    const f = await paidDelivery();
    const ticket = await f.t.mutation(mediaApi.prepareUpload, { scope: f.scope, kind: "image", fileName: "foto.png", contentType: png.type, size: png.size });
    await f.t.run(async ctx => {
      const finance = (await ctx.db.get(f.financialId))!;
      const fact = finance.receipt!.fact;
      await ctx.db.insert("orderDispatches", { unit: "matriz", order: f.order, orderKey: `catalog:${f.order.requestId}`, state: "en_route", version: 1,
        assignedTo: f.manager.id, assignedName: "Gerente fictício", assigned: fact, departed: fact });
    });
    await expect(f.t.query(mediaApi.uploadTicket, { scope: f.scope, attachmentId: ticket.attachmentId })).rejects.toThrow("reason_media_unavailable");
    await expect(f.t.mutation(returnApi.apply, { ...(await f.payload(f.order, "cozinha")), itemKey: "misto", requiresReturn: true,
      returnStage: "preparing", attachmentIds: [ticket.attachmentId] })).rejects.toThrow("sector_return_unavailable");
    expect((await f.t.run(ctx => ctx.db.get(ticket.attachmentId)))!.state).toBe("reserved");
    expect(await f.t.run(ctx => ctx.db.query("orderSectorReturnEvents").collect())).toEqual([]);
  });
});

describe("DEC402/403: motivo multimídia privado e retorno factual", () => {
  it.each([
    ["image", png],
    ["audio", new Blob(["OggSconteudo"], { type: "audio/ogg" })],
    [
      "video",
      new Blob([new Uint8Array([0, 0, 0, 0]), "ftypconteudo"], {
        type: "video/mp4",
      }),
    ],
  ] as const)(
    "vincula %s só na confirmação e conserva Corrigido e nova conferência",
    async (kind, file) => {
      const f = await fixture(),
        { order } = await f.catalog(false, ["misto"]),
        scope = scopeFor(f, order);
      const { ticket, response } = await upload(f, scope, file, kind);
      expect(response.status).toBe(200);
      expect((await read(f, scope, ticket.attachmentId)).status).toBe(403);
      const command = {
        ...(await f.payload(order, "cozinha")),
        itemKey: "misto",
        requiresReturn: false,
        attachmentIds: [ticket.attachmentId],
      };
      await f.t.mutation(returnApi.apply, command);
      await f.t.mutation(returnApi.apply, command);
      const detail = (await f.t.query(api.operations.fulfillment.detail, {
        ...basic(f.manager.scope),
        order,
      }))!;
      expect(detail.corrections[0].attachmentIds).toEqual([
        ticket.attachmentId,
      ]);
      expect(detail.correctionsPending).toBe(true);
      expect(detail.released).toBeNull();
      const opened = await read(f, scope, ticket.attachmentId);
      expect(opened.status).toBe(200);
      expect(opened.headers.get("Cache-Control")).toContain("no-store");
      expect((await opened.blob()).size).toBe(file.size);
      await expect(
        f.t.mutation(mediaApi.cancelUpload, {
          scope,
          attachmentId: ticket.attachmentId,
        }),
      ).rejects.toThrow();
      await f.command(order, "claim");
      await f.command(order, "prepare", { key: "misto" });
      const prepared = (await f.t.query(api.operations.fulfillment.detail, {
        ...basic(f.manager.scope),
        order,
      }))!;
      await f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...basic(f.manager.scope),
        order,
        action: "correct",
        correctionId: prepared.corrections[0].id,
        expectedVersion: prepared.version,
        expectedFingerprint: prepared.reviewFingerprint,
        operationId: nonce(998),
      });
      const corrected = (await f.t.query(api.operations.fulfillment.detail, {
        ...basic(f.manager.scope),
        order,
      }))!;
      expect(corrected.needsReconference).toBe(true);
      expect(corrected.confirmed).toBeNull();
      expect(corrected.released).toBeNull();
      const records = await f.t.run((ctx) =>
        ctx.db.query("operationalReasonAttachments").collect(),
      );
      expect(records).toHaveLength(1);
      expect(JSON.stringify(records)).not.toContain(scope.credential);
    },
  );
  it("foto sem texto não satisfaz motivo e não consome anexo em comando recusado", async () => {
    const f = await fixture(),
      { order } = await f.catalog(false, ["misto"]),
      scope = scopeFor(f, order);
    const { ticket } = await upload(f, scope);
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(order, "cozinha", " ")),
        itemKey: "misto",
        requiresReturn: false,
        attachmentIds: [ticket.attachmentId],
      }),
    ).rejects.toThrow("sector_return_reason_required");
    expect(
      (await f.t.run((ctx) => ctx.db.get(ticket.attachmentId)))?.state,
    ).toBe("ready");
  });
  it("recusa autor, pedido, unidade, sessão e posto sem acesso ao arquivo", async () => {
    const f = await fixture(),
      { order } = await f.catalog(false, ["misto"]),
      scope = scopeFor(f, order),
      { order: otherOrder } = await f.catalog(false, ["misto"]);
    await expect(
      f.t.mutation(mediaApi.prepareUpload, {
        scope: { ...scope, credential: f.attendant.scope.credential },
        kind: "image",
        fileName: "foto.png",
        contentType: "image/png",
        size: png.size,
      }),
    ).rejects.toThrow();
    const { ticket } = await upload(f, scope);
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(otherOrder, "cozinha")),
        itemKey: "misto",
        requiresReturn: false,
        attachmentIds: [ticket.attachmentId],
      }),
    ).rejects.toThrow("reason_media_unavailable");
    await f.t.mutation(returnApi.apply, {
      ...(await f.payload(order, "cozinha")),
      itemKey: "misto",
      requiresReturn: false,
      attachmentIds: [ticket.attachmentId],
    });
    for (const invalid of [
      { ...scope, credential: f.otherUnit.scope.credential },
      { ...scope, credential: nonce(1) },
      { ...scope, credential: f.producer.scope.credential },
      { ...scope, order: otherOrder },
    ])
      expect((await read(f, invalid, ticket.attachmentId)).status).toBe(403);
    await f.t.run((ctx) =>
      ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: f.producer.id,
        stations: ["tradicionais"],
        version: 1,
        updatedAt: Date.now(),
        updatedBy: f.manager.id,
      }),
    );
    expect(
      (
        await read(
          f,
          { ...scope, credential: f.producer.scope.credential },
          ticket.attachmentId,
        )
      ).status,
    ).toBe(200);
    await f.t.run((ctx) =>
      ctx.db.patch(f.producer.id, { role: "sem-acesso-operacional" }),
    );
    expect(
      (
        await read(
          f,
          { ...scope, credential: f.producer.scope.credential },
          ticket.attachmentId,
        )
      ).status,
    ).toBe(403);
  });
  it("cancela e expira reservas, valida MIME tamanho assinatura e cinco anexos", async () => {
    const f = await fixture(),
      { order } = await f.catalog(false, ["misto"]),
      scope = scopeFor(f, order);
    await expect(
      f.t.mutation(mediaApi.prepareUpload, {
        scope,
        kind: "video",
        fileName: "x.mp4",
        contentType: "video/mp4",
        size: 25 * 1024 * 1024 + 1,
      }),
    ).rejects.toThrow();
    await expect(
      f.t.mutation(mediaApi.prepareUpload, {
        scope,
        kind: "image",
        fileName: "x.html",
        contentType: "text/html",
        size: 10,
      }),
    ).rejects.toThrow();
    const invalid = await upload(
      f,
      scope,
      new Blob(["notpng"], { type: "image/png" }),
    );
    expect(invalid.response.status).toBe(403);
    const { ticket } = await upload(f, scope);
    await f.t.mutation(mediaApi.cancelUpload, {
      scope,
      attachmentId: ticket.attachmentId,
    });
    expect(
      (await f.t.run((ctx) => ctx.db.get(ticket.attachmentId)))?.storageId,
    ).toBeUndefined();
    const second = await upload(f, scope);
    await f.t.run((ctx) =>
      ctx.db.patch(second.ticket.attachmentId, { expiresAt: Date.now() - 1 }),
    );
    await f.t.mutation(expire, { attachmentId: second.ticket.attachmentId });
    expect(
      (await f.t.run((ctx) => ctx.db.get(second.ticket.attachmentId)))?.state,
    ).toBe("expired");
    const third = await upload(f, scope);
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(order, "cozinha")),
        itemKey: "misto",
        requiresReturn: false,
        attachmentIds: Array(6).fill(third.ticket.attachmentId),
      }),
    ).rejects.toThrow("reason_media_unavailable");
  });
  it("mostra etapa canônica e reabre só a conferência escolhida, sem refazer o preparo", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog(true, ["misto"]);
    const available = await f.available(order);
    expect(available.stage).toBe("Prontos");
    expect(available.items[0].returnTargets.map((t) => t.value)).toContain(
      "separacao",
    );
    const before = await f.t.run((ctx) => ctx.db.get(orderId));
    await f.t.mutation(returnApi.apply, {
      ...(await f.payload(order, "atendimento")),
      itemKey: "misto",
      requiresReturn: true,
      returnTarget: "separacao",
    });
    const after = await f.t.run((ctx) => ctx.db.get(orderId));
    expect(after?.workItems).toEqual(before?.workItems);
    expect(after?.preparationReadyAt).toBe(before?.preparationReadyAt);
    const detail = (await f.t.query(api.operations.fulfillment.detail, {
      ...basic(f.manager.scope),
      order,
    }))!;
    expect(detail.corrections[0].target).toBe("atendimento");
    expect(detail.corrections[0].requiresReturn).toBe(false);
    expect(detail.released).toBeNull();
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(order, "atendimento")),
        itemKey: "misto",
        requiresReturn: true,
        returnTarget: "atendimento",
      }),
    ).rejects.toThrow("sector_return_unavailable");
  });
});

describe("DEC402: anexos do problema na conferência", () => {
  it("exige o conferidor autorizado e aceita áudio como motivo sem digitação", async () => {
    const f = await fixture(),
      { order } = await f.catalog(false, ["misto"]);
    await f.command(order, "claim");
    const reportScope = scopeFor(f, order, "report");
    await expect(
      f.t.mutation(mediaApi.prepareUpload, {
        scope: { ...reportScope, credential: f.attendant.scope.credential },
        kind: "audio",
        fileName: "motivo.ogg",
        contentType: "audio/ogg",
        size: 10,
      }),
    ).rejects.toThrow();
    const detail = (await f.t.query(api.operations.fulfillment.detail, {
      ...basic(f.manager.scope),
      order,
    }))!;
    const command = {
      ...basic(f.manager.scope),
      order,
      action: "report" as const,
      itemKey: "misto",
      target: "atendimento" as const,
      requiresReturn: false,
      expectedVersion: detail.version,
      expectedFingerprint: detail.reviewFingerprint,
      operationId: nonce(992),
      note: "Embalagem danificada",
    };
    const unrelated = await upload(f, scopeFor(f, order));
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...command,
        attachmentIds: [unrelated.ticket.attachmentId],
      }),
    ).rejects.toThrow("reason_media_unavailable");
    const proper = await upload(
      f,
      reportScope,
      new Blob(["OggSmotivo"], { type: "audio/ogg" }),
      "audio",
    );
    expect(proper.response.status).toBe(200);
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...command,
      note: " ",
      attachmentIds: [proper.ticket.attachmentId],
    });
    const result = (await f.t.query(api.operations.fulfillment.detail, {
      ...basic(f.manager.scope),
      order,
    }))!;
    expect(result.corrections[0].attachmentIds).toEqual([
      proper.ticket.attachmentId,
    ]);
    expect(result.corrections[0].reason).toBe("");
    expect(result.impediment).toBe("Motivo em áudio");
    expect(result.released).toBeNull();
    expect(result.needsReconference).toBe(true);
    expect(
      (await read(f, reportScope, proper.ticket.attachmentId)).status,
    ).toBe(200);
  });
});

const ogg = new Blob(["OggSmotivo de exemplo"], { type: "audio/ogg" });
describe("DEC403: texto OU áudio validado no servidor", () => {
  it("foto isolada não substitui motivo no preparo ou no problema da conferência", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog(false, ["misto"]);
    await f.t.mutation(api.catalog.preparation.advance, {
      ...basic(f.manager.scope),
      unit: "matriz",
      mode: "producao",
      sector: "cozinha",
      orderId,
      itemKey: "misto",
      action: "start",
      expectedVersion: 0,
    });
    const image = await upload(f, scopeFor(f, order));
    const current = await f.t.query(preparationApi.availability, {
      ...f.manager.scope,
      order,
    });
    await expect(
      f.t.mutation(preparationApi.apply, {
        ...f.manager.scope,
        order,
        itemKey: "misto",
        reason: "",
        attachmentIds: [image.ticket.attachmentId],
        expectedFingerprint: current.fingerprint,
        operationId: nonce(4035),
      }),
    ).rejects.toThrow("sector_return_invalid");
    await f.command(order, "claim");
    const row = (await f.t.query(api.operations.fulfillment.detail, {
      ...basic(f.manager.scope),
      order,
    }))!;
    const photo = await upload(f, scopeFor(f, order, "report"));
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...basic(f.manager.scope),
        order,
        action: "report",
        itemKey: "misto",
        target: "cozinha",
        requiresReturn: true,
        note: "",
        attachmentIds: [photo.ticket.attachmentId],
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(4036),
      }),
    ).rejects.toThrow("conference_invalid");
    expect(
      (await f.t.run((ctx) => ctx.db.get(photo.ticket.attachmentId)))?.state,
    ).toBe("ready");
    const invalid = await upload(
      f,
      scopeFor(f, order),
      new Blob(["notogg"], { type: "audio/ogg" }),
      "audio",
    );
    expect(invalid.response.status).toBe(403);
  });
  it("aceita áudio sem texto também no pedido presencial de mesa", async () => {
    const f = await fixture(),
      { order } = await f.table();
    const scope = scopeFor(f, order),
      { ticket } = await upload(f, scope, ogg, "audio");
    const available = await f.available(order);
    await f.t.mutation(returnApi.apply, {
      ...(await f.payload(order, "cozinha", "")),
      itemKey: available.items[0].key,
      requiresReturn: false,
      attachmentIds: [ticket.attachmentId],
    });
    const row = (await f.t.query(api.operations.fulfillment.detail, {
      ...basic(f.manager.scope),
      order,
    }))!;
    expect(row.corrections[0]).toMatchObject({
      reason: "",
      attachmentIds: [ticket.attachmentId],
    });
    expect(row.impediment).toBe("Motivo em áudio");
    expect(row.released).toBeNull();
    expect((await read(f, scope, ticket.attachmentId)).status).toBe(200);
  });
  it.each(["", "Conferir embalagem"])(
    "retorno aceita áudio, texto=%s, e repete sem duplicar",
    async (reason) => {
      const f = await fixture(),
        { order } = await f.catalog(false, ["misto"]);
      const scope = scopeFor(f, order),
        { ticket } = await upload(f, scope, ogg, "audio");
      const command = {
        ...(await f.payload(order, "cozinha", reason)),
        itemKey: "misto",
        requiresReturn: false,
        attachmentIds: [ticket.attachmentId],
      };
      const saved = await f.t.mutation(returnApi.apply, command);
      expect(await f.t.mutation(returnApi.apply, command)).toEqual(saved);
      const row = (await f.t.query(api.operations.fulfillment.detail, {
        ...basic(f.manager.scope),
        order,
      }))!;
      expect(row.corrections[0].reason).toBe(reason);
      expect(row.impediment).toBe(reason || "Motivo em áudio");
      expect(row.confirmed).toBeNull();
      expect(row.released).toBeNull();
      const history = await f.t.query(returnApi.history, {
        ...f.manager.scope,
        order,
        paginationOpts: { cursor: null, numItems: 20 },
      });
      expect(history.page).toHaveLength(1);
      expect(history.page[0].attachmentIds).toEqual([ticket.attachmentId]);
      expect((await read(f, scope, ticket.attachmentId)).status).toBe(200);
      await expect(
        f.t.mutation(returnApi.apply, {
          ...(await f.payload(order, "cozinha", "")),
          itemKey: "misto",
          requiresReturn: false,
          attachmentIds: [ticket.attachmentId],
        }),
      ).rejects.toThrow("reason_media_unavailable");
    },
  );
  it.each([
    "reserved",
    "expired",
    "cancelled",
    "missing-storage",
    "other-author",
    "wrong-purpose",
    "image-kind",
  ])("não aceita áudio %s como motivo e não retorna etapa", async (invalid) => {
    const f = await fixture(),
      { order } = await f.catalog(false, ["misto"]),
      scope = scopeFor(f, order);
    const { ticket } = await upload(f, scope, ogg, "audio");
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(ticket.attachmentId))!;
      if (invalid === "missing-storage")
        await ctx.storage.delete(row.storageId!);
      else if (invalid === "expired")
        await ctx.db.patch(row._id, { expiresAt: Date.now() - 1 });
      else if (invalid === "other-author")
        await ctx.db.patch(row._id, { uploaderId: f.attendant.id });
      else if (invalid === "wrong-purpose")
        await ctx.db.patch(row._id, { purpose: "report" });
      else if (invalid === "image-kind")
        await ctx.db.patch(row._id, { kind: "image" });
      else
        await ctx.db.patch(row._id, {
          state: invalid as "reserved" | "cancelled",
        });
    });
    const before = await f.available(order);
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(order, "cozinha", "")),
        itemKey: "misto",
        requiresReturn: false,
        attachmentIds: [ticket.attachmentId],
      }),
    ).rejects.toThrow();
    expect((await f.available(order)).fingerprint).toBe(before.fingerprint);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderSectorReturnEvents").collect()),
    ).toHaveLength(0);
  });
  it("não aceita vídeo, texto curto, vazio ou acima do limite sem motivo válido", async () => {
    const f = await fixture(),
      { order } = await f.catalog(false, ["misto"]),
      scope = scopeFor(f, order);
    const video = new Blob([new Uint8Array([0, 0, 0, 0]), "ftypconteudo"], {
      type: "video/mp4",
    });
    const { ticket } = await upload(f, scope, video, "video");
    for (const reason of ["", "ab", "x".repeat(501)])
      await expect(
        f.t.mutation(returnApi.apply, {
          ...(await f.payload(order, "cozinha", reason)),
          itemKey: "misto",
          requiresReturn: false,
          attachmentIds: [ticket.attachmentId],
        }),
      ).rejects.toThrow("sector_return_reason_required");
    const audio = await upload(f, scope, ogg, "audio");
    await expect(
      f.t.mutation(returnApi.apply, {
        ...(await f.payload(order, "cozinha", "x".repeat(501))),
        itemKey: "misto",
        requiresReturn: false,
        attachmentIds: [audio.ticket.attachmentId],
      }),
    ).rejects.toThrow("sector_return_reason_required");
    for (const reason of ["", "ab"])
      await expect(
        f.t.mutation(returnApi.apply, {
          ...(await f.payload(order, "cozinha", reason)),
          itemKey: "misto",
          requiresReturn: false,
        }),
      ).rejects.toThrow("sector_return_reason_required");
  });
  it("retorno de item em andamento aceita áudio e conserva autorização e idempotência", async () => {
    const f = await fixture(),
      { order, orderId } = await f.catalog(false, ["misto"]);
    await f.t.mutation(api.catalog.preparation.advance, {
      ...basic(f.manager.scope),
      unit: "matriz",
      mode: "producao",
      sector: "cozinha",
      orderId,
      itemKey: "misto",
      action: "start",
      expectedVersion: 0,
    });
    const scope = scopeFor(f, order),
      { ticket } = await upload(f, scope, ogg, "audio");
    const current = await f.t.query(preparationApi.availability, {
      ...f.manager.scope,
      order,
    });
    const command = {
      ...f.manager.scope,
      order,
      itemKey: "misto",
      target: "cozinha" as const,
      requiresReturn: true,
      reason: "",
      attachmentIds: [ticket.attachmentId],
      expectedFingerprint: current.fingerprint,
      operationId: nonce(4031),
    };
    await expect(
      f.t.mutation(preparationApi.apply, {
        ...command,
        credential: f.attendant.scope.credential,
      }),
    ).rejects.toThrow("client_forbidden");
    const saved = await f.t.mutation(preparationApi.apply, command);
    expect(await f.t.mutation(preparationApi.apply, command)).toEqual(saved);
    const row = (await f.t.query(api.operations.fulfillment.detail, {
      ...basic(f.manager.scope),
      order,
    }))!;
    expect(row.corrections[0]).toMatchObject({
      reason: "",
      attachmentIds: [ticket.attachmentId],
      requiresReturn: true,
      authorized: { returnId: saved.id },
    });
    expect(row.correctionsPending).toBe(true);
    expect(row.impediment).toBe("Motivo em áudio");
  });
  it("áudio de outro conferidor exige gerência para retornar e mantém Corrigido e nova conferência", async () => {
    const f = await fixture(),
      { order } = await f.catalog(true, ["misto"]);
    // Reopen only conference, then designate a different existing eligible operator.
    await f.t.mutation(returnApi.apply, {
      ...(await f.payload(order, "separacao")),
      itemKey: "misto",
      requiresReturn: true,
      returnTarget: "separacao",
    });
    await f.t.run(async (ctx) => {
      await ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: f.producer.id,
        stations: ["separacao", "tradicionais"],
        version: 1,
        updatedAt: Date.now(),
        updatedBy: f.manager.id,
      });
      const row = (await ctx.db.query("orderConferences").collect())[0];
      await ctx.db.patch(row._id, {
        corrections: [],
        owner: undefined,
        designated: {
          operatorId: f.producer.id,
          name: "Produção fictícia",
          role: "producao",
        },
      });
    });
    const scope = {
      ...scopeFor(f, order, "report"),
      credential: f.producer.scope.credential,
    };
    const { ticket } = await upload(f, scope, ogg, "audio");
    const detail = async () =>
      (await f.t.query(api.operations.fulfillment.detail, {
        ...basic(f.manager.scope),
        order,
      }))!;
    let row = await detail();
    const report = {
      ...basic(f.producer.scope),
      order,
      action: "report" as const,
      itemKey: "misto",
      target: "cozinha" as const,
      requiresReturn: true,
      note: "",
      attachmentIds: [ticket.attachmentId],
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(4032),
    };
    await f.t.mutation(api.operations.fulfillment.correctionChange, report);
    expect(
      await f.t.mutation(api.operations.fulfillment.correctionChange, report),
    ).toBeTruthy();
    row = await detail();
    expect(row.corrections[0].canAuthorize).toBe(true);
    const authorization = {
      ...basic(f.manager.scope),
      order,
      action: "authorize" as const,
      correctionId: row.corrections[0].id,
      returnFingerprint: row.corrections[0].returnFingerprint!,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(4033),
    };
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...authorization,
        credential: f.producer.scope.credential,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(
      api.operations.fulfillment.correctionChange,
      authorization,
    );
    row = await detail();
    expect(row.corrections[0].authorized).toBeTruthy();
    expect(row.corrections[0].reason).toBe("");
    expect(row.released).toBeNull();
    // Physical preparation and correction are distinct; only a new conference releases.
    await f.command(order, "claim");
    await f.command(order, "prepare", { key: "misto" });
    row = await detail();
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...basic(f.manager.scope),
      order,
      action: "correct",
      correctionId: row.corrections[0].id,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(4034),
    });
    row = await detail();
    expect(row.needsReconference).toBe(true);
    expect(row.confirmed).toBeNull();
    expect(row.released).toBeNull();
    expect((await read(f, scope, ticket.attachmentId)).status).toBe(200);
  });
});
