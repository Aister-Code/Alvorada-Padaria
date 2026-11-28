// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Id } from "@/convex/_generated/dataModel";
import {
  OrderReview,
  type CartReview,
} from "@/pages/venda/_components/OrderReview";
import type { BagResolvedItem } from "@/convex/catalog/bagContracts";
import { saleTotalCents, type SaleUnit } from "@/convex/catalog/saleQuantity";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("dark");
});

function reviewFixture(quantity: number, saleUnit: SaleUnit): CartReview {
  const totalCents = saleTotalCents(6000, quantity, saleUnit);
  const configuration: BagResolvedItem = {
    itemKey: "pizza",
    productId: "pizza" as Id<"products">,
    productKey: "pizza",
    name: "Pizza G - Moda Alvorada",
    saleUnit,
    description: "Muçarela, presunto e cebola.",
    categoryId: "pizzas" as Id<"categories">,
    categoryName: "Pizzas",
    productVersion: "1",
    categoryVersion: "1",
    origin: "produzido",
    productionSector: "cozinha",
    documentVersion: "1",
    availabilityVersion: "1",
    quantity,
    note: "Bem assada.",
    option: null,
    legacySizeLabel: "Grande",
    baseCents: 6000,
    unitCents: 6000,
    totalCents,
    upgrade: null,
    complements: [
      {
        groupId: "retiradas" as Id<"complementGroups">,
        groupKey: "retiradas",
        groupName: "Retiradas",
        itemId: "cebola" as Id<"complementItems">,
        itemKey: "cebola",
        name: "Cebola",
        quantity: 1,
        scope: "product",
        operation: "removal",
        unitCents: 0,
        groupVersion: "1",
        itemVersion: "1",
        linkVersion: "1",
      },
    ],
    pizza: null,
  };
  return {
    pedido: {
      _id: "order" as Id<"pedidos">,
      _creationTime: 0,
      unit: "matriz",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: "operator" as Id<"operators">,
      operadorAberturaNomeSnapshot: "Atendente de teste",
      dataAbertura: "2026-10-25T12:00:00Z",
      numero: "000014",
      clienteNomeSnapshot: "Aister",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      totalLiquido: totalCents / 100,
      totalBruto: totalCents / 100,
    },
    itens: [
      {
        _id: "line" as Id<"itensPedido">,
        _creationTime: 0,
        pedidoId: "order" as Id<"pedidos">,
        unit: "matriz",
        produtoId: configuration.productId,
        categoriaProdutoSnapshot: configuration.categoryName,
        statusProducao: "pendente",
        statusEntidade: "ativo",
        dataAdicionado: "2026-10-25T12:00:00Z",
        nomeProdutoSnapshot: configuration.name,
        quantidade: quantity,
        precoProdutoSnapshot: 60,
        subtotal: totalCents / 100,
        configurationSnapshot: configuration,
      },
    ],
    hash: "unchanged",
    issues: [],
  };
}

describe("DEC-CATALOGO-457 — revisão real do pedido", () => {
  for (const theme of ["day", "night"]) {
    it.each([
      [1, "unidade", "01 un."],
      [9, "unidade", "09 un."],
      [10, "unidade", "10 un."],
      [0.25, "kg", "0,250 kg"],
    ] as const)(
      `${theme}: mostra %s preservando escolhas e confirmação`,
      (quantity, unit, label) => {
        document.documentElement.classList.toggle("dark", theme === "night");
        const review = reviewFixture(quantity, unit),
          original = JSON.stringify(review);
        const confirm = vi.fn(),
          edit = vi.fn();
        render(
          <OrderReview
            review={review}
            changed={false}
            busy={false}
            onConfirm={confirm}
            onClose={edit}
          />,
        );
        expect(screen.getByText(label)).toBeTruthy();
        const quantityNode = screen.getByText(label);
        expect(quantityNode.tagName).toBe("STRONG");
        const itemName = screen.getByRole("heading", {
          name: "Pizza G - Moda Alvorada",
        });
        expect(quantityNode.parentElement).toBe(
          itemName.parentElement?.parentElement,
        );
        expect(
          quantityNode.compareDocumentPosition(itemName) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(screen.getByLabelText("Subtotal do item").textContent).toBe(
          review.itens[0].subtotal.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
          }),
        );
        expect(screen.queryByText(/\/kg|unitário/)).toBeNull();
        expect(screen.getByText("Pizza G - Moda Alvorada")).toBeTruthy();
        expect(screen.getByText(/Sem cebola/)).toBeTruthy();
        expect(screen.getByText("Bem assada.", { exact: false })).toBeTruthy();
        fireEvent.click(
          screen.getByRole("button", { name: "Confirmar pedido" }),
        );
        expect(confirm).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole("button", { name: /^Editar$/ }));
        expect(edit).toHaveBeenCalledOnce();
        expect(JSON.stringify(review)).toBe(original);
      },
    );
  }
});

