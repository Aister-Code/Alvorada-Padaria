/* eslint-disable @typescript-eslint/no-explicit-any -- Real functions in memory, never connected to store data. */
import { createSession481 } from "./481-session";
import { api } from "/convex/_generated/api";
import { makeFunctionReference } from "convex/server";
import { enqueuePresencialItems } from "/convex/venda/presencialPreparation";
import { dispatchKey } from "/convex/operations/dispatchContracts";
import { confirmFixtureOrder } from "/convex/operations/testConferenceFlow";

export async function createSession483(scenario = "balcao:before") {
  const [section, stage] = scenario.split(":");
  const fixture = await createSession481("overview");
  const orderId = await fixture.t.run(async (ctx) => {
    const order = (await ctx.db.query("pedidos").collect()).find(
      (row) => row.numero === "000024",
    )!;
    const actor = (await ctx.db.get(fixture.actor))!;
    if (section === "mesa") {
      const comanda = await ctx.db.insert("presencialComandas", {
        unit: "matriz",
        tableKey: "salao:07",
        pedidoId: order._id,
        state: "aberta",
        currentRound: 1,
        version: 1,
      });
      const round = await ctx.db.insert("presencialRounds", {
        unit: "matriz",
        comandaId: comanda,
        number: 1,
      });
      await ctx.db.patch(order._id, {
        modalidadeAtendimento: "mesa",
        canalOrigem: "garcom",
        mesaNumeroSnapshot: 7,
        mesaAreaSnapshot: "salao",
        presencialComandaId: comanda,
      });
      for (const item of await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
        .collect())
        await ctx.db.patch(item._id, { presencialRoundId: round });
    }
    if (section === "delivery")
      await ctx.db.patch(order._id, {
        modalidadeAtendimento: "delivery",
        enderecoEntrega: {
          cep: "TESTE",
          cidade: "Teste",
          uf: "RO",
          logradouro: "Rua de teste",
          numero: "24",
          bairro: "Centro",
          complemento: "",
          referencia: "",
        },
      });
    if (section === "encomenda")
      await ctx.db.patch(order._id, {
        encomenda: {
          dueAt: Date.now() + 3600000,
          version: 1,
          details: {
            flavors: "Tradicional / Moda Alvorada",
            measure: "1 pizza grande",
            decoration: "",
            note: "Assada ao ponto",
          },
          ...(stage === "preparing"
            ? {
                confirmedAt: Date.now(),
                confirmedBy: actor._id,
                startedAt: Date.now(),
                startedBy: actor._id,
              }
            : {}),
        },
      });
    if (["preparing", "ready"].includes(stage)) {
      const current = (await ctx.db.get(order._id))!;
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
        .collect();
      await enqueuePresencialItems(
        ctx,
        current,
        actor,
        items.filter((i) => i.statusEntidade === "ativo").map((i) => i._id),
      );
    }
    return order._id;
  });
  // This is the actual save operation that previously anticipated preparation.
  const order = { kind: "presencial" as const, pedidoId: orderId };
  const scope = { ...fixture.scope, mode: "atendimento" as const };
  const before = await fixture.t.query(api.operations.changes.detail, {
    ...scope,
    order,
  });
  const input = {
    lines: before.items.map((i) => ({
      key: i.key,
      quantity: i.quantity,
      unitCents: i.unitCents,
      note: i.note,
    })),
    additions: [
      {
        itemKey: "new483",
        productKey: fixture.product.documentKey ?? fixture.product._id,
        quantity: 1,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        pizza: null,
        note: "",
        expectedUnitCents: 900,
      },
    ],
    additionPrices: [{ key: "new483", unitCents: 900 }],
  };
  await fixture.t.mutation(api.operations.changes.save, {
    ...scope,
    order,
    input,
    expectedFingerprint: before.fingerprint,
    reason: "",
    operationId: "a".repeat(64),
  });
  if (stage === "ready") {
    const action = await fixture.t.query(
      api.operations.cardPreparation.action,
      { ...fixture.scope, order },
    );
    if (!action || action.action !== "complete" || action.partial)
      throw Error("Preparo completo de teste indisponível");
    await fixture.t.mutation(api.operations.cardPreparation.advance, {
      ...fixture.scope,
      order,
      fingerprint: action.fingerprint,
      requestId: "b".repeat(64),
    });
    const conference = await confirmFixtureOrder(fixture.t, {
      ...fixture.scope,
      order,
    });
    await fixture.t.mutation(api.operations.fulfillment.change, {
      ...fixture.scope,
      order,
      action: "release",
      expectedVersion: conference.version,
      expectedFingerprint: conference.reviewFingerprint,
      operationId: "c".repeat(64),
    });
    await fixture.t.run(async (ctx) => {
      const actor = (await ctx.db.get(fixture.actor))!;
      const courier = await ctx.db.insert("operators", {
        operatorId: "QA483-DELIVERY",
        name: "Entregador de teste",
        role: "delivery",
        units: ["matriz"],
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("orderDispatches", {
        unit: "matriz",
        order,
        orderKey: dispatchKey(order),
        state: "assigned",
        version: 1,
        assignedTo: courier,
        assignedName: "Entregador de teste",
        assigned: {
          at: Date.now(),
          actor: { operatorId: actor._id, name: actor.name, role: actor.role },
        },
      });
    });
  }
  return {
    ...fixture,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        kind === "mutation" &&
        ![
          "operations/queueNotices:markViewed",
          "operations/changes:save",
          "venda/cart:confirm",
          "venda/cart:saveReviewEdits",
          "venda/mesas:registerRound",
          "encomendas/orders:advance",
          "operations/preparationReturns:apply",
          "operations/cardPreparation:advance",
        ].includes(name)
      )
        throw Error("Escrita bloqueada fora do cenário isolado");
      const ref = makeFunctionReference(name);
      return kind === "query"
        ? fixture.t.query(ref as any, args)
        : fixture.t.mutation(ref as any, args);
    },
  };
}
