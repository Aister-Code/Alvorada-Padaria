// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ThemeProvider } from "@/components/providers/theme";
import { initialMerchandising } from "@/convex/catalog/merchandisingUtils";
import { initialHighlights } from "@/convex/catalog/highlightsUtils";
import CatalogPage from "./page";

// This suite exercises catalog surfaces; the app supplies this context in App.tsx.
// Keep the real chat entry/alerts mounted, with their context boundary simulated.
const nativeChat = vi.hoisted(() => ({
  activeScope: null,
  activeTarget: null,
  activeThreadId: null,
  openChat: vi.fn(),
  closeChat: vi.fn(),
  closeChatForScope: vi.fn(),
  notifyArrival: vi.fn(),
}));
vi.mock("../chat/NativeChatProvider", () => ({
  useNativeChat: () => nativeChat,
}));

const pizzas = vi.hoisted(() => [
  {
    _id: "test-savory",
    documentKey: "PIZ-S-TEST",
    name: "Calabresa",
    description: "Calabresa, cebola e queijo.",
    price: 50,
  },
  {
    _id: "test-sweet",
    documentKey: "PIZ-D-TEST",
    name: "Chocolate",
    description: "Chocolate e queijo.",
    price: 55,
  },
  {
    _id: "test-savory-second",
    documentKey: "PIZ-S-SECOND",
    name: "Marguerita",
    description: "Tomate, queijo e manjericão.",
    price: 50,
  },
  {
    _id: "test-sweet-second",
    documentKey: "PIZ-D-SECOND",
    name: "Dois Amores",
    description: "Chocolate branco e chocolate ao leite.",
    price: 55,
  },
]);
const categories = vi.hoisted(() => [
  "Padaria",
  "Lanches",
  "Bebidas",
  "Porções",
  "Caldos",
  "Conveniência",
]);
const ordinaryProducts = vi.hoisted(() =>
  [
    "Padaria",
    "Lanches",
    "Bebidas",
    "Porções",
    "Caldos",
    "Conveniência",
  ].flatMap((category, index) =>
    (category === "Conveniência" ? ["un", "pct", "kg"] : ["un"]).map(
      (saleUnit) => ({
        _id: `test-product-${index}-${saleUnit}`,
        categoryId: `test-category-${index}`,
        documentKey: `TEST-${index}-${saleUnit}`,
        name: `Produto ${category} ${saleUnit}`,
        description: "Produto de teste do catálogo.",
        price: 12,
        saleUnit,
      }),
    ),
  ),
);
vi.mock("convex/react", () => ({
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args?: { categoryId?: string },
  ) => {
    switch (getFunctionName(reference)) {
      case "catalog/categories:list":
        return [
          { _id: "test-pizzas", name: "Pizzas" },
          ...categories.map((name, index) => ({
            _id: `test-category-${index}`,
            name,
          })),
        ];
      case "catalog/products:listByCategory":
        return args?.categoryId === "test-pizzas"
          ? pizzas
          : ordinaryProducts.filter(
              (product) => product.categoryId === args?.categoryId,
            );
      case "catalog/list:listProducts":
        return [...pizzas, ...ordinaryProducts];
      case "catalog/attendance:getMerchandising":
        return initialMerchandising;
      case "catalog/highlights:get":
        return initialHighlights;
      default:
        return undefined;
    }
  },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  history.replaceState(null, "", "/cardapio?catalogDaypartPreview=night");
  document.documentElement.className = "";
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.scrollTo = vi.fn();
  window.scrollTo = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.className = "";
});

