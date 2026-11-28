import { ConvexError, v } from "convex/values";
import {
  internalMutation,
  internalQuery,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import type { BagInput } from "../catalog/bagContracts";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { configuredItemFields } from "../venda/configuredItems";
import { productionStationFor, stationSector } from "../production/contracts";
import { hasOperationalRole } from "../auth/rolePermissions";
import {
  conferenceForOrder,
  conferenceSource,
  enqueueConference,
} from "./fulfillment";
import { prepareTableExchange } from "./changes";
import { taskHash } from "./correctionTasks";

const decisionId = "DEC-CATALOGO-437" as const;
const unit = "matriz";
const marker = "[TESTE DEC437]";
const scope = { decisionId: v.literal(decisionId), target: v.literal("LOCAL") };
const productKeys = {
  burger: "CATALOG-ALVORADA:PRODUCT:ART-002",
  coca: "CATALOG-ALVORADA:PRODUCT:BEB-001",
  fanta: "CATALOG-ALVORADA:PRODUCT:BEB-002",
};
const cases = [
  { tableKey: "salao:12", name: "Teste troca · Dia" },
  { tableKey: "salao:13", name: "Teste troca · Noite" },
];
type Ctx = QueryCtx | MutationCtx;
function fail(code: string): never {
  throw new ConvexError(code);
}
function input(
  productKey: string,
  optionKey: string | null,
  itemKey: string,
): BagInput {
  return {
    itemKey,
    productKey,
    quantity: 1,
    optionKey,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "",
    expectedUnitCents: 0,
    pizza: null,
  };
}
type TestCase = {
  tableKey: string;
  name: string;
  pedidoId: Id<"pedidos">;
  comandaId: Id<"presencialComandas">;
  number: string;
  cocaItemId: Id<"itensPedido">;
  initialTotalCents: number;
  expectedTotalCents: number;
  cocaUnitCents: number;
  fantaUnitCents: number;
};
type Receipt = { version: number; created: TestCase[] };
async function plan(ctx: Ctx) {
  const owner = await ctx.db
    .query("operators")
    .withIndex("by_operatorId", (q) => q.eq("operatorId", "001"))
    .unique();
  if (
    !owner ||
    !owner.active ||
    !hasOperationalRole(owner, ["gerente"], unit) ||
    (!owner.units.includes(unit) && !owner.units.includes("*"))
  )
    fail("test_437_owner_unavailable");
  const requestId = await taskHash([decisionId, "local-test-batch", unit]);
  const receipt = await ctx.db
    .query("presencialOperations")
    .withIndex("by_request", (q) =>
      q.eq("actorId", owner._id).eq("requestId", requestId),
    )
    .unique();
  if (receipt) {
    if (receipt.action !== "atendimentos_teste_437" || receipt.unit !== unit)
      fail("test_437_receipt_conflict");
    const result = JSON.parse(receipt.result) as Receipt;
    for (const row of result.created) {
      const order = await ctx.db.get(row.pedidoId);
      if (
        !order ||
        order.unit !== unit ||
        !order.observacoes?.startsWith(marker)
      )
        fail("test_437_receipt_conflict");
    }
    return { alreadyPrepared: true as const, result, requestId, owner };
  }
  const settings = await ctx.db
    .query("presencialTableSettings")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .unique();
  if (
    settings?.groups.some((group) =>
      group.some((key) => cases.some((c) => c.tableKey === key)),
    )
  )
    fail("test_437_table_grouped");
  const comandas = await ctx.db
    .query("presencialComandas")
    .withIndex("by_unit", (q) => q.eq("unit", unit))
    .collect();
  if (
    comandas.some(
      (c) =>
        cases.some((t) => t.tableKey === c.tableKey) &&
        !c.released &&
        c.state !== "cancelada",
    )
  )
    fail("test_437_table_occupied");
  const products = await ctx.db.query("products").collect();
  for (const key of Object.values(productKeys))
    if (!products.some((p) => p.documentKey === key && p.active))
      fail("test_437_product_unavailable");
  const burgerInput = input(productKeys.burger, null, "test-437-burger");
  const cocaInput = input(
    productKeys.coca,
    "CATALOG-ALVORADA:OPTION:BEB-001:600ML",
    "test-437-coca",
  );
  const fantaInput = input(
    productKeys.fanta,
    "CATALOG-ALVORADA:OPTION:BEB-002:600ML",
    "test-437-fanta",
  );
  const burger = await resolveOperationalItem(ctx, burgerInput, unit),
    coca = await resolveOperationalItem(ctx, cocaInput, unit),
    fanta = await resolveOperationalItem(ctx, fantaInput, unit);
  for (const beverage of [coca, fanta]) {
    const product = products.find((p) => p._id === beverage.productId)!;
    const category = await ctx.db.get(product.categoryId);
    if (
      product.origin !== "revendido" ||
      category?.slug !== "bebidas" ||
      productionStationFor(product, category) !== "separacao"
    )
      fail("test_437_product_ineligible");
  }
  const native = await ctx.db
    .query("pedidos")
    .withIndex("by_unit_numero", (q) => q.eq("unit", unit))
    .collect();
  if (native.some((p) => !Number.isSafeInteger(Number(p.numero))))
    fail("test_437_number_conflict");
  if (native.some((p) => p.observacoes?.startsWith(marker)))
    fail("test_437_unrecorded_batch");
  const catalog = await ctx.db.query("catalogOrderRequests").collect();
  const maximum = Math.max(
    0,
    ...native.map((p) => Number(p.numero)),
    ...catalog
      .filter((c) => c.unit === unit && c.protocolNumber !== undefined)
      .map((c) => c.protocolNumber!),
  );
  if (!Number.isSafeInteger(maximum) || maximum < 0)
    fail("test_437_number_conflict");
  const fingerprint = await taskHash({
    decisionId,
    owner: {
      id: owner._id,
      role: owner.role,
      active: owner.active,
      units: owner.units,
    },
    settings,
    maximum,
    burger,
    coca,
    fanta,
    cases,
  });
  return {
    alreadyPrepared: false as const,
    owner,
    requestId,
    settings,
    maximum,
    burger,
    coca,
    fanta,
    fantaInput: { ...fantaInput, expectedUnitCents: fanta.unitCents },
    fingerprint,
  };
}

/** Admin-only local test batch; never fabricates a session or invokes a human exchange. */
export const preview = internalQuery({
  args: scope,
  handler: async (ctx) => {
    const data = await plan(ctx);
    return data.alreadyPrepared
      ? {
          alreadyPrepared: true,
          fingerprint: await taskHash(data.result),
          ...data.result,
        }
      : {
          alreadyPrepared: false,
          fingerprint: data.fingerprint,
          owner: data.owner.name,
          cases,
          items: [data.burger, data.coca].map((i) => ({
            name: i.name,
            option: i.option?.label ?? null,
            unitCents: i.unitCents,
          })),
          replacement: {
            name: data.fanta.name,
            option: data.fanta.option?.label ?? null,
            unitCents: data.fanta.unitCents,
          },
          initialTotalCents: data.burger.totalCents + data.coca.totalCents,
          expectedTotalCents: data.burger.totalCents + data.fanta.totalCents,
        };
  },
});
export const prepare = internalMutation({
  args: {
    ...scope,
    expectedFingerprint: v.string(),
    confirm: v.literal("CRIAR_SOMENTE_ATENDIMENTOS_TESTE_437"),
  },
  handler: async (ctx, args) => {
    const data = await plan(ctx);
    if (data.alreadyPrepared) return { alreadyPrepared: true, ...data.result };
    if (args.expectedFingerprint !== data.fingerprint)
      fail("test_437_review_conflict");
    const at = Date.now(),
      actor = {
        operatorId: data.owner._id,
        name: data.owner.name,
        role: data.owner.role,
      },
      recorded = { actor, at };
    const settings = {
      unit,
      activeKeys: [
        ...new Set([
          ...(data.settings?.activeKeys ?? []),
          ...cases.map((c) => c.tableKey),
        ]),
      ],
      groups: data.settings?.groups ?? [],
      version: (data.settings?.version ?? 0) + 1,
      updatedAt: at,
      updatedBy: data.owner._id,
    };
    if (
      JSON.stringify(settings.activeKeys) !==
      JSON.stringify(data.settings?.activeKeys ?? [])
    ) {
      if (data.settings) await ctx.db.patch(data.settings._id, settings);
      else await ctx.db.insert("presencialTableSettings", settings);
    }
    const created: TestCase[] = [];
    for (const [index, test] of cases.entries()) {
      const number = String(data.maximum + index + 1).padStart(6, "0"),
        iso = new Date(at).toISOString();
      const totalCents = data.burger.totalCents + data.coca.totalCents;
      const pedidoId = await ctx.db.insert("pedidos", {
        unit,
        numero: number,
        canalOrigem: "garcom",
        modalidadeAtendimento: "mesa",
        status: "entregue",
        statusEntidade: "ativo",
        operadorAberturaId: data.owner._id,
        operadorAberturaNomeSnapshot: data.owner.name,
        clienteNomeSnapshot: test.name,
        mesaId: `${unit}:${test.tableKey}`,
        mesaAreaSnapshot: "salao",
        mesaNumeroSnapshot: Number(test.tableKey.split(":")[1]),
        totalBruto: totalCents / 100,
        totalLiquido: totalCents / 100,
        dataAbertura: iso,
        observacoes: `${marker} ${test.name}. Preparação, conferência e serviço iniciais SIMULADOS por preparação técnica autorizada. Sem pagamento. A troca e Concluir e entregar serão feitos pelo usuário.`,
      });
      const comandaId = await ctx.db.insert("presencialComandas", {
        unit,
        tableKey: test.tableKey,
        pedidoId,
        state: "aberta",
        currentRound: 1,
        version: 1,
      });
      await ctx.db.patch(pedidoId, { presencialComandaId: comandaId });
      const roundId = await ctx.db.insert("presencialRounds", {
        unit,
        comandaId,
        number: 1,
        registeredAt: at,
        registeredBy: data.owner._id,
      });
      const order = (await ctx.db.get(pedidoId))!;
      let cocaItemId: Id<"itensPedido"> | undefined;
      for (const item of [data.burger, data.coca]) {
        const product = (await ctx.db.get(item.productId))!,
          category = await ctx.db.get(product.categoryId);
        if (!category) fail("test_437_product_ineligible");
        const station = productionStationFor(product, category);
        if (!station) fail("test_437_product_ineligible");
        const id = await ctx.db.insert("itensPedido", {
          ...configuredItemFields(order, item),
          statusProducao: "pronto",
          presencialRoundId: roundId,
          presencialWorkStation: station,
          presencialWorkSector: stationSector(station),
          presencialWorkVersion: 2,
          presencialSentAt: at,
          presencialSentBy: data.owner._id,
          presencialCompletedAt: at,
          presencialCompletedBy: data.owner._id,
        });
        if (item.productId === data.coca.productId) cocaItemId = id;
      }
      if (!cocaItemId) fail("test_437_product_ineligible");
      const ref = { kind: "presencial" as const, pedidoId };
      await enqueueConference(ctx, unit, ref, data.owner);
      const conference = (await conferenceForOrder(ctx, unit, ref))!,
        source = await conferenceSource(ctx, unit, ref);
      const version = conference.version + 1;
      await ctx.db.patch(conference._id, {
        state: "served",
        version,
        checkedKeys: source.items.map((i) => i.key),
        confirmation: {
          fact: recorded,
          version,
          fingerprint: source.fingerprint,
        },
        owner: recorded,
        released: recorded,
        service: recorded,
        updatedAt: at,
      });
      await ctx.db.insert("orderConferenceEvents", {
        unit,
        orderKey: conference.orderKey,
        conferenceId: conference._id,
        version,
        action: "service",
        fact: recorded,
        note: `${marker} Estado inicial SIMULADO do teste: preparo, conferência e serviço. Não representa atendimento real. Troca ainda não realizada.`,
        fingerprint: source.fingerprint,
      });
      const quote = await prepareTableExchange(
        ctx,
        { credential: "", unit: "matriz", mode: "atendimento" },
        ref,
        cocaItemId,
        data.fantaInput,
        1,
        data.owner,
      );
      if (
        quote.current.source.totalCents !== totalCents ||
        quote.data.totalCents !== data.burger.totalCents + data.fanta.totalCents
      )
        fail("test_437_price_mismatch");
      const row = {
        tableKey: test.tableKey,
        name: test.name,
        pedidoId,
        comandaId,
        number,
        cocaItemId,
        initialTotalCents: totalCents,
        expectedTotalCents: quote.data.totalCents,
        cocaUnitCents: data.coca.unitCents,
        fantaUnitCents: data.fanta.unitCents,
      };
      created.push(row);
      await ctx.db.insert("eventosPedido", {
        pedidoId,
        unit,
        tipo: "atendimento_teste_preparado",
        categoria: "operacional",
        operadorId: data.owner._id,
        operadorNomeSnapshot: data.owner.name,
        timestamp: iso,
        payload: JSON.stringify({
          decisionId,
          simulation: true,
          technicalSetup: true,
          case: test.name,
          tableKey: test.tableKey,
          initialTotalCents: totalCents,
          expectedTotalCents: quote.data.totalCents,
          exchangePerformed: false,
          paymentRecorded: false,
        }),
      });
    }
    const result: Receipt = { version: 1, created };
    await ctx.db.insert("presencialOperations", {
      unit,
      actorId: data.owner._id,
      actorName: data.owner.name,
      requestId: data.requestId,
      fingerprint: data.fingerprint,
      action: "atendimentos_teste_437",
      result: JSON.stringify(result),
      before: JSON.stringify({ settings: data.settings ?? null }),
      after: JSON.stringify({
        decisionId,
        simulation: true,
        technicalSetup: true,
        result,
      }),
      timestamp: at,
    });
    return { alreadyPrepared: false, ...result };
  },
});
