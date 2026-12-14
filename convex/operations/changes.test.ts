import { confirmFixtureOrder } from "./testConferenceFlow";
import type { TestConvex } from "convex-test";
import type { FunctionArgs as DispatchFunctionArgs } from "convex/server";
import { dispatchKey } from "./dispatchContracts";
import { taskView, changeCorrectionTask } from "./correctionTasks";
import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type { Id } from "../_generated/dataModel";
import { api } from "../_generated/api";
import schema from "../schema";
import { ensureRegistry } from "../clients/registry";
import type { BagInput } from "../catalog/bagContracts";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { currentReceipt } from "../catalog/requests";
import { configuredItemFields } from "../venda/configuredItems";
import { enqueueConference, conferenceForOrder } from "./fulfillment";
import { sessionDigest } from "../auth/sessionUtils";
import type * as ChangesApi from "./changes";
import type * as RefundsApi from "./refunds";
import {
  context as changeCommunicationContext,
  record as changeCommunicationRecord,
} from "./changeCommunication";
type Refunds = ApiFromModules<{ refunds: typeof RefundsApi }>["refunds"];
const refundSnapshotRef = makeFunctionReference<
  "query",
  Refunds["snapshot"]["_args"],
  Refunds["snapshot"]["_returnType"]
>("operations/refunds:snapshot");
const refundMineRef = makeFunctionReference<
  "query",
  Refunds["mineSnapshot"]["_args"],
  Refunds["mineSnapshot"]["_returnType"]
>("operations/refunds:mineSnapshot");
const refundReadRef = makeFunctionReference<
  "mutation",
  Refunds["readResult"]["_args"],
  Refunds["readResult"]["_returnType"]
>("operations/refunds:readResult");
const refundResultRef = makeFunctionReference<
  "query",
  Refunds["resultDetail"]["_args"],
  Refunds["resultDetail"]["_returnType"]
>("operations/refunds:resultDetail");
type Changes = ApiFromModules<{ changes: typeof ChangesApi }>["changes"];
const configurationDraftRef = makeFunctionReference<
  "query",
  FunctionArgs<Changes["configurationDraft"]>,
  FunctionReturnType<Changes["configurationDraft"]>
>("operations/changes:configurationDraft");
const saveRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Changes["save"]>,
  FunctionReturnType<Changes["save"]>
>("operations/changes:save");

const modules = {
  "./operations/changeCommunication.ts": () => import("./changeCommunication"),
  "./catalog/preparation.ts": () => import("../catalog/preparation"),
  "./operations/changes.ts": () => import("./changes"),
  "./venda/pedidos.ts": () => import("../venda/pedidos"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./venda/mesas.ts": () => import("../venda/mesas"),
  "./venda/presencial.ts": () => import("../venda/presencial"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./caixa/vendas.ts": () => import("../caixa/vendas"),
  "./operations/finance.ts": () => import("./finance"),
  "./operations/refunds.ts": () => import("./refunds"),
  "./administration/central.ts": () => import("../administration/central"),
  "./operations/baskets.ts": () => import("./baskets"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./catalog/alvoradaMigration.ts": () =>
    import("../catalog/alvoradaMigration"),
  "./catalog/list.ts": () => import("../catalog/list"),
  "./catalog/customizations.ts": () => import("../catalog/customizations"),
};
type Change = FunctionArgs<typeof api.operations.finance.change>;
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  let sequence = 10;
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
    return { id, scope: { credential, unit: "matriz" } };
  }
  const owner = await person("Owner", "proprietario"),
    cashier = await person("Cashier", "caixa"),
    attendant = await person("Attendant", "atendente"),
    otherUnit = await person("Other unit", "caixa", ["filial"]),
    producer = await person("Producer", "producao");
  const { clientId, productId } = await t.run(async (ctx) => {
    const { generalId } = await ensureRegistry(ctx);
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      name: "Misto quente",
      categoryId,
      active: true,
      featured: false,
      price: 12,
    });
    return { clientId: generalId, productId };
  });
  await t.mutation(api.venda.mesas.saveSettings, {
    ...owner.scope,
    expectedVersion: 0,
    requestId: nonce(++sequence),
    activeKeys: ["salao:01", "salao:02", "calcada:01"],
    groups: [["salao:01", "salao:02"]],
  });
  const detail = (id: Id<"presencialComandas">) =>
    t.query(api.venda.mesas.detail, { ...owner.scope, comandaId: id });
  async function open(tableKey = "salao:01") {
    const response = await t.mutation(api.venda.mesas.openComanda, {
      ...owner.scope,
      expectedVersion: 1,
      requestId: nonce(++sequence),
      tableKey,
      clientId,
    });
    return response.comandaId!;
  }
  async function state(
    id: Id<"presencialComandas">,
    value: "aberta" | "fechamento",
  ) {
    return t.mutation(api.venda.mesas.changeState, {
      ...attendant.scope,
      comandaId: id,
      expectedVersion: (await detail(id)).version,
      requestId: nonce(++sequence),
      state: value,
    });
  }
  async function round(id: Id<"presencialComandas">, ready = true) {
    await t.mutation(api.venda.mesas.addItem, {
      ...owner.scope,
      comandaId: id,
      expectedVersion: (await detail(id)).version,
      requestId: nonce(++sequence),
      productId,
    });
    await t.mutation(api.venda.mesas.registerRound, {
      ...owner.scope,
      comandaId: id,
      expectedVersion: (await detail(id)).version,
      requestId: nonce(++sequence),
    });
    if (ready) {
      // Obtain the actual linked order rather than fabricate a production status.
      const current = await detail(id);
      const items = await t.run((ctx) =>
        ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", current.pedidoId))
          .collect(),
      );
      for (const item of items.filter(
        (item) => item.statusProducao === "em_producao",
      ))
        await t.mutation(api.venda.presencialPreparation.complete, {
          ...owner.scope,
          sector: item.presencialWorkSector!,
          itemId: item._id,
          expectedVersion: item.presencialWorkVersion!,
          requestId: nonce(++sequence),
        });
    }
  }
  async function ref(id: Id<"presencialComandas">) {
    return {
      kind: "presencial" as const,
      pedidoId: (await detail(id)).pedidoId,
    };
  }
  async function financial(id: Id<"presencialComandas">) {
    return t.query(api.operations.finance.detail, {
      ...cashier.scope,
      mode: "caixa",
      order: await ref(id),
    });
  }
  async function payload(
    id: Id<"presencialComandas">,
    action: Change["action"],
    extra: Partial<Change> = {},
  ): Promise<Change> {
    const data = await financial(id);
    return {
      ...cashier.scope,
      mode: "caixa",
      order: data.order,
      action,
      expectedVersion: data.record?.version ?? 0,
      operationId: nonce(++sequence),
      ...(action === "release_table"
        ? { expectedComandaVersion: data.comanda!.version }
        : {}),
      ...extra,
    };
  }
  async function confer(id: Id<"presencialComandas">) {
    const order = await ref(id),
      args = { ...owner.scope, order };
    let current = (await t.query(api.operations.fulfillment.detail, args))!;
    const run = async (
      action: FunctionArgs<typeof api.operations.fulfillment.change>["action"],
      extra = {},
    ) => {
      if (action === "release") current = await confirmFixtureOrder(t, args);
      await t.mutation(api.operations.fulfillment.change, {
        ...args,
        action,
        expectedVersion: current.version,
        operationId: nonce(++sequence),
        ...extra,
      });
      current = (await t.query(api.operations.fulfillment.detail, args))!;
    };
    if (current.changed) await run("refresh");
    if (current.state === "pending") await run("claim");
    if (current.state === "claimed") {
      for (const item of current.items)
        if (!current.checkedKeys.includes(item.key))
          await run("check", { key: item.key, checked: true });

      await run("release");
    }
  }
  const act = async (
    id: Id<"presencialComandas">,
    action: Change["action"],
    extra: Partial<Change> = {},
  ) => {
    if (action === "serve") await confer(id);
    return t.mutation(
      api.operations.finance.change,
      await payload(id, action, extra),
    );
  };
  async function close(id: Id<"presencialComandas">) {
    await round(id);
    await state(id, "fechamento");
  }
  async function pay(id: Id<"presencialComandas">) {
    await act(id, "receive", {
      payment: { method: "cash", tenderCents: 2000, changeCents: 800 },
    });
    await act(id, "check", { cashCents: 1200 });
  }
  async function basket(
    id: Id<"presencialComandas">,
    action: "issue" | "return" | "receive",
  ) {
    const order = await ref(id);
    const data = await t.query(api.operations.baskets.status, {
      ...owner.scope,
      order,
    });
    return t.mutation(api.operations.baskets.change, {
      ...owner.scope,
      order,
      action,
      expectedVersion: data.basket?.version ?? 0,
      operationId: nonce(++sequence),
    });
  }
  const queue = (
    view: "comandas" | "completion" | "finalized",
    cursor: string | null = null,
    numItems = 20,
  ) =>
    t.query(api.operations.finance.queue, {
      ...cashier.scope,
      mode: "caixa",
      view,
      paginationOpts: { cursor, numItems },
    });
  return {
    t,
    owner,
    cashier,
    attendant,
    otherUnit,
    producer,
    productId,
    detail,
    open,
    state,
    round,
    ref,
    financial,
    payload,
    act,
    close,
    pay,
    confer,
    basket,
    queue,
  };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;
async function configuredFixture(
  kind: "catalog" | "presencial" = "catalog",
  weight = false,
  pizza = false,
  managerRole = "gerente",
) {
  const t = convexTest(schema, modules);
  const identities = await t.run(async (ctx) => {
    const people = [];
    for (const [index, role] of [
      managerRole,
      "atendente",
      "producao",
      "delivery",
      "caixa",
    ].entries()) {
      const id = await ctx.db.insert("operators", {
        operatorId: `340-${index}`,
        name: `Pessoa ${index}`,
        role,
        units: index === 4 ? ["filial"] : ["matriz"],
        active: true,
        pinHash: "fixture",
      });
      const credential = nonce(340000 + index);
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(credential),
        baseRole: role,
        units: index === 4 ? ["filial"] : ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 600000,
      });
      people.push({ id, credential });
    }
    return people;
  });
  if (!weight)
    await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
  const products = weight
    ? []
    : await t.query(api.catalog.list.listProducts, {});
  const productId = weight
    ? await t.run(async (ctx) => {
        const categoryId = await ctx.db.insert("categories", {
          name: "Padaria",
          slug: "padaria",
          active: true,
          icon: "",
          order: 0,
        });
        const id = await ctx.db.insert("products", {
          categoryId,
          name: "Produto por kg",
          documentKey: "weight-340",
          origin: "produzido",
          productionSector: "atendimento",
          saleUnit: "kg",
          active: true,
          featured: false,
          basePrice: 5,
          priceStatus: "confirmado",
        });
        await ctx.db.insert("productUnitAvailability", {
          productId: id,
          unit: "matriz",
          active: true,
          available: true,
          temporarilyUnavailable: false,
          createdAt: "2026-10-12",
          updatedAt: "2026-10-12",
          version: "fixture",
        });
        return id;
      })
    : products.find(
        (product) => product.documentalId === (pizza ? "PIZ-S-001" : "ART-001"),
      )!._id;
  const product = await t.run((ctx) => ctx.db.get(productId));
  const pizzaProducts = products
    .filter((item) => item.documentalId?.startsWith("PIZ-S-"))
    .slice(0, 3);
  let input: BagInput = {
    itemKey: "original-340",
    productKey: product!.documentKey!,
    quantity: weight ? 0.001 : 1,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Observação original",
    expectedUnitCents: 0,
    pizza: pizza
      ? {
          mode: "double",
          size: "G",
          flavorKeys: pizzaProducts
            .slice(0, 2)
            .map((item) => item.documentKey!),
          borderKey: "none",
          removed: { flavor1: [], flavor2: [] },
          previewComplements: [],
        }
      : null,
  };
  const item = await t.run((ctx) => resolveOperationalItem(ctx, input));
  input = { ...input, expectedUnitCents: item.unitCents };
  const order = await t.run(async (ctx) => {
    const owner = (await ctx.db.get(identities[0].id))!,
      now = Date.now();
    if (kind === "presencial") {
      const pedidoId = await ctx.db.insert("pedidos", {
        unit: "matriz",
        numero: "340001",
        canalOrigem: "balcao",
        modalidadeAtendimento: "retirada",
        status: "pronto",
        statusEntidade: "ativo",
        operadorAberturaId: owner._id,
        operadorAberturaNomeSnapshot: owner.name,
        totalBruto: item.totalCents / 100,
        totalLiquido: item.totalCents / 100,
        dataAbertura: new Date(now).toISOString(),
      });
      await ctx.db.insert("itensPedido", {
        ...configuredItemFields((await ctx.db.get(pedidoId))!, item),
        statusProducao: "pronto",
        presencialSentAt: now,
        presencialCompletedAt: now,
        presencialSentBy: owner._id,
        presencialWorkSector: "cozinha",
        presencialWorkVersion: 1,
      });
      return { kind: "presencial" as const, pedidoId };
    }
    const contextId = await ctx.db.insert("catalogCustomerContexts", {
      credentialHash: await sessionDigest(nonce(340100)),
      unit: "matriz",
      version: 1,
      contact: { name: "Cliente fictício", phone: "69999990000" },
      addresses: [],
      selectedAddressId: null,
      ruralCustomer: false,
      createdAt: now,
      updatedAt: now,
    });
    const bag = {
      contractVersion: "catalog-checkout-bag-v2" as const,
      unit: "matriz" as const,
      contextVersion: 1,
      items: [item],
      issues: [],
      subtotalCents: item.totalCents,
      conditionsHash: "fixture",
      priceChanged: false,
    };
    const delivery = {
      unit: "matriz" as const,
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
      inputs: [input],
      requestId: nonce(340101),
      fingerprint: "fixture",
      issuedAt: now,
    });
    const deliveryQuoteId = await ctx.db.insert("catalogDeliveryQuotes", {
      ...delivery,
      contextId,
      requestId: nonce(340102),
      fingerprint: "fixture",
      issuedAt: now,
    });
    const requestId = await ctx.db.insert("catalogOrderRequests", {
      contractVersion: "catalog-order-request-v1",
      unit: "matriz",
      version: 1,
      contextVersion: 1,
      status: "aguardando_atendente",
      contextId,
      contact: { name: "Cliente fictício", phone: "69999990000" },
      bagQuoteId,
      deliveryQuoteId,
      fingerprint: "fixture",
      bag: { ...bag, quoteId: bagQuoteId, issuedAt: now, confirmedAt: now },
      delivery: {
        ...delivery,
        quoteId: deliveryQuoteId,
        issuedAt: now,
        confirmedAt: now,
      },
      subtotalCents: item.totalCents,
      deliveryCents: 0,
      totalCents: item.totalCents,
      payment: {
        method: "credit",
        cashChange: null,
        cashTenderCents: null,
        collectionAt: "counter",
        changeCents: null,
      },
      origin: "catalog",
      submittedAt: now,
      protocolNumber: 340001,
    });
    const category = (await ctx.db.get(item.categoryId))!;
    const sector = ["padaria", "conveniencia"].includes(category.slug)
      ? ("atendimento" as const)
      : ("cozinha" as const);
    const acceptedOrderId = await ctx.db.insert("catalogOperationalOrders", {
      requestId,
      unit: "matriz",
      mode: "atendimento",
      version: 1,
      sourceVersion: 1,
      state: "aceito",
      receipt: currentReceipt((await ctx.db.get(requestId))!),
      routes: [
        {
          itemKey: item.itemKey,
          name: item.name,
          quantity: item.quantity,
          sector,
        },
      ],
      acceptedAt: now,
      acceptedBy: { operatorId: owner._id, name: owner.name, role: owner.role },
      workItems: [{ itemKey: item.itemKey, state: "complete", version: 1 }],
      workVersion: 1,
      kitchenActive: false,
      separationActive: false,
      preparationReadyAt: now,
      conferenceRequired: true,
    });
    await ctx.db.patch(requestId, {
      attendanceState: "aceito",
      acceptedOrderId,
      attendanceVersion: 1,
    });
    return { kind: "catalog" as const, requestId };
  });
  await t.run(async (ctx) => {
    const owner = (await ctx.db.get(identities[0].id))!;
    await enqueueConference(ctx, "matriz", order, owner);
    const conference = (await conferenceForOrder(ctx, "matriz", order))!;
    const sourceKeys =
      kind === "catalog"
        ? [item.itemKey]
        : (
            await ctx.db
              .query("itensPedido")
              .withIndex("by_pedido", (q) =>
                q.eq(
                  "pedidoId",
                  (order as { pedidoId: Id<"pedidos"> }).pedidoId,
                ),
              )
              .collect()
          ).map((row) => String(row._id));
    await ctx.db.patch(conference._id, {
      state: "released",
      checkedKeys: sourceKeys,
      owner: {
        actor: { operatorId: owner._id, name: owner.name, role: owner.role },
        at: Date.now(),
      },
      released: {
        actor: { operatorId: owner._id, name: owner.name, role: owner.role },
        at: Date.now(),
      },
    });
  });
  const scope = {
      credential: identities[1].credential,
      unit: "matriz" as const,
      mode: "atendimento" as const,
    },
    manager = { ...scope, credential: identities[0].credential };
  const detail = () =>
    t.query(api.operations.changes.detail, { ...scope, order });
  const configure = async (update: (input: BagInput) => BagInput) => {
    const before = await detail(),
      key = before.items[0].key;
    const draft = (await t.query(configurationDraftRef, {
      ...scope,
      order,
      itemKey: key,
      expectedFingerprint: before.fingerprint,
    }))!;
    let next = update(draft.input);
    const resolved = await t.run((ctx) => resolveOperationalItem(ctx, next));
    next = { ...next, expectedUnitCents: resolved.unitCents };
    const args = {
      ...scope,
      order,
      input: {
        lines: before.items.map((row) => ({
          key: row.key,
          quantity: row.key === key ? next.quantity : row.quantity,
          unitCents: row.key === key ? next.expectedUnitCents : row.unitCents,
          note: row.key === key ? next.note : row.note,
          ...(row.key === key ? { configurationInput: next } : {}),
        })),
        additions: [],
        additionPrices: [],
      },
      expectedFingerprint: before.fingerprint,
      reason: "Cliente alterou a configuração",
      operationId: nonce(++sequence280),
    };
    return {
      args,
      draft,
      result: await t.mutation(api.operations.changes.request, args),
    };
  };
  const approve = async (result: {
    id: Id<"orderChanges">;
    version: number;
  }) => {
    const saved = await t.run((ctx) => ctx.db.get(result.id));
    if (saved?.state === "approved")
      return { id: saved._id, version: saved.version };
    return t.mutation(api.operations.changes.decide, {
      ...manager,
      id: result.id,
      expectedVersion: result.version,
      approve: true,
      note: "Configuração conferida pelo gerente",
      operationId: nonce(++sequence280),
    });
  };
  return {
    t,
    scope,
    manager,
    identities,
    order,
    productId,
    products,
    pizzaProducts,
    input,
    item,
    detail,
    configure,
    approve,
  };
}
let sequence280 = 10000;
it("DEC575 revoga e consome uma única liberação no pedido e solicitante originais", async () => {
  const f = await configuredFixture("presencial");
  if (f.order.kind !== "presencial") throw Error("Pedido presencial esperado");
  const pedidoId = f.order.pedidoId;
  await f.t.run(async (ctx) => {
    await ctx.db.patch(pedidoId, { status: "em_producao" });
    for (const item of await ctx.db.query("itensPedido").withIndex("by_pedido", (q) => q.eq("pedidoId", pedidoId)).collect())
      await ctx.db.patch(item._id, { statusProducao: "em_producao", presencialCompletedAt: undefined });
  });
  const { result } = await f.configure((input) => ({ ...input, note: "Troca confirmada pelo cliente" }));
  expect((await f.detail()).changes[0]).toMatchObject({ requiresExecutionGrant: true, canUseExecutionGrant: true });
  await expect(f.approve(result)).rejects.toThrow("change_execution_grant_required");
  const toggle = (expectedVersion: number, enabled: boolean) => f.t.mutation(api.operations.changes.setExecutionGrant, {
    ...f.manager, id: result.id, expectedVersion, enabled, minutes: 10, note: "Confirmado com a produção",
  });
  const first = await toggle(result.version, true);
  const revoked = await toggle(first.version, false);
  const use = (expectedVersion: number, operationId: string) => f.t.mutation(api.operations.changes.decide, {
    ...f.scope, id: result.id, expectedVersion, operationId, approve: true, executeGrant: true, note: "",
  });
  await expect(use(revoked.version, nonce(++sequence280))).rejects.toThrow("change_execution_grant_required");
  const enabled = await toggle(revoked.version, true);
  const operation = nonce(++sequence280);
  const applied = await use(enabled.version, operation);
  expect(await use(enabled.version, operation)).toEqual(applied);
  await expect(use(applied.version, nonce(++sequence280))).rejects.toThrow("change_conflict");
  const saved = await f.detail();
  expect(saved.items[0].note).toBe("Troca confirmada pelo cliente");
  expect(saved.changes[0].executionGrant?.used?.actor.operatorId).toBe(f.identities[1].id);
  expect(saved.changes[0].executionHistory?.map(({ action }) => action)).toEqual([
    "execution_granted", "execution_revoked", "execution_granted",
  ]);
});

