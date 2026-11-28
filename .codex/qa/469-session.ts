/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated Convex test transport, never connected to the running store. */
import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import schema from "/convex/schema";
import { api } from "/convex/_generated/api";
import { sessionDigest } from "/convex/auth/sessionUtils";
const imports = import.meta.glob(["/convex/**/*.{ts,js}", "!/convex/**/*.test.ts"]);
const modules = Object.fromEntries(Object.entries(imports).map(([key, load]) => ["." + key.slice("/convex".length), load]));

export async function createSession469(role = "gerente") {
  const t = convexTest(schema, modules);
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, { target: "DEV", confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV" });
  const credential = "4".repeat(64);
  const data = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", { operatorId: "QA469", name: "Equipe de teste", role, units: ["matriz"], active: true, pinHash: "fixture" });
    await ctx.db.insert("operatorSessions", { operatorRef: actor, credentialHash: await sessionDigest(credential), baseRole: role, units: ["matriz"], authVersion: 0, createdAt: Date.now(), expiresAt: Date.now() + 86400000 });
    const product = (await ctx.db.query("products").collect()).find(p => p.name === "Misto Quente")!;
    let draftId: any;
    for (const [index, quantity] of [0, 1, 1, 2].entries()) {
      const pedidoId = await ctx.db.insert("pedidos", { numero: String(25-index).padStart(6, "0"), unit: "matriz", canalOrigem: "balcao", modalidadeAtendimento: "consumo_local", status: "aberto", statusEntidade: "ativo", operadorAberturaId: actor, operadorAberturaNomeSnapshot: "Equipe de teste", clienteNomeSnapshot: index === 0 ? "Aister" : "Consumidor final", totalBruto: quantity * 9, totalLiquido: quantity * 9, dataAbertura: `2026-10-27T14:${51-index}:00.000Z` });
      if (index === 0) draftId = pedidoId;
      if (quantity) await ctx.db.insert("itensPedido", { pedidoId, unit: "matriz", produtoId: product._id, nomeProdutoSnapshot: product.name, categoriaProdutoSnapshot: "Lanches", precoProdutoSnapshot: 9, quantidade: quantity, subtotal: quantity * 9, statusEntidade: "ativo", statusProducao: "aguardando", dataAdicionado: "2026-10-27T14:50:00.000Z" });
      await ctx.db.insert("eventosPedido", { pedidoId, unit: "matriz", tipo: "pedido_criado", categoria: "operacional", operadorId: actor, operadorNomeSnapshot: "Equipe de teste", timestamp: "2026-10-27T14:51:00.000Z" });
    }
    return { draftId, product, actor };
  });
  return { t, ...data, credential, scope: { credential, unit: "matriz" },
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (kind === "mutation" && !["venda/configuredItems:add", "operations/queueNotices:markViewed"].includes(name)) throw Error("Escrita bloqueada na demonstração isolada");
      const ref = makeFunctionReference(name);
      return kind === "query" ? t.query(ref as any, args) : t.mutation(ref as any, args);
    },
  };
}
