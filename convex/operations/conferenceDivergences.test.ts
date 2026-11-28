import { describe, expect, it } from "vitest";
import { conferenceDifference } from "./conferenceDivergences";
import type { ChangedItem } from "./changesContracts";
const item: ChangedItem = {
  key: "item1",
  productId: "product" as never,
  name: "Bolo",
  quantity: 2,
  unitCents: 1000,
  note: "Sem vela",
};
describe("DEC382 resumo objetivo de divergência", () => {
  it("expõe quantidade, observação, retirada e inclusão sem repetir itens inalterados", () => {
    const after = [
      { ...item, quantity: 1, note: "Com vela" },
      { ...item, key: "new", name: "Salgado", quantity: 10 },
    ];
    expect(
      conferenceDifference(
        [item, { ...item, key: "removed", name: "Suco" }],
        after,
      ),
    ).toBe(
      "Bolo · quantidade: 02 un. → 01 un.\nBolo · Sem vela → Com vela\n02 un. Suco: removido\nIncluído: 10 un. Salgado · Sem vela",
    );
    expect(conferenceDifference([item], [item])).toBe("");
  });
});
