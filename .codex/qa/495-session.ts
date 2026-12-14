/* eslint-disable @typescript-eslint/no-explicit-any -- Real functions in an isolated in-memory demonstration. */
import { createSession472 } from "./472-session";
import { api } from "/convex/_generated/api";
import { makeFunctionReference } from "convex/server";
import { sessionDigest } from "/convex/auth/sessionUtils";
import { enqueuePresencialItems } from "/convex/venda/presencialPreparation";

export async function createSession495(scenario = "balcao:before") {
  const f = await createSession472();
  const [section, stage] = scenario.split(":");
  const id = await f.t.run(async (ctx) => {
    const order = (await ctx.db.query("pedidos").collect()).find(
      (row) => row.numero === "000024",
    )!;
    const actor = (await ctx.db.get(f.actor))!;
    await ctx.db.patch(order._id, {
      clienteNomeSnapshot: "Aister",
      clienteTelefoneSnapshot: "69992720689",
    });
    if (section === "mesa") {
      const account = await ctx.db.insert("presencialComandas", {
        unit: "matriz",
        tableKey: "salao:07",
        pedidoId: order._id,
        state: "aberta",
        currentRound: 1,
        version: 1,
      });
      const round = await ctx.db.insert("presencialRounds", {
        unit: "matriz",
        comandaId: account,
        number: 1,
      });
      await ctx.db.patch(order._id, {
        modalidadeAtendimento: "mesa",
        canalOrigem: "garcom",
        mesaNumeroSnapshot: 7,
        mesaAreaSnapshot: "salao",
        presencialComandaId: account,
      });
      for (const item of await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
        .collect())
        await ctx.db.patch(item._id, { presencialRoundId: round });
    }
    if (section === "encomenda") {
      // Only this explicit registry/context relation permits native chat; a phone never supplies access.
      const context = await ctx.db.insert("catalogCustomerContexts", {
        credentialHash: await sessionDigest("f".repeat(64)),
        unit: "matriz",
        version: 1,
        contact: { name: "Aister", phone: "69992720689" },
        addresses: [],
        selectedAddressId: null,
        ruralCustomer: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      const client = await ctx.db.insert("clientRegistrations", {
        unit: "matriz",
        code: 495,
        kind: "catalog",
        name: "Aister",
        phone: "69992720689",
        addresses: [],
        cpfAuthorized: false,
        ruralCustomer: false,
        catalogContextId: context,
        version: 1,
        searchText: "aister 69992720689",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.patch(context, { registrationId: client });
      await ctx.db.patch(order._id, {
        clientRegistrationId: client,
        encomenda: {
          dueAt: Date.now() + 3600000,
          version: 1,
          details: {
            flavors: "Tradicional / Moda Alvorada",
            measure: "1 pizza grande",
            decoration: "",
            note: "Assada ao ponto",
          },
          confirmedAt: Date.now(),
          confirmedBy: actor._id,
          startedAt: Date.now(),
          startedBy: actor._id,
        },
      });
    }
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
    return order._id;
  });
  const order = { kind: "presencial" as const, pedidoId: id };
  let action = await f.t.query(api.operations.cardPreparation.action, {
    ...f.scope,
    order,
  });
  if (action?.action === "start") {
    await f.t.mutation(api.operations.cardPreparation.advance, {
      ...f.scope,
      order,
      fingerprint: action.fingerprint,
      requestId: "a".repeat(64),
    });
    action = await f.t.query(api.operations.cardPreparation.action, {
      ...f.scope,
      order,
    });
  }
  if (action?.action !== "complete")
    throw Error("Ação real de preparo indisponível na demonstração");
  if (stage === "ready")
    await f.t.mutation(api.operations.cardPreparation.advance, {
      ...f.scope,
      order,
      fingerprint: action.fingerprint,
      requestId: "b".repeat(64),
    });
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        kind === "mutation" &&
        ![
          "operations/queueNotices:markViewed",
          "operations/cardPreparation:advance",
          "operations/fulfillment:change",
          "chat/native:markRead",
        ].includes(name)
      )
        throw Error("Escrita bloqueada na demonstração isolada");
      const ref = makeFunctionReference(name);
      return kind === "query"
        ? f.t.query(ref as any, args)
        : f.t.mutation(ref as any, args);
    },
  };
}
