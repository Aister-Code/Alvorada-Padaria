import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { enqueueConference } from "./fulfillment";
import { invalidatePaperPreparation } from "./paperPreparationModel";
import { api } from "../_generated/api";
import { dispatchKey } from "./dispatchContracts";
import { storePin, verifyPin } from "../auth/pins";
import { enqueuePresencialItems } from "../venda/presencialPreparation";
import { productionPrintSnapshot } from "./productionPrints";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
import { operationalCardSummary } from "./orderCardHelpers";
import { readyDeliveryBag } from "./conferenceCorrectionContracts";
type PaperApi = ApiFromModules<{
  paper: typeof import("./paperPreparation");
}>["paper"];
const detail = makeFunctionReference<
  "query",
  PaperApi["detail"]["_args"],
  PaperApi["detail"]["_returnType"]
>("operations/paperPreparation:detail");
const change = makeFunctionReference<
  "mutation",
  PaperApi["change"]["_args"],
  PaperApi["change"]["_returnType"]
>("operations/paperPreparation:change");
type FulfillmentApi = ApiFromModules<{ fulfillment: typeof import("./fulfillment") }>["fulfillment"];
const reviewCorrection = makeFunctionReference<
  "mutation", FulfillmentApi["reviewReadyDeliveryCorrection"]["_args"], FulfillmentApi["reviewReadyDeliveryCorrection"]["_returnType"]
>("operations/fulfillment:reviewReadyDeliveryCorrection");
const reportProblem = makeFunctionReference<
  "mutation", FulfillmentApi["reportReadyDeliveryProblem"]["_args"], FulfillmentApi["reportReadyDeliveryProblem"]["_returnType"]
>("operations/fulfillment:reportReadyDeliveryProblem");
const confirmProblems = makeFunctionReference<
  "mutation", FulfillmentApi["confirmReadyDeliveryCorrections"]["_args"], FulfillmentApi["confirmReadyDeliveryCorrections"]["_returnType"]
>("operations/fulfillment:confirmReadyDeliveryCorrections");
const confirmPackaging = makeFunctionReference<"mutation", FulfillmentApi["confirmStockPackaging"]["_args"]>(
  "operations/fulfillment:confirmStockPackaging");
