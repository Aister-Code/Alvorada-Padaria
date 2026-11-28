// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PizzaBuilder from "./PizzaBuilder";
import { CatalogItemRemove } from "./CatalogItemActions";
import type { PizzaCartSelection } from "./ProductSheet";
import type { PizzaFlavorChoice } from "./pizzaBuilderUtils";
vi.mock("convex/react", () => ({ useQuery: () => null }));
const scrollDescriptor = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "scrollIntoView",
);
const scrollToDescriptor = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "scrollTo",
);
const scrollTo = vi.fn();
beforeEach(() => {
  scrollTo.mockClear();
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value: scrollTo,
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (scrollDescriptor)
    Object.defineProperty(
      HTMLElement.prototype,
      "scrollIntoView",
      scrollDescriptor,
    );
  else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  if (scrollToDescriptor)
    Object.defineProperty(
      HTMLElement.prototype,
      "scrollTo",
      scrollToDescriptor,
    );
  else Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
});
const flavor: PizzaFlavorChoice = {
  _id: "pizza-test" as never,
  documentKey: "pizza-test",
  name: "Calabresa",
  pizzaKind: "savory",
  price: 20,
  options: [
    {
      documentKey: "P",
      label: "Pequena",
      optionType: "pizza_tamanho",
      metadata: { size: "P" },
      price: 20,
      priceStatus: "confirmado",
    },
    {
      documentKey: "M",
      label: "Média",
      optionType: "pizza_tamanho",
      metadata: { size: "M" },
      price: 30,
      priceStatus: "confirmado",
    },
    {
      documentKey: "G",
      label: "Grande",
      optionType: "pizza_tamanho",
      metadata: { size: "G" },
      price: 40,
      priceStatus: "confirmado",
    },
  ],
  fallbackConfiguration: { complementGroups: [], upgrades: [] },
};
const initial: PizzaCartSelection = {
  mode: "single",
  selectedFlavorKind: "savory",
  selectedSize: "M",
  flavor1Key: "pizza-test",
  flavor2Key: null,
  borderKey: "none",
  quantity: 2,
  observation: "Observação revista",
  removedIngredients: { flavor1: [], flavor2: [] },
  selectedComplements: {},
  selectedPreviewComplements: {},
  availableFlavors: [flavor],
};
describe("DEC-343: pizza operacional preserva preço real e fechamento depende do salvamento", () => {
  it.each(["single", "double"] as const)(
    "DEC498 mantém cabeçalho canônico e campo manual depois da identificação: %s",
    async (mode) => {
      const remove = vi.fn();
      render(
        <PizzaBuilder
          open
          mode={mode}
          initialFlavor={flavor}
          flavors={[flavor]}
          initialSelection={{
            ...initial,
            mode,
            flavor2Key: mode === "double" ? flavor.documentKey! : null,
          }}
          editHeaderActions={
            <CatalogItemRemove name="pizza" onRemove={remove} />
          }
          editActions={
            <label>
              Preço unitário
              <input defaultValue="30,00" />
            </label>
          }
          onSave={vi.fn()}
          onAdd={vi.fn()}
          onClose={vi.fn()}
          onBackToList={vi.fn()}
        />,
      );
      const heading = await screen.findByRole("heading", {
        name: mode === "double" ? "Pizza com 2 sabores" : "Calabresa",
      });
      const input = screen.getByLabelText("Preço unitário");
      expect(input.closest("header")).toBeNull();
      expect(input.closest("[data-pizza-content-scroll]")).toBeTruthy();
      expect(
        heading.compareDocumentPosition(input) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      const trash = screen.getByRole("button", { name: "Remover pizza" });
      expect(trash.closest("header")).toBeTruthy();
      expect(trash.closest("[data-pizza-content-scroll]")).toBeNull();
      fireEvent.click(trash);
      expect(remove).toHaveBeenCalledOnce();
    },
  );
  it("DEC493 pesquisa sabores com erros sem escolher pelo operador e preserva numeral da metade", async () => {
    const add = vi.fn();
    render(
      <PizzaBuilder
        open
        mode="double"
        initialFlavor={null}
        flavors={[
          flavor,
          {
            ...flavor,
            _id: "second" as never,
            documentKey: "second",
            name: "Frango",
          },
        ]}
        onAdd={add}
        onClose={vi.fn()}
        onBackToList={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Salgada" }));
    fireEvent.click(await screen.findByRole("button", { name: /Média/ }));
    const search = await screen.findByRole("textbox", {
      name: "Buscar 1ª metade",
    });
    fireEvent.change(search, { target: { value: "calbra" } });
    expect(
      (await screen.findByRole("region", { name: "Outras aproximações" }))
        .textContent,
    ).toContain("Calabresa");
    expect(
      screen
        .getAllByText("1ª metade", { exact: true })
        .every((node) => node.textContent === "1ª metade"),
    ).toBe(true);
    expect(add).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Calabresa.*30,00/ }));
    expect(
      await screen.findByRole("button", { name: "Confirmar 1ª metade" }),
    ).toBeTruthy();
    expect(add).not.toHaveBeenCalled();
  });
  it("DEC463 confirma metades sem preços repetidos e conserva observação e total", async () => {
    const second = {
        ...flavor,
        _id: "second" as never,
        documentKey: "second",
        name: "Frango",
      },
      add = vi.fn();
    render(
      <PizzaBuilder
        open
        mode="double"
        initialFlavor={null}
        flavors={[flavor, second]}
        onAdd={add}
        onClose={vi.fn()}
        onBackToList={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Salgada" }));
    fireEvent.click(await screen.findByRole("button", { name: /Média/ }));
    fireEvent.click(
      await screen.findByRole("button", { name: /Calabresa.*30,00/ }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar 1ª metade" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: /Frango.*30,00/ }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Confirmar 2ª metade" }),
    );
    const observation = await screen.findByRole("textbox", {
      name: "Observação",
    });
    expect(document.activeElement).not.toBe(observation);
    expect(
      screen.getByRole("button", { name: /Calabresa.*Trocar$/ }).textContent,
    ).not.toContain("R$");
    expect(
      screen.getByRole("button", { name: /Frango.*Trocar$/ }).textContent,
    ).not.toContain("R$");
    fireEvent.change(observation, { target: { value: "Bem assada" } });
    fireEvent.click(
      await screen.findByRole("button", { name: /Incluir.*30,00/ }),
    );
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ price: 30, cartObservation: "Bem assada" }),
    );
  });
  it.each(["category", "general"] as const)(
    "DEC455 conserva edição e nome comercial no contexto %s",
    async (nameContext) => {
      const save = vi.fn();
      render(
        <PizzaBuilder
          open
          nameContext={nameContext}
          mode="single"
          initialFlavor={flavor}
          flavors={[flavor]}
          initialSelection={initial}
          onSave={save}
          onAdd={vi.fn()}
          onClose={vi.fn()}
          onBackToList={vi.fn()}
        />,
      );
      expect(
        await screen.findByRole("heading", {
          name: nameContext === "general" ? "Pizza Calabresa" : "Calabresa",
        }),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar alterações · R$ 60,00" }),
      );
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Pizza M - Calabresa", price: 30 }),
        2,
      );
      expect(flavor.name).toBe("Calabresa");
    },
  );
  it("mantém o CTA e o fechamento públicos na edição da sacola sem overrides", async () => {
    const save = vi.fn(),
      close = vi.fn();
    render(
      <PizzaBuilder
        open
        mode="single"
        initialFlavor={flavor}
        flavors={[flavor]}
        initialSelection={initial}
        onSave={save}
        onAdd={vi.fn()}
        onClose={close}
        onBackToList={close}
      />,
    );
    await waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "auto" }),
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Salvar alterações · R$ 60,00",
      }),
    );
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ price: 30 }),
      2,
    );
    expect(close).toHaveBeenCalledOnce();
  });
  it("mostra preço manual, ajuda integrada e CTA de solicitação sem fechar ao confirmar", async () => {
    const save = vi.fn(),
      close = vi.fn();
    render(
      <PizzaBuilder
        open
        mode="single"
        initialFlavor={flavor}
        flavors={[flavor]}
        initialSelection={initial}
        persistedUnitCents={4500}
        editActionLabel="Solicitar alteração"
        closeAfterSave={false}
        footerHelpControl={<button>Ajuda</button>}
        onSave={save}
        onAdd={vi.fn()}
        onClose={close}
        onBackToList={close}
      />,
    );
    const cta = await screen.findByRole("button", {
      name: /Solicitar alteração.*90,00/,
    });
    expect(screen.getByRole("button", { name: "Ajuda" })).toBeTruthy();
    fireEvent.click(cta);
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        price: 30,
        cartPizzaSelection: expect.objectContaining({
          observation: "Observação revista",
        }),
      }),
      2,
    );
    expect(close).not.toHaveBeenCalled();
  });
  it("alterar tamanho recalcula pelo catálogo, sem duplicar o preço autorizado", async () => {
    render(
      <PizzaBuilder
        open
        mode="single"
        initialFlavor={flavor}
        flavors={[flavor]}
        initialSelection={initial}
        persistedUnitCents={4500}
        closeAfterSave={false}
        onSave={vi.fn()}
        onAdd={vi.fn()}
        onClose={vi.fn()}
        onBackToList={vi.fn()}
      />,
    );
    await screen.findByRole("button", { name: /Salvar alterações.*90,00/ });
    fireEvent.click(screen.getAllByRole("button", { name: /Alterar/ })[0]);
    fireEvent.click(await screen.findByRole("button", { name: /Grande/ }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Salvar alterações.*80,00/ }),
      ).toBeTruthy(),
    );
  });
});