describe("DEC478 prévia de revisão sem gravação", () => {
  it.each(["catalog", "presencial"] as const)(
    "%s resolve lista única e não altera pedido nem histórico",
    async (kind) => {
      const f = await configuredFixture(kind);
      const before = await f.detail();
      const input = {
        lines: before.items.map((item) => ({
          key: item.key,
          quantity: item.quantity,
          unitCents: item.unitCents,
          note: item.note,
        })),
        additions: [] as BagInput[],
        additionPrices: [] as { key: string; unitCents: number }[],
      };
      const original = await f.t.query(api.operations.changes.reviewPreview, {
        ...f.scope,
        order: f.order,
        input,
        expectedFingerprint: before.fingerprint,
      });
      expect(original.totalCents).toBe(before.totalCents);
      const addition = {
        ...f.input,
        itemKey: "addition:478",
        quantity: 2,
        note: "Novo item em revisão",
      };
      const projected = await f.t.query(api.operations.changes.reviewPreview, {
        ...f.scope,
        order: f.order,
        expectedFingerprint: before.fingerprint,
        input: {
          ...input,
          additions: [addition],
          additionPrices: [
            { key: addition.itemKey, unitCents: addition.expectedUnitCents },
          ],
        },
      });
      expect(projected.items).toHaveLength(before.items.length + 1);
      expect(projected.items.at(-1)).toMatchObject({
        key: addition.itemKey,
        quantity: 2,
        note: addition.note,
        configuration: { productId: f.productId },
      });
      expect(projected.totalCents).toBe(
        before.totalCents + 2 * addition.expectedUnitCents,
      );
      expect(await f.detail()).toEqual(before);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderChanges").collect()),
      ).toEqual([]);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderChangeEvents").collect()),
      ).toEqual([]);
      await expect(
        f.t.mutation(saveRef, {
          ...f.scope,
          order: f.order,
          input,
          expectedFingerprint: before.fingerprint,
          reason: "",
          operationId: nonce(478001),
        }),
      ).rejects.toThrow("change_invalid");
    },
  );
  it("preserva autorização, vínculo, conflito e resolução de preço", async () => {
    const f = await configuredFixture();
    const before = await f.detail();
    const input = {
      lines: before.items.map((item) => ({
        key: item.key,
        quantity: item.quantity,
        unitCents: item.unitCents,
        note: item.note,
      })),
      additions: [] as BagInput[],
      additionPrices: [] as { key: string; unitCents: number }[],
    };
    const args = {
      ...f.scope,
      order: f.order,
      input,
      expectedFingerprint: before.fingerprint,
    };
    for (const index of [2, 4])
      await expect(
        f.t.query(api.operations.changes.reviewPreview, {
          ...args,
          credential: f.identities[index].credential,
        }),
      ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.changes.reviewPreview, {
        ...args,
        mode: "delivery",
        credential: f.identities[3].credential,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.changes.reviewPreview, {
        ...args,
        expectedFingerprint: "stale",
      }),
    ).rejects.toThrow("change_conflict");
    const wrong = {
      ...f.input,
      itemKey: "addition:wrong",
      expectedUnitCents: f.input.expectedUnitCents + 1,
    };
    await expect(
      f.t.query(api.operations.changes.reviewPreview, {
        ...args,
        input: {
          ...input,
          additions: [wrong],
          additionPrices: [
            { key: wrong.itemKey, unitCents: wrong.expectedUnitCents },
          ],
        },
      }),
    ).rejects.toThrow("bag_review_required");
    expect(await f.detail()).toEqual(before);
  });
});
type ConfiguredFixture = Awaited<ReturnType<typeof configuredFixture>>;
// DEC444: the historical approval contract now applies to paid local accounts.
async function financialRevision(f: ConfiguredFixture) {
  if (f.order.kind !== "presencial") return;
  const current = await f.detail();
  await f.t.run(async (ctx) => {
    const actor = (await ctx.db.get(f.identities[0].id))!;
    await ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order: f.order,
      orderKey: dispatchKey(f.order),
      version: 1,
      state: "pending",
      updatedAt: Date.now(),
      receipt: {
        method: "cash",
        amountCents: current.totalCents,
        tenderCents: current.totalCents,
        changeCents: 0,
        terminal: null,
        reference: null,
        fact: {
          actor: { operatorId: actor._id, name: actor.name, role: actor.role },
          at: Date.now(),
        },
      },
    });
  });
}
async function beforeCompletion(f: ConfiguredFixture) {
  // Isolated fixture only: exercise the genuine pending/preparing source rows.
  await f.t.run(async (ctx) => {
    if (f.order.kind === "catalog") {
      const request = (await ctx.db.get(f.order.requestId))!;
      const accepted = (await ctx.db.get(request.acceptedOrderId!))!;
      await ctx.db.patch(accepted._id, {
        workItems: accepted.workItems!.map((item) => ({
          ...item,
          state: "in_progress" as const,
          completedAt: undefined,
          completedBy: undefined,
        })),
        preparationReadyAt: undefined,
        kitchenActive: accepted.routes.some(
          (route) => route.sector === "cozinha",
        ),
        separationActive: accepted.routes.some(
          (route) => route.sector === "atendimento",
        ),
      });
    } else {
      await ctx.db.patch(f.order.pedidoId, { status: "em_producao" });
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) =>
          q.eq(
            "pedidoId",
            f.order.kind === "presencial" ? f.order.pedidoId : null!,
          ),
        )
        .collect();
      for (const item of items)
        await ctx.db.patch(item._id, {
          statusProducao: "em_producao",
          presencialCompletedAt: undefined,
        });
    }
    const conference = (await conferenceForOrder(ctx, "matriz", f.order))!;
    await ctx.db.patch(conference._id, {
      state: "pending",
      checkedKeys: [],
      owner: undefined,
      released: undefined,
      service: undefined,
    });
  });
}
async function saveArguments(f: ConfiguredFixture) {
  const current = await f.detail();
  return {
    ...f.manager,
    order: f.order,
    expectedFingerprint: current.fingerprint,
    reason: "",
    operationId: nonce(++sequence280),
    input: {
      lines: current.items.map((item) => ({
        key: item.key,
        quantity: item.quantity + 1,
        unitCents: item.unitCents,
        note: "Observação salva no pedido",
      })),
      additions: [],
      additionPrices: [],
    },
  } satisfies FunctionArgs<Changes["save"]>;
}
describe("DEC-CATALOGO-615: conveniência antes da conferência", () => {
  it("mantém a cozinha em andamento, inclui somente na separação e encerra a janela ao conferir", async () => {
    const f = await configuredFixture("catalog", false, true);
    if (f.order.kind !== "catalog") throw new Error("Pedido de catálogo esperado");
    const { requestId } = f.order;
    await beforeCompletion(f);
    const workId = await f.t.run(async (ctx) => {
      const request = (await ctx.db.get(requestId))!;
      await ctx.db.patch(requestId, { delivery: { ...request.delivery, fulfillment: "delivery" } });
      return request.acceptedOrderId!;
    });
    const previous = (await f.t.run((ctx) => ctx.db.get(workId)))!;
    const product = await f.t.run(async (ctx) => {
      const category = await ctx.db.insert("categories", {
        name: "Conveniência para teste", slug: "conveniencia", active: true, icon: "", order: 999,
      });
      const id = await ctx.db.insert("products", {
        categoryId: category, name: "Água teste", origin: "revendido", documentKey: "615-water-test",
        productionSector: "atendimento", saleUnit: "unidade", active: true, featured: false,
        basePrice: 4, priceStatus: "confirmado",
      });
      await ctx.db.insert("productUnitAvailability", {
        productId: id, unit: "matriz", active: true, available: true,
        temporarilyUnavailable: false, createdAt: "2026-11-16", updatedAt: "2026-11-16", version: "fixture",
      });
      return id;
    });
    const addition = { ...f.input, itemKey: "water", productKey: String(product), quantity: 1,
      optionKey: null, legacySizeIndex: null, complements: [], upgradeKey: null, note: "",
      expectedUnitCents: 400, pizza: null };
    const latest = await f.detail();
    const input = {
      deliveryRevision: { requestedBy: "customer" as const, customerConfirmed: true as const },
      lines: latest.items.map(({ key, quantity, unitCents, note }) => ({ key, quantity, unitCents, note })),
      additions: [addition], additionPrices: [{ key: "water", unitCents: 400 }],
    };
    const args = { ...f.manager, order: f.order, input, expectedFingerprint: latest.fingerprint,
      reason: "", operationId: nonce(++sequence280) };
    expect(latest.deliveryRevisionWindow).toBe("convenience");
    await expect(f.t.mutation(api.operations.changes.save, {
      ...args, input: { ...input, lines: input.lines.map((line) => ({ ...line, quantity: 0 })) },
    })).rejects.toThrow("change_delivery_convenience_only");
    const saved = await f.t.mutation(api.operations.changes.save, args);
    expect(saved.state).toBe("approved");
    expect(await f.t.mutation(api.operations.changes.save, args)).toEqual(saved);
    const after = (await f.t.run((ctx) => ctx.db.get(workId)))!;
    expect(after.routes).toContainEqual(expect.objectContaining({ itemKey: "water", sector: "atendimento" }));
    expect(after.workItems?.slice(0, previous.workItems?.length)).toEqual(previous.workItems);
    expect(after.workItems).toContainEqual(expect.objectContaining({ itemKey: "water", state: "in_progress" }));
    const next = await f.detail();
    expect(next.changes[0].reason).toContain("Cliente confirmou os itens e o total");
    await f.t.run(async (ctx) => {
      const row = (await conferenceForOrder(ctx, "matriz", f.order))!;
      const manager = (await ctx.db.get(f.identities[0].id))!;
      await ctx.db.patch(row._id, { confirmation: {
        version: row.version, fingerprint: row.fingerprint,
        fact: { at: Date.now(), actor: { operatorId: manager._id, name: manager.name, role: manager.role } },
      } });
    });
    await expect(f.t.mutation(api.operations.changes.save, {
      ...args, expectedFingerprint: next.fingerprint, operationId: nonce(++sequence280),
      input: { ...input, lines: next.items.map(({ key, quantity, unitCents, note }) => ({ key, quantity, unitCents, note })) },
    })).rejects.toThrow("change_delivery_revision_closed");
  });
});
describe("DEC-343: salvar atômico com autorização factual e histórico", () => {
  it.each(["catalog", "presencial"] as const)(
    "DEC-347: %s salva apenas observação e registra autor/hora/conteúdo sem duplicar no replay",
    async (kind) => {
      const f = await configuredFixture(kind);
      await beforeCompletion(f);
      const before = await f.detail();
      const originalArgs = await saveArguments(f);
      const args = {
        ...originalArgs,
        input: {
          ...originalArgs.input,
          lines: before.items.map((item) => ({
            key: item.key,
            quantity: item.quantity,
            unitCents: item.unitCents,
            note: "Observação atualizada sem mudar o produto",
          })),
        },
      };
      const saved = await f.t.mutation(saveRef, args);
      expect(saved.state).toBe("approved");
      const after = await f.detail();
      expect(after.items[0]).toMatchObject({
        quantity: before.items[0].quantity,
        unitCents: before.items[0].unitCents,
        note: "Observação atualizada sem mudar o produto",
      });
      expect(after.totalCents).toBe(before.totalCents);
      const record = after.changes.find((row) => row._id === saved.id)!;
      expect(record).toMatchObject({
        state: "approved",
        requested: { actor: { operatorId: f.identities[0].id } },
        decided: { actor: { operatorId: f.identities[0].id } },
      });
      expect(record.items[0].note).toBe(
        "Observação atualizada sem mudar o produto",
      );
      const events = await f.t.run((ctx) =>
        ctx.db.query("orderChangeEvents").collect(),
      );
      const approved = events.filter(
        (row) => row.changeId === saved.id && row.action === "approved",
      );
      expect(approved).toHaveLength(1);
      expect(approved[0].at).toBe(record.decided!.at);
      expect(approved[0].actor.operatorId).toBe(f.identities[0].id);
      expect(approved[0].after).toContain(
        "Observação atualizada sem mudar o produto",
      );
      expect(await f.t.mutation(saveRef, args)).toEqual(saved);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderChangeEvents").collect()),
      ).toEqual(events);
    },
  );
  it.each([
    ["catalog", "gerente"],
    ["presencial", "gerente"],
    ["catalog", "proprietaria"],
    ["presencial", "proprietaria"],
    ["catalog", "proprietario"],
    ["presencial", "proprietario"],
  ] as const)(
    "%s: %s salva antes do preparo concluído, com autor/snapshots e replay único",
    async (kind, role) => {
      const f = await configuredFixture(kind, false, false, role);
      await beforeCompletion(f);
      const args = await saveArguments(f);
      const before = await f.t.query(api.operations.changes.detail, {
        ...f.manager,
        order: f.order,
      });
      expect(before.canSaveDirect).toBe(true);
      expect(
        (
          await f.t.query(configurationDraftRef, {
            ...f.manager,
            order: f.order,
            itemKey: before.items[0].key,
            expectedFingerprint: before.fingerprint,
          })
        )?.canSaveDirect,
      ).toBe(true);
      const result = await f.t.mutation(saveRef, args);
      expect(result).toMatchObject({ state: "approved", version: 2 });
      expect(await f.t.mutation(saveRef, args)).toEqual(result);
      const after = await f.detail();
      expect(
        after.items.every((item) => item.note === "Observação salva no pedido"),
      ).toBe(true);
      expect(after.totalCents).toBe(before.totalCents * 2);
      expect(after.changes).toHaveLength(1);
      const saved = after.changes[0];
      expect(saved).toMatchObject({
        state: "approved",
        version: 2,
        reason: "",
        requested: { actor: { operatorId: f.identities[0].id, role } },
        decided: { actor: { operatorId: f.identities[0].id, role } },
      });
      expect(JSON.parse(saved.before).source).toEqual(
        JSON.parse(before.before),
      );
      const events = await f.t.run((ctx) =>
        ctx.db.query("orderChangeEvents").collect(),
      );
      expect(events.map((event) => event.action)).toEqual([
        "requested",
        "approved",
      ]);
      expect(events[1]).toMatchObject({
        actor: { operatorId: f.identities[0].id, role },
        at: saved.decided!.at,
        before: expect.stringContaining('"state":"pending"'),
        after: expect.stringContaining('"state":"approved"'),
      });
      expect(
        await f.t.run((ctx) => ctx.db.query("orderChangeOperations").collect()),
      ).toHaveLength(1);
      await expect(
        f.t.mutation(saveRef, {
          ...args,
          input: {
            ...args.input,
            lines: args.input.lines.map((line) => ({
              ...line,
              note: "Conteúdo diferente",
            })),
          },
        }),
      ).rejects.toThrow("change_conflict");
    },
  );
  it.each(["catalog", "presencial"] as const)(
    "%s: draft expõe preço manual autorizado e salvar só observação/quantidade conserva esse preço",
    async (kind) => {
      const f = await configuredFixture(kind);
      await beforeCompletion(f);
      const original = await f.detail();
      const manualUnitCents = original.items[0].unitCents + 137;
      const requested = await f.t.mutation(api.operations.changes.request, {
        ...(await saveArguments(f)),
        credential: f.scope.credential,
        input: {
          lines: original.items.map((item) => ({
            key: item.key,
            quantity: item.quantity,
            unitCents: manualUnitCents,
            note: item.note,
          })),
          additions: [],
          additionPrices: [],
        },
      });
      await f.approve(requested);
      const priced = await f.detail();
      const draft = (await f.t.query(configurationDraftRef, {
        ...f.manager,
        order: f.order,
        itemKey: priced.items[0].key,
        expectedFingerprint: priced.fingerprint,
      }))!;
      expect(draft.unitCents).toBe(manualUnitCents);
      expect(draft.canSaveDirect).toBe(true);
      // Identity/choices are unchanged: no replacement commercial configuration.
      const args = await saveArguments(f);
      expect(args.input.lines[0]).not.toHaveProperty("configurationInput");
      expect(args.input.lines[0].unitCents).toBe(manualUnitCents);
      const result = await f.t.mutation(saveRef, args);
      expect(result.state).toBe("approved");
      const after = await f.detail();
      expect(after.totalCents).toBe(manualUnitCents * 2);
      expect(after.items[0]).toMatchObject({
        unitCents: manualUnitCents,
        quantity: 2,
        note: "Observação salva no pedido",
        configuration: {
          unitCents: manualUnitCents,
          totalCents: manualUnitCents * 2,
        },
      });
      expect(after.items[0].configuration?.complements).toEqual(
        priced.items[0].configuration?.complements,
      );
      expect(after.items[0].configuration?.option).toEqual(
        priced.items[0].configuration?.option,
      );
      expect(after.changes[0]).toMatchObject({
        state: "approved",
        previousTotalCents: manualUnitCents,
        totalCents: manualUnitCents * 2,
      });
    },
  );
  it.each(["catalog", "presencial"] as const)(
    "%s: equipe salva solicitação pendente, recusa persiste e replay informa estado real",
    async (kind) => {
      const f = await configuredFixture(kind);
      await financialRevision(f);
      await beforeCompletion(f);
      const before = await f.detail();
      expect(before.canSaveDirect).toBe(false);
      const args = {
        ...(await saveArguments(f)),
        credential: f.scope.credential,
      };
      const result = await f.t.mutation(saveRef, args);
      expect(result).toMatchObject({ state: "pending", version: 1 });
      expect((await f.detail()).totalCents).toBe(before.totalCents);
      expect((await f.detail()).items).toEqual(before.items);
      const rejected = await f.t.mutation(api.operations.changes.decide, {
        ...f.manager,
        id: result.id,
        expectedVersion: result.version,
        approve: false,
        note: "Cliente manteve o pedido original",
        operationId: nonce(++sequence280),
      });
      expect(await f.t.mutation(saveRef, args)).toEqual({
        ...rejected,
        state: "rejected",
      });
      expect((await f.detail()).totalCents).toBe(before.totalCents);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderChangeEvents").collect()),
      ).toHaveLength(2);
    },
  );
  it.each(["catalog", "presencial"] as const)(
    "%s: produto pronto mantém solicitação e autorização posteriores, sem autoaplicar",
    async (kind) => {
      const f = await configuredFixture(kind);
      await financialRevision(f);
      const args = await saveArguments(f);
      const before = await f.t.query(api.operations.changes.detail, {
        ...f.manager,
        order: f.order,
      });
      expect(before.canSaveDirect).toBe(false);
      const result = await f.t.mutation(saveRef, args);
      expect(result.state).toBe("pending");
      expect((await f.detail()).items).toEqual(before.items);
      const authorized = await f.t.mutation(api.operations.changes.decide, {
        ...f.manager,
        id: result.id,
        expectedVersion: result.version,
        approve: true,
        note: "",
        operationId: nonce(++sequence280),
      });
      expect(
        (await f.detail()).items.every(
          (item) => item.note === "Observação salva no pedido",
        ),
      ).toBe(true);
      expect(await f.t.mutation(saveRef, args)).toEqual({
        ...authorized,
        state: "approved",
      });
    },
  );
  it.each(["catalog", "presencial"] as const)(
    "%s: pedido parcialmente pronto também conserva autorização posterior",
    async (kind) => {
      const f = await configuredFixture(kind);
      await financialRevision(f);
      const before = await f.detail();
      const result = await f.t.mutation(api.operations.changes.request, {
        ...(await saveArguments(f)),
        credential: f.scope.credential,
        input: {
          lines: before.items.map((item) => ({
            key: item.key,
            quantity: item.quantity + 1,
            unitCents: item.unitCents,
            note: item.note,
          })),
          additions: [],
          additionPrices: [],
        },
      });
      await f.approve(result);
      const current = await f.t.query(api.operations.changes.detail, {
        ...f.manager,
        order: f.order,
      });
      expect(current.items).toHaveLength(2);
      expect(current.canSaveDirect).toBe(false);
      expect((await f.t.mutation(saveRef, await saveArguments(f))).state).toBe(
        "pending",
      );
    },
  );
  it.each(["catalog", "presencial"] as const)(
    "%s: cancelar tudo permanece pendente com motivo, mesmo antes de ficar pronto",
    async (kind) => {
      const f = await configuredFixture(kind);
      await financialRevision(f);
      await beforeCompletion(f);
      const original = await saveArguments(f);
      const args = {
        ...original,
        input: {
          ...original.input,
          lines: original.input.lines.map((line) => ({ ...line, quantity: 0 })),
        },
      };
      await expect(f.t.mutation(saveRef, args)).rejects.toThrow(
        "change_note_required",
      );
      const result = await f.t.mutation(saveRef, {
        ...args,
        reason: "Cancelamento solicitado pelo cliente",
      });
      expect(result).toMatchObject({ state: "pending", version: 1 });
      expect((await f.detail()).cancelled).toBe(false);
      expect((await f.detail()).changes[0].cancelAll).toBe(true);
    },
  );
  it("conflitos, unidade e função sem permissão não gravam mudança; request legado não vira save por replay", async () => {
    const f = await configuredFixture("catalog");
    await beforeCompletion(f);
    const args = await saveArguments(f);
    for (const identity of [
      f.identities[2],
      f.identities[3],
      f.identities[4],
    ]) {
      await expect(
        f.t.mutation(saveRef, { ...args, credential: identity.credential }),
      ).rejects.toThrow("client_forbidden");
    }
    await expect(
      f.t.mutation(saveRef, { ...args, expectedFingerprint: "stale" }),
    ).rejects.toThrow("change_conflict");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderChanges").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderChangeEvents").collect()),
    ).toHaveLength(0);
    const requested = await f.t.mutation(api.operations.changes.request, args);
    await expect(f.t.mutation(saveRef, args)).rejects.toThrow(
      "change_conflict",
    );
    expect(await f.t.mutation(api.operations.changes.request, args)).toEqual(
      requested,
    );
    expect((await f.detail()).changes[0].state).toBe("pending");
  });
  it("pedido recebido salva no banco e histórico sem aceitar, gerar produção ou pagamento", async () => {
    const f = await configuredFixture("catalog");
    if (f.order.kind !== "catalog") throw new Error("fixture");
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(
        f.order.kind === "catalog" ? f.order.requestId : null!,
      ))!;
      await ctx.db.delete(row.acceptedOrderId!);
      await ctx.db.patch(row._id, {
        acceptedOrderId: undefined,
        attendanceState: undefined,
        attendanceVersion: undefined,
      });
      const conference = (await conferenceForOrder(ctx, "matriz", f.order))!;
      await ctx.db.delete(conference._id);
    });
    const args = await saveArguments(f);
    const result = await f.t.mutation(saveRef, args);
    expect(result.state).toBe("approved");
    const persisted = await f.t.run((ctx) =>
      ctx.db.get(f.order.kind === "catalog" ? f.order.requestId : null!),
    );
    expect(persisted?.acceptedOrderId).toBeUndefined();
    expect(persisted?.attendanceState).toBeUndefined();
    expect(persisted?.status).toBe("aguardando_atendente");
    expect(persisted?.adjusted?.items[0].note).toBe(
      "Observação salva no pedido",
    );
    expect((await f.detail()).changes[0].state).toBe("approved");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
    ).toHaveLength(0);
  });
  it("servidor revê conclusão da conferência no save e informa pending, sem mudar fingerprint legado", async () => {
    const f = await configuredFixture("catalog");
    await beforeCompletion(f);
    const args = await saveArguments(f);
    const before = await f.detail();
    await f.t.run(async (ctx) => {
      const conference = (await conferenceForOrder(ctx, "matriz", f.order))!;
      await ctx.db.patch(conference._id, {
        state: "released",
        released: {
          actor: {
            operatorId: f.identities[0].id,
            name: "Pessoa 0",
            role: "gerente",
          },
          at: Date.now(),
        },
      });
    });
    expect((await f.detail()).fingerprint).toBe(args.expectedFingerprint);
    expect((await f.t.mutation(saveRef, args)).state).toBe("pending");
    expect((await f.detail()).items).toEqual(before.items);
  });
  it("falha ao aplicar desfaz pedido, histórico e recibo de operação na mesma transação", async () => {
    const f = await configuredFixture("catalog");
    await beforeCompletion(f);
    await f.t.run(async (ctx) => {
      const product = (await ctx.db.get(f.productId))!;
      await ctx.db.patch(product.categoryId, { slug: "sem_rota_operacional" });
    });
    const before = await f.detail();
    const args = await saveArguments(f);
    await expect(f.t.mutation(saveRef, args)).rejects.toThrow("mesas_route");
    const after = await f.detail();
    expect(after.items).toEqual(before.items);
    expect(after.fingerprint).toBe(before.fingerprint);
    expect(after.changes).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderChangeEvents").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderChangeOperations").collect()),
    ).toHaveLength(0);
  });
});
async function proposal(
  f: Fixture,
  id: Id<"presencialComandas">,
  update: (
    lines: Array<{
      key: string;
      quantity: number;
      unitCents: number;
      note: string;
    }>,
  ) => Array<{
    key: string;
    quantity: number;
    unitCents: number;
    note: string;
  }>,
) {
  const order = await f.ref(id),
    scope = {
      ...f.attendant.scope,
      unit: "matriz" as const,
      mode: "atendimento" as const,
    };
  const current = await f.t.query(api.operations.changes.detail, {
    ...scope,
    order,
  });
  const args = {
    ...scope,
    order,
    input: {
      lines: update(
        current.items.map((i) => ({
          key: i.key,
          quantity: i.quantity,
          unitCents: i.unitCents,
          note: i.note,
        })),
      ),
      additions: [],
      additionPrices: [],
    },
    expectedFingerprint: current.fingerprint,
    reason: "Solicitado pelo cliente",
    operationId: nonce(++sequence280),
  };
  return {
    args,
    result: await f.t.mutation(api.operations.changes.request, args),
  };
}
async function decision(
  f: Fixture,
  result: Awaited<ReturnType<typeof proposal>>["result"],
  approve = true,
) {
  const args = {
    ...f.owner.scope,
    unit: "matriz" as const,
    mode: "atendimento" as const,
    id: result.id,
    expectedVersion: result.version,
    approve,
    note: "Conferido pelo responsável",
    operationId: nonce(++sequence280),
  };
  return {
    args,
    result: await f.t.mutation(api.operations.changes.decide, args),
  };
}
describe("DEC-342: motivo dispensado somente na edição e autorização normais", () => {
  it.each(["catalog", "presencial"] as const)(
    "%s solicita e autoriza sem motivo, registra antes/depois e atores sem duplicar replay",
    async (kind) => {
      const f = await configuredFixture(kind);
      await financialRevision(f);
      const before = await f.detail();
      const args = {
        ...f.scope,
        order: f.order,
        expectedFingerprint: before.fingerprint,
        reason: "",
        operationId: nonce(++sequence280),
        input: {
          lines: before.items.map((item) => ({
            key: item.key,
            quantity: item.quantity + 1,
            unitCents: item.unitCents,
            note: item.note,
          })),
          additions: [],
          additionPrices: [],
        },
      };
      const proposed = await f.t.mutation(api.operations.changes.request, args);
      expect(await f.t.mutation(api.operations.changes.request, args)).toEqual(
        proposed,
      );
      expect((await f.detail()).totalCents).toBe(before.totalCents);
      const saved = (await f.t.run((ctx) => ctx.db.get(proposed.id)))!;
      expect(saved).toMatchObject({
        state: "pending",
        reason: "",
        cancelAll: false,
        requested: {
          actor: { operatorId: f.identities[1].id, name: "Pessoa 1" },
          at: expect.any(Number),
        },
      });
      expect(JSON.parse(saved.before).source).toEqual(
        JSON.parse(before.before),
      );
      const decisionArgs = {
        ...f.manager,
        id: proposed.id,
        expectedVersion: proposed.version,
        approve: true,
        note: "",
        operationId: nonce(++sequence280),
      };
      await expect(
        f.t.mutation(api.operations.changes.decide, {
          ...decisionArgs,
          credential: f.scope.credential,
        }),
      ).rejects.toThrow("client_forbidden");
      const approved = await f.t.mutation(
        api.operations.changes.decide,
        decisionArgs,
      );
      expect(
        await f.t.mutation(api.operations.changes.decide, decisionArgs),
      ).toEqual(approved);
      const after = await f.detail();
      expect(after.totalCents).toBeGreaterThan(before.totalCents);
      expect(after.items.reduce((sum, item) => sum + item.quantity, 0)).toBe(
        before.items.reduce((sum, item) => sum + item.quantity + 1, 0),
      );
      const events = await f.t.run((ctx) =>
        ctx.db.query("orderChangeEvents").collect(),
      );
      expect(events).toHaveLength(2);
      expect(events).toEqual([
        expect.objectContaining({
          action: "requested",
          note: "",
          actor: expect.objectContaining({ operatorId: f.identities[1].id }),
          before: saved.before,
          after: expect.stringContaining('"state":"pending"'),
          at: expect.any(Number),
        }),
        expect.objectContaining({
          action: "approved",
          note: "",
          actor: expect.objectContaining({ operatorId: f.identities[0].id }),
          before: expect.stringContaining('"state":"pending"'),
          after: expect.stringContaining('"state":"approved"'),
          at: expect.any(Number),
        }),
      ]);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderChanges").collect()),
      ).toHaveLength(1);
      await expect(
        f.t.mutation(api.operations.changes.request, {
          ...args,
          reason: "Justificativa diferente na mesma operação",
        }),
      ).rejects.toThrow("change_conflict");
    },
  );
  it("mantém motivo obrigatório para recusa e cancelamento autoritativo e limite de 500", async () => {
    const f = await configuredFixture("presencial");
    await financialRevision(f);
    const before = await f.detail();
    const args = {
      ...f.scope,
      order: f.order,
      expectedFingerprint: before.fingerprint,
      reason: "",
      operationId: nonce(++sequence280),
      input: {
        lines: before.items.map((item) => ({
          key: item.key,
          quantity: item.quantity + 1,
          unitCents: item.unitCents,
          note: item.note,
        })),
        additions: [],
        additionPrices: [],
      },
    };
    for (const reason of ["", "ab"]) {
      await expect(
        f.t.mutation(api.operations.changes.request, {
          ...args,
          operationId: nonce(++sequence280),
          reason,
          input: {
            ...args.input,
            lines: args.input.lines.map((line) => ({ ...line, quantity: 0 })),
          },
        }),
      ).rejects.toThrow("change_note_required");
    }
    await expect(
      f.t.mutation(api.operations.changes.request, {
        ...args,
        reason: "a".repeat(501),
      }),
    ).rejects.toThrow("change_note_required");
    const proposed = await f.t.mutation(api.operations.changes.request, args);
    for (const approve of [true, false]) {
      await expect(
        f.t.mutation(api.operations.changes.decide, {
          ...f.manager,
          id: proposed.id,
          expectedVersion: proposed.version,
          approve,
          note: approve ? "a".repeat(501) : "",
          operationId: nonce(++sequence280),
        }),
      ).rejects.toThrow("change_note_required");
    }
    expect((await f.detail()).totalCents).toBe(before.totalCents);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderChangeEvents").collect()),
    ).toHaveLength(1);
    const rejected = await f.t.mutation(api.operations.changes.decide, {
      ...f.manager,
      id: proposed.id,
      expectedVersion: proposed.version,
      approve: false,
      note: "Preço não autorizado",
      operationId: nonce(++sequence280),
    });
    expect(
      (await f.t.run((ctx) => ctx.db.get(rejected.id)))?.decisionNote,
    ).toBe("Preço não autorizado");
  });
  it("cancelamento total justificado conserva motivo e exige justificativa na autorização", async () => {
    const f = await configuredFixture("presencial");
    await financialRevision(f);
    const before = await f.detail();
    const proposed = await f.t.mutation(api.operations.changes.request, {
      ...f.scope,
      order: f.order,
      expectedFingerprint: before.fingerprint,
      reason: "Cliente solicitou cancelamento",
      operationId: nonce(++sequence280),
      input: {
        lines: before.items.map((item) => ({
          key: item.key,
          quantity: 0,
          unitCents: item.unitCents,
          note: item.note,
        })),
        additions: [],
        additionPrices: [],
      },
    });
    const args = {
      ...f.manager,
      id: proposed.id,
      expectedVersion: proposed.version,
      approve: true,
      note: "",
      operationId: nonce(++sequence280),
    };
    await expect(
      f.t.mutation(api.operations.changes.decide, args),
    ).rejects.toThrow("change_note_required");
    expect((await f.detail()).cancelled).toBe(false);
    await f.t.mutation(api.operations.changes.decide, {
      ...args,
      note: "Cancelamento conferido pelo gerente",
    });
    expect((await f.detail()).cancelled).toBe(true);
    expect(await f.t.run((ctx) => ctx.db.get(proposed.id))).toMatchObject({
      reason: "Cliente solicitou cancelamento",
      decisionNote: "Cancelamento conferido pelo gerente",
    });
  });
});