type PreparingApi = ApiFromModules<{ preparing: typeof import("./preparingDelivery") }>["preparing"];
const preparingDetail = makeFunctionReference<"query", PreparingApi["detail"]["_args"], PreparingApi["detail"]["_returnType"]>("operations/preparingDelivery:detail");
const preparingOverview = makeFunctionReference<"query", PreparingApi["overview"]["_args"], PreparingApi["overview"]["_returnType"]>("operations/preparingDelivery:overview");
const preparingReport = makeFunctionReference<"mutation", PreparingApi["report"]["_args"], PreparingApi["report"]["_returnType"]>("operations/preparingDelivery:report");
const preparingChange = makeFunctionReference<"mutation", PreparingApi["change"]["_args"], PreparingApi["change"]["_returnType"]>("operations/preparingDelivery:change");
const modules = {
  "./operations/paperPreparation.ts": () => import("./paperPreparation"),
  "./operations/preparingDelivery.ts": () => import("./preparingDelivery"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/queueNotices.ts": () => import("./queueNotices"),
  "./_generated/server.js": () => import("../_generated/server"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture(
  destination: "delivery" | "mesa" | "retirada" = "delivery",
) {
  const t = convexTest(schema, modules);
  let serial = 531000;
  async function person(
    code: string,
    name: string,
    role: string,
    stations: ("tradicionais" | "separacao")[] = [],
  ) {
    const credential = nonce(++serial),
      credentialHash = await sessionDigest(credential);
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: code,
        name,
        role,
        units: ["matriz"],
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash,
        operatorRef: id,
        baseRole: role,
        units: ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      });
      if (stations.length)
        await ctx.db.insert("productionAssignments", {
          unit: "matriz",
          operatorRef: id,
          stations,
          version: 1,
          updatedBy: id,
          updatedAt: Date.now(),
        });
      return id;
    });
    return { id, credential };
  }
  const attendant = await person("001", "Atendimento", "atendente"),
    producer = await person("002", "Preparador cadastrado", "producao", [
      "tradicionais",
    ]),
    courier = await person("006", "Entregador designado", "delivery"),
    otherCourier = await person("007", "Outro entregador", "delivery"),
    manager = await person("700", "Gerência", "superadmin");
  const ids = await t.run(async (ctx) => {
    const food = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "",
      order: 1,
      active: true,
    });
    const drinks = await ctx.db.insert("categories", {
      name: "Bebidas",
      slug: "bebidas",
      icon: "",
      order: 2,
      active: true,
    });
    const product = await ctx.db.insert("products", {
      categoryId: food,
      name: "Misto Quente",
      documentKey: "misto-531",
      price: 15,
      basePrice: 15,
      priceStatus: "confirmado",
      active: true,
      featured: false,
      origin: "produzido",
      productionSector: "cozinha",
      subcategory: "Tradicionais",
    });
    const drink = await ctx.db.insert("products", {
      categoryId: drinks,
      name: "Bebida",
      price: 5,
      active: true,
      featured: false,
      origin: "revendido",
      productionSector: "atendimento",
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "531001",
      canalOrigem: "balcao",
      modalidadeAtendimento: destination,
      status: "em_producao",
      statusEntidade: "ativo",
      operadorAberturaId: attendant.id,
      operadorAberturaNomeSnapshot: "Atendimento",
      clienteNomeSnapshot: "Cliente de teste",
      totalBruto: 20,
      totalLiquido: 20,
      dataAbertura: new Date().toISOString(),
      conferenceRequired: true,
    });
    const foodId = await ctx.db.insert("itensPedido", {
      unit: "matriz",
      pedidoId,
      produtoId: product,
      nomeProdutoSnapshot: "Misto Quente",
      precoProdutoSnapshot: 15,
      categoriaProdutoSnapshot: "Lanches",
      quantidade: 1,
      subtotal: 15,
      statusEntidade: "ativo",
      statusProducao: "em_producao",
      dataAdicionado: new Date().toISOString(),
      presencialWorkSector: "cozinha",
      presencialWorkStation: "tradicionais",
      presencialWorkVersion: 1,
      presencialSentAt: Date.now() - 1000,
      presencialSentBy: attendant.id,
      observacaoItem: "Sem orégano",
    });
    const drinkId = await ctx.db.insert("itensPedido", {
      unit: "matriz",
      pedidoId,
      produtoId: drink,
      nomeProdutoSnapshot: "Bebida",
      precoProdutoSnapshot: 5,
      categoriaProdutoSnapshot: "Bebidas",
      quantidade: 1,
      subtotal: 5,
      statusEntidade: "ativo",
      statusProducao: "em_producao",
      dataAdicionado: new Date().toISOString(),
      presencialWorkSector: "atendimento",
      presencialWorkStation: "separacao",
      presencialWorkVersion: 1,
      presencialSentAt: Date.now() - 1000,
      presencialSentBy: attendant.id,
    });
    await enqueueConference(
      ctx,
      "matriz",
      { kind: "presencial", pedidoId },
      (await ctx.db.get(attendant.id))!,
    );
    return { pedidoId, foodId, drinkId, product };
  });
  const order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
  const scope = (credential = attendant.credential) => ({
    credential,
    unit: "matriz",
    order,
  });
  const read = (credential = attendant.credential) =>
    t.query(detail, scope(credential));
  const act = async (
    input: Pick<
      PaperApi["change"]["_args"],
      "action" | "key" | "checked" | "producerId"
    >,
    credential = attendant.credential,
  ) => {
    const current = (await read(credential))!;
    return t.mutation(change, {
      ...scope(credential),
      ...input,
      signature: current.signature,
      expectedVersion: current.version,
      operationId: nonce(++serial),
    });
  };
  async function assign() {
    await t.run(async (ctx) => {
      const actor = (await ctx.db.get(attendant.id))!,
        fact = {
          actor: { operatorId: actor._id, name: actor.name, role: actor.role },
          at: Date.now(),
        };
      await ctx.db.insert("orderDispatches", {
        unit: "matriz",
        orderKey: dispatchKey(order),
        order,
        state: "assigned",
        assignedTo: courier.id,
        assignedName: "Entregador designado",
        assigned: fact,
        version: 1,
      });
    });
  }
  const send = async (delegated = true) => {
    await act({ action: "check", key: ids.foodId, checked: true });
    if (delegated) await act({ action: "delegate", checked: true });
    else await act({ action: "check", key: ids.drinkId, checked: true });
    await act({ action: "send" });
  };
  return {
    t,
    ...ids,
    attendant,
    producer,
    courier,
    otherCourier,
    manager,
    order,
    scope,
    read,
    act,
    assign,
    send,
    nonce: () => nonce(++serial),
  };
}
describe("DEC531 — preparo em papel e conferência", () => {
  it.each(["delivery", "retirada"] as const)("DEC-ERP-725 exige sachê da ficha antes de liberar para %s", async destination => {
    const f = await fixture(destination);
    await f.t.run(async ctx => {
      const product = (await ctx.db.get(f.product))!;
      const sachet = await ctx.db.insert("products", {
        categoryId: product.categoryId, active: true, featured: false, name: "Sachê de ketchup", productClass: "supply",
      });
      await ctx.db.insert("productUnitRecipes", {
        unit: "matriz", productId: f.product, measure: "unidade", yieldMilli: 1000, at: Date.now(), actorId: f.attendant.id, version: 1,
        components: [{ productId: sachet, measure: "unidade", quantityMilli: 2000, packaging: true }],
      });
    });
    await f.send(false);
    if (destination === "delivery") await f.assign();
    const paper = { ...f.scope(), ...(destination === "delivery" ? { readyHandoff: true, readyDeliveryReview: true as const } : {}) };
    const action = async (value: "claim" | "receive" | "release", key?: string) => {
      const state = (await f.t.query(detail, paper))!;
      return f.t.mutation(change, { ...paper, action: value, expectedVersion: state.version, signature: state.signature,
        ...(destination === "delivery" && value === "release" ? { readyDeliveryDirect: true as const } : {}),
        ...(key ? { key, checked: true } : {}), operationId: f.nonce() });
    };
    await action("claim");
    await action("receive", f.foodId);
    await action("receive", f.drinkId);
    const before = (await f.t.query(detail, paper))!.packaging!;
    expect(before).toMatchObject({ rows: [{ name: "Sachê de ketchup", quantity: 2 }], confirmed: false });
    await expect(action("release")).rejects.toThrow("stock_packaging_required");
    await expect(f.t.mutation(confirmPackaging, { ...f.scope(f.otherCourier.credential), fingerprint: before.fingerprint })).rejects.toThrow("client_forbidden");
    await f.t.mutation(confirmPackaging, { ...f.scope(), fingerprint: before.fingerprint });
    expect((await f.t.query(detail, paper))?.packaging?.confirmed).toBe(true);
    await expect(action("release")).resolves.toHaveProperty("transition");
    expect(await f.t.run(ctx => ctx.db.query("stockMovements").collect())).toEqual([]);
  });
  it("DEC641 bloqueia Em preparo até conferir o preparo e resolver cada ocorrência", async () => {
    const f = await fixture();
    const scope = f.scope(f.attendant.credential);
    const lookup = async () => (await f.t.query(preparingDetail, { ...scope, reporting: false }))!.problems;
    const item = (await f.t.query(preparingDetail, { ...scope, reporting: true }))!.items.find(row => row.key === f.foodId)!;
    const problem = {
      ...scope, itemKey: item.key, recipientId: f.producer.id, expectedFingerprint: item.fingerprint,
      reason: "removal" as const, detail: "Sem orégano", operationId: f.nonce(),
    };
    const first = await f.t.mutation(preparingReport, problem);
    expect(await f.t.mutation(preparingReport, problem)).toEqual(first);
    const second = await f.t.mutation(preparingReport, { ...problem, reason: "extra", detail: "Adicionar queijo", operationId: f.nonce() });
    expect(await f.t.query(preparingOverview, { unit: scope.unit, credential: scope.credential }))
      .toEqual([expect.objectContaining({ count: 2, actionable: false })]);
    await f.act({ action: "check", key: f.foodId, checked: true });
    await f.act({ action: "check", key: f.drinkId, checked: true });
    await expect(f.act({ action: "send" })).rejects.toThrow("preparing_correction_required");

    async function adjust(id: typeof first.id, expectedVersion: number) {
      await f.t.mutation(api.operations.fulfillment.correctionTaskChange, {
        credential: f.producer.credential, unit: scope.unit, id, action: "correct", expectedVersion,
        expectedFingerprint: item.fingerprint, operationId: f.nonce(),
      });
    }
    async function review(action: "return" | "confirm", id: typeof first.id) {
      const row = (await lookup()).find(row => row.id === id)!;
      return f.t.mutation(preparingChange, {
        ...scope, action, operationId: f.nonce(), selection: [{ id, version: row.version, fingerprint: row.fingerprint }],
      });
    }
    await adjust(first.id, 1);
    await adjust(second.id, 1);
    expect((await f.read())!.items.find(row => row.key === f.foodId)!.prepared).toBe(false);
    await review("return", first.id);
    await review("confirm", second.id);
    expect(await lookup()).toEqual([expect.objectContaining({ id: first.id, state: "returned" })]);
    await expect(f.act({ action: "send" })).rejects.toThrow("preparing_correction_required");
    await adjust(first.id, 3);
    await review("confirm", first.id);
    expect(await lookup()).toEqual([]);
    expect((await f.act({ action: "send" })).transition?.destination).toBe("ready");
    await expect(f.t.mutation(preparingReport, { ...problem, operationId: f.nonce() }))
      .rejects.toThrow("preparing_problem_unavailable");
  });

  it("DEC691 confirma a pré-seleção na liberação e rejeita uma versão antiga da escala", async () => {
    const f = await fixture();
    await f.send(false);
    await f.t.run(async ({ db }) => {
      const at = Date.now();
      const fact = { actor: { operatorId: f.manager.id, name: "Gerência", role: "gerente" }, at };
      await db.insert("deliveryCourierSettings", { unit: "matriz", version: 1, fact });
      await db.insert("deliveryCourierPeriods", { unit: "matriz", courierId: f.courier.id,
        startAt: at - 60_000, endAt: at + 60_000, created: fact });
    });
    const paper = { ...f.scope(f.attendant.credential), readyHandoff: true, readyDeliveryReview: true as const };
    for (const key of [f.foodId, f.drinkId]) {
      const state = (await f.t.query(detail, paper))!;
      await f.t.mutation(change, { ...paper, action: "receive", key, checked: true,
        expectedVersion: state.version, signature: state.signature, operationId: f.nonce() });
    }
    const state = (await f.t.query(detail, paper))!;
    const release = { ...paper, action: "release" as const, readyDeliveryDirect: true as const,
      expectedVersion: state.version, signature: state.signature, operationId: f.nonce() };
    await expect(f.t.mutation(change, { ...release, expectedPeriodCourier: { id: f.courier.id, version: 0 } }))
      .rejects.toThrow("conference_courier_changed");
    expect(await f.t.run(({ db }) => db.query("orderDispatches").first())).toBeNull();
    await expect(f.t.mutation(change, { ...release, expectedPeriodCourier: { id: f.courier.id, version: 1 } }))
      .resolves.toMatchObject({ transition: { destination: "delivery" } });
    expect(await f.t.run(({ db }) => db.query("orderDispatches").first())).toMatchObject({ assignedTo: f.courier.id, state: "assigned" });
  });

  it("DEC639 preserva as marcações válidas e confirma e libera Prontos em uma operação", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.manager.id, { role: "gerente" });
      for (const session of await ctx.db.query("operatorSessions").collect())
        if (session.operatorRef === f.manager.id) await ctx.db.patch(session._id, { baseRole: "gerente" });
    });
    await f.send(false);
    await f.assign();
    const scope = f.scope(f.manager.credential);
    const paper = { ...scope, readyHandoff: true, readyDeliveryReview: true as const };
    const read = async () => (await f.t.query(detail, paper))!;
    async function stamp() {
      const current = (await f.t.query(api.operations.fulfillment.detail, scope))!;
      return { expectedVersion: current.version, expectedFingerprint: current.reviewFingerprint, operationId: f.nonce() };
    }
    async function action(key?: string, checked = true) {
      const state = await read();
      const command = key ? { action: "receive" as const, key, checked }
        : { action: "release" as const, readyDeliveryDirect: true as const };
      return f.t.mutation(change, { ...paper, ...command, expectedVersion: state.version,
        signature: state.signature, operationId: f.nonce() });
    }
    async function report(code: "package" | "wrong") {
      const token = await stamp();
      await f.t.mutation(reportProblem, { ...scope, ...token, code, itemKey: f.foodId, quantity: 1 });
      return token.operationId;
    }
    async function resolve(id: string) {
      await f.t.mutation(api.operations.fulfillment.correctionChange, { ...scope, ...(await stamp()), action: "correct", correctionId: id });
      const { operationId, ...expected } = await stamp();
      await f.t.mutation(confirmProblems, { ...scope, operationId, marked: [{ correction: { kind: "conference", id }, ...expected }] });
    }
    await action(f.foodId);
    await expect(action()).rejects.toThrow("conference_incomplete");
    await action(f.drinkId);
    const packaging = await report("package");
    expect(await read()).toMatchObject({ received: true, correctionBlocked: true, finalConfirmed: false });
    await expect(action()).rejects.toThrow("conference_correction_required");
    await resolve(packaging);
    expect(await read()).toMatchObject({ received: true, correctionBlocked: false, finalConfirmed: false });

    const wrongItem = await report("wrong");
    await resolve(wrongItem);
    const afterCorrection = await read();
    expect(afterCorrection.items.find(item => item.key === f.foodId)?.handoffChecked).toBe(false);
    expect(afterCorrection.items.find(item => item.key === f.drinkId)?.handoffChecked).toBe(true);
    await expect(action()).rejects.toThrow("conference_incomplete");
    await action(f.foodId);

    const prep = await stamp();
    await f.t.mutation(reportProblem, { ...scope, ...prep, code: "prep", itemKey: f.foodId, quantity: 1,
      detail: "Refazer sem orégano" });
    const returned = (await f.t.query(api.operations.fulfillment.detail, scope))!.corrections.find(issue => issue.id === prep.operationId)!;
    await f.t.mutation(api.operations.fulfillment.correctionChange, { ...scope, ...(await stamp()), action: "authorize",
      correctionId: prep.operationId, returnFingerprint: returned.returnFingerprint! });
    const preparationStates = await f.t.run(async (ctx) => ({ food: (await ctx.db.get(f.foodId))?.statusProducao,
      drink: (await ctx.db.get(f.drinkId))?.statusProducao }));
    expect(preparationStates).toEqual({ food: "em_producao", drink: "pronto" });
    await f.act({ action: "check", key: f.foodId, checked: true });
    await f.act({ action: "send" });
    await resolve(prep.operationId);
    expect((await read()).items.find(item => item.key === f.drinkId)?.handoffChecked).toBe(true);
    await action(f.foodId);
    const complete = await read();
    await f.t.mutation(change, { ...paper, action: "confirm_handoff", expectedVersion: complete.version,
      signature: complete.signature, operationId: f.nonce() });
    expect(await read()).toMatchObject({ received: true, finalConfirmed: true });
    await action(f.foodId, false);
    const unchecked = await read();
    expect(unchecked).toMatchObject({ received: false, finalConfirmed: false });
    expect(unchecked.items.find(item => item.key === f.drinkId)?.handoffChecked).toBe(true);
    await expect(action()).rejects.toThrow("conference_incomplete");
    await action(f.foodId);
    await expect(action()).resolves.toMatchObject({ transition: { destination: "delivery" } });
    expect((await f.t.query(api.operations.fulfillment.detail, scope))?.state).toBe("released");
    await expect(action(f.foodId, false)).rejects.toThrow("preparation_review_required");
  });
  it("DEC636 confere ocorrências do mesmo item, devolve uma e exige a conferência final", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.manager.id, { role: "gerente" });
      for (const session of await ctx.db.query("operatorSessions").collect())
        if (session.operatorRef === f.manager.id) await ctx.db.patch(session._id, { baseRole: "gerente" });
    });
    await f.send(false);
    await f.assign();
    const scope = f.scope(f.manager.credential);
    const paper = { ...scope, readyHandoff: true, readyDeliveryReview: true as const };
    const read = async () => (await f.t.query(detail, paper))!;
    const conference = async () => (await f.t.query(api.operations.fulfillment.detail, scope))!;
    async function stamp() {
      const current = await conference();
      return { expectedVersion: current.version, expectedFingerprint: current.reviewFingerprint, operationId: f.nonce() };
    }
    async function paperAction(kind: "receive" | "confirm_handoff" | "release", key?: string) {
      const state = await read();
      return f.t.mutation(change, { ...paper, action: kind, ...(key ? { key, checked: true } : {}),
        expectedVersion: state.version, signature: state.signature, operationId: f.nonce() });
    }
    await paperAction("receive", f.foodId);
    await paperAction("receive", f.drinkId);
    const first = await stamp(), second = { operationId: f.nonce() }, third = { operationId: f.nonce() };
    await f.t.mutation(reportProblem, { ...scope, ...first, code: "package", itemKey: f.foodId, quantity: 1 });
    await f.t.mutation(reportProblem, { ...scope, ...(await stamp()), ...second, code: "label", itemKey: f.foodId, quantity: 1 });
    await f.t.mutation(reportProblem, { ...scope, ...(await stamp()), ...third, code: "package", itemKey: readyDeliveryBag });
    const target = (id: string, token: Awaited<ReturnType<typeof stamp>>) => ({
      correction: { kind: "conference" as const, id },
      expectedVersion: token.expectedVersion, expectedFingerprint: token.expectedFingerprint,
    });
    const initial = await stamp();
    await expect(f.t.mutation(confirmProblems, { ...scope, operationId: initial.operationId, marked: [target(first.operationId, initial)] }))
      .rejects.toThrow("correction_not_ready");
    for (const id of [first.operationId, second.operationId, third.operationId])
      await f.t.mutation(api.operations.fulfillment.correctionChange, { ...scope, ...(await stamp()), action: "correct", correctionId: id });
    expect(await read()).toMatchObject({ correctionBlocked: true, finalConfirmed: false });
    const partial = await stamp();
    const partialCommand = { ...scope, operationId: partial.operationId, marked: [target(first.operationId, partial)] };
    await expect(f.t.mutation(confirmProblems, { ...partialCommand, marked: [
      ...partialCommand.marked, { ...target(second.operationId, partial), expectedVersion: partial.expectedVersion - 1 },
    ] })).rejects.toThrow("conference_conflict");
    expect((await conference()).corrections).toHaveLength(3);
    await expect(f.t.mutation(confirmProblems, partialCommand)).resolves.toEqual({ count: 1 });
    await expect(f.t.mutation(confirmProblems, partialCommand)).resolves.toEqual({ count: 1 });
    expect((await conference()).corrections.map((issue) => issue.id)).toEqual([second.operationId, third.operationId]);
    const returnStamp = await stamp();
    await f.t.mutation(reviewCorrection, { ...scope, ...returnStamp, ...target(second.operationId, returnStamp), decision: "return" });
    const open = (await conference()).corrections;
    expect(open[0]).toMatchObject({ ready: false, readyProblem: { code: "label", returned: { actor: { operatorId: f.manager.id } } } });
    expect(open[1]).toMatchObject({ ready: true, itemKey: readyDeliveryBag });
    await paperAction("receive", f.foodId);
    await paperAction("receive", f.drinkId);
    await expect(paperAction("confirm_handoff")).rejects.toThrow("conference_correction_required");
    await f.t.mutation(api.operations.fulfillment.correctionChange, { ...scope, ...(await stamp()), action: "correct", correctionId: second.operationId });
    const all = await stamp();
    await expect(f.t.mutation(confirmProblems, { ...scope, operationId: all.operationId,
      marked: [target(second.operationId, all), target(third.operationId, all)] })).resolves.toEqual({ count: 2 });
    expect(await read()).toMatchObject({ correctionBlocked: false, finalConfirmed: false });
    await paperAction("receive", f.foodId);
    await paperAction("receive", f.drinkId);
    await expect(paperAction("release")).rejects.toThrow("conference_confirmation_required");
    await paperAction("confirm_handoff");
    await expect(paperAction("release")).resolves.toMatchObject({ transition: { destination: "delivery" } });
    const after = await stamp();
    await expect(f.t.mutation(reportProblem, { ...scope, ...after, code: "package", itemKey: readyDeliveryBag }))
      .rejects.toThrow("correction_unavailable");
  });
  it("DEC633 devolve ao posto original e só libera após correção e conferência final separadas", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.manager.id, { role: "gerente" });
      for (const session of await ctx.db.query("operatorSessions").collect())
        if (session.operatorRef === f.manager.id) await ctx.db.patch(session._id, { baseRole: "gerente" });
    });
    await f.send(false);
    await f.assign();
    const scope = f.scope(f.manager.credential);
    const paper = { ...scope, readyHandoff: true, readyDeliveryReview: true as const };
    const read = async () => (await f.t.query(detail, paper))!;
    const conferenceDetail = async () => (await f.t.query(api.operations.fulfillment.detail, scope))!;
    const action = async (kind: "receive" | "confirm_handoff" | "release", key?: string) => {
      const current = await read();
      return f.t.mutation(change, { ...paper, action: kind, ...(key ? { key, checked: true } : {}),
        expectedVersion: current.version, signature: current.signature, operationId: f.nonce() });
    };
    await action("receive", f.foodId);
    await action("receive", f.drinkId);
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.query("orderConferences").first())!;
      await ctx.db.patch(row._id, { corrections: [{
        id: "ready-issue", itemKey: f.foodId, itemName: "Lanche", target: "cozinha", station: "tradicionais",
        reason: "Conferir retirada de cheddar", reported: row.sender, requiresReturn: false,
        recipient: { operatorId: f.producer.id, name: "Preparador cadastrado", role: "producao", originalId: f.producer.id, originalName: "Preparador cadastrado" },
      }] });
    });
    expect(await read()).toMatchObject({ correctionBlocked: true, finalConfirmed: false });
    await expect(action("confirm_handoff")).rejects.toThrow("conference_correction_required");
    const initial = await conferenceDetail();
    const request = { ...scope, correction: { kind: "conference" as const, id: "ready-issue" },
      expectedVersion: initial.version, expectedFingerprint: initial.reviewFingerprint, operationId: f.nonce() };
    await expect(f.t.mutation(reviewCorrection, { ...request, decision: "confirm" })).rejects.toThrow("conference_incomplete");
    const returned = await f.t.mutation(reviewCorrection, { ...request, decision: "return" });
    await expect(f.t.mutation(reviewCorrection, { ...request, decision: "return" })).resolves.toEqual(returned);
    const current = await conferenceDetail();
    expect(current.corrections[0]).toMatchObject({ station: "tradicionais", recipient: { operatorId: f.producer.id }, reason: "Conferir retirada de cheddar" });
    expect(current.correctionsPending).toBe(true);
    expect(await read()).toMatchObject({ correctionBlocked: true, received: false });
    await f.t.mutation(reviewCorrection, { ...request, decision: "confirm", checked: true,
      expectedVersion: current.version, expectedFingerprint: current.reviewFingerprint, operationId: f.nonce() });
    expect(await read()).toMatchObject({ correctionBlocked: false, finalConfirmed: false });
    await action("receive", f.foodId);
    await action("receive", f.drinkId);
    await expect(action("release")).rejects.toThrow("conference_confirmation_required");
    await action("confirm_handoff");
    expect(await read()).toMatchObject({ correctionBlocked: false, finalConfirmed: true, phase: "handoff" });
    await expect(action("release")).resolves.toMatchObject({ transition: { destination: "delivery" } });
  });
  it.each([[false, false], [false, true], [true, false], [true, true]] as const)("DEC626 primeiro item registra autoria atomicamente, legado=%s gerente=%s", async (legacy, manager) => {
    const f = await fixture();
    if (manager) await f.t.run(async ctx => {
      await ctx.db.patch(f.manager.id, { role: "gerente" });
      for (const session of await ctx.db.query("operatorSessions").collect())
        if (session.operatorRef === f.manager.id) await ctx.db.patch(session._id, { baseRole: "gerente" });
    });
    await f.send(false);
    await f.assign();
    if (legacy) await f.t.run(async ctx => {
      for (const record of await ctx.db.query("orderPaperPreparations").collect()) await ctx.db.delete(record._id);
    });
    const scope = { ...f.scope(manager ? f.manager.credential : f.attendant.credential), readyHandoff: true };
    const first = (await f.t.query(detail, scope))!;
    expect(first.phase).toBe("handoff");
    expect(first.receiver).toBeNull();
    const before = await f.t.run(async ctx => ({
      items: await ctx.db.query("itensPedido").collect(),
      finance: await ctx.db.query("orderFinancialRecords").collect(),
      records: await ctx.db.query("orderPaperPreparations").collect(),
    }));
    expect(before.records).toHaveLength(legacy ? 0 : 1);
    const payload = { ...scope, action: "receive" as const, key: f.foodId, checked: true,
      expectedVersion: first.version, signature: first.signature, operationId: f.nonce() };
    const saved = await f.t.mutation(change, payload);
    await expect(f.t.mutation(change, payload)).resolves.toEqual(saved);
    const received = (await f.t.query(detail, scope))!;
    expect(received.receiver).toMatchObject({ name: manager ? "Gerência" : "Atendimento", mine: true });
    expect(received.items.find(i => i.key === f.foodId)?.handoffChecked).toBe(true);
    expect(received.items.find(i => i.key === f.drinkId)?.handoffChecked).toBe(false);
    expect(received.received).toBe(false);
    const after = await f.t.run(async ctx => ({
      items: await ctx.db.query("itensPedido").collect(),
      finance: await ctx.db.query("orderFinancialRecords").collect(),
      records: await ctx.db.query("orderPaperPreparations").collect(),
    }));
    expect(after.items).toEqual(before.items);
    expect(after.finance).toEqual(before.finance);
    if (legacy) expect(after.records[0].submitted).toBeUndefined();
    await expect(f.t.mutation(change, { ...payload, action: "release", expectedVersion: received.version,
      operationId: f.nonce() })).rejects.toThrow("conference_incomplete");
    await expect(f.t.mutation(change, { ...payload, credential: f.courier.credential,
      expectedVersion: received.version, operationId: f.nonce() })).rejects.toThrow("conference_not_owner");
    await expect(f.t.mutation(change, { ...payload, credential: f.otherCourier.credential,
      expectedVersion: received.version, operationId: f.nonce() })).rejects.toThrow("client_forbidden");
    await f.t.mutation(change, { ...payload, key: f.drinkId, expectedVersion: received.version, operationId: f.nonce() });
    const checked = (await f.t.query(detail, scope))!;
    await expect(f.t.mutation(change, { ...payload, action: "release", key: undefined, checked: undefined,
      expectedVersion: checked.version, operationId: f.nonce() })).resolves.toMatchObject({ transition: { destination: "delivery" } });
  });

  it("DEC626 não inicia handoff legado enquanto houver item sem preparo", async () => {
    const f = await fixture();
    const scope = { ...f.scope(f.attendant.credential), readyHandoff: true };
    const row = (await f.t.query(detail, scope))!;
    expect(row.phase).toBe("preparing");
    await expect(f.t.mutation(change, { ...scope, action: "receive", key: f.foodId, checked: true,
      expectedVersion: row.version, signature: row.signature, operationId: f.nonce() })).rejects.toThrow("client_forbidden");
  });

  it.each(["delivery", "mesa", "retirada"] as const)(
    "DEC540 %s: avanço real, autoria e recebimento independente sem mudar pagamentos",
    async (destination) => {
      const f = await fixture(destination);
      await f.t.run(async (ctx) => {
        const fact = {
          actor: {
            operatorId: f.attendant.id,
            name: "Atendimento",
            role: "atendente",
          },
          at: Date.now(),
        };
        await ctx.db.insert("orderFinancialRecords", {
          unit: "matriz",
          order: f.order,
          orderKey: dispatchKey(f.order),
          version: 1,
          state: "pending",
          updatedAt: fact.at,
          receipt: {
            method: "cash",
            amountCents: 500,
            tenderCents: null,
            changeCents: null,
            terminal: null,
            reference: null,
            fact,
          },
        });
      });
      const before = await f.t.run((ctx) =>
        ctx.db.query("orderFinancialRecords").collect(),
      );
      await f.act({ action: "check", key: f.foodId, checked: true });
      await f.act({ action: "check", key: f.drinkId, checked: true });
      const result = await f.act({ action: "send" });
      expect(result).toMatchObject({
        transition: { orderKey: dispatchKey(f.order), destination: "ready" },
      });
      const preparing = await f.t.run((ctx) =>
        operationalCardSummary(ctx, "matriz", f.order),
      );
      expect(preparing.journeyStage).toBe("ready");
      expect(preparing.conference).toMatchObject({
        kind: "preparation",
        actor: { id: "001", name: "Atendimento" },
      });
      expect(
        (await f.read())!.items.every((item) => !item.handoffChecked),
      ).toBe(true);
      if (destination === "delivery") await f.assign();
      const receiver = destination === "delivery" ? f.courier : f.attendant;
      await f.act({ action: "claim" }, receiver.credential);
      await expect(
        f.act({ action: "release" }, receiver.credential),
      ).rejects.toThrow("conference_incomplete");
      for (const key of [f.foodId, f.drinkId])
        await f.act(
          { action: "receive", key, checked: true },
          receiver.credential,
        );
      const released = await f.act({ action: "release" }, receiver.credential);
      expect(released).toMatchObject({
        transition: {
          orderKey: dispatchKey(f.order),
          destination: destination === "delivery" ? "delivery" : "ready",
        },
      });
      const completed = await f.t.run((ctx) =>
        operationalCardSummary(ctx, "matriz", f.order),
      );
      expect(completed.conference).toMatchObject({
        kind: "handoff",
        actor: {
          id: destination === "delivery" ? "006" : "001",
          name:
            destination === "delivery" ? "Entregador designado" : "Atendimento",
        },
      });
      expect(
        await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
      ).toEqual(before);
      // Release is not delivery to the customer, payment or table-account closure.
      expect((await f.t.run((ctx) => ctx.db.get(f.pedidoId)))!.status).toBe(
        "pronto",
      );
    },
  );
  it("DEC540 never presents old conference authorship after recipe invalidation", async () => {
    const f = await fixture();
    await f.send(false);
    await f.t.run((ctx) => invalidatePaperPreparation(ctx, "matriz", f.order));
    const summary = await f.t.run((ctx) =>
      operationalCardSummary(ctx, "matriz", f.order),
    );
    expect(summary.conference?.kind).toBe("pending");
    expect(summary.conference?.actor).toBeUndefined();
  });
  it("DEC533 mantém entregador e quadrados conferidos ao resolver problema, sem liberar com pendência", async () => {
    const f = await fixture();
    await f.send(false);
    await f.assign();
    await f.act({ action: "claim" }, f.attendant.credential);
    for (const key of [f.foodId, f.drinkId])
      await f.act(
        { action: "receive", key, checked: true },
        f.attendant.credential,
      );
    const before = (await f.read(f.attendant.credential))!;
    const report = {
      ...f.scope(f.attendant.credential),
      mode: "atendimento" as const,
      action: "report_issue" as const,
      note: "Maquineta sem conexão",
      expectedVersion: 1,
      operationId: f.nonce(),
    };
    await f.t.mutation(api.operations.dispatch.change, report);
    const pending = (await f.read(f.attendant.credential))!;
    expect(pending.deliveryIssue).toBe("Maquineta sem conexão");
    expect(pending.courier).toBe(before.courier);
    expect(pending.items.map((i) => i.handoffChecked)).toEqual([true, true]);
    await expect(
      f.act({ action: "release" }, f.attendant.credential),
    ).rejects.toThrow("dispatch_issue_pending");
    expect((await f.read(f.attendant.credential))!.phase).toBe("handoff");
    await f.t.mutation(api.operations.dispatch.change, {
      ...report,
      action: "resolve_issue",
      note: "Equipamento substituído",
      expectedVersion: 2,
      operationId: f.nonce(),
    });
    const resolved = (await f.read(f.attendant.credential))!;
    expect(resolved.deliveryIssue).toBeNull();
    expect(resolved.courier).toBe(before.courier);
    expect(resolved.items.map((i) => i.handoffChecked)).toEqual([true, true]);
    expect(resolved.receiver).toEqual(before.receiver);
    await f.act({ action: "release" }, f.attendant.credential);
    expect((await f.read(f.attendant.credential))!.phase).toBe("released");
  });
  it("inclui no contador e na lista do entregador o pedido aguardando a conferência", async () => {
    const f = await fixture();
    await f.send();
    await f.assign();
    const scope = {
      credential: f.courier.credential,
      unit: "matriz",
      mode: "delivery" as const,
    };
    const snapshot = await f.t.query(
      makeFunctionReference("operations/queueNotices:snapshot"),
      { ...scope, context: "dispatch" },
    );
    expect(
      snapshot.queues.find(
        (q: { value: string; count: number }) => q.value === "assigned",
      )?.count,
    ).toBe(1);
    const rows = await f.t.query(api.operations.dispatch.list, {
      ...scope,
      state: "assigned",
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(rows.page.map((r) => r.order)).toEqual([f.order]);
  });
  it("envia encomenda de padaria ao posto correto sem reativar produto indisponível ou reiniciar item antigo", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const product = (await ctx.db.get(f.product))!;
      await ctx.db.patch(product.categoryId, { slug: "padaria" });
      await ctx.db.patch(f.pedidoId, {
        encomenda: {
          dueAt: Date.now() + 3600000,
          version: 1,
          details: { flavors: "", measure: "", decoration: "", note: "" },
        },
      });
      const item = (await ctx.db.get(f.foodId))!;
      await ctx.db.patch(item._id, {
        presencialSentAt: undefined,
        statusProducao: "pendente",
      });
      await enqueuePresencialItems(
        ctx,
        (await ctx.db.get(f.pedidoId))!,
        (await ctx.db.get(f.attendant.id))!,
        [item._id],
      );
    });
    const first = (await f.t.run((ctx) => ctx.db.get(f.foodId)))!;
    expect(first.presencialWorkStation).toBe("padaria");
    expect(first.presencialWorkSector).toBe("cozinha");
    await f.t.run(async (ctx) => {
      await enqueuePresencialItems(
        ctx,
        (await ctx.db.get(f.pedidoId))!,
        (await ctx.db.get(f.attendant.id))!,
        [f.foodId],
      );
    });
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.foodId)))!.presencialSentAt,
    ).toBe(first.presencialSentAt);
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.product, { active: false });
      await ctx.db.patch(f.foodId, { presencialSentAt: undefined });
    });
    await expect(
      f.t.run(async (ctx) => {
        await enqueuePresencialItems(
          ctx,
          (await ctx.db.get(f.pedidoId))!,
          (await ctx.db.get(f.attendant.id))!,
          [f.foodId],
        );
      }),
    ).rejects.toThrow("mesas_route");
  });
  it("não atribui um preparador por suposição; altera só a identidade planejada e preserva relógio e receita", async () => {
    const f = await fixture();
    const before = await f.t.run((ctx) => ctx.db.get(f.foodId));
    expect((await f.read())!.items[0].producer).toBeNull();
    await f.act({
      action: "producer",
      key: f.foodId,
      producerId: f.producer.id,
    });
    expect((await f.read())!.items[0].producer?.code).toBe("002");
    const printed = await f.t.run((ctx) =>
      productionPrintSnapshot(ctx, "matriz", f.order),
    );
    expect(printed.items.find((i) => i.key === f.foodId)?.responsible).toEqual({
      id: "002",
      name: "Preparador cadastrado",
    });
    const history = await f.t.run((ctx) =>
      readOrderHistoryPrelude(ctx, "matriz", f.order),
    );
    expect(
      history?.conference.some(
        (e) => e.label === "Preparador definido" && e.actor === "Atendimento",
      ),
    ).toBe(true);
    expect(await f.t.run((ctx) => ctx.db.get(f.foodId))).toEqual(before);
    await expect(
      f.act({ action: "producer", key: f.foodId, producerId: f.courier.id }),
    ).rejects.toThrow("client_forbidden");
  });
  it("exige todos os prontos e a separação, sem concluir por marcar um único item", async () => {
    const f = await fixture();
    await expect(f.act({ action: "send" })).rejects.toThrow(
      "conference_incomplete",
    );
    await f.act({ action: "check", key: f.foodId, checked: true });
    expect((await f.read())!.complete).toBe(false);
    expect((await f.t.run((ctx) => ctx.db.get(f.foodId)))!.statusProducao).toBe(
      "em_producao",
    );
    await f.act({ action: "check", key: f.foodId, checked: false });
    expect((await f.read())!.items[0].checked).toBe(false);
    await f.send(false);
    expect((await f.read())!.phase).toBe("handoff");
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.drinkId)))!.statusProducao,
    ).toBe("pronto");
  });
  it("delega sem fabricar a separação e bloqueia liberação enquanto a bebida não foi conferida", async () => {
    const f = await fixture();
    await f.send();
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.drinkId)))!.statusProducao,
    ).toBe("em_producao");
    expect((await f.t.run((ctx) => ctx.db.get(f.pedidoId)))!.status).toBe(
      "pronto",
    );
    await f.assign();
    await f.act({ action: "claim" }, f.courier.credential);
    await f.act(
      { action: "receive", key: f.foodId, checked: true },
      f.courier.credential,
    );
    await expect(
      f.act({ action: "release" }, f.courier.credential),
    ).rejects.toThrow("conference_incomplete");
    await f.act(
      { action: "receive", key: f.drinkId, checked: true },
      f.courier.credential,
    );
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.drinkId)))!.statusProducao,
    ).toBe("pronto");
    await f.act({ action: "release" }, f.courier.credential);
    expect((await f.read())!.phase).toBe("released");
    expect((await f.t.run((ctx) => ctx.db.get(f.pedidoId)))!.status).toBe(
      "pronto",
    );
    const dispatch = await f.t.run((ctx) =>
      ctx.db.query("orderDispatches").first(),
    );
    expect(dispatch!.state).toBe("assigned");
    const receipt = await f.t.run((ctx) =>
      ctx.db.query("orderDispatchConfirmations").first(),
    );
    expect(receipt?.outcome).toBe("received");
    expect(receipt?.fact.actor.operatorId).toBe(f.courier.id);
  });
  it("nega outro entregador, outra unidade, recebedor concorrente e atribuição fora do posto", async () => {
    const f = await fixture();
    await f.send();
    await f.assign();
    expect(await f.read(f.otherCourier.credential)).toBeNull();
    await expect(
      f.t.query(detail, { ...f.scope(), unit: "filial-1" }),
    ).rejects.toThrow("client_forbidden");
    await f.act({ action: "claim" });
    await expect(
      f.act({ action: "claim" }, f.courier.credential),
    ).rejects.toThrow("conference_already_claimed");
    await expect(
      f.act(
        { action: "receive", key: f.foodId, checked: true },
        f.courier.credential,
      ),
    ).rejects.toThrow("conference_not_owner");
  });
  it("protege idempotência e concorrência sem repetir fatos", async () => {
    const f = await fixture(),
      d = (await f.read())!,
      args = {
        ...f.scope(),
        action: "check" as const,
        key: f.foodId,
        checked: true,
        expectedVersion: d.version,
        signature: d.signature,
        operationId: f.nonce(),
      };
    expect(await f.t.mutation(change, args)).toEqual(
      await f.t.mutation(change, args),
    );
    await expect(
      f.t.mutation(change, { ...args, checked: false }),
    ).rejects.toThrow("production_conflict");
    await expect(
      f.t.mutation(change, { ...args, operationId: f.nonce() }),
    ).rejects.toThrow("preparation_review_required");
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("orderPaperPreparationEvents").collect(),
      ),
    ).toHaveLength(1);
  });
  it("uma atribuição antiga não mantém acesso depois de perder a função de entregador", async () => {
    const f = await fixture();
    await f.send();
    await f.assign();
    await f.act({ action: "claim" }, f.courier.credential);
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.courier.id, { role: "atendente" });
      const sessions = await ctx.db.query("operatorSessions").collect();
      for (const session of sessions.filter(
        (s) => s.operatorRef === f.courier.id,
      ))
        await ctx.db.patch(session._id, { baseRole: "atendente" });
    });
    expect(await f.read(f.courier.credential)).toBeNull();
  });
  it.each(["mesa", "retirada"] as const)(
    "mantém o destino de %s e não permite delegar ao entregador",
    async (destination) => {
      const f = await fixture(destination);
      await expect(
        f.act({ action: "delegate", checked: true }),
      ).rejects.toThrow("production_invalid");
      await f.send(false);
      await f.act({ action: "claim" });
      await f.act({ action: "receive", key: f.foodId, checked: true });
      await f.act({ action: "receive", key: f.drinkId, checked: true });
      await f.act({ action: "release" });
      const conference = await f.t.run((ctx) =>
        ctx.db.query("orderConferences").first(),
      );
      expect(conference!.state).toBe("released");
      expect(conference!.service).toBeUndefined();
    },
  );
  it("edição invalida a receita afetada e retorno físico exige nova conferência", async () => {
    const f = await fixture();
    await f.act({ action: "check", key: f.foodId, checked: true });
    await f.t.run((ctx) =>
      ctx.db.patch(f.foodId, { observacaoItem: "Sem queijo" }),
    );
    expect(
      (await f.read())!.items.find((i) => i.key === f.foodId)!.checked,
    ).toBe(false);
    await f.send(false);
    await f.t.run(async (ctx) => {
      await invalidatePaperPreparation(ctx, "matriz", f.order, [f.foodId]);
      await ctx.db.patch(f.foodId, { statusProducao: "em_producao" });
      await ctx.db.patch(f.pedidoId, { status: "em_producao" });
    });
    expect((await f.read())!.phase).toBe("preparing");
    expect(
      (await f.read())!.items.find((i) => i.key === f.foodId)!.checked,
    ).toBe(false);
  });
  it("o aceite do catálogo inicia os itens e os relógios sem clicar no posto", async () => {
    const f = await fixture(),
      credential = nonce(999531);
    const opened = await f.t.mutation(api.catalog.customerContexts.open, {
      credential,
      initialData: {
        contact: { name: "Cliente teste", phone: "69999990000" },
        addresses: [],
        selectedAddressId: null,
      },
    });
    const items = [
      {
        itemKey: "misto",
        productKey: "misto-531",
        quantity: 1,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "Bem assado",
        expectedUnitCents: 1500,
        pizza: null,
      },
    ];
    const preview = (await f.t.query(api.catalog.bag.preview, {
      credential,
      items,
    }))!;
    const bag = await f.t.mutation(api.catalog.bag.quote, {
      credential,
      requestId: f.nonce(),
      expectedContextVersion: opened.version,
      items,
      confirm: true,
      expectedConditionsHash: preview.conditionsHash,
    });
    const dp = (await f.t.query(api.catalog.delivery.preview, {
      credential,
      fulfillment: "pickup",
      addressId: null,
    }))!;
    const delivery = await f.t.mutation(api.catalog.delivery.quote, {
      credential,
      fulfillment: "pickup",
      addressId: null,
      requestId: f.nonce(),
      expectedContextVersion: opened.version,
      confirm: true,
      expectedRatesVersion: dp.ratesVersion,
      expectedAmountCents: dp.amountCents,
    });
    const sent = await f.t.mutation(api.catalog.requests.submit, {
      credential,
      operationId: f.nonce(),
      expectedContextVersion: opened.version,
      bagQuoteId: bag.quoteId,
      deliveryQuoteId: delivery.quoteId,
      expectedTotalCents: 1500,
      payment: { method: "credit", cashChange: null, cashTenderCents: null },
    });
    const accepted = await f.t.mutation(api.catalog.attendanceOrders.accept, {
      credential: f.attendant.credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    const row = await f.t.run((ctx) => ctx.db.get(accepted.orderId));
    expect(
      row!.workItems!.every(
        (i) => i.state === "in_progress" && i.startedAt !== undefined,
      ),
    ).toBe(true);
    expect(row!.preparationStartedAt).toBeDefined();
    expect(row!.preparationReadyAt).toBeUndefined();
  });
});

