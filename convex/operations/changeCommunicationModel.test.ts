import { describe, expect, it } from "vitest";
import type { ChangedItem } from "./changesContracts";
import { communicationDifferences } from "./changeCommunicationModel";
const item = (
  key: string,
  name: string,
  extra: Partial<ChangedItem> = {},
): ChangedItem => ({
  key,
  name,
  productId: `products:${key}` as ChangedItem["productId"],
  quantity: 1,
  unitCents: 900,
  note: "",
  ...extra,
});
describe("DEC537 instruções apenas dos itens alterados", () => {
  it("omite item igual e reajuste exclusivamente financeiro", () => {
    const a = item("a", "Misto"),
      b = item("b", "Café");
    expect(
      communicationDifferences([a, b], [{ ...a, unitCents: 1000 }, b]),
    ).toEqual([]);
  });
  it("mostra uma troca inequívoca de Fanta por Coca sem oferecer o lanche intacto", () => {
    const a = item("a", "Fanta"),
      b = item("b", "Misto"),
      c = item("c", "Coca");
    const result = communicationDifferences(
      [a, b],
      [{ ...a, quantity: 0 }, b, c],
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      key: "c",
      request: "Trocar Fanta por Coca",
      completed: "Substituição concluída: Fanta → Coca",
      beforeKeys: ["a"],
      afterKeys: ["c"],
    });
    expect(result[0].name).not.toContain("Misto");
  });
  it("preserva observação e diferença exata de quantidade", () => {
    const a = item("a", "Pizza");
    expect(
      communicationDifferences(
        [a],
        [{ ...a, quantity: 2, note: "Assar bem" }],
      )[0].request,
    ).toBe("Alterar quantidade de 1 para 2\nObservação: Assar bem");
  });
  it("não associa várias exclusões e inclusões por suposição", () => {
    const a = item("a", "Fanta"),
      b = item("b", "Suco"),
      c = item("c", "Coca");
    const result = communicationDifferences(
      [a, b],
      [{ ...a, quantity: 0 }, { ...b, quantity: 0 }, c],
    );
    expect(result).toHaveLength(3);
    expect(result.every((x) => !x.request.startsWith("Trocar"))).toBe(true);
  });
  it("distingue a retirada de um item da alteração de sua receita", () => {
    const a = item("a", "Misto");
    expect(
      communicationDifferences([a], [{ ...a, quantity: 0 }])[0],
    ).toMatchObject({
      afterKeys: [],
      request: "Não preparar nem separar 1 × Misto. Item retirado do pedido.",
    });
  });
});