describe("DEC-280: autorização, ajustes e histórico reais em banco isolado", () => {
  it("DEC354 várias reduções e ciclos conservam respostas até leitura e uma conclusão por conferência", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.pay(id);
    const first = await proposal(f, id, (lines) =>
      lines.map((line) => ({ ...line, unitCents: 1000 })),
    );
    await decision(f, first.result);
    const second = await proposal(f, id, (lines) =>
      lines.map((line) => ({ ...line, unitCents: 900 })),
    );
    await decision(f, second.result);
    expect((await f.financial(id)).record?.refundNotice?.changes).toEqual([
      first.result.id,
      second.result.id,
    ]);
    await f.act(id, "refund", {
      payment: { method: "cash", reference: "FIRST-CYCLE" },
      note: "Devolução realizada",
    });
    await f.act(id, "check", { cashCents: 0 });
    const old = (await f.t.query(refundResultRef, {
      ...f.attendant.scope,
      changeId: first.result.id,
    }))!;
    expect(old.amountCents).toBe(300);
    expect(await f.t.query(refundMineRef, f.attendant.scope)).toMatchObject({
      unread: 1,
    });
    const order = await f.ref(id);
    const history = await f.t.query(api.operations.changes.detail, {
      ...f.attendant.scope,
      unit: "matriz",
      mode: "atendimento",
      order,
    });
    expect(
      history.changes.filter((change) => change.refundResult),
    ).toHaveLength(1);
    const third = await proposal(f, id, (lines) =>
      lines.map((line) => ({ ...line, unitCents: 600 })),
    );
    await decision(f, third.result);
    expect((await f.financial(id)).record?.refundNotice).toMatchObject({
      changes: [third.result.id],
      refundOffset: 1,
    });
    await f.act(id, "refund", {
      payment: { method: "cash", reference: "SECOND-CYCLE" },
      note: "Outra devolução realizada",
    });
    await f.act(id, "check", { cashCents: 0 });
    const latest = (await f.t.query(refundResultRef, {
      ...f.attendant.scope,
      changeId: third.result.id,
    }))!;
    expect(latest.amountCents).toBe(300);
    expect(latest.eventId).not.toBe(old.eventId);
    expect(await f.t.query(refundMineRef, f.attendant.scope)).toMatchObject({
      unread: 2,
    });
    await f.t.mutation(refundReadRef, {
      ...f.attendant.scope,
      changeId: third.result.id,
      eventId: latest.eventId,
    });
    expect(await f.t.query(refundMineRef, f.attendant.scope)).toMatchObject({
      unread: 1,
    });
    expect(
      (
        await f.t.query(refundResultRef, {
          ...f.attendant.scope,
          changeId: first.result.id,
        })
      )?.eventId,
    ).toBe(old.eventId);
  });
  it("DEC354 legado ativo deriva causa do check real sem migrar pagamentos", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.pay(id);
    const p = await proposal(f, id, (lines) =>
      lines.map((line) => ({ ...line, unitCents: 900 })),
    );
    await decision(f, p.result);
    const record = (await f.financial(id)).record!;
    await f.t.run((ctx) =>
      ctx.db.patch(record._id, { refundNotice: undefined }),
    );
    expect(await f.t.query(refundSnapshotRef, f.cashier.scope)).toMatchObject({
      count: 1,
      dueCents: 300,
    });
    await f.act(id, "refund", {
      payment: { method: "cash", reference: "LEGACY" },
      note: "Devolução realizada",
    });
    await f.act(id, "check", { cashCents: 0 });
    expect(
      (
        await f.t.query(refundResultRef, {
          ...f.attendant.scope,
          changeId: p.result.id,
        })
      )?.amountCents,
    ).toBe(300);
  });
  it("DEC354 conferidor que também é responsável recebe confirmação sem aviso a si mesmo", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.pay(id);
    const p = await proposal(f, id, (lines) =>
      lines.map((line) => ({ ...line, unitCents: 900 })),
    );
    await decision(f, p.result);
    await f.act(id, "refund", {
      ...f.owner.scope,
      payment: { method: "cash", reference: "OWN-CHECK" },
      note: "Devolução realizada",
    });
    await f.act(id, "check", { ...f.owner.scope, cashCents: 0 });
    expect(await f.t.query(refundMineRef, f.owner.scope)).toMatchObject({
      unread: 0,
    });
    expect(await f.t.query(refundMineRef, f.attendant.scope)).toMatchObject({
      unread: 1,
    });
  });
  it("DEC354 colaborador com função Caixa tem acesso, terceiros e unidade alheia não", async () => {
    const f = await fixture();
    await expect(
      f.t.query(refundSnapshotRef, f.producer.scope),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) =>
      ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: f.producer.id,
        stations: [],
        functions: ["caixa"],
        version: 1,
        updatedBy: f.owner.id,
        updatedAt: Date.now(),
      }),
    );
    expect(await f.t.query(refundSnapshotRef, f.producer.scope)).toMatchObject({
      count: 0,
    });
    await expect(
      f.t.query(refundSnapshotRef, { ...f.producer.scope, unit: "filial" }),
    ).rejects.toThrow("client_forbidden");
  });
  it("DEC354 Central não encerra devolução por ciência, assumir ou arquivar", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.pay(id);
    const p = await proposal(f, id, (lines) =>
      lines.map((line) => ({ ...line, unitCents: 900 })),
    );
    await decision(f, p.result);
    const listArgs = {
      ...f.owner.scope,
      view: "received" as const,
      unitScope: false,
      search: "",
      offset: 0,
    };
    const list = await f.t.query(api.administration.central.list, listArgs);
    const entry = list.page.find((row) => row.source === "refund")!;
    expect(entry).toMatchObject({
      pendingFinance: true,
      closed: false,
      status: "refund_pending",
    });
    for (const action of ["acknowledge", "assume", "archive"] as const)
      await expect(
        f.t.mutation(api.administration.central.respond, {
          ...f.owner.scope,
          key: entry.key,
          fingerprint: entry.fingerprint,
          action,
          reason: "",
        }),
      ).rejects.toThrow("Abra Devoluções");
    await expect(
      f.t.mutation(api.administration.central.acknowledgeNotification, {
        ...f.owner.scope,
        key: entry.key,
        fingerprint: entry.fingerprint,
      }),
    ).rejects.toThrow("Abra Devoluções");
    expect((await f.t.query(refundSnapshotRef, f.cashier.scope)).count).toBe(1);
  });
  it.each(["cash", "credit", "debit", "pix"] as const)(
    "DEC-353: cancelamento pago em %s exige devolução factual e conferência sem duplicar a venda",
    async (method) => {
      const f = await fixture(),
        id = await f.open();
      await f.close(id);
      await f.act(id, "receive", {
        payment: {
          method,
          ...(method === "cash" ? { tenderCents: 1200, changeCents: 0 } : {}),
          ...(["credit", "debit"].includes(method)
            ? { terminal: "Cielo" as const }
            : {}),
          reference: "TEST-RECEIPT-353",
        },
      });
      await f.act(id, "check", { cashCents: method === "cash" ? 1200 : 0 });
      const original = (await f.financial(id)).record!;
      const p = await proposal(f, id, (lines) =>
        lines.map((line) => ({ ...line, quantity: 0 })),
      );
      const pending = await f.financial(id);
      expect(pending.totalCents).toBe(1200);
      expect(pending.balanceCents).toBe(0);
      expect(pending.record?.refunds).toBeUndefined();
      await decision(f, p.result);
      const approved = await f.financial(id);
      expect(approved.cancelled).toBe(true);
      expect(approved.totalCents).toBe(0);
      expect(approved.balanceCents).toBe(-1200);
      expect(approved.record?.receipt).toEqual(original.receipt);
      expect(approved.record?.saleId).toBe(original.saleId);
      expect(approved.record?.refunds).toBeUndefined();
      expect(await f.t.query(refundSnapshotRef, f.cashier.scope)).toMatchObject(
        { count: 1, refundCount: 1, checkCount: 0, dueCents: 1200 },
      );
      await expect(
        f.t.query(refundSnapshotRef, f.attendant.scope),
      ).rejects.toThrow("client_forbidden");
      await expect(
        f.t.query(refundSnapshotRef, f.otherUnit.scope),
      ).rejects.toThrow("client_forbidden");
      expect(await f.t.query(refundMineRef, f.attendant.scope)).toMatchObject({
        unread: 0,
      });
      await expect(f.act(id, "check", { cashCents: 0 })).rejects.toThrow(
        "finance_conflict",
      );
      const refund = await f.payload(id, "refund", {
        payment: { method, reference: "TEST-REFUND-353" },
        note: "Devolução efetivamente realizada",
      });
      const result = await f.t.mutation(api.operations.finance.change, refund);
      expect(await f.t.mutation(api.operations.finance.change, refund)).toEqual(
        result,
      );
      const returned = await f.financial(id);
      expect(await f.t.query(refundSnapshotRef, f.cashier.scope)).toMatchObject(
        { count: 1, refundCount: 0, checkCount: 1, dueCents: 0 },
      );
      expect(returned.balanceCents).toBe(0);
      expect(returned.record?.state).toBe("pending");
      expect(returned.record?.refunds).toHaveLength(1);
      expect(returned.record?.refunds?.[0]).toMatchObject({
        amountCents: 1200,
        method,
        reference: "TEST-REFUND-353",
        fact: { actor: { operatorId: f.cashier.id } },
      });
      await f.act(id, "check", { cashCents: 0 });
      const settled = (await f.financial(id)).record!;
      expect(settled.state).toBe("settled");
      expect(settled.accountedTotalCents).toBe(0);
      expect(settled.receipt).toEqual(original.receipt);
      expect(settled.saleId).toBe(original.saleId);
      expect(await f.t.query(refundSnapshotRef, f.cashier.scope)).toMatchObject(
        { count: 0 },
      );
      const notice = await f.t.query(refundMineRef, f.attendant.scope);
      expect(notice.unread).toBe(1);
      expect(await f.t.query(refundMineRef, f.owner.scope)).toMatchObject({
        unread: 1,
      });
      expect(await f.t.query(refundMineRef, f.producer.scope)).toMatchObject({
        unread: 0,
      });
      const response = await f.t.query(refundResultRef, {
        ...f.attendant.scope,
        changeId: p.result.id,
      });
      expect(response).toMatchObject({
        amountCents: 1200,
        unread: true,
        canRead: true,
      });
      await expect(
        f.t.mutation(refundReadRef, {
          ...f.producer.scope,
          changeId: p.result.id,
          eventId: notice.first!.eventId,
        }),
      ).rejects.toThrow("client_forbidden");
      const read = {
        ...f.attendant.scope,
        changeId: p.result.id,
        eventId: notice.first!.eventId,
      };
      await f.t.mutation(refundReadRef, read);
      await f.t.mutation(refundReadRef, read);
      expect(await f.t.query(refundMineRef, f.attendant.scope)).toMatchObject({
        unread: 0,
      });
      expect(await f.t.query(refundMineRef, f.owner.scope)).toMatchObject({
        unread: 1,
      });
      expect((await f.financial(id)).record).toEqual(settled);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
      ).toHaveLength(1);
      const adjustments = await f.t.run((ctx) =>
        ctx.db.query("orderFinancialSaleAdjustments").collect(),
      );
      expect(adjustments).toHaveLength(1);
      expect(adjustments[0]).toMatchObject({
        saleId: original.saleId,
        previousCents: 1200,
        totalCents: 0,
        deltaCents: -1200,
      });
    },
  );

  it("DEC-353: recusa de cancelamento pago preserva recebimento e não cria devolução", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.pay(id);
    const original = (await f.financial(id)).record!;
    const p = await proposal(f, id, (lines) =>
      lines.map((line) => ({ ...line, quantity: 0 })),
    );
    await decision(f, p.result, false);
    const current = await f.financial(id);
    expect(current.cancelled).toBe(false);
    expect(current.totalCents).toBe(1200);
    expect(current.balanceCents).toBe(0);
    expect(current.record).toEqual(original);
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("orderFinancialSaleAdjustments").collect(),
      ),
    ).toHaveLength(0);
  });

  it("a equipe propõe preço manual sem aplicar; somente proprietário/gerente autoriza", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const p = await proposal(f, id, (lines) =>
      lines.map((i) => ({ ...i, unitCents: 1500 })),
    );
    expect((await f.detail(id)).total).toBe(12);
    await expect(
      f.t.mutation(api.operations.changes.decide, {
        ...f.cashier.scope,
        unit: "matriz",
        mode: "caixa",
        id: p.result.id,
        expectedVersion: 1,
        approve: true,
        note: "Não autorizado",
        operationId: nonce(++sequence280),
      }),
    ).rejects.toThrow("client_forbidden");
    await decision(f, p.result);
    expect((await f.detail(id)).total).toBe(15);
    const saved = await f.t.run((ctx) => ctx.db.get(p.result.id));
    expect(saved?.state).toBe("approved");
    expect(saved?.before).toContain('"totalLiquido":12');
    expect((await f.financial(id)).record?.receipt).toBeUndefined();
  });
  it("solicitação e autorização repetidas não duplicam itens, eventos ou valores", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const p = await proposal(f, id, (l) =>
      l.map((i) => ({ ...i, quantity: 2 })),
    );
    expect(await f.t.mutation(api.operations.changes.request, p.args)).toEqual(
      p.result,
    );
    const d = await decision(f, p.result);
    expect(await f.t.mutation(api.operations.changes.decide, d.args)).toEqual(
      d.result,
    );
    expect((await f.detail(id)).total).toBe(24);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderChanges").collect()),
    ).toHaveLength(1);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderChangeEvents").collect()),
    ).toHaveLength(2);
  });
  it("mudança concorrente no financeiro bloqueia autorização antiga sem apagar proposta", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const p = await proposal(f, id, (l) =>
      l.map((i) => ({ ...i, unitCents: 900 })),
    );
    await f.act(id, "receive", { payment: { method: "pix" } });
    await expect(decision(f, p.result)).rejects.toThrow("change_conflict");
    expect((await f.detail(id)).total).toBe(12);
    expect((await f.t.run((ctx) => ctx.db.get(p.result.id)))?.state).toBe(
      "pending",
    );
    await decision(f, p.result, false);
    expect((await f.t.run((ctx) => ctx.db.get(p.result.id)))?.state).toBe(
      "rejected",
    );
  });
  it.each(["cash", "credit", "debit", "pix"] as const)(
    "devolução %s preserva recebimento e venda; Caixa registra somente valor devido",
    async (method) => {
      const f = await fixture(),
        id = await f.open();
      await f.close(id);
      await f.pay(id);
      const original = (await f.financial(id)).record!,
        p = await proposal(f, id, (l) =>
          l.map((i) => ({ ...i, unitCents: 900 })),
        );
      await decision(f, p.result);
      expect((await f.financial(id)).balanceCents).toBe(-300);
      await expect(f.act(id, "check", { cashCents: 0 })).rejects.toThrow(
        "finance_conflict",
      );
      await expect(
        f.act(id, "refund", { payment: { method }, note: "Devolução real" }),
      ).rejects.toThrow("finance_invalid_state");
      await expect(
        f.act(id, "refund", {
          ...f.attendant.scope,
          mode: "atendimento",
          payment: { method, reference: "TEST-REFUND" },
          note: "Devolução real",
        }),
      ).rejects.toThrow("client_forbidden");
      const payload = await f.payload(id, "refund", {
        payment: { method, reference: "TEST-REFUND" },
        note: "Devolução efetivamente realizada",
      });
      const result = await f.t.mutation(api.operations.finance.change, payload);
      expect(
        await f.t.mutation(api.operations.finance.change, payload),
      ).toEqual(result);
      await f.act(id, "check", { cashCents: 0 });
      const current = (await f.financial(id)).record!;
      expect(current.receipt).toEqual(original.receipt);
      expect(current.saleId).toBe(original.saleId);
      expect(current.refunds).toHaveLength(1);
      expect(current.refunds![0].amountCents).toBe(300);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderFinancialSales").collect()),
      ).toHaveLength(1);
      expect(
        (
          await f.t.run((ctx) =>
            ctx.db.query("orderFinancialSaleAdjustments").first(),
          )
        )?.deltaCents,
      ).toBe(-300);
    },
  );
  it("cobra complemento no mesmo pedido, sem recriar venda ou reconferir dinheiro já entregue", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.pay(id);
    const original = (await f.financial(id)).record!;
    const p = await proposal(f, id, (l) =>
      l.map((i) => ({ ...i, unitCents: 2000 })),
    );
    await decision(f, p.result);
    expect((await f.financial(id)).balanceCents).toBe(800);
    expect((await f.financial(id)).expectedCashCents).toBe(0);
    await f.act(id, "receive_supplement", {
      payment: { method: "cash", tenderCents: 1000, changeCents: 200 },
    });
    expect((await f.financial(id)).expectedCashCents).toBe(800);
    await f.act(id, "check", { cashCents: 800 });
    const current = (await f.financial(id)).record!;
    expect(current.receipt).toEqual(original.receipt);
    expect(current.supplements![0].amountCents).toBe(800);
    expect(current.saleId).toBe(original.saleId);
    expect(
      await f.t.run((ctx) => ctx.db.query("vendas").collect()),
    ).toHaveLength(1);
    expect(
      (
        await f.t.run((ctx) =>
          ctx.db.query("orderFinancialSaleAdjustments").first(),
        )
      )?.deltaCents,
    ).toBe(800);
  });
  it("cancelamento total não inventa pagamento e preserva a saída física", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);

    const p = await proposal(f, id, (l) =>
      l.map((i) => ({ ...i, quantity: 0 })),
    );
    await decision(f, p.result);
    expect(
      (await f.t.query(api.venda.mesas.tables, f.owner.scope)).comandas,
    ).toHaveLength(1);
    await f.act(id, "check", { cashCents: 0 });
    expect((await f.financial(id)).record?.state).toBe("settled");
    await f.act(id, "release_table", {
      expectedComandaVersion: (await f.detail(id)).version,
    });
    expect(
      (await f.t.query(api.venda.mesas.tables, f.owner.scope)).comandas,
    ).toHaveLength(0);
    expect((await f.financial(id)).record?.state).toBe("finalized");
    expect((await f.detail(id)).orderStatus).toBe("cancelado");
    expect(
      await f.t.run((ctx) => ctx.db.query("vendas").collect()),
    ).toHaveLength(0);
  });
  it("cancelamento parcial preserva a outra pessoa e deixa o restante concluído intacto", async () => {
    const f = await fixture(),
      id = await f.open(),
      other = await f.open("salao:02");
    await f.close(id);
    await f.close(other);
    const p = await proposal(f, id, (l) =>
      l.map((i) => ({ ...i, quantity: 2 })),
    );
    await decision(f, p.result);
    const work = await f.t.run((ctx) =>
      ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", p.args.order.pedidoId))
        .collect(),
    );
    expect(work.filter((i) => i.statusProducao === "pronto")).toHaveLength(1);
    expect(work.filter((i) => i.statusProducao === "em_producao")).toHaveLength(
      1,
    );
    const p2 = await proposal(f, id, (l) =>
      l.map((i) =>
        i.key ===
        String(work.find((w) => w.statusProducao === "em_producao")!._id)
          ? { ...i, quantity: 0 }
          : i,
      ),
    );
    await decision(f, p2.result);
    expect((await f.detail(id)).total).toBe(12);
    expect((await f.detail(other)).total).toBe(12);
    // A cancellation preserves preparation but requires a new physical check.
    expect((await f.financial(id)).ready).toBe(false);
    await f.confer(id);
    expect((await f.financial(id)).ready).toBe(true);
  });
  it("troca de observação cria trabalho novo e mantém item anterior no histórico", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const p = await proposal(f, id, (l) =>
      l.map((i) => ({ ...i, note: "Sem maionese" })),
    );
    await decision(f, p.result);
    const detail = await f.detail(id);
    expect(detail.items).toHaveLength(2);
    expect(detail.items.filter((i) => i.status === "cancelado")).toHaveLength(
      1,
    );
    expect(detail.items.filter((i) => i.status === "ativo")).toHaveLength(1);
    expect((await f.financial(id)).ready).toBe(false);
  });
  it("preço autorizado posterior à saída não reocupa a mesa nem mistura uma nova comanda", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await f.pay(id);
    await f.act(id, "serve");
    await f.act(id, "release_table", {
      expectedComandaVersion: (await f.detail(id)).version,
    });

    const other = await f.open();
    const p = await proposal(f, id, (l) =>
      l.map((i) => ({ ...i, unitCents: 1500 })),
    );
    await decision(f, p.result);
    await f.act(id, "receive_supplement", { payment: { method: "pix" } });
    await f.act(id, "check", { cashCents: 0 });
    const tables = await f.t.query(api.venda.mesas.tables, f.owner.scope);
    expect(tables.comandas.map((c) => c.id)).toEqual([other]);
    expect((await f.detail(other)).total).toBe(0);
    expect((await f.financial(id)).record?.state).toBe("finalized");
  });
  it("sessão, unidade, produto e valores inválidos são bloqueados sem alteração", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const order = await f.ref(id);
    await expect(
      f.t.query(api.operations.changes.detail, {
        ...f.otherUnit.scope,
        unit: "matriz",
        mode: "caixa",
        order,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.changes.detail, {
        credential: nonce(999),
        unit: "matriz",
        mode: "caixa",
        order,
      }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      proposal(f, id, (l) => l.map((i) => ({ ...i, unitCents: -1 }))),
    ).rejects.toThrow("change_invalid");
    expect((await f.detail(id)).total).toBe(12);
  });
});

