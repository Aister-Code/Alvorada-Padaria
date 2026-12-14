import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import {
  nativeDeliveryProjection,
  orderTotalsWithDelivery,
  readOrderCharges,
  storedDeliveryCents,
} from "./orderDeliveryFees";

describe("DEC541 taxa oficial sem duplicidade", () => {
  it("preserva a taxa na soma e separa desconto dos produtos", () => {
    expect(orderTotalsWithDelivery(12000, 0, 300)).toEqual({
      totalBruto: 123,
      totalLiquido: 123,
    });
    expect(orderTotalsWithDelivery(12000, 1000, 300)).toEqual({
      totalBruto: 123,
      totalLiquido: 113,
    });
    expect(orderTotalsWithDelivery(12000, 14000, 300).totalLiquido).toBe(3);
    expect(() => orderTotalsWithDelivery(12000, 0, -1)).toThrow(
      "finance_invalid",
    );
    expect(
      storedDeliveryCents({
        modalidadeAtendimento: "mesa",
        fulfillmentAdjustment: {
          fulfillment: "delivery",
          amountCents: 300,
        } as never,
      }),
    ).toBe(0);
  });
  it("cota endereço confirmado e não modifica pedidos antigos na leitura", async () => {
    const t = convexTest(schema, {
      "./_generated/server.js": () => import("../_generated/server.js"),
    });
    await t.run(async (ctx) => {
      const actor = await ctx.db.insert("operators", {
        operatorId: "541",
        name: "Teste",
        role: "gerente",
        units: ["matriz"],
        active: true,
        pinHash: "fixture",
      });
      const id = await ctx.db.insert("pedidos", {
        numero: "541",
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "delivery",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: actor,
        operadorAberturaNomeSnapshot: "Teste",
        totalBruto: 0,
        totalLiquido: 0,
        dataAbertura: "2026-11-03",
      });
      const row = (await ctx.db.get(id))!;
      const address = {
        logradouro: "Rua Teste",
        numero: "10",
        bairro: "Centro",
        cidade: "Alvorada do Oeste",
        uf: "RO",
        cep: "",
      };
      expect(
        (await nativeDeliveryProjection(ctx, row, address)).amountCents,
      ).toBe(300);
      expect(
        (
          await nativeDeliveryProjection(ctx, row, {
            ...address,
            logradouro: "Linha 01",
          })
        ).amountCents,
      ).toBe(500);
      await expect(
        nativeDeliveryProjection(ctx, row, { ...address, numero: "" }),
      ).rejects.toThrow("change_address_required");
      const before = JSON.stringify(row);
      expect(
        await readOrderCharges(ctx, "matriz", {
          kind: "presencial",
          pedidoId: id,
        }),
      ).toMatchObject({
        delivery: true,
        deliveryKnown: false,
        deliveryCents: 0,
      });
      expect(JSON.stringify(await ctx.db.get(id))).toBe(before);
      expect(
        await readOrderCharges(ctx, "filial-1", {
          kind: "presencial",
          pedidoId: id,
        }),
      ).toBeNull();
    });
  });
});
