import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import { anyApi, type ApiFromModules } from "convex/server";
import type * as testModule from "./testTableExchange437";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import type { BagInput } from "../catalog/bagContracts";

const testApi = (
  anyApi as unknown as ApiFromModules<{
    "operations/testTableExchange437": typeof testModule;
  }>
).operations.testTableExchange437;
const scope = {
  decisionId: "DEC-CATALOGO-437" as const,
  target: "LOCAL" as const,
};
const confirm = "CRIAR_SOMENTE_ATENDIMENTOS_TESTE_437" as const;
const modules = {
  "./_generated/server.js": () => import("../_generated/server"),
  "./catalog/alvoradaMigration.ts": () =>
    import("../catalog/alvoradaMigration"),
  "./operations/testTableExchange437.ts": () =>
    import("./testTableExchange437"),
  "./operations/changes.ts": () => import("./changes"),
  "./venda/mesas.ts": () => import("../venda/mesas"),
};
async function fixture() {
  const t = convexTest(schema, modules);
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const owner = await t.run((ctx) =>
    ctx.db.insert("operators", {
      operatorId: "001",
      name: "Ruth",
      role: "proprietaria",
      active: true,
      units: ["matriz"],
      pinHash: "fixture",
    }),
  );
  const old = await t.run((ctx) =>
    ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000007",
      canalOrigem: "balcao",
      modalidadeAtendimento: "retirada",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: owner,
      operadorAberturaNomeSnapshot: "Ruth",
      clienteNomeSnapshot: "Pedido anterior",
      totalBruto: 10,
      totalLiquido: 10,
      dataAbertura: new Date().toISOString(),
    }),
  );
  const preview = () => t.query(testApi.preview, scope);
  const prepare = async () => {
    const p = await preview();
    return t.mutation(testApi.prepare, {
      ...scope,
      expectedFingerprint: p.fingerprint,
      confirm,
    });
  };
  return { t, owner, old, preview, prepare };
}
describe("DEC437 preparação limitada dos atendimentos de teste", () => {
  it("prévia não grava e preparação cria somente duas comandas sem executar a troca", async () => {
    const f = await fixture(),
      old = await f.t.run((ctx) => ctx.db.get(f.old));
    const p = await f.preview();
    expect(p.alreadyPrepared).toBe(false);
    if (p.alreadyPrepared) throw Error("unexpected receipt");
    expect(p.initialTotalCents).toBe(3300);
    expect(p.expectedTotalCents).toBe(3200);
    expect(
      await f.t.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toHaveLength(1);
    expect(
      await f.t.run((ctx) => ctx.db.query("presencialTableSettings").collect()),
    ).toHaveLength(0);
    const result = await f.prepare();
    expect(result.created.map((c) => c.number)).toEqual(["000008", "000009"]);
    expect(await f.t.run((ctx) => ctx.db.get(f.old))).toEqual(old);
    for (const c of result.created) {
      const row = await f.t.run((ctx) => ctx.db.get(c.pedidoId));
      expect(row?.clienteNomeSnapshot).toBe(c.name);
      expect(row?.observacoes).toContain("SIMULADOS");
      expect(row?.totalLiquido).toBe(33);
      const items = await f.t.run((ctx) =>
        ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", c.pedidoId))
          .collect(),
      );
      expect(items).toHaveLength(2);
      expect(items.every((i) => i.statusProducao === "pronto")).toBe(true);
      expect(
        items.find((i) => i._id === c.cocaItemId)?.configurationSnapshot?.option
          ?.label,
      ).toBe("600 ml");
    }
    for (const table of [
      "orderCorrectionTasks",
      "orderChanges",
      "orderFinancialRecords",
      "vendas",
      "operatorSessions",
    ] as const)
      expect(
        await f.t.run((ctx) => ctx.db.query(table).collect()),
      ).toHaveLength(0);
  });
  it("recusa mudança de preço após a revisão sem criar dados parciais", async () => {
    const f = await fixture(),
      p = await f.preview();
    await f.t.run(async (ctx) => {
      const option = (await ctx.db.query("productOptions").collect()).find(
        (o) => o.documentKey === "CATALOG-ALVORADA:OPTION:BEB-002:600ML",
      )!;
      await ctx.db.patch(option._id, { price: 9 });
    });
    await expect(
      f.t.mutation(testApi.prepare, {
        ...scope,
        expectedFingerprint: p.fingerprint,
        confirm,
      }),
    ).rejects.toThrow("test_437_review_conflict");
    expect(
      await f.t.run((ctx) => ctx.db.query("presencialComandas").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("presencialTableSettings").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toHaveLength(1);
  });
  it.each(["occupied", "grouped"])(
    "recusa mesa %s sem mudar atendimentos existentes",
    async (kind) => {
      const f = await fixture();
      await f.t.run(async (ctx) => {
        if (kind === "occupied")
          await ctx.db.insert("presencialComandas", {
            unit: "matriz",
            tableKey: "salao:13",
            pedidoId: f.old,
            state: "aberta",
            currentRound: 1,
            version: 1,
          });
        else
          await ctx.db.insert("presencialTableSettings", {
            unit: "matriz",
            activeKeys: ["salao:12", "salao:14"],
            groups: [["salao:12", "salao:14"]],
            version: 1,
            updatedAt: Date.now(),
            updatedBy: f.owner,
          });
      });
      await expect(f.prepare()).rejects.toThrow(
        kind === "occupied"
          ? "test_437_table_occupied"
          : "test_437_table_grouped",
      );
      expect(
        await f.t.run((ctx) => ctx.db.query("pedidos").collect()),
      ).toHaveLength(1);
    },
  );
  it("preserva outras mesas, agrupamentos, catálogo e perfis", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.insert("presencialTableSettings", {
        unit: "matriz",
        activeKeys: ["salao:01", "salao:02"],
        groups: [["salao:01", "salao:02"]],
        version: 4,
        updatedAt: Date.now(),
        updatedBy: f.owner,
      }),
    );
    const products = await f.t.run((ctx) => ctx.db.query("products").collect()),
      operators = await f.t.run((ctx) => ctx.db.query("operators").collect());
    await f.prepare();
    expect(await f.t.run((ctx) => ctx.db.query("products").collect())).toEqual(
      products,
    );
    expect(await f.t.run((ctx) => ctx.db.query("operators").collect())).toEqual(
      operators,
    );
    const config = (
      await f.t.run((ctx) => ctx.db.query("presencialTableSettings").collect())
    )[0];
    expect(config.activeKeys).toEqual([
      "salao:01",
      "salao:02",
      "salao:12",
      "salao:13",
    ]);
    expect(config.groups).toEqual([["salao:01", "salao:02"]]);
    expect(config.version).toBe(5);
  });
  it("garçom normal consegue trocar e a repetição da preparação não desfaz seu teste", async () => {
    const f = await fixture(),
      prepared = await f.prepare(),
      day = prepared.created[0],
      credential = "d".repeat(64);
    const attendant = await f.t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: "007",
        name: "Garçom de teste",
        role: "atendente",
        active: true,
        units: ["matriz"],
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(credential),
        baseRole: "atendente",
        units: ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 600000,
      });
      return id;
    });
    const access = {
        credential,
        unit: "matriz" as const,
        mode: "atendimento" as const,
      },
      order = { kind: "presencial" as const, pedidoId: day.pedidoId };
    const tables = await f.t.query(api.venda.mesas.tables, {
      credential,
      unit: "matriz",
    });
    expect(tables.comandas).toHaveLength(2);
    const context = await f.t.query(api.operations.changes.exchangeContext, {
      ...access,
      order,
    });
    expect(context.eligible).toBe(true);
    expect(context.actorId).toBe(attendant);
    const replacement: BagInput = {
      itemKey: "human-fanta",
      productKey: "CATALOG-ALVORADA:PRODUCT:BEB-002",
      quantity: 1,
      optionKey: "CATALOG-ALVORADA:OPTION:BEB-002:600ML",
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "",
      expectedUnitCents: 800,
      pizza: null,
    };
    const selection = {
      ...access,
      order,
      itemKey: day.cocaItemId,
      replacement,
      quantity: 1,
    };
    const quote = await f.t.query(
      api.operations.changes.exchangePreview,
      selection,
    );
    expect(quote.totalCents).toBe(3200);
    await f.t.mutation(api.operations.changes.exchange, {
      ...selection,
      expectedFingerprint: quote.fingerprint,
      reason: "Troca solicitada pelo cliente",
      recipientId: attendant,
      deliver: true,
      operationId: "e".repeat(64),
    });
    const current = await f.t.run((ctx) => ctx.db.get(day.pedidoId));
    expect(current?.totalLiquido).toBe(32);
    const again = await f.prepare();
    expect(again.alreadyPrepared).toBe(true);
    expect(again.created).toEqual(prepared.created);
    expect(await f.t.run((ctx) => ctx.db.get(day.pedidoId))).toEqual(current);
    const events = await f.t.run((ctx) =>
      ctx.db.query("orderCorrectionTaskEvents").collect(),
    );
    expect(events).toHaveLength(1);
    expect(events[0].action).toBe("exchange_delivered");
    expect(events[0].fact.actor.name).toBe("Garçom de teste");
    expect(
      (await f.t.run((ctx) => ctx.db.get(prepared.created[1].pedidoId)))
        ?.totalLiquido,
    ).toBe(33);
  });
});