describe(
  "DEC-340: configuração completa e peso com autorização",
  { timeout: 30000 },
  () => {
    it.each(["catalog", "presencial"] as const)(
      "salvar ficha sem mudança em %s não cria proposta por diferença de chave técnica",
      async (kind) => {
        const f = await configuredFixture(kind),
          before = await f.detail();
        await expect(f.configure((input) => input)).rejects.toThrow(
          "change_invalid",
        );
        expect((await f.detail()).fingerprint).toBe(before.fingerprint);
        expect(
          await f.t.run((ctx) => ctx.db.query("orderChanges").collect()),
        ).toEqual([]);
      },
    );
    it("reconfigura sabores, tamanho, borda e retirada sem duplicar ou aplicar antes do gerente", async () => {
      const f = await configuredFixture("catalog", false, true);
      const product = f.pizzaProducts[2];
      const config = (await f.t.query(
        api.catalog.customizations.getProductConfiguration,
        { productId: product._id },
      ))!;
      const removal = config.complementGroups.find(
        (group) => group.rules?.interactionType === "removal",
      )!.items[0];
      const border = config.upgrades[0];
      const p = await f.configure((input) => ({
        ...input,
        productKey: product.documentKey!,
        pizza: {
          ...input.pizza!,
          size: "M",
          flavorKeys: [product.documentKey!, f.pizzaProducts[1].documentKey!],
          borderKey: border
            ? (border.documentKey ?? String(border._id))
            : "none",
          removed: { flavor1: [removal.name], flavor2: [] },
        },
      }));
      expect(
        JSON.parse((await f.t.run((ctx) => ctx.db.get(p.result.id)))!.before)
          .source,
      ).toBeTruthy();
      expect(p.draft.input.itemKey).toBeTruthy();
      expect((await f.detail()).items).toHaveLength(1);
      expect((await f.detail()).items[0].configuration?.pizza?.size).toBe("G");
      await expect(
        f.t.mutation(api.operations.changes.decide, {
          ...f.scope,
          id: p.result.id,
          expectedVersion: p.result.version,
          approve: true,
          note: "Tentativa sem gerente",
          operationId: nonce(++sequence280),
        }),
      ).rejects.toThrow("client_forbidden");
      await f.approve(p.result);
      const after = await f.detail();
      expect(after.items).toHaveLength(1);
      expect(after.items[0].configuration?.pizza).toMatchObject({
        size: "M",
        flavors: [
          { key: product.documentKey, removals: [{ name: removal.name }] },
          { key: f.pizzaProducts[1].documentKey },
        ],
      });
      if (border)
        expect(after.items[0].configuration?.pizza?.border?.key).toBe(
          border.documentKey ?? String(border._id),
        );
      expect(after.items[0].note).toBe(f.input.note);
      expect(after.items[0].key).not.toBe(p.draft.input.itemKey);
      const conference = await f.t.query(api.operations.fulfillment.detail, {
        credential: f.manager.credential,
        unit: "matriz",
        order: f.order,
      });
      expect(conference).toMatchObject({
        changed: true,
        checkedKeys: [],
        items: [{ prepared: false }],
      });
      const request =
        f.order.kind === "catalog"
          ? await f.t.run((ctx) =>
              ctx.db.get(
                f.order.kind === "catalog" ? f.order.requestId : null!,
              ),
            )
          : null;
      expect(request?.acceptedOrderId).toBeTruthy();
      const accepted = request?.acceptedOrderId
        ? await f.t.run((ctx) => ctx.db.get(request.acceptedOrderId!))
        : null;
      expect(accepted?.originalReceipt?.bag.items[0].pizza?.size).toBe("G");
      expect(accepted?.workItems).toMatchObject([{ state: "in_progress" }]);
      expect(after.changes[0]).toMatchObject({
        state: "approved",
        decided: { actor: { operatorId: f.identities[0].id } },
      });
    });
    it("item presencial enviado reabre retiradas/adicionais no protocolo de alteração, sem cart.edit", async () => {
      const f = await configuredFixture("presencial");
      const config = (await f.t.query(
        api.catalog.customizations.getProductConfiguration,
        { productId: f.productId },
      ))!;
      const removal = config.complementGroups.find(
        (group) => group.rules?.interactionType === "removal",
      )!.items[0];
      const addition = config.complementGroups.find(
        (group) =>
          group.rules?.interactionType !== "removal" && group.items.length,
      )?.items[0];
      const p = await f.configure((input) => ({
        ...input,
        complements: [
          { key: removal.documentKey ?? String(removal._id), quantity: 1 },
          ...(addition
            ? [
                {
                  key: addition.documentKey ?? String(addition._id),
                  quantity: 1,
                },
              ]
            : []),
        ],
      }));
      expect(p.draft.input.itemKey).toBe(p.args.input.lines[0].key);
      await f.approve(p.result);
      const after = await f.detail();
      expect(after.items).toHaveLength(1);
      expect(after.items[0].configuration?.complements).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ operation: "removal", name: removal.name }),
        ]),
      );
      if (addition)
        expect(after.items[0].configuration?.complements).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              operation: "addition",
              name: addition.name,
            }),
          ]),
        );
      if (f.order.kind !== "presencial") throw new Error("fixture");
      const rows = await f.t.run((ctx) =>
        ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) =>
            q.eq(
              "pedidoId",
              f.order.kind === "presencial" ? f.order.pedidoId : null!,
            ),
          )
          .collect(),
      );
      expect(
        rows.filter((row) => row.statusEntidade === "cancelado"),
      ).toHaveLength(1);
      expect(
        rows.filter((row) => row.statusEntidade === "ativo"),
      ).toMatchObject([{ statusProducao: "em_producao" }]);
    });
    it.each(["catalog", "presencial"] as const)(
      "aumento kg em %s reconfere o peso final sem dividir/arredondar o centavo duas vezes",
      async (kind) => {
        const f = await configuredFixture(kind, true),
          before = await f.detail();
        const args = {
          ...f.scope,
          order: f.order,
          input: {
            lines: before.items.map((row) => ({
              key: row.key,
              quantity: 0.002,
              unitCents: row.unitCents,
              note: row.note,
            })),
            additions: [],
            additionPrices: [],
          },
          expectedFingerprint: before.fingerprint,
          reason: "Peso final revisto",
          operationId: nonce(++sequence280),
        };
        const proposed = await f.t.mutation(
          api.operations.changes.request,
          args,
        );
        expect((await f.detail()).items[0].quantity).toBe(
          kind === "presencial" ? 0.002 : 0.001,
        );
        await f.approve(proposed);
        const after = await f.detail();
        expect(after.items).toHaveLength(1);
        expect(after.items[0]).toMatchObject({
          quantity: 0.002,
          unitCents: 500,
          configuration: { quantity: 0.002, totalCents: 1 },
        });
        expect(after.totalCents).toBe(1);
        expect(
          after.items.reduce(
            (sum, row) => sum + (row.configuration?.totalCents ?? 0),
            0,
          ),
        ).toBe(after.totalCents);
        expect(after.items[0].key).not.toBe(before.items[0].key);
        expect(
          await f.t.query(api.operations.fulfillment.detail, {
            credential: f.manager.credential,
            unit: "matriz",
            order: f.order,
          }),
        ).toMatchObject({
          changed: true,
          checkedKeys: [],
          items: [{ prepared: false }],
        });
        const fresh = await f.detail();
        await expect(
          f.t.mutation(api.operations.changes.request, {
            ...args,
            expectedFingerprint: fresh.fingerprint,
            operationId: nonce(++sequence280),
            input: {
              ...args.input,
              lines: fresh.items.map((row) => ({
                key: row.key,
                quantity: 0.0025,
                unitCents: row.unitCents,
                note: row.note,
              })),
            },
          }),
        ).rejects.toThrow("change_invalid");
      },
    );
    it("preço manual em item configurado ainda exige gerente e não reinicia preparo por si só", async () => {
      const f = await configuredFixture(),
        before = await f.detail();
      const proposed = await f.t.mutation(api.operations.changes.request, {
        ...f.scope,
        order: f.order,
        input: {
          lines: before.items.map((row) => ({
            key: row.key,
            quantity: row.quantity,
            unitCents: row.unitCents + 100,
            note: row.note,
          })),
          additions: [],
          additionPrices: [],
        },
        expectedFingerprint: before.fingerprint,
        reason: "Ajuste manual autorizado",
        operationId: nonce(++sequence280),
      });
      await f.approve(proposed);
      const after = await f.detail();
      expect(after.items[0].key).toBe(before.items[0].key);
      expect(after.totalCents).toBe(before.totalCents + 100);
      if (f.order.kind !== "catalog") throw new Error("fixture");
      const request = await f.t.run((ctx) =>
        ctx.db.get(f.order.kind === "catalog" ? f.order.requestId : null!),
      );
      expect(
        await f.t.run((ctx) => ctx.db.get(request!.acceptedOrderId!)),
      ).toMatchObject({ workItems: [{ state: "complete" }] });
    });
    it("item legado por kg usa o preço snapshot e aceita observação/peso sem inventar configuração", async () => {
      const f = await configuredFixture("presencial", true);
      const source = (await f.detail()).items[0];
      await f.t.run(async (ctx) => {
        await ctx.db.patch(source.key as Id<"itensPedido">, {
          configurationSnapshot: undefined,
        });
        await ctx.db.patch(f.productId, { active: false });
      });
      let before = await f.detail();
      expect(before.items[0]).toMatchObject({
        quantity: 0.001,
        unitCents: 500,
        saleUnit: "kg",
      });
      expect(before.items[0].configuration).toBeUndefined();
      expect(
        await f.t.query(configurationDraftRef, {
          ...f.scope,
          order: f.order,
          itemKey: source.key,
          expectedFingerprint: before.fingerprint,
        }),
      ).toBeNull();
      // The metadata remains readable while hidden from the public catalogue;
      // restarting physical production still requires an active product.
      await f.t.run((ctx) => ctx.db.patch(f.productId, { active: true }));
      before = await f.detail();
      const proposed = await f.t.mutation(api.operations.changes.request, {
        ...f.scope,
        order: f.order,
        input: {
          lines: [
            {
              key: source.key,
              quantity: 0.002,
              unitCents: 500,
              note: "Peso e observação revistos",
            },
          ],
          additions: [],
          additionPrices: [],
        },
        expectedFingerprint: before.fingerprint,
        reason: "Conferência do peso pelo cliente",
        operationId: nonce(++sequence280),
      });
      await f.approve(proposed);
      const after = await f.detail();
      expect(after.items).toHaveLength(1);
      expect(after.items[0]).toMatchObject({
        quantity: 0.002,
        unitCents: 500,
        saleUnit: "kg",
        note: "Peso e observação revistos",
      });
      expect(after.totalCents).toBe(1);
      expect(after.items[0].configuration).toBeUndefined();
      expect(after.items[0].key).not.toBe(source.key);
    });
    it("proposta anterior sem saleUnit/configurationInput continua válida sem ignorar preço ou receita", async () => {
      const f = await configuredFixture(),
        before = await f.detail();
      const args = {
        ...f.scope,
        order: f.order,
        input: {
          lines: before.items.map((row) => ({
            key: row.key,
            quantity: row.quantity,
            unitCents: row.unitCents + 100,
            note: row.note,
          })),
          additions: [],
          additionPrices: [],
        },
        expectedFingerprint: before.fingerprint,
        reason: "Proposta compatível anterior",
        operationId: nonce(++sequence280),
      };
      const result = await f.t.mutation(api.operations.changes.request, args);
      await f.t.run(async (ctx) => {
        const change = (await ctx.db.get(result.id))!;
        await ctx.db.patch(change._id, {
          items: change.items.map(({ saleUnit, ...item }) => {
            void saleUnit;
            return item;
          }),
        });
      });
      await f.approve(result);
      expect((await f.detail()).totalCents).toBe(before.totalCents + 100);
      const fresh = await f.detail();
      const forged = await f.t.mutation(api.operations.changes.request, {
        ...args,
        expectedFingerprint: fresh.fingerprint,
        operationId: nonce(++sequence280),
        input: {
          ...args.input,
          lines: fresh.items.map((row) => ({
            key: row.key,
            quantity: row.quantity,
            unitCents: row.unitCents + 100,
            note: row.note,
          })),
        },
      });
      await f.t.run(async (ctx) => {
        const change = (await ctx.db.get(forged.id))!;
        await ctx.db.patch(change._id, {
          items: change.items.map((item) => ({
            ...item,
            unitCents: item.unitCents + 1,
          })),
        });
      });
      await expect(f.approve(forged)).rejects.toThrow("change_conflict");
      expect((await f.detail()).totalCents).toBe(fresh.totalCents);
    });
    it("draft/solicitação preservam unidade, função, designação, identidade da linha e comparação de preço", async () => {
      const f = await configuredFixture(),
        before = await f.detail(),
        key = before.items[0].key;
      const draftArgs = {
        ...f.scope,
        order: f.order,
        itemKey: key,
        expectedFingerprint: before.fingerprint,
      };
      for (const index of [2, 4])
        await expect(
          f.t.query(configurationDraftRef, {
            ...draftArgs,
            credential: f.identities[index].credential,
          }),
        ).rejects.toThrow();
      await expect(
        f.t.query(configurationDraftRef, {
          ...draftArgs,
          credential: f.identities[3].credential,
          mode: "delivery",
        }),
      ).rejects.toThrow();
      expect(
        await f.t.query(configurationDraftRef, {
          ...draftArgs,
          expectedFingerprint: "stale",
        }),
      ).toBeNull();
      const draft = (await f.t.query(configurationDraftRef, draftArgs))!;
      const args = {
        ...f.scope,
        order: f.order,
        input: {
          lines: before.items.map((row) => ({
            key: row.key,
            quantity: row.quantity,
            unitCents: row.unitCents,
            note: row.note,
            configurationInput: { ...draft.input, itemKey: "another-item" },
          })),
          additions: [],
          additionPrices: [],
        },
        expectedFingerprint: before.fingerprint,
        reason: "Configuração inválida",
        operationId: nonce(++sequence280),
      };
      await expect(
        f.t.mutation(api.operations.changes.request, args),
      ).rejects.toThrow("change_invalid");
      await expect(
        f.t.mutation(api.operations.changes.request, {
          ...args,
          operationId: nonce(++sequence280),
          input: {
            ...args.input,
            lines: args.input.lines.map((row) => ({
              ...row,
              configurationInput: { ...draft.input, expectedUnitCents: 1 },
            })),
          },
        }),
      ).rejects.toThrow("bag_review_required");
      expect((await f.detail()).fingerprint).toBe(before.fingerprint);
      expect(
        await f.t.run((ctx) => ctx.db.query("orderChanges").collect()),
      ).toEqual([]);
    });
    it("mudança concorrente de configuração sem mudar o produto bloqueia aprovação antiga", async () => {
      const f = await configuredFixture(),
        config = (await f.t.query(
          api.catalog.customizations.getProductConfiguration,
          { productId: f.productId },
        ))!;
      const removal = config.complementGroups.find(
        (group) => group.rules?.interactionType === "removal",
      )!.items[0];
      const p = await f.configure((input) => ({
        ...input,
        complements: [
          { key: removal.documentKey ?? String(removal._id), quantity: 1 },
        ],
      }));
      await f.t.run((ctx) =>
        ctx.db.patch(removal._id, { version: "changed-after-request" }),
      );
      await expect(f.approve(p.result)).rejects.toThrow("change_conflict");
      expect((await f.detail()).items[0].configuration?.complements).toEqual(
        [],
      );
      expect((await f.detail()).changes[0].state).toBe("pending");
    });
  },
);

