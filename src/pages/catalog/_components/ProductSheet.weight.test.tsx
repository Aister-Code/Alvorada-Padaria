// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Id } from "@/convex/_generated/dataModel";
import ProductSheet, { type Product } from "./ProductSheet";
vi.mock("convex/react", () => ({ useQuery: () => null }));
afterEach(cleanup);
const product: Product = {
  _id: "test-product" as Id<"products">,
  documentKey: "CATALOG-ALVORADA:PRODUCT:CON-052",
  name: "Mortadela Bolonha",
  saleUnit: "kg",
  price: 20,
  basePrice: 20,
  fallbackConfiguration: { complementGroups: [], upgrades: [] },
};
describe("DEC-301: selecao de peso no controle canonico", () => {
  it("aceita virgula, calcula total e envia peso fracionado", () => {
    const add = vi.fn();
    render(<ProductSheet product={product} onAdd={add} onClose={vi.fn()} />);
    const input = screen.getByRole("textbox", {
      name: "Peso em kg de Mortadela Bolonha",
    });
    fireEvent.change(input, { target: { value: "0,250" } });
    expect(screen.getByText(/\/kg/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Incluir.*5,00/ }));
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ saleUnit: "kg" }),
      0.25,
    );
  });
  it("recusa peso zero, vazio e precisao inferior a um grama", () => {
    render(
      <ProductSheet product={product} onAdd={vi.fn()} onClose={vi.fn()} />,
    );
    const input = screen.getByRole("textbox", {
      name: "Peso em kg de Mortadela Bolonha",
    });
    for (const value of ["", "0", "-1", "0,2501"]) {
      fireEvent.change(input, { target: { value } });
      expect(input.getAttribute("aria-invalid")).toBe("true");
      expect(
        (screen.getByRole("button", { name: /Incluir/ }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
    }
    fireEvent.change(input, { target: { value: "0.333" } });
    expect(
      (screen.getByRole("button", { name: /Incluir/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
  it("preserva peso ao editar e mantem controles inteiros para unidade", () => {
    const save = vi.fn();
    const initial = {
      quantity: 0.25,
      sizeIdx: 0,
      selectedOptionKey: null,
      selectedComplements: {},
      selectedUpgradeKey: null,
      selectedSecondFlavorKey: null,
      observation: "",
    };
    const view = render(
      <ProductSheet
        product={product}
        isEditing
        initialSelection={initial}
        onSave={save}
        onAdd={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(
      (screen.getByRole("textbox", { name: /Peso em kg/ }) as HTMLInputElement)
        .value,
    ).toBe("0,250");
    fireEvent.click(screen.getByRole("button", { name: /Salvar/ }));
    expect(save).toHaveBeenCalledWith(expect.anything(), 0.25);
    view.unmount();
    const add = vi.fn();
    render(
      <ProductSheet
        product={{ ...product, saleUnit: undefined }}
        onAdd={add}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole("textbox", { name: /Peso em kg/ })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", {
        name: `Aumentar quantidade de ${product.name}`,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Incluir/ }));
    expect(add).toHaveBeenCalledWith(expect.anything(), 2);
  });
});
