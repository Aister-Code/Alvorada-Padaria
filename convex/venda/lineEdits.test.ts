import { expect, it } from "vitest";
import type { Doc } from "../_generated/dataModel";
import { operationalLinePatch } from "./lineEdits";
const item = {
  quantidade: 1,
  precoProdutoSnapshot: 3.5,
  subtotal: 3.5,
} as Doc<"itensPedido">;
it("calculates quantity 15 from recorded price, without accepting client prices", () => {
  expect(operationalLinePatch(item, 15, " gelado ")).toMatchObject({
    quantidade: 15,
    subtotal: 52.5,
    observacaoItem: "gelado",
  });
  for (const quantity of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER])
    expect(() => operationalLinePatch(item, quantity, "")).toThrow();
  expect(() => operationalLinePatch(item, 1, "a".repeat(501))).toThrow();
});
it("rounds weight once in cents and keeps both snapshots consistent", () => {
  const weighed = {
    ...item,
    configurationSnapshot: { saleUnit: "kg", unitCents: 1990 },
    catalogSnapshot: { saleUnit: "kg" },
  } as Doc<"itensPedido">;
  expect(operationalLinePatch(weighed, 0.125, "fatiado")).toMatchObject({
    subtotal: 2.49,
    configurationSnapshot: {
      quantity: 0.125,
      totalCents: 249,
      note: "fatiado",
    },
    catalogSnapshot: {
      quantity: 0.125,
      itemTotal: 2.49,
      customerNote: "fatiado",
    },
  });
});