describe("DEC-280: itens novos e preço atualizado", () => {
  it("substitui produto com preço manual sem duplicar item concluído", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const order = await f.ref(id),
      scope = {
        ...f.owner.scope,
        unit: "matriz" as const,
        mode: "atendimento" as const,
      };
    const data = await f.t.query(api.operations.changes.detail, {
      ...scope,
      order,
    });
    const addition = {
      itemKey: "new-item",
      productKey: String(f.productId),
      quantity: 2,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Novo preparo",
      expectedUnitCents: 1200,
      pizza: null,
    };
    const request = await f.t.mutation(api.operations.changes.request, {
      ...scope,
      order,
      expectedFingerprint: data.fingerprint,
      input: {
        lines: data.items.map((i) => ({
          key: i.key,
          quantity: 0,
          unitCents: i.unitCents,
          note: i.note,
        })),
        additions: [addition],
        additionPrices: [{ key: "new-item", unitCents: 1400 }],
      },
      reason: "Troca autorizada pelo cliente",
      operationId: nonce(++sequence280),
    });
    await decision(f, request);
    const items = await f.t.run((ctx) =>
      ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
        .collect(),
    );
    expect(items.filter((i) => i.statusEntidade === "cancelado")).toHaveLength(
      1,
    );
    expect(items.filter((i) => i.statusEntidade === "ativo")).toHaveLength(1);
    const active = items.find((i) => i.statusEntidade === "ativo")!;
    expect(active.quantidade).toBe(2);
    expect(active.subtotal).toBe(28);
    expect(active.statusProducao).toBe("em_producao");
    expect(active.configurationSnapshot?.note).toBe("Novo preparo");
    expect((await f.detail(id)).total).toBe(28);
  });
  it("bloqueia proposta antiga se o cadastro de produto mudar antes da autorização", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    const request = await proposal(f, id, (lines) =>
      lines.map((i) => ({ ...i, unitCents: 1500 })),
    );
    await f.t.run((ctx) => ctx.db.patch(f.productId, { price: 13 }));
    await expect(decision(f, request.result)).rejects.toThrow(
      "change_conflict",
    );
    expect((await f.detail(id)).total).toBe(12);
  });
});

