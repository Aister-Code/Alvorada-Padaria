import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { enqueueConference } from "./fulfillment";
import {
  isCounterOrTable,
  serviceChangeSummary,
} from "./operationalOrderPolicy";
import type { BagInput } from "../catalog/bagContracts";
const modules = {
  "./_generated/server.js": () => import("../_generated/server"),
  "./operations/changes.ts": () => import("./changes"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/finance.ts": () => import("./finance"),
  "./venda/mesas.ts": () => import("../venda/mesas"),
  "./venda/presencial.ts": () => import("../venda/presencial"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  let n = 44400;
  const person = async (
    name: string,
    role: string,
    stations: ("separacao" | "tradicionais")[],
  ) => {
    const credential = nonce(++n),
      credentialHash = await sessionDigest(credential);
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: name,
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
      await ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: id,
        stations,
        version: 1,
        updatedBy: id,
        updatedAt: Date.now(),
      });
      return { id };
    });
    return {
      ...id,
      credential,
      unit: "matriz" as const,
      mode: "atendimento" as const,
    };
  };
  const ana = await person("Ana", "atendente", ["separacao"]),
    bruno = await person("Bruno", "producao", ["tradicionais"]),
    caixa = await person("Caixa", "caixa", ["separacao"]);
  const ids = await t.run(async (ctx) => {
    const food = await ctx.db.insert("categories", {
        name: "Lanches",
        slug: "lanches",
        icon: "",
        order: 1,
        active: true,
      }),
      drinks = await ctx.db.insert("categories", {
        name: "Bebidas",
        slug: "bebidas",
        icon: "",
        order: 2,
        active: true,
      });
    const product = async (name: string, price: number, kitchen = false) =>
      ctx.db.insert("products", {
        categoryId: kitchen ? food : drinks,
        name,
        price,
        active: true,
        featured: false,
        origin: kitchen ? "produzido" : "revendido",
        productionSector: kitchen ? "cozinha" : "atendimento",
        ...(kitchen ? { subcategory: "Tradicionais" } : {}),
      });
    const burger = await product("X-salada", 15, true),
      coca = await product("Coca-Cola 600 ml", 9),
      fanta = await product("Fanta 600 ml", 8),
      milk = await product("Leite de caixinha", 4);
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "444001",
      canalOrigem: "balcao",
      modalidadeAtendimento: "mesa",
      status: "em_producao",
      statusEntidade: "ativo",
      operadorAberturaId: ana.id,
      operadorAberturaNomeSnapshot: "Ana",
      mesaNumeroSnapshot: 12,
      mesaAreaSnapshot: "salao",
      clienteNomeSnapshot: "Teste 444",
      totalBruto: 28,
      totalLiquido: 28,
      dataAbertura: new Date().toISOString(),
    });
    const comanda = await ctx.db.insert("presencialComandas", {
      unit: "matriz",
      tableKey: "salao:12",
      pedidoId,
      state: "aberta",
      currentRound: 1,
      version: 1,
    });
    await ctx.db.patch(pedidoId, { presencialComandaId: comanda });
    const round = await ctx.db.insert("presencialRounds", {
      unit: "matriz",
      comandaId: comanda,
      number: 1,
      registeredAt: Date.now(),
      registeredBy: ana.id,
    });
    const item = async (
      produtoId: typeof burger,
      name: string,
      price: number,
      kitchen = false,
    ) =>
      ctx.db.insert("itensPedido", {
        unit: "matriz",
        pedidoId,
        produtoId,
        nomeProdutoSnapshot: name,
        precoProdutoSnapshot: price,
        categoriaProdutoSnapshot: kitchen ? "Lanches" : "Bebidas",
        quantidade: 1,
        subtotal: price,
        statusEntidade: "ativo",
        statusProducao: kitchen ? "em_producao" : "pronto",
        dataAdicionado: new Date().toISOString(),
        presencialRoundId: round,
        presencialWorkSector: kitchen ? "cozinha" : "atendimento",
        presencialWorkStation: kitchen ? "tradicionais" : "separacao",
        presencialWorkVersion: 1,
        presencialSentAt: Date.now(),
        presencialSentBy: ana.id,
        ...(!kitchen
          ? { presencialCompletedAt: Date.now(), presencialCompletedBy: ana.id }
          : {}),
      });
    const burgerItem = await item(burger, "X-salada", 15, true),
      cocaItem = await item(coca, "Coca-Cola 600 ml", 9),
      milkItem = await item(milk, "Leite de caixinha", 4);
    await enqueueConference(
      ctx,
      "matriz",
      { kind: "presencial", pedidoId },
      (await ctx.db.get(ana.id))!,
    );
    return { pedidoId, comanda, burgerItem, cocaItem, milkItem, fanta };
  });
  const order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
  const details = () =>
    t.query(api.operations.changes.detail, {
      credential: ana.credential,
      unit: ana.unit,
      mode: ana.mode,
      order,
    });
  const input = async () => ({
    lines: (await details()).items.map((item) => ({
      key: item.key,
      quantity: item.quantity,
      unitCents: item.unitCents,
      note: item.note,
    })),
    additions: [] as BagInput[],
    additionPrices: [] as { key: string; unitCents: number }[],
  });
  const save = async (value: Awaited<ReturnType<typeof input>>) =>
    t.mutation(api.operations.changes.save, {
      credential: ana.credential,
      unit: ana.unit,
      mode: ana.mode,
      order,
      input: value,
      expectedFingerprint: (await details()).fingerprint,
      reason: "",
      operationId: nonce(++n),
    });
  const delivery = () =>
    t.query(api.operations.fulfillment.serviceDeliveryContext, {
      credential: ana.credential,
      unit: ana.unit,
      order,
    });
  const deliver = async () => {
    const data = (await delivery())!;
    const args = {
      credential: ana.credential,
      unit: ana.unit,
      order,
      keys: data.items.map((i) => i.key),
      expectedFingerprint: data.fingerprint,
      operationId: nonce(++n),
    };
    return {
      saved: await t.mutation(
        api.operations.fulfillment.deliverServiceItems,
        args,
      ),
      args,
    };
  };
  return {
    t,
    ana,
    bruno,
    caixa,
    ids,
    order,
    details,
    input,
    save,
    delivery,
    deliver,
    next: () => nonce(++n),
  };
}

