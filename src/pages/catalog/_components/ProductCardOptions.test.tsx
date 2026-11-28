// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { ProductCard } from "../page";
beforeEach(() =>
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  ),
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it.each(["Misto Quente", "X-Bacon"])(
  "DEC462 Incluir %s abre personalização sem inclusão antecipada",
  (name) => {
    const product = {
      _id: "product",
      _creationTime: 1,
      categoryId: "category",
      active: true,
      featured: false,
      name,
      price: 18,
      basePrice: 18,
      hasOptions: false,
      hasCustomizations: true,
    } as ComponentProps<typeof ProductCard>["product"];
    const select = vi.fn(),
      add = vi.fn();
    render(<ProductCard product={product} onSelect={select} onAdd={add} />);
    fireEvent.click(screen.getByRole("button", { name: "Incluir " + name }));
    expect(select).toHaveBeenCalledWith(product);
    expect(add).not.toHaveBeenCalled();
  },
);
it("DEC462 preserva inclusão simples quando não há escolhas comerciais", () => {
  const product = {
    _id: "product",
    _creationTime: 1,
    categoryId: "category",
    active: true,
    featured: false,
    name: "Água",
    price: 4,
    hasOptions: false,
    hasCustomizations: false,
  } as ComponentProps<typeof ProductCard>["product"];
  const select = vi.fn(),
    add = vi.fn();
  render(<ProductCard product={product} onSelect={select} onAdd={add} />);
  fireEvent.click(screen.getByRole("button", { name: "Incluir Água" }));
  expect(add).toHaveBeenCalledWith(product);
  expect(select).not.toHaveBeenCalled();
});

it("DEC462 produtos por kg abrem a ficha para informar peso antes da inclusão", () => {
  const product = {
    _id: "product",
    _creationTime: 1,
    categoryId: "category",
    active: true,
    featured: false,
    name: "Mucarela",
    price: 40,
    hasOptions: false,
    hasCustomizations: false,
    saleUnit: "kg",
  } as ComponentProps<typeof ProductCard>["product"];
  const select = vi.fn(),
    add = vi.fn();
  render(<ProductCard product={product} onSelect={select} onAdd={add} />);
  fireEvent.click(screen.getByRole("button", { name: "Incluir Mucarela" }));
  expect(select).toHaveBeenCalledWith(product);
  expect(add).not.toHaveBeenCalled();
});