describe("DEC505 identificação da revisão sem redundância", () => {
  it.each([
    ["balcao", "consumo_local", "Balcão", null],
    ["whatsapp", "retirada", "WhatsApp", "Retirada"],
    ["garcom", "mesa", "Garçom", "Mesa 07"],
    ["telefone", "delivery", "Telefone", "Delivery"],
    ["origem-especial", "retirada", "origem-especial", "Retirada"],
  ] as const)(
    "%s/%s mantém cliente e contexto necessário",
    (channel, modality, label, service) => {
      const review = reviewFixture(2, "unidade");
      review.pedido = {
        ...review.pedido,
        canalOrigem: channel,
        modalidadeAtendimento: modality,
        clienteTelefoneSnapshot: "69999999999",
        mesaNumeroSnapshot: modality === "mesa" ? 7 : undefined,
        mesaAreaSnapshot: modality === "mesa" ? "calcada" : undefined,
        observacoes: "Conferir embalagem",
      };
      const original = JSON.stringify(review);
      const close = vi.fn();
      render(
        <OrderReview
          review={review}
          changed={false}
          busy={false}
          onConfirm={vi.fn()}
          onClose={close}
        />,
      );
      const dialog = screen.getByRole("dialog", { name: "Revisar pedido" });
      const heading = within(dialog).getByRole("heading", {
        name: "Revisar pedido",
      });
      const number = within(heading.parentElement!).getByText("#000014");
      expect(within(dialog).getAllByText("#000014")).toHaveLength(1);
      expect(
        heading.compareDocumentPosition(number) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(within(dialog).queryByText("Pedido #000014")).toBeNull();
      const origin = within(dialog).getByText(label, { exact: true });
      const customer = within(dialog).getByText("Aister", { exact: true });
      expect(origin.parentElement).toBe(customer.parentElement);
      expect(
        origin.compareDocumentPosition(customer) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(within(dialog).getByText("69999999999")).toBeTruthy();
      expect(within(dialog).getByText(/Conferir embalagem/)).toBeTruthy();
      expect(
        within(dialog).queryByText(/consumo[_ ](?:no )?local/i),
      ).toBeNull();
      if (service)
        expect(within(dialog).getByText(service, { exact: true })).toBeTruthy();
      if (modality === "mesa")
        expect(within(dialog).getByText("Calçada")).toBeTruthy();
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Fechar painel" }),
      );
      expect(close).toHaveBeenCalledOnce();
      expect(JSON.stringify(review)).toBe(original);
    },
  );
  it("item legado também começa pela quantidade e preserva nota e subtotal", () => {
    const review = reviewFixture(2, "unidade");
    review.itens = review.itens.map((item) => ({
      ...item,
      configurationSnapshot: undefined,
      observacaoItem: "Montagem legada preservada",
    }));
    render(
      <OrderReview
        review={review}
        changed={false}
        busy={false}
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getAllByText("02 un.")).toHaveLength(1);
    expect(screen.getByText("02 un.").tagName).toBe("STRONG");
    expect(screen.getByLabelText("Subtotal do item").textContent).toMatch(
      /120,00/,
    );
    expect(screen.getByText(/Montagem legada preservada/)).toBeTruthy();
  });
});