const configureTeam = makeFunctionReference<
  "mutation",
  PaperApi["configureApprovedTeam531"]["_args"],
  PaperApi["configureApprovedTeam531"]["_returnType"]
>("operations/paperPreparation:configureApprovedTeam531");
describe("DEC531 — configuração explícita da equipe", () => {
  async function teamFixture() {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      for (const [code, name, role] of [
        ["001", "Ruth", "proprietaria"],
        ["002", "Jailson", "proprietario"],
        ["003", "Atendente", "atendente"],
        ["004", "Proprietário fictício", "proprietario"],
        ["005", "Gerente fictício", "gerente"],
        ["006", "Caixa fictício", "caixa"],
        ["007", "Atendente fictício", "atendente"],
        ["008", "Produção fictícia", "producao"],
        ["009", "Separação fictícia", "separacao"],
        ["010", "Estoque fictício", "estoque"],
        ["011", "Financeiro fictício", "financeiro"],
        ["012", "Entregador fictício 01", "delivery"],
        ["013", "Entregador fictício 02", "delivery"],
        ["700", "Admin", "superadmin"],
      ])
        await ctx.db.insert("operators", {
          operatorId: code,
          name,
          role,
          units: ["matriz", "filial-1"],
          active: true,
          pinHash: "fixture-original",
          authVersion: 3,
        });
    });
    const pinHashes = await Promise.all(
      Array.from({ length: 12 }, () => storePin("pin_5310")),
    );
    return { t, pinHashes };
  }
  it(
    "preserva proprietários e IDs, configura somente a equipe autorizada, revoga sessões e usa verificadores individuais",
    { timeout: 30000 },
    async () => {
      const { t, pinHashes } = await teamFixture();
      const before = await t.run((ctx) => ctx.db.query("operators").collect());
      expect((await t.mutation(configureTeam, { pinHashes })).configured).toBe(
        true,
      );
      const after = await t.run((ctx) => ctx.db.query("operators").collect());
      expect(after).toHaveLength(before.length);
      for (const code of ["001", "700"])
        expect(after.find((p) => p.operatorId === code)).toEqual(
          before.find((p) => p.operatorId === code),
        );
      const jailson = after.find((p) => p.operatorId === "002")!;
      expect(jailson.role).toBe("proprietario");
      expect(jailson.units).toEqual(["matriz", "filial-1"]);
      for (const person of after.filter(
        (p) => !["001", "700"].includes(p.operatorId),
      )) {
        expect(person._id).toBe(
          before.find((p) => p.operatorId === person.operatorId)!._id,
        );
        expect(person.authVersion).toBe(4);
        expect(await verifyPin("pin_5310", person.pinHash)).toBe(true);
        expect(person.pinHash).not.toContain("pin_");
      }
      expect(
        after
          .filter((p) => p.role === "delivery")
          .map((p) => p.operatorId)
          .sort(),
      ).toEqual(["006", "007"]);
      expect(after.find((p) => p.operatorId === "010")!.name).toBe("Garçom 01");
      expect(after.find((p) => p.operatorId === "013")!.name).toBe(
        "Atendente 02",
      );
      const defaults = await t.run((ctx) =>
        ctx.db.query("orderPaperProducerDefaults").collect(),
      );
      expect(defaults.map((d) => d.station).sort()).toEqual([
        "artesanais",
        "padaria",
        "pizzas",
        "tradicionais",
      ]);
      expect(
        (
          await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect())
        ).every((e) => e.actor.kind === "system"),
      ).toBe(true);
    },
  );
  it("repetir a configuração não redefine senhas ou personalizações posteriores", async () => {
    const { t, pinHashes } = await teamFixture();
    await t.mutation(configureTeam, { pinHashes });
    const changed = await t.run(async (ctx) => {
      const p = (await ctx.db
        .query("operators")
        .withIndex("by_operatorId", (q) => q.eq("operatorId", "008"))
        .unique())!;
      await ctx.db.patch(p._id, {
        pinHash: "new-user-verifier",
        authVersion: 5,
      });
      return p._id;
    });
    expect((await t.mutation(configureTeam, { pinHashes })).configured).toBe(
      false,
    );
    expect((await t.run((ctx) => ctx.db.get(changed)))!.pinHash).toBe(
      "new-user-verifier",
    );
  });
  it("rejeita conflito com identidade real e não aplica uma configuração parcial", async () => {
    const { t, pinHashes } = await teamFixture();
    await t.run(async (ctx) => {
      const p = (await ctx.db
        .query("operators")
        .withIndex("by_operatorId", (q) => q.eq("operatorId", "004"))
        .unique())!;
      await ctx.db.patch(p._id, { name: "Outra pessoa real" });
    });
    const before = await t.run((ctx) => ctx.db.query("operators").collect());
    await expect(t.mutation(configureTeam, { pinHashes })).rejects.toThrow(
      "operator_configuration_conflict",
    );
    expect(await t.run((ctx) => ctx.db.query("operators").collect())).toEqual(
      before,
    );
  });
  it("rejeita senha em claro ou verificadores com o mesmo sal", async () => {
    const { t, pinHashes } = await teamFixture();
    await expect(
      t.mutation(configureTeam, { pinHashes: Array(12).fill("pin_5310") }),
    ).rejects.toThrow("operator_configuration_conflict");
    await expect(
      t.mutation(configureTeam, { pinHashes: Array(12).fill(pinHashes[0]) }),
    ).rejects.toThrow("operator_configuration_conflict");
  });
});