describe("DEC-280: preço manual com total zero autorizado", () => {
  it("conferência e serviço são reais, sem inventar recebimento ou venda", async () => {
    const f = await fixture(),
      id = await f.open();
    await f.close(id);
    await decision(
      f,
      (
        await proposal(f, id, (lines) =>
          lines.map((i) => ({ ...i, unitCents: 0 })),
        )
      ).result,
    );
    expect((await f.detail(id)).total).toBe(0);
    await f.act(id, "check", { cashCents: 0 });
    expect((await f.financial(id)).record?.receipt).toBeUndefined();
    await f.act(id, "serve");
    await f.act(id, "release_table", {
      expectedComandaVersion: (await f.detail(id)).version,
    });
    expect((await f.financial(id)).record?.state).toBe("finalized");
    expect(
      await f.t.run((ctx) => ctx.db.query("vendas").collect()),
    ).toHaveLength(0);
  });
});

describe("DEC356 exclusão delegada conserva autorização e etapas", () => {
  it.each([false, true])(
    "quantidade zero só aplica diretamente com concessão, concedida=%s",
    async (granted) => {
      const f = await fixture(),
        id = await f.open();
      await f.round(id, false);
      await f.round(id, false);
      const order = await f.ref(id),
        scope = {
          ...f.attendant.scope,
          unit: "matriz" as const,
          mode: "atendimento" as const,
        };
      if (granted)
        await f.t.run((ctx) =>
          ctx.db.insert("productionAssignments", {
            unit: "matriz",
            operatorRef: f.attendant.id,
            stations: [],
            removeOrderItems: true,
            version: 1,
            updatedBy: f.owner.id,
            updatedAt: Date.now(),
          }),
        );
      const before = await f.t.query(api.operations.changes.detail, {
        ...scope,
        order,
      });
      expect(before.items.length).toBeGreaterThan(1);
      expect(before.canRemoveItems).toBe(true);
      const input = {
        lines: before.items.map((item, index) => ({
          key: item.key,
          quantity: index === 0 ? 0 : item.quantity,
          unitCents: item.unitCents,
          note: item.note,
        })),
        additions: [],
        additionPrices: [],
      };
      const result = await f.t.mutation(saveRef, {
        ...scope,
        order,
        input,
        reason: "",
        expectedFingerprint: before.fingerprint,
        operationId: nonce(++sequence280),
      });
      expect(result.state).toBe("approved");
      const after = await f.t.query(api.operations.changes.detail, {
        ...scope,
        order,
      });
      expect(after.items.length).toBe(before.items.length - 1);
    },
  );
});

