/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated QA only, never connected to store records. */
import { createSession527 } from "./527-session";
import { makeFunctionReference } from "convex/server";
import { enqueuePresencialItems } from "@/convex/venda/presencialPreparation";
import { sessionDigest } from "@/convex/auth/sessionUtils";
export async function createSession531(origin: string) {
  const [section, scenario = "preparing"] = origin.split(":");
  const f = await createSession527(
    (["catalog", "dispatch"].includes(section) ? "delivery" : section) +
      ":before:none",
  );
  const call = (kind: "query" | "mutation", name: string, args: any) =>
    kind === "query"
      ? f.t.query(makeFunctionReference(name) as any, args)
      : f.t.mutation(makeFunctionReference(name) as any, args);
  const meta = await f.t.run(async (ctx: any) => {
    await ctx.db.patch(f.actor, { operatorId: "001", name: "Ruth" });
    const order = (await ctx.db.query("pedidos").collect()).find(
      (p: any) => p.numero === "000024",
    );
    await ctx.db.patch(order._id, {
      clienteNomeSnapshot: "Ana · Demonstração",
      operadorAberturaNomeSnapshot: "Ruth",
      enderecoEntrega:
        order.modalidadeAtendimento === "delivery"
          ? {
              logradouro: "Rua das Palmeiras",
              numero: "125",
              bairro: "Centro",
              cidade: "Alvorada do Oeste",
              uf: "RO",
              cep: "76930000",
              complemento: "Casa",
              referencia: "Portão azul",
            }
          : undefined,
    });
    for (const row of await ctx.db.query("orderConferences").collect())
      if (row.order.kind === "presencial" && row.order.pedidoId === order._id)
        await ctx.db.patch(row._id, {
          state: "pending",
          corrections: [],
          checkedKeys: [],
          owner: undefined,
          confirmation: undefined,
          released: undefined,
          service: undefined,
          impediment: undefined,
          version: row.version + 1,
        });
    for (const row of await ctx.db.query("orderCorrectionTasks").collect())
      if (row.orderKey.endsWith(order._id)) await ctx.db.delete(row._id);
    const people: any = {};
    for (const [code, name, station, role] of [
      ["002", "Jailson", "tradicionais", "producao"],
      ["003", "Operador 01", "artesanais", "producao"],
      ["004", "Operador 02", "pizzas", "producao"],
      ["005", "Padeiro 01", "padaria", "producao"],
      ["006", "Entregador 01", null, "delivery"],
    ]) {
      const id = await ctx.db.insert("operators", {
        operatorId: code,
        name,
        role,
        units: ["matriz"],
        active: true,
        pinHash: "fixture",
      });
      people[code] = id;
      if (station) {
        await ctx.db.insert("productionAssignments", {
          unit: "matriz",
          operatorRef: id,
          stations: [station],
          version: 1,
          updatedBy: f.actor,
          updatedAt: Date.now(),
        });
        await ctx.db.insert("orderPaperProducerDefaults", {
          unit: "matriz",
          station,
          operatorRef: id,
          updatedAt: Date.now(),
          decisionId: "DEC-CATALOGO-531",
        });
      }
      if (code === "006")
        await ctx.db.insert("operatorSessions", {
          operatorRef: id,
          credentialHash: await sessionDigest("6".repeat(64)),
          baseRole: role,
          units: ["matriz"],
          authVersion: 0,
          createdAt: Date.now(),
          expiresAt: Date.now() + 86400000,
        });
    }
    if (scenario !== "before") {
      const items = (
        await ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q: any) => q.eq("pedidoId", order._id))
          .collect()
      ).filter((i: any) => i.statusEntidade === "ativo");
      for (const item of items)
        await ctx.db.patch(item._id, {
          presencialSentAt: undefined,
          statusProducao: "aguardando",
          presencialCompletedAt: undefined,
          presencialCompletedBy: undefined,
        });
      await enqueuePresencialItems(
        ctx,
        await ctx.db.get(order._id),
        await ctx.db.get(f.actor),
        items.map((i: any) => i._id),
      );
    }
    return {
      order: { kind: "presencial", pedidoId: order._id },
      courier: people["006"],
    };
  });
  const scope = {
    credential: "4".repeat(64),
    unit: "matriz",
    order: meta.order,
  };
  let serial = 531000;
  async function act(input: any) {
    const data: any = await call(
      "query",
      "operations/paperPreparation:detail",
      scope,
    );
    return call("mutation", "operations/paperPreparation:change", {
      ...scope,
      ...input,
      expectedVersion: data.version,
      signature: data.signature,
      operationId: (++serial).toString(16).padStart(64, "0"),
    });
  }
  if (scenario === "ready") {
    const data: any = await call(
      "query",
      "operations/paperPreparation:detail",
      scope,
    );
    for (const item of data.items)
      if (item.sector === "cozinha")
        await act({ action: "check", key: item.key, checked: true });
    if (
      data.destination === "delivery" &&
      data.items.some((i: any) => i.sector === "atendimento")
    )
      await act({ action: "delegate", checked: true });
    else
      for (const item of data.items)
        if (item.sector === "atendimento")
          await act({ action: "check", key: item.key, checked: true });
    await act({ action: "send" });
    if (data.destination === "delivery")
      await call("mutation", "operations/dispatch:change", {
        ...scope,
        mode: "atendimento",
        action: "assign",
        courierId: meta.courier,
        expectedVersion: 0,
        operationId: (++serial).toString(16).padStart(64, "0"),
      });
  }
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (name === "__meta")
        return {
          ...(args.role === "courier"
            ? {
                credential: "6".repeat(64),
                name: "Entregador 01",
                role: "delivery",
              }
            : { credential: "4".repeat(64), name: "Ruth", role: "gerente" }),
          order: meta.order,
        };
      return call(kind, name, args);
    },
  };
}
