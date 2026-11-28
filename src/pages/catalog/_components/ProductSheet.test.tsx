// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProductSheet, { type Product } from "./ProductSheet";
vi.mock("convex/react", () => ({ useQuery: () => null }));
afterEach(cleanup);
const product: Product = {
  _id: "test-product" as never,
  documentKey: "test-product",
  name: "Hambúrguer",
  price: 20,
  basePrice: 20,
  fallbackConfiguration: { complementGroups: [], upgrades: [] },
};
const initial = {
  quantity: 1,
  sizeIdx: 0,
  selectedOptionKey: null,
  selectedComplements: {},
  selectedUpgradeKey: null,
  selectedSecondFlavorKey: null,
  observation: "",
};
describe("DEC-343: ficha pública preservada e salvamento operacional explícito", () => {
  it.each([NaN, -100, 1.5])(
    "preço de rascunho inválido %s não quebra a ficha",
    (unitCents) => {
      render(
        <ProductSheet
          product={product}
          isEditing
          initialSelection={initial}
          persistedUnitCents={unitCents}
          closeAfterSave={false}
          onSave={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(
        screen.getByRole("button", { name: /Salvar.*20,00/ }),
      ).toBeTruthy();
    },
  );
  it("mantém o rótulo e o fechamento existentes na edição pública da sacola", () => {
    const save = vi.fn(),
      close = vi.fn();
    render(
      <ProductSheet
        product={product}
        isEditing
        initialSelection={initial}
        onSave={save}
        onClose={close}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Salvar.*20,00/ }));
    expect(save).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });
  it("nota/quantidade preservam preço autorizado visível e mantêm ficha aberta até confirmação externa", () => {
    const save = vi.fn(),
      close = vi.fn();
    render(
      <ProductSheet
        product={product}
        isEditing
        initialSelection={{ ...initial, quantity: 2, observation: "Revisada" }}
        persistedUnitCents={4500}
        editActionLabel="Solicitar alteração"
        closeAfterSave={false}
        footerHelpControl={<button>Ajuda</button>}
        editActions={<button>Adicionar produto</button>}
        onSave={save}
        onClose={close}
      />,
    );
    expect(screen.getByRole("button", { name: "Ajuda" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Adicionar produto" }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /Solicitar alteração.*90,00/ }),
    );
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        price: 20,
        cartProductSelection: expect.objectContaining({
          observation: "Revisada",
        }),
      }),
      2,
    );
    expect(close).not.toHaveBeenCalled();
  });
  it("alterar opção recalcula pelo preço do catálogo e voltar nunca salva", () => {
    const save = vi.fn(),
      close = vi.fn();
    const variable: Product = {
      ...product,
      options: [
        {
          documentKey: "small",
          label: "Pequeno",
          optionType: "tamanho",
          price: 20,
          priceStatus: "confirmado",
        },
        {
          documentKey: "large",
          label: "Grande",
          optionType: "tamanho",
          price: 30,
          priceStatus: "confirmado",
        },
      ],
    };
    render(
      <ProductSheet
        product={variable}
        isEditing
        initialSelection={{ ...initial, selectedOptionKey: "small" }}
        persistedUnitCents={4500}
        closeAfterSave={false}
        onSave={save}
        onClose={close}
      />,
    );
    expect(screen.getByRole("button", { name: /Salvar.*45,00/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Grande/ }));
    expect(screen.getByRole("button", { name: /Salvar.*30,00/ })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para a sacola" }),
    );
    expect(save).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  });
});