describe("DEC357 entrega e local de cobrança", () => {
  const address = {
    id: "home",
    logradouro: "Rua fictícia",
    numero: "10",
    bairro: "Centro",
    complemento: "",
    referencia: "",
  };
  async function prepared() {
    const f = await configuredFixture("catalog");
    if (f.order.kind !== "catalog") throw Error("fixture");
    const catalogOrder = f.order;
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(catalogOrder.requestId))!;
      await ctx.db.patch(row.contextId, {
        addresses: [address],
        selectedAddressId: address.id,
      });
    });
    return f;
  }
  it("atendimento troca antes da saída, calcula taxa, preserva submissão e retry", async () => {
    const f = await prepared();
    const row = await f.t.run((ctx) =>
      ctx.db.get(
        (f.order as { requestId: Id<"catalogOrderRequests"> }).requestId,
      ),
    );
    const quote = await f.t.query(api.operations.changes.fulfillmentPreview, {
      ...f.scope,
      order: f.order,
      fulfillment: { fulfillment: "delivery", addressId: address.id },
    });
    expect(quote.available).toBe(true);
    if (!quote.available) throw Error("preview");
    expect(quote.canSaveDirect).toBe(true);
    expect(quote.deliveryCents).toBe(300);
    const args = {
      ...f.scope,
      order: f.order,
      input: quote.input,
      expectedFingerprint: quote.fingerprint,
      reason: "",
      operationId: nonce(++sequence280),
    };
    const saved = await f.t.mutation(saveRef, args);
    expect(saved.state).toBe("approved");
    await f.t.mutation(saveRef, args);
    const after = await f.t.run((ctx) =>
      ctx.db.get(
        (f.order as { requestId: Id<"catalogOrderRequests"> }).requestId,
      ),
    );
    expect(after?.delivery).toEqual(row?.delivery);
    expect(after?.payment).toEqual(row?.payment);
    expect(currentReceipt(after!).delivery.fulfillment).toBe("delivery");
    expect(currentReceipt(after!).payment.collectionAt).toBe("delivery");
    expect(currentReceipt(after!).totalCents).toBe(row!.totalCents + 300);
    const quotes = await f.t.run((ctx) =>
      ctx.db.query("orderChanges").collect(),
    );
    expect(quotes.filter((q) => q.input.fulfillment)).toHaveLength(1);
  });
  it("saída exige gerente e revalida taxa/endereço sem alterar recebimentos", async () => {
    const f = await prepared();
    const at = Date.now();
    await f.t.run((ctx) =>
      ctx.db.insert("orderDispatches", {
        unit: "matriz",
        order: f.order,
        orderKey: dispatchKey(f.order),
        state: "en_route",
        version: 1,
        assignedTo: f.identities[3].id,
        assignedName: "Entregador",
        assigned: {
          actor: {
            operatorId: f.identities[0].id,
            name: "Gerente",
            role: "gerente",
          },
          at,
        },
        departed: {
          actor: {
            operatorId: f.identities[3].id,
            name: "Entregador",
            role: "delivery",
          },
          at,
        },
      }),
    );
    const quote = await f.t.query(api.operations.changes.fulfillmentPreview, {
      ...f.scope,
      order: f.order,
      fulfillment: { fulfillment: "delivery", addressId: address.id },
    });
    if (!quote.available) throw Error("preview");
    expect(quote.canSaveDirect).toBe(false);
    const saved = await f.t.mutation(saveRef, {
      ...f.scope,
      order: f.order,
      input: quote.input,
      expectedFingerprint: quote.fingerprint,
      reason: "",
      operationId: nonce(++sequence280),
    });
    expect(saved.state).toBe("pending");
    await f.t.mutation(api.operations.changes.decide, {
      ...f.manager,
      id: saved.id,
      expectedVersion: saved.version,
      approve: true,
      note: "",
      operationId: nonce(++sequence280),
    });
    expect((await f.detail()).changes[0].state).toBe("approved");
  });
  it("não escolhe endereço inexistente e recusa salvar com taxa mudada", async () => {
    const f = await prepared();
    expect(
      await f.t.query(api.operations.changes.fulfillmentPreview, {
        ...f.scope,
        order: f.order,
        fulfillment: { fulfillment: "delivery", addressId: "other" },
      }),
    ).toEqual({ available: false, error: "change_address_required" });
    const quote = await f.t.query(api.operations.changes.fulfillmentPreview, {
      ...f.scope,
      order: f.order,
      fulfillment: { fulfillment: "delivery", addressId: address.id },
    });
    if (!quote.available) throw Error("preview");
    await f.t.run((ctx) =>
      ctx.db.insert("catalogDeliverySettings", {
        unit: "matriz",
        version: 2,
        urbanCents: 400,
        ruralCents: 600,
        updatedAt: Date.now(),
      }),
    );
    await expect(
      f.t.mutation(saveRef, {
        ...f.scope,
        order: f.order,
        input: quote.input,
        expectedFingerprint: quote.fingerprint,
        reason: "",
        operationId: nonce(++sequence280),
      }),
    ).rejects.toThrow("change_conflict");
  });
});

it("DEC357 redução da taxa conserva recebimentos e abre diferença para devolução", async () => {
  const f = await configuredFixture("catalog");
  if (f.order.kind !== "catalog") throw Error("fixture");
  const order = f.order;
  const address = {
    id: "home",
    logradouro: "Rua fictícia",
    numero: "10",
    bairro: "Centro",
    complemento: "",
    referencia: "",
  };
  await f.t.run(async (ctx) => {
    const row = (await ctx.db.get(order.requestId))!;
    await ctx.db.patch(row.contextId, {
      addresses: [address],
      selectedAddressId: address.id,
    });
  });
  const first = await f.t.query(api.operations.changes.fulfillmentPreview, {
    ...f.scope,
    order,
    fulfillment: { fulfillment: "delivery", addressId: "home" },
  });
  if (!first.available) throw Error("preview");
  await f.t.mutation(saveRef, {
    ...f.scope,
    order,
    input: first.input,
    expectedFingerprint: first.fingerprint,
    reason: "",
    operationId: nonce(++sequence280),
  });
  const before = await f.t.run(async (ctx) => {
    const actor = (await ctx.db.get(f.identities[0].id))!;
    const record = {
      unit: "matriz",
      order,
      orderKey: dispatchKey(order),
      version: 1,
      state: "pending" as const,
      updatedAt: Date.now(),
      receipt: {
        method: "credit" as const,
        amountCents: first.totalCents,
        tenderCents: null,
        changeCents: null,
        terminal: "Sipag",
        reference: null,
        fact: {
          at: Date.now(),
          actor: { operatorId: actor._id, name: actor.name, role: actor.role },
        },
      },
    };
    const id = await ctx.db.insert("orderFinancialRecords", record);
    return { id, record };
  });
  await f.t.run((ctx) =>
    ctx.db.insert("orderDispatches", {
      unit: "matriz",
      order,
      orderKey: dispatchKey(order),
      state: "assigned",
      version: 1,
      assignedTo: f.identities[3].id,
      assignedName: "Entregador",
      assigned: {
        actor: {
          operatorId: f.identities[0].id,
          name: "Gerente",
          role: "gerente",
        },
        at: Date.now(),
      },
    }),
  );
  const courierView = await f.t.query(api.operations.changes.detail, {
    credential: f.identities[3].credential,
    unit: "matriz",
    mode: "delivery",
    order,
  });
  expect(courierView.fulfillmentOptions).toBeNull();
  expect(courierView.canChangeFulfillment).toBe(false);
  await expect(
    f.t.query(api.operations.changes.fulfillmentPreview, {
      credential: f.identities[3].credential,
      unit: "matriz",
      mode: "delivery",
      order,
      fulfillment: { fulfillment: "pickup", addressId: null },
    }),
  ).rejects.toThrow("client_forbidden");
  const next = await f.t.query(api.operations.changes.fulfillmentPreview, {
    ...f.scope,
    order,
    fulfillment: { fulfillment: "pickup", addressId: null },
  });
  if (!next.available) throw Error("preview");
  await f.t.mutation(saveRef, {
    ...f.scope,
    order,
    input: next.input,
    expectedFingerprint: next.fingerprint,
    reason: "",
    operationId: nonce(++sequence280),
  });
  const after = await f.t.run((ctx) => ctx.db.get(before.id));
  expect(after?.receipt).toEqual(before.record.receipt);
  expect(after?.adjustmentVersion).toBe(1);
  expect(after?.refundNotice?.changes).toHaveLength(1);
  expect(first.totalCents - next.totalCents).toBe(300);
  expect(await f.t.run((ctx) => ctx.db.query("vendas").collect())).toEqual([]);
  const historical = await f.t.query(api.operations.dispatch.detail, {
    ...f.manager,
    order,
  });
  expect(historical.currentDelivery).toBe(false);
  expect(
    (
      await f.t.query(api.operations.dispatch.list, {
        ...f.manager,
        state: "assigned",
        paginationOpts: { numItems: 20, cursor: null },
      })
    ).page,
  ).toEqual([]);
  expect(
    (
      await f.t.query(api.operations.dispatch.events, {
        ...f.manager,
        order,
        paginationOpts: { numItems: 20, cursor: null },
      })
    ).page,
  ).toEqual([]);
  await expect(
    dispatchChange(f.t, {
      credential: f.identities[3].credential,
      unit: "matriz",
      mode: "delivery",
      order,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(++sequence280),
    }),
  ).rejects.toThrow("dispatch_unavailable");
});

it("DEC357 retirada concluída conserva autorização gerencial posterior", async () => {
  const f = await configuredFixture("catalog");
  if (f.order.kind !== "catalog") throw Error("fixture");
  const order = f.order;
  const address = {
    id: "home",
    logradouro: "Rua fictícia",
    numero: "10",
    bairro: "Centro",
    complemento: "",
    referencia: "",
  };
  await f.t.run(async (ctx) => {
    const row = (await ctx.db.get(order.requestId))!;
    await ctx.db.patch(row.contextId, {
      addresses: [address],
      selectedAddressId: address.id,
    });
    const conference = (await conferenceForOrder(ctx, "matriz", order))!;
    await ctx.db.patch(conference._id, { state: "picked_up" });
  });
  const quote = await f.t.query(api.operations.changes.fulfillmentPreview, {
    ...f.scope,
    order,
    fulfillment: { fulfillment: "delivery", addressId: address.id },
  });
  if (!quote.available) throw Error("preview");
  expect(quote.canSaveDirect).toBe(false);
  const result = await f.t.mutation(saveRef, {
    ...f.scope,
    order,
    input: quote.input,
    expectedFingerprint: quote.fingerprint,
    reason: "",
    operationId: nonce(++sequence280),
  });
  expect(result.state).toBe("pending");
});

it("DEC357 presencial recalcula ida e volta sem duplicar taxa nem modificar itens", async () => {
  const f = await configuredFixture("presencial");
  if (f.order.kind !== "presencial") throw Error("fixture");
  const order = f.order;
  await f.t.run((ctx) =>
    ctx.db.patch(order.pedidoId, {
      enderecoEntrega: {
        logradouro: "Rua fictícia",
        numero: "10",
        bairro: "Centro",
        cep: "",
        cidade: "Cidade fictícia",
        uf: "RO",
      },
    }),
  );
  const before = await f.detail();
  for (const fulfillment of ["delivery", "pickup"] as const) {
    const quote = await f.t.query(api.operations.changes.fulfillmentPreview, {
      ...f.scope,
      order,
      fulfillment: { fulfillment, addressId: "order-address" },
    });
    if (!quote.available) throw Error("preview");
    const fee = fulfillment === "delivery" ? 300 : 0;
    expect(quote.canSaveDirect).toBe(true);
    expect(quote.deliveryCents).toBe(fee);
    expect(quote.totalCents).toBe(before.totalCents + fee);
    const result = await f.t.mutation(saveRef, {
      ...f.scope,
      order,
      input: quote.input,
      expectedFingerprint: quote.fingerprint,
      reason: "",
      operationId: nonce(++sequence280),
    });
    expect(result.state).toBe("approved");
    const row = await f.t.run((ctx) => ctx.db.get(order.pedidoId));
    expect(row?.modalidadeAtendimento).toBe(
      fulfillment === "delivery" ? "delivery" : "retirada",
    );
    expect(row?.totalBruto).toBe((before.totalCents + fee) / 100);
    expect(row?.totalLiquido).toBe((before.totalCents + fee) / 100);
    expect((await f.detail()).items).toEqual(before.items);
  }
  expect((await f.detail()).changes).toHaveLength(2);
});

it("DEC358 novo endereço persiste no cliente, retry não duplica e pedido espera confirmação", async () => {
  const f = await configuredFixture("catalog");
  if (f.order.kind !== "catalog") throw Error("fixture");
  const order = f.order;
  const original = await f.t.run((ctx) => ctx.db.get(order.requestId));
  const address = {
    id: nonce(358001),
    logradouro: "Rua nova",
    numero: "20",
    bairro: "Centro",
    complemento: "",
    referencia: "",
    cidade: "Alvorada do Oeste",
    uf: "RO",
    cep: "76.930-000",
    locationConfirmed: true,
  };
  const args = { ...f.scope, order, address, expectedVersion: 1 };
  const saved = await f.t.mutation(api.operations.changes.saveAddress, args);
  expect(await f.t.mutation(api.operations.changes.saveAddress, args)).toEqual(
    saved,
  );
  const row = await f.t.run((ctx) => ctx.db.get(order.requestId));
  expect(row).toEqual(original);
  const context = await f.t.run((ctx) => ctx.db.get(original!.contextId));
  expect(context?.addresses).toHaveLength(1);
  const profile = await f.t.run((ctx) => ctx.db.get(context!.registrationId!));
  expect(profile?.addresses).toEqual([address]);
  const quote = await f.t.query(api.operations.changes.fulfillmentPreview, {
    ...f.scope,
    order,
    fulfillment: { fulfillment: "delivery", addressId: saved.addressId },
  });
  expect(quote.available).toBe(true);
  await expect(
    f.t.mutation(api.operations.changes.saveAddress, {
      ...args,
      address: { ...address, id: nonce(358002) },
    }),
  ).rejects.toThrow("change_conflict");
});

it("DEC358 endereço do presencial não altera consumidor final compartilhado", async () => {
  const f = await configuredFixture("presencial");
  if (f.order.kind !== "presencial") throw Error("fixture");
  const order = f.order;
  const general = await f.t.run(async (ctx) => {
    const { generalId } = await ensureRegistry(ctx);
    await ctx.db.patch(order.pedidoId, {
      clientRegistrationId: generalId,
      clienteNomeSnapshot: "Cliente fictício",
      clienteTelefoneSnapshot: "69999990000",
    });
    return (await ctx.db.get(generalId))!;
  });
  const address = {
    id: nonce(358003),
    logradouro: "Rua nova",
    numero: "10",
    bairro: "Centro",
    complemento: "",
    referencia: "",
    cidade: "Alvorada do Oeste",
    uf: "RO",
    cep: "",
    locationConfirmed: false,
  };
  await f.t.mutation(api.operations.changes.saveAddress, {
    ...f.scope,
    order,
    address,
    expectedVersion: 0,
  });
  expect(await f.t.run((ctx) => ctx.db.get(general._id))).toEqual(general);
  const row = await f.t.run((ctx) => ctx.db.get(order.pedidoId));
  expect(row?.clientRegistrationId).not.toBe(general._id);
  expect((await f.detail()).fulfillmentOptions?.addresses).toEqual([
    expect.objectContaining({ id: address.id }),
  ]);
});

// Existing delivery scenarios now perform the separately authenticated handoff.
async function dispatchChange(
  t: TestConvex<typeof schema>,
  args: DispatchFunctionArgs<typeof api.operations.dispatch.change>,
) {
  if (args.action === "depart" && args.mode === "delivery") {
    try {
      const { credential, unit, mode, order } = args;
      const current = await t.query(api.operations.dispatch.detail, {
        credential,
        unit,
        mode,
        order,
      });
      if (
        current.ready &&
        !current.cancelled &&
        current.dispatch?.state === "assigned" &&
        !current.dispatch.issue &&
        current.dispatch.version === args.expectedVersion
      )
        await receiveFixture(t, {
          credential,
          unit,
          mode,
          order,
          expectedVersion: args.expectedVersion,
          expectedFingerprint: current.handoff.fingerprint,
        });
    } catch {
      /* Preserve the original state/authorization assertion in the change call. */
    }
  }
  return t.mutation(api.operations.dispatch.change, args);
}

