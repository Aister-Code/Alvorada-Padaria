import { describe, expect, it } from "vitest";
import { orderChangePresentation as present } from "./orderChangePresentation";
const cake = {
  key: "cake",
  name: "Bolo churros",
  quantity: 1,
  unitCents: 100,
  note: "",
};
describe("authorization action presentation", () => {
  it("shows actual addition without treating a missing snapshot as an empty order", () => {
    expect(
      present({ cancelAll: false, previousItems: [], items: [cake] }).approve,
    ).toBe("Autorizar inclusão");
    expect(present({ cancelAll: false, items: [cake] })).toMatchObject({
      approve: "Autorizar alteração",
      lines: [],
    });
  });
  it("describes a quantity change and keeps it distinct from an added line", () => {
    const data = present({
      cancelAll: false,
      previousItems: [cake],
      items: [{ ...cake, quantity: 2 }],
    });
    expect(data.approve).toBe("Autorizar alteração");
    expect(data.lines).toEqual(["Bolo churros: quantidade de 1 para 2."]);
  });
  it("describes removals, substitutions and notes from the snapshots", () => {
    expect(
      present({ cancelAll: false, previousItems: [cake], items: [] }).lines,
    ).toEqual(["Retirar 1 × Bolo churros."]);
    expect(
      present({
        cancelAll: false,
        previousItems: [cake],
        items: [{ ...cake, name: "Coca", note: "Gelada" }],
      }).lines,
    ).toEqual(["Trocar Bolo churros por Coca.", "Coca: observação “Gelada”."]);
  });
  it("never claims that authorizing a request has notified production", () => {
    const data = present({
      cancelAll: false,
      previousItems: [],
      items: [cake],
      communications: [{ queuedForSend: true, personallyCommunicated: false }],
    });
    expect(JSON.stringify(data)).not.toMatch(/comunicado|notificado/);
  });
  it("uses an explicit delivery action", () => {
    expect(
      present({
        cancelAll: false,
        items: [],
        input: { fulfillment: { fulfillment: "pickup" } },
      }).lines,
    ).toEqual(["Trocar entrega por retirada no balcão."]);
  });
});
