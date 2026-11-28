// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { CatalogItemQuantity } from "./CatalogItemActions";

afterEach(cleanup);

it.each([false, true])(
  "DEC454 apresenta unidades sem mudar os valores (noite=%s)",
  (night) => {
    for (const [quantity, displayed] of [
      [1, "01"],
      [9, "09"],
      [10, "10"],
      [15, "15"],
      [100, "100"],
      [0, "0"],
    ] as const) {
      const change = vi.fn();
      const view = render(
        <div className={night ? "dark" : ""}>
          <CatalogItemQuantity
            name="Produto"
            quantity={quantity}
            onChange={change}
            readOnly
          />
        </div>,
      );
      expect(screen.getByText(displayed)).toBeTruthy();
      expect(screen.queryByRole("button")).toBeNull();
      expect(change).not.toHaveBeenCalled();
      view.unmount();
    }
  },
);

it("transita de 09 para 10 e retorna a 09 usando quantidades numéricas", () => {
  const changed = vi.fn();
  function Example() {
    const [quantity, setQuantity] = useState(9);
    return (
      <CatalogItemQuantity
        name="Produto"
        quantity={quantity}
        onChange={(n) => {
          changed(n);
          setQuantity(n);
        }}
      />
    );
  }
  render(<Example />);
  expect(screen.getByText("09")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Aumentar quantidade de Produto" }),
  );
  expect(screen.getByText("10")).toBeTruthy();
  expect(changed).toHaveBeenLastCalledWith(10);
  fireEvent.click(
    screen.getByRole("button", { name: "Diminuir quantidade de Produto" }),
  );
  expect(screen.getByText("09")).toBeTruthy();
  expect(changed).toHaveBeenLastCalledWith(9);
});

it("preserva os limites de compra e adicionais, inclusive mínimo zero", () => {
  const change = vi.fn();
  const view = render(
    <CatalogItemQuantity
      name="Adicional"
      quantity={1}
      minQuantity={0}
      maxQuantity={2}
      onChange={change}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Diminuir quantidade de Adicional" }),
  );
  expect(change).toHaveBeenLastCalledWith(0);
  view.rerender(
    <CatalogItemQuantity
      name="Adicional"
      quantity={2}
      minQuantity={0}
      maxQuantity={2}
      onChange={change}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Aumentar quantidade de Adicional" }),
  );
  expect(change).toHaveBeenCalledTimes(1);
  view.rerender(
    <CatalogItemQuantity name="Produto" quantity={1} onChange={change} />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Diminuir quantidade de Produto" }),
  );
  expect(change).toHaveBeenCalledTimes(1);
  view.rerender(
    <CatalogItemQuantity
      name="Produto"
      quantity={2}
      onChange={change}
      locked
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Aumentar quantidade de Produto" }),
  );
  expect(change).toHaveBeenCalledTimes(1);
});

it.each([false, true])(
  "preserva peso e precisão de gramas (noite=%s)",
  (night) => {
    const change = vi.fn();
    const view = render(
      <div className={night ? "dark" : ""}>
        <CatalogItemQuantity
          name="Mucarela"
          quantity={0.25}
          saleUnit="kg"
          onChange={change}
        />
      </div>,
    );
    const field = screen.getByRole("textbox", {
      name: "Peso em kg de Mucarela",
    }) as HTMLInputElement;
    expect(field.value).toBe("0,250");
    fireEvent.change(field, { target: { value: "0,125" } });
    expect(change).toHaveBeenLastCalledWith(0.125);
    fireEvent.change(field, { target: { value: "0,0001" } });
    expect(change).toHaveBeenCalledTimes(1);
    view.rerender(
      <div className={night ? "dark" : ""}>
        <CatalogItemQuantity
          name="Mucarela"
          quantity={0.25}
          saleUnit="kg"
          onChange={change}
          readOnly
        />
      </div>,
    );
    expect(screen.getByText("0,250 kg")).toBeTruthy();
  },
);