async function openPizzas(theme: string) {
  localStorage.setItem("theme", theme);
  render(
    <ThemeProvider>
      <CatalogPage />
    </ThemeProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Pizzas" }));
  await screen.findAllByRole("button", {
    name: "Montar pizza com 2 sabores",
  });
}

async function expectOnlyHelp(name: "Ajuda" | "Abrir ajuda") {
  await waitFor(
    () => {
      expect(
        screen.getAllByRole("button", { name: /^(Ajuda|Abrir ajuda)$/ }),
      ).toHaveLength(1);
      expect(screen.getByRole("button", { name })).toBeTruthy();
      const help = screen.getByRole("button", { name });
      const dock = help.closest("[data-catalog-bottom-dock]");
      expect(help.getAttribute("data-catalog-help-trigger")).toBe(
        dock
          ? help.closest('[data-catalog-help-surface="bag"]')
            ? "dock"
            : "dockIcon"
          : "contextual",
      );
      if (dock) expect(help.style.bottom).toBe("");
      expect(help.closest("[data-catalog-help-surface]")).toBeTruthy();
      expect(help.closest("header")).toBeNull();
    },
    { timeout: 5000 },
  );
}

describe("one Help action per active catalog surface", () => {
  it.each(
    ordinaryProducts.flatMap((product) =>
      ["light", "dark"].map((theme) => [
        theme,
        product.name,
        product.categoryId,
      ]),
    ),
  )(
    "keeps one lower Help for %s, %s, including sale units",
    async (theme, name, categoryId) => {
      localStorage.setItem("theme", theme);
      render(
        <ThemeProvider>
          <CatalogPage />
        </ThemeProvider>,
      );
      const category = categories[Number(categoryId.split("-").at(-1))];
      if (!screen.queryByRole("button", { name: category })) {
        fireEvent.click(
          screen.getByRole("button", { name: "Expandir categorias" }),
        );
      }
      fireEvent.click(await screen.findByRole("button", { name: category }));
      fireEvent.click(
        await screen.findByRole("button", { name: `Ver detalhes de ${name}` }),
      );
      await expectOnlyHelp("Abrir ajuda");
      fireEvent.click(screen.getByRole("button", { name: "Abrir ajuda" }));
      await screen.findByRole("heading", { name: "Ajuda" });
      expect(
        screen.queryByRole("button", { name: /^(Ajuda|Abrir ajuda)$/ }),
      ).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
      await expectOnlyHelp("Abrir ajuda");
    },
  );
  it.each([
    ["light", "Salgada", "Calabresa"],
    ["dark", "Salgada", "Calabresa"],
    ["light", "Doce", "Chocolate"],
    ["dark", "Doce", "Chocolate"],
  ])(
    "keeps lower Help alone across both pizza halves and the price dock: %s, %s",
    async (theme, kind, flavor) => {
      await openPizzas(theme);
      fireEvent.click(
        screen
          .getAllByRole("button", {
            name: "Montar pizza com 2 sabores",
          })
          .at(-1)!,
      );
      await expectOnlyHelp("Abrir ajuda");
      fireEvent.click(screen.getByRole("button", { name: kind }));
      await expectOnlyHelp("Abrir ajuda");
      fireEvent.click(
        await screen.findByRole("button", {
          name: /^Média/,
        }),
      );
      await screen.findByRole("textbox", { name: "Buscar 1ª metade" });
      await expectOnlyHelp("Abrir ajuda");

      fireEvent.click(screen.getByRole("button", { name: "Abrir ajuda" }));
      await screen.findByRole("heading", { name: "Ajuda" });
      expect(
        screen.queryByRole("button", { name: /^(Ajuda|Abrir ajuda)$/ }),
      ).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
      await expectOnlyHelp("Abrir ajuda");

      const assembly = screen.getByRole("region", { name: "Monte sua pizza" });
      const firstFlavors = await within(assembly).findAllByRole("button", {
        name: new RegExp(flavor),
      });
      fireEvent.click(
        firstFlavors.find((button) =>
          within(button).queryByText(flavor, { exact: true }),
        )!,
      );
      await expectOnlyHelp("Abrir ajuda");
      await screen.findByRole("button", { name: "Confirmar 1ª metade" });
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar 1ª metade" }),
      );
      await screen.findByRole("textbox", { name: "Buscar 2ª metade" });
      await expectOnlyHelp("Abrir ajuda");
      fireEvent.click(
        within(assembly)
          .getAllByRole("button", {
            name: new RegExp(kind === "Salgada" ? "Marguerita" : "Dois Amores"),
          })
          .at(-1)!,
      );
      await screen.findByRole("button", { name: "Confirmar 2ª metade" });
      await expectOnlyHelp("Abrir ajuda");
    },
    20_000,
  );

  it.each(["light", "dark"])(
    "preserves the sole Help action on a single pizza in %s",
    async (theme) => {
      await openPizzas(theme);
      fireEvent.click(
        screen.getByRole("button", {
          name: "Montar Calabresa em um sabor",
        }),
      );
      await screen.findByRole("region", { name: "Personalizar pizza" });
      await expectOnlyHelp("Abrir ajuda");
      expect(
        screen.getByRole("button", { name: /^Incluir · R\$/ }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /^Incluir · R\$/ }));
      await waitFor(
        () =>
          expect(
            screen.queryByRole("region", { name: "Personalizar pizza" }),
          ).toBeNull(),
        { timeout: 5000 },
      );
      fireEvent.click(
        await screen.findByRole("button", { name: /Ver sacola: 01 item/ }),
      );
      await expectOnlyHelp("Abrir ajuda");
      fireEvent.click(screen.getByRole("button", { name: /^Editar Pizza/ }));
      await screen.findByRole("button", { name: "Voltar para a sacola" });
      await expectOnlyHelp("Abrir ajuda");
    },
  );

  it("keeps integrated Help independent from the purchase action", async () => {
    await openPizzas("light");
    fireEvent.click(
      screen.getByRole("button", { name: "Montar Calabresa em um sabor" }),
    );
    await expectOnlyHelp("Abrir ajuda");
    const help = screen.getByRole("button", { name: "Abrir ajuda" });
    const action = screen.getByRole("button", { name: /^Incluir · R\$/ });
    const group = help.closest("[data-catalog-integrated-action]");
    expect(group?.contains(action)).toBe(true);
    expect(action.contains(help)).toBe(false);
    fireEvent.click(help);
    await screen.findByRole("heading", { name: "Ajuda" });
    expect(screen.queryByRole("button", { name: /Ver sacola:/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    await expectOnlyHelp("Abrir ajuda");
    fireEvent.click(screen.getByRole("button", { name: /^Incluir · R\$/ }));
    await screen.findByRole("button", { name: /Ver sacola: 01 item/ });
  });
});