describe("DEC382 divergência do entregador após conferência", () => {
  it.each(["catalog", "presencial"] as const)(
    "só notifica após aprovação, preserva conferidor e exige recebimento da versão atual: %s",
    async (kind) => {
      const f = await configuredFixture(kind),
        courier = {
          credential: f.identities[3].credential,
          unit: "matriz" as const,
          mode: "delivery" as const,
        };
      // Existing fixture is a pickup; explicitly make it a delivery before the scenario.
      await f.t.run(async (ctx) => {
        if (f.order.kind === "catalog") {
          const row = (await ctx.db.get(f.order.requestId))!;
          await ctx.db.patch(row._id, {
            delivery: { ...row.delivery, fulfillment: "delivery" },
          });
          const accepted = (await ctx.db.get(row.acceptedOrderId!))!;
          await ctx.db.patch(accepted._id, {
            receipt: {
              ...accepted.receipt,
              delivery: {
                ...accepted.receipt.delivery,
                fulfillment: "delivery",
              },
            },
          });
        } else
          await ctx.db.patch(f.order.pedidoId, {
            modalidadeAtendimento: "delivery",
          });
        const conference = (await conferenceForOrder(ctx, "matriz", f.order))!;
        const { conferenceSource } = await import("./fulfillment");
        await ctx.db.patch(conference._id, {
          fingerprint: (await conferenceSource(ctx, "matriz", f.order))
            .fingerprint,
        });
        await ctx.db.insert("orderDispatches", {
          unit: "matriz",
          order: f.order,
          orderKey: dispatchKey(f.order),
          state: "assigned",
          version: 1,
          assignedTo: f.identities[3].id,
          assignedName: "Entregador",
          assigned: {
            actor: {
              operatorId: f.identities[0].id,
              name: "Gerente",
              role: "gerente",
            },
            at: Date.now(),
          },
        });
      });
      const original = (await f.t.query(api.operations.fulfillment.detail, {
        credential: f.manager.credential,
        unit: "matriz",
        order: f.order,
      }))!;
      const before = await f.t.query(api.operations.changes.detail, {
        ...courier,
        order: f.order,
      });
      const result = await f.t.mutation(api.operations.changes.request, {
        ...courier,
        order: f.order,
        expectedFingerprint: before.fingerprint,
        reason: "Divergência conferida",
        operationId: nonce(++sequence280),
        input: {
          lines: before.items.map((i) => ({
            key: i.key,
            quantity: i.quantity,
            unitCents: i.unitCents,
            note: "Com guardanapo",
          })),
          additions: [],
          additionPrices: [],
        },
      });
      expect(
        await f.t.run((ctx) =>
          ctx.db.query("administrativeMessages").collect(),
        ),
      ).toHaveLength(0);
      await expect(
        receiveFixture(f.t, {
          ...courier,
          order: f.order,
          expectedVersion: 1,
          expectedFingerprint: "stale",
        }),
      ).rejects.toThrow();
      await f.approve(result);
      const messages = await f.t.run((ctx) =>
        ctx.db.query("administrativeMessages").collect(),
      );
      expect(messages).toHaveLength(1);
      expect(messages[0]).toMatchObject({
        recipientIds: [f.identities[0].id],
        kind: "notice",
        conferenceDifference: { changeId: result.id },
      });
      expect(messages[0].note).toContain("Com guardanapo");
      const updated = (await f.t.query(api.operations.fulfillment.detail, {
        credential: f.manager.credential,
        unit: "matriz",
        order: f.order,
      }))!;
      expect(updated.released).toEqual(original.released);
      expect(updated.changed).toBe(false);
      let dispatch = await f.t.query(api.operations.dispatch.detail, {
        ...courier,
        order: f.order,
      });
      // Existing recipe rules still require real new preparation before courier confirmation.
      expect(dispatch.ready).toBe(false);
      await expect(
        receiveFixture(f.t, {
          ...courier,
          order: f.order,
          expectedVersion: 1,
          expectedFingerprint: dispatch.handoff.fingerprint,
        }),
      ).rejects.toThrow("dispatch_invalid_state");
      if (f.order.kind === "catalog") {
        const request = (await f.t.run((ctx) =>
          ctx.db.get(f.order.kind === "catalog" ? f.order.requestId : null!),
        ))!;
        const accepted = (await f.t.run((ctx) =>
          ctx.db.get(request.acceptedOrderId!),
        ))!;
        for (const work of accepted.workItems!.filter(
          (w) => w.state !== "complete",
        )) {
          const route = accepted.routes.find(
            (r) => r.itemKey === work.itemKey,
          )!;
          const access = {
            credential: f.manager.credential,
            unit: "matriz" as const,
            mode:
              route.sector === "cozinha"
                ? ("producao" as const)
                : ("atendimento" as const),
            sector: route.sector,
            orderId: accepted._id,
            itemKey: work.itemKey,
          };
          if (work.state === "pending")
            await f.t.mutation(api.catalog.preparation.advance, {
              ...access,
              action: "start",
              expectedVersion: work.version,
            });
          await f.t.mutation(api.catalog.preparation.advance, {
            ...access,
            action: "complete",
            expectedVersion: work.version + (work.state === "pending" ? 1 : 0),
          });
        }
      } else {
        const id = f.order.pedidoId;
        const rows = await f.t.run((ctx) =>
          ctx.db
            .query("itensPedido")
            .withIndex("by_pedido", (q) => q.eq("pedidoId", id))
            .collect(),
        );
        for (const row of rows.filter(
          (r) => r.statusEntidade === "ativo" && r.statusProducao !== "pronto",
        ))
          await f.t.mutation(api.venda.presencialPreparation.complete, {
            credential: f.manager.credential,
            unit: "matriz",
            sector: row.presencialWorkSector!,
            itemId: row._id,
            expectedVersion: row.presencialWorkVersion!,
            requestId: nonce(++sequence280),
          });
      }
      dispatch = await f.t.query(api.operations.dispatch.detail, {
        ...courier,
        order: f.order,
      });
      expect(dispatch.ready).toBe(true);
      expect(dispatch.handoff.confirmed).toBeNull();
      await receiveFixture(f.t, {
        ...courier,
        order: f.order,
        expectedVersion: 1,
        expectedFingerprint: dispatch.handoff.fingerprint,
      });
      const notification = (
        await f.t.query(api.administration.central.notificationSnapshot, {
          credential: f.manager.credential,
          unit: "matriz",
        })
      ).find((e) => e.conferenceDifference)!;
      expect(notification.note).toContain("Com guardanapo");
      await f.t.mutation(api.administration.central.acknowledgeNotification, {
        credential: f.manager.credential,
        unit: "matriz",
        key: notification.key,
        fingerprint: notification.fingerprint,
      });
      expect(
        (
          await f.t.query(api.administration.central.summary, {
            credential: f.manager.credential,
            unit: "matriz",
          })
        ).count,
      ).toBeGreaterThanOrEqual(0);
      expect(
        (
          await f.t.query(api.administration.central.notificationSnapshot, {
            credential: f.manager.credential,
            unit: "matriz",
          })
        ).some((e) => e.conferenceDifference),
      ).toBe(false);
      const entry = await f.t.query(api.administration.central.detail, {
        credential: f.manager.credential,
        unit: "matriz",
        key: notification.key,
      });
      expect(entry?.acknowledged).toBe(true);
      expect(
        (
          await f.t.query(api.operations.dispatch.detail, {
            ...courier,
            order: f.order,
          })
        ).handoff.confirmed?.actor.operatorId,
      ).toBe(f.identities[3].id);
    },
  );
});

async function receiveFixture(
  t: import("convex-test").TestConvex<typeof schema>,
  args: import("convex/server").FunctionArgs<
    typeof api.operations.dispatch.confirmReceipt
  >,
) {
  await t.mutation(api.operations.dispatch.checkReceipt, args);
  return t.mutation(api.operations.dispatch.confirmReceipt, args);
}

describe("DEC537 comunicação da edição aprovada", () => {
  const communicationContextRef = makeFunctionReference<
    "query",
    FunctionArgs<typeof changeCommunicationContext>,
    FunctionReturnType<typeof changeCommunicationContext>
  >("operations/changeCommunication:context");
  const communicationRecordRef = makeFunctionReference<
    "mutation",
    FunctionArgs<typeof changeCommunicationRecord>,
    FunctionReturnType<typeof changeCommunicationRecord>
  >("operations/changeCommunication:record");
  async function edited() {
    const f = await fixture(),
      id = await f.open();
    await f.t.run((ctx) =>
      ctx.db.patch(f.productId, {
        subcategory: "Tradicionais",
        origin: "produzido",
        productionSector: "cozinha",
      }),
    );
    await f.round(id, false);
    await f.round(id, false);
    const order = await f.ref(id);
    const data = await f.t.query(api.operations.changes.detail, {
      ...f.owner.scope,
      unit: "matriz",
      mode: "atendimento",
      order,
    });
    const input = {
      lines: data.items.map((item, index) => ({
        key: item.key,
        quantity: item.quantity,
        unitCents: item.unitCents,
        note: index === 0 ? "Trocar queijo por presunto" : item.note,
      })),
      additions: [],
      additionPrices: [],
    };
    const saved = await f.t.mutation(saveRef, {
      ...f.owner.scope,
      unit: "matriz",
      mode: "atendimento",
      order,
      input,
      expectedFingerprint: data.fingerprint,
      reason: "",
      operationId: nonce(53701),
    });
    expect(saved.state).toBe("approved");
    const scope = {
      ...f.owner.scope,
      unit: "matriz" as const,
      order,
      changeId: saved.id,
    };
    const context = await f.t.query(communicationContextRef, scope);
    return { f, scope, context, data };
  }
  it("oferece somente o item alterado, preserva o outro e rejeita seleção forjada", async () => {
    const { f, scope, context, data } = await edited();
    expect(context.items).toHaveLength(1);
    expect(context.items[0].request).toContain("Trocar queijo por presunto");
    expect(context.items[0].key).toBe(data.items[0].key);
    const target = context.items[0].recipients.find(
      (p) => p.id === f.owner.id,
    )!;
    expect(target).toBeTruthy();
    await expect(
      f.t.mutation(communicationRecordRef, {
        ...scope,
        expectedFingerprint: context.fingerprint,
        operationId: nonce(53702),
        print: false,
        personallyCommunicated: false,
        selected: [
          {
            key: data.items[1].key,
            recipientId: target.id,
            station: target.station,
          },
        ],
      }),
    ).rejects.toThrow("change_conflict");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderCorrectionTasks").collect()),
    ).toHaveLength(0);
  });
  it("registra uma vez sem antecipar preparo e mantém pendência até confirmação real", async () => {
    const { f, scope, context } = await edited(),
      item = context.items[0];
    const target = item.recipients.find((p) => p.id === f.owner.id)!;
    const before = await f.t.run((ctx) =>
      ctx.db.query("itensPedido").collect(),
    );
    const payload = {
      ...scope,
      expectedFingerprint: context.fingerprint,
      operationId: nonce(53703),
      print: false,
      personallyCommunicated: false,
      selected: [
        { key: item.key, recipientId: target.id, station: target.station },
      ],
    };
    await f.t.mutation(communicationRecordRef, payload);
    await f.t.mutation(communicationRecordRef, payload);
    const tasks = await f.t.run((ctx) =>
      ctx.db.query("orderCorrectionTasks").collect(),
    );
    expect(tasks).toHaveLength(1);
    expect(tasks[0].state).toBe("pending");
    expect(tasks[0].reason).toContain("Trocar queijo por presunto");
    expect(tasks[0].completedMessage).toContain("Observação aplicada");
    expect(
      await f.t.run((ctx) => ctx.db.query("itensPedido").collect()),
    ).toEqual(before);
    const change = await f.t.run((ctx) => ctx.db.get(scope.changeId));
    expect(change?.communications).toHaveLength(1);
    expect(change?.communications?.[0].personallyCommunicated).toBe(false);
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.get(tasks[0]._id))!;
      const actor = (await ctx.db.get(f.owner.id))!;
      const view = await taskView(ctx, actor, row);
      expect(view.canCorrect).toBe(true);
      await changeCorrectionTask(ctx, {
        ...f.owner.scope,
        id: row._id,
        action: "correct",
        expectedVersion: row.version,
        expectedFingerprint: view.fingerprint!,
        operationId: nonce(53705),
      });
    });
    const completed = await f.t.run((ctx) => ctx.db.get(tasks[0]._id));
    expect(completed?.state).toBe("received");
    expect(completed?.corrected?.actor.operatorId).toBe(f.owner.id);
    expect(
      await f.t.run((ctx) => ctx.db.query("itensPedido").collect()),
    ).toEqual(before);
  });
  it("não permite consultar comunicação de outra unidade ou alterar a seleção em uma repetição", async () => {
    const { f, scope, context } = await edited(),
      item = context.items[0];
    await expect(
      f.t.query(communicationContextRef, {
        ...scope,
        credential: f.otherUnit.scope.credential,
      }),
    ).rejects.toThrow("client_forbidden");
    const target = item.recipients.find((p) => p.id === f.owner.id)!;
    const payload = {
      ...scope,
      expectedFingerprint: context.fingerprint,
      operationId: nonce(53704),
      print: false,
      personallyCommunicated: false,
      selected: [
        { key: item.key, recipientId: target.id, station: target.station },
      ],
    };
    await f.t.mutation(communicationRecordRef, payload);
    await expect(
      f.t.mutation(communicationRecordRef, {
        ...payload,
        personallyCommunicated: true,
      }),
    ).rejects.toThrow("change_conflict");
  });
});

describe("DEC541 crédito existente em produtos reais", () => {
  it.each(["catalog", "presencial"] as const)(
    "%s consome o excedente uma vez sem recebimento inventado",
    async (kind) => {
      const f = await configuredFixture(kind),
        before = await f.detail();
      const creditCents = f.input.expectedUnitCents;
      const recordId = await f.t.run((ctx) =>
        ctx.db.insert("orderFinancialRecords", {
          unit: "matriz",
          order: f.order,
          orderKey: dispatchKey(f.order),
          version: 1,
          state: "pending",
          adjustmentVersion: 1,
          updatedAt: Date.now(),
          receipt: {
            method: "cash",
            amountCents: before.totalCents + creditCents,
            tenderCents: null,
            changeCents: null,
            terminal: null,
            reference: null,
            fact: {
              at: Date.now(),
              actor: {
                operatorId: f.identities[0].id,
                name: "Pessoa 0",
                role: "gerente",
              },
            },
          },
        }),
      );
      const fresh = await f.detail();
      const input = {
        lines: fresh.items.map((item) => ({
          key: item.key,
          quantity: item.quantity,
          unitCents: item.unitCents,
          note: item.note,
        })),
        additions: [
          {
            ...f.input,
            itemKey: "credit-541",
            note: "Produto escolhido para o crédito",
          },
        ],
        additionPrices: [
          { key: "credit-541", unitCents: f.input.expectedUnitCents },
        ],
        refundCredit: { recordId, version: 1, amountCents: creditCents },
      };
      const args = {
        ...f.manager,
        order: f.order,
        input,
        expectedFingerprint: fresh.fingerprint,
        reason: "Crédito da devolução aplicado em produtos",
        operationId: nonce(++sequence280),
      };
      const result = await f.t.mutation(saveRef, args);
      if (result.state === "pending") await f.approve(result);
      expect((await f.detail()).totalCents).toBe(
        before.totalCents + creditCents,
      );
      const record = await f.t.run((ctx) => ctx.db.get(recordId));
      expect(record!.receipt!.amountCents).toBe(
        before.totalCents + creditCents,
      );
      expect(record!.supplements ?? []).toEqual([]);
      expect(record!.refunds ?? []).toEqual([]);
      expect(await f.t.mutation(saveRef, args)).toMatchObject({
        id: result.id,
        state: "approved",
      });
      const consumed = await f.detail();
      await expect(
        f.t.mutation(saveRef, {
          ...args,
          operationId: nonce(++sequence280),
          expectedFingerprint: consumed.fingerprint,
          input: {
            ...input,
            lines: consumed.items.map((item) => ({
              key: item.key,
              quantity: item.quantity,
              unitCents: item.unitCents,
              note: item.note,
            })),
          },
        }),
      ).rejects.toThrow("change_conflict");
    },
  );
});