describe("DEC444 atendimento direto e financeiro preservado", () => {
  it("retira alface, troca a bebida, acrescenta leite e entrega por item sem gerente", async () => {
    const f = await fixture();
    const untouched = await f.t.run((ctx) => ctx.db.get(f.ids.cocaItem));
    const first = await f.input();
    first.lines = first.lines.map((i) =>
      i.key === f.ids.burgerItem ? { ...i, note: "Sem alface" } : i,
    );
    expect(await f.save(first)).toMatchObject({ state: "approved" });
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.burgerItem)))?.statusEntidade,
    ).toBe("ativo");
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.burgerItem)))?.observacaoItem,
    ).toBe("Sem alface");
    expect(await f.t.run((ctx) => ctx.db.get(f.ids.cocaItem))).toEqual(
      untouched,
    );
    const before = (await f.details()).totalCents;
    expect(before).toBe(2800);
    const next = await f.input();
    next.lines = next.lines.map((i) => ({
      ...i,
      quantity:
        i.key === f.ids.cocaItem
          ? 0
          : i.key === f.ids.milkItem
            ? 2
            : i.quantity,
    }));
    next.additions = [
      {
        itemKey: "fanta444",
        productKey: f.ids.fanta,
        quantity: 1,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        pizza: null,
        note: "",
        expectedUnitCents: 800,
      },
    ];
    next.additionPrices = [{ key: "fanta444", unitCents: 800 }];
    expect(await f.save(next)).toMatchObject({ state: "approved" });
    expect((await f.details()).totalCents).toBe(3100);
    const ready = (await f.delivery())!;
    expect(ready.items.some((i) => i.name === "X-salada")).toBe(false);
    expect(
      ready.items
        .filter((i) => i.name === "Leite de caixinha")
        .reduce((sum, i) => sum + i.quantity, 0),
    ).toBe(2);
    const delivered = await f.deliver();
    expect(
      await f.t.mutation(
        api.operations.fulfillment.deliverServiceItems,
        delivered.args,
      ),
    ).toEqual(delivered.saved);
    expect((await f.delivery())?.items).toEqual([]);
    expect((await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId)))?.status).toBe(
      "em_producao",
    );
    const burger = (
      await f.t.run((ctx) => ctx.db.query("itensPedido").collect())
    ).find(
      (i) =>
        i.statusEntidade === "ativo" && i.nomeProdutoSnapshot === "X-salada",
    )!;
    expect(burger.observacaoItem).toBe("Sem alface");
    await f.t.mutation(api.venda.presencialPreparation.complete, {
      credential: f.bruno.credential,
      unit: "matriz",
      sector: "cozinha",
      itemId: burger._id,
      expectedVersion: burger.presencialWorkVersion!,
      requestId: f.next(),
    });
    expect((await f.delivery())!.items.map((i) => i.name)).toEqual([
      "X-salada",
    ]);
    await f.deliver();
    expect(await f.delivery()).toBeNull();
    const order = await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId));
    expect(order?.status).toBe("entregue");
    expect(order?.totalLiquido).toBe(31);
    const changes = await f.t.run((ctx) =>
      ctx.db.query("orderChanges").collect(),
    );
    expect(
      changes.every(
        (c) =>
          c.state === "approved" &&
          c.requested.actor.name === "Ana" &&
          c.decided?.actor.name === "Ana",
      ),
    ).toBe(true);
    const events = await f.t.query(api.venda.presencial.events, {
      credential: f.ana.credential,
      unit: "matriz",
      pedidoId: f.ids.pedidoId,
      paginationOpts: { numItems: 30, cursor: null },
    });
    expect(
      events.page.filter((e) => e.tipo === "pedido_alterado"),
    ).toHaveLength(2);
    expect(events.page.filter((e) => e.tipo === "itens_servidos")).toHaveLength(
      2,
    );
    expect(
      events.page.find((e) => e.resumo?.includes("Sem alface"))?.tela,
    ).toBe("Mesas · Pedido");
    expect(events.page.some((e) => e.tipo.includes("autorizad"))).toBe(false);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
    ).toHaveLength(0);
    // The normal cashier and exit workflow remains real and authorized by role.
    const comanda = await f.t.query(api.venda.mesas.detail, {
      credential: f.ana.credential,
      unit: "matriz",
      comandaId: f.ids.comanda,
    });
    await f.t.mutation(api.venda.mesas.changeState, {
      credential: f.ana.credential,
      unit: "matriz",
      comandaId: f.ids.comanda,
      state: "fechamento",
      expectedVersion: comanda.version,
      requestId: f.next(),
    });
    const financeScope = {
      credential: f.caixa.credential,
      unit: "matriz",
      mode: "caixa" as const,
      order: f.order,
    };
    let finance = await f.t.query(api.operations.finance.detail, financeScope);
    await f.t.mutation(api.operations.finance.change, {
      ...financeScope,
      action: "receive",
      expectedVersion: finance.record?.version ?? 0,
      payment: { method: "cash", tenderCents: 3100, changeCents: 0 },
      operationId: f.next(),
    });
    finance = await f.t.query(api.operations.finance.detail, financeScope);
    await f.t.mutation(api.operations.finance.change, {
      ...financeScope,
      action: "check",
      expectedVersion: finance.record!.version,
      cashCents: 3100,
      operationId: f.next(),
    });
    finance = await f.t.query(api.operations.finance.detail, financeScope);
    expect(finance.record?.saleId).toBeTruthy();
    await f.t.mutation(api.operations.finance.change, {
      credential: f.ana.credential,
      unit: "matriz",
      mode: "atendimento",
      order: f.order,
      action: "release_table",
      expectedVersion: finance.record!.version,
      expectedComandaVersion: finance.comanda!.version,
      operationId: f.next(),
    });
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.comanda)))?.released?.actor.name,
    ).toBe("Ana");
  });
  it("preço manual continua pendente e não altera a conta", async () => {
    const f = await fixture(),
      input = await f.input();
    input.lines[0].unitCents = 1;
    expect(await f.save(input)).toMatchObject({ state: "pending" });
    expect((await f.details()).totalCents).toBe(2800);
  });
  it("uma atualização concorrente invalida a entrega sem registrar sucesso", async () => {
    const f = await fixture(),
      data = (await f.delivery())!;
    const input = await f.input();
    input.lines[2].quantity = 2;
    await f.save(input);
    await expect(
      f.t.mutation(api.operations.fulfillment.deliverServiceItems, {
        credential: f.ana.credential,
        unit: "matriz",
        order: f.order,
        keys: data.items.map((i) => i.key),
        expectedFingerprint: data.fingerprint,
        operationId: f.next(),
      }),
    ).rejects.toThrow("conference_conflict");
    expect(
      (await f.t.run((ctx) => ctx.db.query("eventosPedido").collect())).filter(
        (e) => e.tipo === "itens_servidos",
      ),
    ).toHaveLength(0);
  });
  it("pagamento registrado bloqueia edição operacional direta e entrega nova", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.insert("orderFinancialRecords", {
        unit: "matriz",
        order: f.order,
        orderKey: `pdv:${f.ids.pedidoId}`,
        version: 1,
        state: "pending",
        updatedAt: Date.now(),
        receipt: {
          method: "cash",
          amountCents: 2800,
          tenderCents: 2800,
          changeCents: 0,
          terminal: null,
          reference: null,
          fact: {
            actor: { operatorId: f.caixa.id, name: "Caixa", role: "caixa" },
            at: Date.now(),
          },
        },
      }),
    );
    expect((await f.details()).automaticPrices).toBe(false);
    expect(await f.delivery()).toBeNull();
    const input = await f.input();
    input.lines[2].quantity = 2;
    expect(await f.save(input)).toMatchObject({ state: "pending" });
    expect((await f.details()).totalCents).toBe(2800);
  });
  it("a classificação local não se estende ao Delivery", () => {
    expect(
      isCounterOrTable({
        canalOrigem: "balcao",
        modalidadeAtendimento: "mesa",
      }),
    ).toBe(true);
    expect(
      isCounterOrTable({
        canalOrigem: "balcao",
        modalidadeAtendimento: "delivery",
      }),
    ).toBe(false);
  });
  it("resume quantidades sem inventar autorização", () => {
    const item = {
      key: "milk",
      productId: "p" as never,
      name: "Leite",
      quantity: 1,
      unitCents: 400,
      note: "",
    };
    expect(serviceChangeSummary([item], [{ ...item, quantity: 2 }])).toBe(
      "Leite: 01 un. → 02 un.",
    );
  });
});
