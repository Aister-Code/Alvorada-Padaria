/* eslint-disable @typescript-eslint/no-explicit-any -- Fictitious shared demonstration, never store data. */
import { createSession527 } from "./527-session";
import { makeFunctionReference } from "convex/server";
import { sessionDigest } from "@/convex/auth/sessionUtils";
import { dispatchKey } from "@/convex/operations/dispatchContracts";
export async function createSession528() {
  const f = await createSession527("delivery:ready:none");
  const metadata = await f.t.run(async (ctx: any) => {
    const row = (await ctx.db.query("pedidos").collect()).find(
      (r: any) => r.numero === "000024",
    );
    const order = { kind: "presencial", pedidoId: row._id };
    const items = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q: any) => q.eq("pedidoId", row._id))
        .collect()
    ).filter((r: any) => r.statusEntidade === "ativo");
    const current = items.reduce((sum: number, r: any) => sum + r.subtotal, 0);
    await ctx.db.patch(items.at(-1)._id, {
      subtotal: items.at(-1).subtotal + 120 - current,
    });
    await ctx.db.patch(row._id, {
      totalBruto: 120,
      totalLiquido: 120,
      status: "pronto",
      clienteNomeSnapshot: "Ana · Demonstração",
    });
    const manager = await ctx.db.get(f.actor);
    async function person(
      code: string,
      name: string,
      role: string,
      credential: string,
    ) {
      const id = await ctx.db.insert("operators", {
        operatorId: code,
        name,
        role,
        units: ["matriz"],
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(credential),
        baseRole: role,
        units: ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 86400000,
      });
      return { id, name, role, credential };
    }
    const cashier = await person(
      "007",
      "Marina · Demonstração",
      "caixa",
      "5".repeat(64),
    );
    const courier = await person(
      "008",
      "João · Demonstração",
      "delivery",
      "6".repeat(64),
    );
    const record = await ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_order", (q: any) =>
        q.eq("unit", "matriz").eq("orderKey", dispatchKey(order as any)),
      )
      .unique();
    const fact = {
      actor: { operatorId: cashier.id, name: cashier.name, role: cashier.role },
      at: Date.now() - 60000,
    };
    await ctx.db.patch(record._id, {
      paymentPreference: {
        method: "pix",
        portions: [
          { method: "pix", amountCents: 5000 },
          { method: "cash", amountCents: 7000 },
        ],
        cashChange: "change",
        cashTenderCents: 10000,
      },
      receipt: {
        method: "pix",
        amountCents: 5000,
        tenderCents: null,
        changeCents: null,
        terminal: null,
        reference: null,
        fact,
      },
      fund: undefined,
      additionalFunds: undefined,
      fundReceived: undefined,
    });
    return {
      order,
      cashier,
      courier,
      conference: {
        name: manager.name,
        role: manager.role,
        credential: "4".repeat(64),
      },
    };
  });
  const call = (kind: "query" | "mutation", name: string, args: any) =>
    kind === "query"
      ? f.t.query(makeFunctionReference(name) as any, args)
      : f.t.mutation(makeFunctionReference(name) as any, args);
  const access = {
    credential: "4".repeat(64),
    unit: "matriz",
    order: metadata.order,
  };
  const review: any = await call(
    "query",
    "operations/fulfillment:detail",
    access,
  );
  if (!review.confirmed)
    await call("mutation", "operations/fulfillment:change", {
      ...access,
      action: "confirm",
      expectedVersion: review.version,
      expectedFingerprint: review.reviewFingerprint,
      operationId: "7".repeat(64),
    });
  const dispatch: any = await call("query", "operations/dispatch:detail", {
    ...access,
    mode: "atendimento",
  });
  await call("mutation", "operations/dispatch:change", {
    ...access,
    mode: "atendimento",
    action: "assign",
    courierId: metadata.courier.id,
    expectedVersion: dispatch.dispatch?.version ?? 0,
    operationId: "8".repeat(64),
  });
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (name === "__meta")
        return {
          ...(metadata[args.role as keyof typeof metadata] ??
            metadata.conference),
          order: metadata.order,
        };
      return call(kind, name, args);
    },
  };
}
