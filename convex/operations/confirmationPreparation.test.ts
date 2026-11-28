import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { enqueueConference } from "./fulfillment";
import type { BagInput } from "../catalog/bagContracts";
const modules = {
  "./operations/cardPreparation.ts": () => import("./cardPreparation"),
  "./venda/pedidos.ts": () => import("../venda/pedidos"),
  "./encomendas/orders.ts": () => import("../encomendas/orders"),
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

type Kind = "balcao" | "mesa" | "delivery" | "encomenda" | "agendada";
async function unconfirmed(
  kind: Kind,
  status: "aberto" | "reaberto" = "aberto",
) {
  const f = await fixture();
  await f.t.run(async (ctx) => {
    await ctx.db.patch(f.ana.id, { role: "gerente" });
    for (const session of await ctx.db.query("operatorSessions").collect())
      if (session.operatorRef === f.ana.id)
        await ctx.db.patch(session._id, { baseRole: "gerente" });
    for (const item of await ctx.db.query("itensPedido").collect()) {
      if (item._id !== f.ids.burgerItem)
        await ctx.db.patch(item._id, {
          statusEntidade: "cancelado",
          statusProducao: "cancelado",
        });
      else
        await ctx.db.patch(item._id, {
          statusProducao: "aguardando",
          presencialSentAt: undefined,
          presencialSentBy: undefined,
          presencialWorkSector: undefined,
          presencialWorkStation: undefined,
          presencialWorkVersion: undefined,
        });
    }
    for (const round of await ctx.db.query("presencialRounds").collect())
      await ctx.db.patch(round._id, {
        registeredAt: undefined,
        registeredBy: undefined,
      });
    for (const row of await ctx.db.query("orderConferences").collect())
      await ctx.db.delete(row._id);
    await ctx.db.patch(f.ids.pedidoId, {
      status,
      totalBruto: 15,
      totalLiquido: 15,
      modalidadeAtendimento:
        kind === "mesa"
          ? "mesa"
          : kind === "delivery"
            ? "delivery"
            : "consumo_local",
      presencialComandaId: kind === "mesa" ? f.ids.comanda : undefined,
      ...(["encomenda", "agendada"].includes(kind)
        ? {
            encomenda: {
              dueAt: Date.now() + 3600000,
              version: 1,
              details: { flavors: "", measure: "", decoration: "", note: "" },
              ...(kind === "agendada"
                ? { confirmedAt: Date.now(), confirmedBy: f.ana.id }
                : {}),
            },
          }
        : {}),
    });
  });
  return f;
}
async function addItem(f: Awaited<ReturnType<typeof fixture>>) {
  const input = await f.input();
  input.additions = [
    {
      itemKey: "novo483",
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
  input.additionPrices = [{ key: "novo483", unitCents: 800 }];
  expect(await f.save(input)).toMatchObject({ state: "approved" });
}
async function facts(f: Awaited<ReturnType<typeof fixture>>) {
  return f.t.run(async (ctx) => ({
    order: await ctx.db.get(f.ids.pedidoId),
    items: (await ctx.db.query("itensPedido").collect()).filter(
      (i) => i.statusEntidade === "ativo",
    ),
    rounds: await ctx.db.query("presencialRounds").collect(),
    conferences: await ctx.db.query("orderConferences").collect(),
  }));
}
describe("DEC483 inclusão preserva confirmação e fatos", () => {
  it.each(["balcao", "mesa", "delivery", "encomenda", "agendada"] as const)(
    "%s espera confirmação explícita, sem enviar item antigo nem novo",
    async (kind) => {
      const f = await unconfirmed(kind);
      await addItem(f);
      const data = await facts(f);
      expect(data.order?.status).toBe("aberto");
      expect(data.items).toHaveLength(2);
      expect(
        data.items.every(
          (i) =>
            i.statusProducao === "aguardando" &&
            i.presencialSentAt === undefined,
        ),
      ).toBe(true);
      expect(data.conferences).toHaveLength(0);
      expect(data.order?.totalLiquido).toBe(23);
      expect(
        await f.t.query(api.operations.cardPreparation.action, {
          credential: f.ana.credential,
          unit: "matriz",
          order: f.order,
        }),
      ).toBeNull();
      if (kind === "mesa") {
        expect(data.rounds.every((r) => r.registeredAt === undefined)).toBe(
          true,
        );
        expect(new Set(data.items.map((i) => i.presencialRoundId)).size).toBe(
          1,
        );
      }
      if (kind === "encomenda" || kind === "agendada")
        expect(data.order?.encomenda?.startedAt).toBeUndefined();
    },
  );
  it("reaberto ainda não encaminhado continua aguardando confirmação", async () => {
    const f = await unconfirmed("balcao", "reaberto");
    await addItem(f);
    expect((await facts(f)).order?.status).toBe("reaberto");
  });
  it.each(["balcao", "mesa", "encomenda"] as const)(
    "%s encaminha ambos somente pela confirmação nativa",
    async (kind) => {
      const f = await unconfirmed(kind);
      await addItem(f);
      const scope = {
        credential: f.ana.credential,
        unit: "matriz",
        requestId: f.next(),
      };
      if (kind === "mesa") {
        const comanda = await f.t.run((ctx) => ctx.db.get(f.ids.comanda));
        await f.t.mutation(api.venda.mesas.registerRound, {
          ...scope,
          comandaId: f.ids.comanda,
          expectedVersion: comanda!.version,
        });
      } else if (kind === "encomenda") {
        await f.t.mutation(api.encomendas.orders.advance, {
          ...scope,
          pedidoId: f.ids.pedidoId,
          expectedVersion: 1,
          action: "confirm",
        });
        expect(
          (await facts(f)).items.every((i) => i.presencialSentAt === undefined),
        ).toBe(true);
        await f.t.mutation(api.encomendas.orders.advance, {
          ...scope,
          requestId: f.next(),
          pedidoId: f.ids.pedidoId,
          expectedVersion: 2,
          action: "start",
        });
      } else
        await f.t.mutation(api.venda.pedidos.confirmarPedido, {
          credential: f.ana.credential,
          unit: "matriz",
          pedidoId: f.ids.pedidoId,
        });
      const data = await facts(f);
      expect(data.order?.status).toBe("em_producao");
      expect(data.items.every((i) => i.presencialSentAt !== undefined)).toBe(
        true,
      );
    },
  );
  it("inclusão em pedido já encaminhado não reinicia nem modifica o item anterior", async () => {
    const f = await unconfirmed("balcao");
    await f.t.mutation(api.venda.pedidos.confirmarPedido, {
      credential: f.ana.credential,
      unit: "matriz",
      pedidoId: f.ids.pedidoId,
    });
    const before = (await facts(f)).items[0];
    await addItem(f);
    const data = await facts(f);
    expect(data.items.find((i) => i._id === before._id)).toEqual(before);
    expect(
      data.items.find((i) => i._id !== before._id)?.presencialSentAt,
    ).toBeDefined();
    expect(data.order?.status).toBe("em_producao");
  });
});
