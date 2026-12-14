/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated Convex fixture, never store data. */
import { createSession531 } from "./531-session";
import { makeFunctionReference } from "convex/server";
import { sessionDigest } from "@/convex/auth/sessionUtils";
import { enqueuePresencialItems } from "@/convex/venda/presencialPreparation";

export async function createSession535() {
  const f = await createSession531("balcao:before");
  const metadata = await f.t.run(async (ctx: any) => {
    const actor = await ctx.db.get(f.actor);
    const base = (await ctx.db.query("pedidos").collect()).find(
      (row: any) => row.numero === "000024",
    );
    const items = (await ctx.db.query("itensPedido").collect()).filter(
      (row: any) => row.pedidoId === base._id && row.statusEntidade === "ativo",
    );
    const now = Date.now();
    const context = await ctx.db.insert("catalogCustomerContexts", {
      credentialHash: await sessionDigest("9".repeat(64)),
      unit: "matriz",
      version: 1,
      contact: { name: "Ana · Demonstração", phone: "69999999999" },
      addresses: [],
      selectedAddressId: null,
      ruralCustomer: false,
      createdAt: now,
      updatedAt: now,
    });
    const client = await ctx.db.insert("clientRegistrations", {
      unit: "matriz",
      code: 535,
      kind: "catalog",
      name: "Ana · Demonstração",
      phone: "69999999999",
      addresses: [],
      cpfAuthorized: false,
      ruralCustomer: false,
      catalogContextId: context,
      version: 1,
      searchText: "ana demonstracao 69999999999",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(context, { registrationId: client });
    await ctx.db.patch(base._id, { clientRegistrationId: client });
    const ids = [base._id];
    for (const [index, mode] of [
      "delivery",
      "delivery",
      "mesa",
      "encomenda",
    ].entries()) {
      const { _id, _creationTime, ...copy } = base;
      void _id;
      void _creationTime;
      const id = await ctx.db.insert("pedidos", {
        ...copy,
        numero: `0000${25 + index}`,
        clientRegistrationId: client,
        clienteNomeSnapshot: "Ana · Demonstração",
        operadorAberturaNomeSnapshot: "Ruth",
        modalidadeAtendimento: mode === "encomenda" ? "retirada" : mode,
        canalOrigem: mode === "mesa" ? "garcom" : "balcao",
        presencialComandaId: undefined,
        enderecoEntrega:
          mode === "delivery"
            ? {
                logradouro: "Rua das Palmeiras",
                numero: "125",
                bairro: "Centro",
                cidade: "Alvorada do Oeste",
                uf: "RO",
                cep: "76930000",
              }
            : undefined,
        encomenda:
          mode === "encomenda"
            ? {
                dueAt: now + 86400000,
                version: 1,
                details: {
                  flavors: "",
                  measure: "",
                  decoration: "",
                  note: "Demonstração isolada",
                },
              }
            : undefined,
      });
      const itemIds = [];
      for (const item of items) {
        const { _id, _creationTime, ...copy } = item;
        void _id;
        void _creationTime;
        itemIds.push(
          await ctx.db.insert("itensPedido", {
            ...copy,
            pedidoId: id,
            presencialRoundId: undefined,
          }),
        );
      }
      if (mode === "mesa") {
        const account = await ctx.db.insert("presencialComandas", {
          unit: "matriz",
          tableKey: "salao:7",
          pedidoId: id,
          state: "aberta",
          currentRound: 1,
          version: 1,
        });
        const round = await ctx.db.insert("presencialRounds", {
          unit: "matriz",
          comandaId: account,
          number: 1,
        });
        await ctx.db.patch(id, {
          presencialComandaId: account,
          mesaNumeroSnapshot: 7,
          mesaAreaSnapshot: "salao",
        });
        for (const itemId of itemIds)
          await ctx.db.patch(itemId, { presencialRoundId: round });
      }
      if (index === 1)
        await enqueuePresencialItems(ctx, await ctx.db.get(id), actor, itemIds);
      ids.push(id);
    }
    return { ids };
  });
  // Native chat requires the explicit private registry link for an Encomenda.
  for (const [index, id] of metadata.ids.slice(-1).entries()) {
    await f.t.mutation(makeFunctionReference("chat/native:send") as any, {
      scope: { audience: "customer", credential: "9".repeat(64) },
      target: {
        kind: "order",
        order: { kind: "presencial", pedidoId: id },
      },
      text: "Pode confirmar meu pedido?",
      operationId: (53500 + index).toString(16).padStart(64, "0"),
    });
  }
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (name === "__meta")
        return { credential: "4".repeat(64), name: "Ruth", role: "gerente" };
      const ref = makeFunctionReference(name);
      return kind === "query"
        ? f.t.query(ref as any, args)
        : f.t.mutation(ref as any, args);
    },
  };
}
