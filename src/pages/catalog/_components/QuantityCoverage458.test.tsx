// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ItemLinhaDetalhe from "@/pages/acompanhamento/_components/ItemLinhaDetalhe";
import PedidoCard from "@/pages/acompanhamento/_components/PedidoCard";
import Carrinho, { type CartItem } from "@/pages/venda/_components/Carrinho";
import { receiptHtml, testReceipt } from "@/pages/operations/receiptPrinting";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
describe("DEC458 — leituras equivalentes dia e noite", () => {
  for (const dark of [false, true]) {
    it.each([
      [1, undefined, "01 un."],
      [9, undefined, "09 un."],
      [10, undefined, "10 un."],
      [1, "kg", "1,000 kg"],
      [0.25, "kg", "0,250 kg"],
    ] as const)(
      `detalhe dark=${dark}, quantidade %s`,
      (quantity, saleUnit, label) => {
        document.documentElement.classList.toggle("dark", dark);
        render(
          <ItemLinhaDetalhe
            nome="Produto"
            quantidade={quantity}
            saleUnit={saleUnit}
            subtotal={60}
            statusProducao="pronto"
          />,
        );
        expect(screen.getByText(label)).toBeTruthy();
        expect(screen.getByText(/60,00/)).toBeTruthy();
      },
    );
    it(`preserva o snapshot antigo e padroniza seus adicionais e o progresso, dark=${dark}`, () => {
      document.documentElement.classList.toggle("dark", dark);
      const items = [
        {
          _id: "item",
          nomeProdutoSnapshot: "Pizza",
          quantidade: 1,
          precoProdutoSnapshot: 60,
          subtotal: 60,
          catalogSnapshot: {
            complements: [
              {
                groupNameSnapshot: "Adicionais",
                quantity: 2,
                itemNameSnapshot: "Queijo",
              },
            ],
          },
        },
      ] as unknown as CartItem[];
      const before = JSON.stringify(items);
      render(
        <>
          <Carrinho items={items} readOnly embedded totalLiquido={60} />
          <PedidoCard
            numero="1"
            status="em_producao"
            modalidade="mesa"
            canalOrigem="balcao"
            dataAbertura={new Date().toISOString()}
            itensAtivos={2}
            itensProntos={1}
            totalLiquido={60}
            onClick={() => {}}
          />
        </>,
      );
      expect(screen.getByText("Adicionais: 02 un. Queijo")).toBeTruthy();
      expect(screen.getByText(/01\/02 itens/)).toBeTruthy();
      expect(JSON.stringify(items)).toBe(before);
    });
  }
  it("padroniza comprovante novo sem alterar total ou nota livre e mantém multiplicação do preço", () => {
    const data = testReceipt(null);
    data.items[0].details = ["Nota antiga: 2x sem gelo"];
    const before = JSON.stringify(data),
      doc = new DOMParser().parseFromString(receiptHtml(data), "text/html");
    expect(doc.querySelector(".item .sum span")?.textContent).toMatch(
      /01 un\. × R\$\s*10,00/,
    );
    expect(doc.body.textContent).toContain("Nota antiga: 2x sem gelo");
    expect(JSON.stringify(data)).toBe(before);
  });
});
