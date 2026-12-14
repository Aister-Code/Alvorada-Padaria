/* eslint-disable @typescript-eslint/no-explicit-any -- In-memory QA only; never writes store data. */
import { createSession526 } from "./526-session";
import { enqueuePresencialItems } from "@/convex/venda/presencialPreparation";
import { productionStationFor } from "@/convex/production/contracts";

import { makeFunctionReference } from "convex/server";
export async function createSession527(origin = "delivery:before:none") {
  const [section, scenario = "before", timing = "none"] = origin.split(":");
  const f = await createSession526(
    `${section === "catalog" ? "delivery" : section}:before:${timing}`,
  );
  if (section === "delivery" || section === "catalog")
    await f.t.run(async (ctx: any) => {
      const order = (await ctx.db.query("pedidos").collect()).find(
        (row: any) => row.numero === "000024",
      );
      const actor = await ctx.db.get(f.actor);
      const products = await ctx.db.query("products").collect();
      const categories = await ctx.db.query("categories").collect();
      const present = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q: any) => q.eq("pedidoId", order._id))
        .collect();
      const presentStations = new Set(
        present
          .filter((row: any) => row.statusEntidade === "ativo")
          .map((row: any) => {
            const product = products.find((p: any) => p._id === row.produtoId);
            const category = categories.find(
              (c: any) => c._id === product?.categoryId,
            );
            return product && category
              ? productionStationFor(product, category)
              : null;
          }),
      );
      for (const station of ["tradicionais", "artesanais", "separacao"]) {
        if (presentStations.has(station)) continue;
        const product = products.find(
          (p: any) =>
            p.active &&
            (p.price ?? p.basePrice) > 0 &&
            p.priceStatus === "confirmado" &&
            productionStationFor(
              p,
              categories.find((c: any) => c._id === p.categoryId) ?? {
                slug: "",
              },
            ) === station,
        );
        if (!product) continue;
        const category = categories.find(
          (c: any) => c._id === product.categoryId,
        );
        await ctx.db.insert("itensPedido", {
          pedidoId: order._id,
          unit: "matriz",
          produtoId: product._id,
          nomeProdutoSnapshot: product.name,
          precoProdutoSnapshot: product.price ?? product.basePrice,
          categoriaProdutoSnapshot: category.name,
          quantidade: 1,
          subtotal: product.price ?? product.basePrice,
          statusProducao: "aguardando",
          statusEntidade: "ativo",
          dataAdicionado: new Date().toISOString(),
        });
      }
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q: any) => q.eq("pedidoId", order._id))
        .collect();
      let total = 0;
      for (const row of items) {
        if (row.statusEntidade !== "ativo") continue;
        total += row.subtotal;
        await ctx.db.patch(row._id, {
          statusProducao: "aguardando",
          presencialSentAt: undefined,
          presencialSentBy: undefined,
          presencialCompletedAt: undefined,
          presencialCompletedBy: undefined,
          presencialWorkVersion: undefined,
        });
      }
      await ctx.db.patch(order._id, {
        modalidadeAtendimento: "delivery",
        clienteNomeSnapshot: "Ana · Demonstração",
        clienteTelefoneSnapshot: "69999990000",
        status: "aberto",
        totalBruto: total,
        totalLiquido: total,
        desconto: 0,
      });
      const station = await ctx.db
        .query("cashPrintStations")
        .withIndex("by_unit", (q: any) => q.eq("unit", "matriz"))
        .unique();
      if (!station)
        await ctx.db.insert("cashPrintStations", {
          unit: "matriz",
          label: "Caixa · Demonstração",
          model: "Elgin i9",
          printerName: "Impressora fictícia",
          paperWidthMm: 80,
          copies: 1,
          enabled: true,
          productionOnSend: true,
          version: 1,
          secretHash: "0".repeat(64),
          updatedAt: Date.now(),
          updatedBy: {
            operatorId: actor._id,
            name: actor.name,
            role: actor.role,
          },
        });
      if (scenario !== "before") {
        await enqueuePresencialItems(
          ctx,
          (await ctx.db.get(order._id))!,
          actor,
          items
            .filter((row: any) => row.statusEntidade === "ativo")
            .map((row: any) => row._id),
        );
        if (scenario === "ready") {
          for (const row of items)
            if (row.statusEntidade === "ativo")
              await ctx.db.patch(row._id, {
                statusProducao: "pronto",
                presencialCompletedAt: Date.now(),
                presencialCompletedBy: actor._id,
              });
          await ctx.db.patch(order._id, { status: "pronto" });
        }
      }
    });
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      const ref = makeFunctionReference(name);
      return kind === "query"
        ? f.t.query(ref as any, args)
        : f.t.mutation(ref as any, args);
    },
  };
}
