// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { convexTest } from "convex-test";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import schema from "@/convex/schema";
import { OperationalProductPicker } from "./OperationalProductPicker";
import {
  CatalogReadingSurface,
  PizzaTwoFlavorsEntryCard,
  ProductCard,
} from "../page";
const read = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : read(getFunctionName(ref), args),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.classList.remove("dark");
  vi.unstubAllGlobals();
});
beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    value: vi.fn(),
    configurable: true,
  });
  vi.clearAllMocks();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
async function fixture(id = "ART-001") {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("@/convex/_generated/server"),
    "./catalog/alvoradaMigration.ts": () =>
      import("@/convex/catalog/alvoradaMigration"),
    "./catalog/list.ts": () => import("@/convex/catalog/list"),
    "./catalog/customizations.ts": () =>
      import("@/convex/catalog/customizations"),
  });
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const all = await t.query(api.catalog.list.listProducts, {});
  const product = all.find((p) => p.documentalId === id)!;
  const configuration = await t.query(
    api.catalog.customizations.getProductConfiguration,
    { productId: product._id },
  );
  const products = id.startsWith("PIZ")
    ? all.filter((p) => p.documentalId?.startsWith("PIZ"))
    : [product];
  const categories = await t.query(api.catalog.list.listCategories, {});
  read.mockImplementation((name, args) =>
    name?.endsWith("listProducts")
      ? products
      : name.endsWith("listCategories")
        ? categories
        : name.endsWith("getProductConfiguration") &&
            args?.productId === product._id
          ? configuration
          : null,
  );
  const include = vi.fn().mockResolvedValue(undefined);
  return { t, product, products, categories, configuration, include };
}
const view = (props: React.ComponentProps<typeof OperationalProductPicker>) =>
  render(
    <CatalogReadingSurface>
      <OperationalProductPicker {...props} />
    </CatalogReadingSurface>,
  );
function openSearch(root: Pick<typeof screen, "getByRole"> = screen) {
  const nav = root.getByRole("navigation", { name: "Categorias de produtos" });
  const expander = within(nav).queryByRole("button", {
    name: "Expandir categorias",
  });
  if (expander) fireEvent.click(expander);
  fireEvent.click(within(nav).getByRole("button", { name: "Abrir busca" }));
  return root.getByRole("textbox", { name: "Buscar produto" });
}
function mockCategoryRail(rail: HTMLDivElement, button: HTMLButtonElement) {
  Object.defineProperties(rail, {
    clientWidth: { configurable: true, value: 200 },
    scrollWidth: { configurable: true, value: 600 },
  });
  vi.spyOn(rail, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 200, 48),
  );
  vi.spyOn(button, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(300 - rail.scrollLeft, 0, 80, 44),
  );
  const scrollTo = vi.fn((options: ScrollToOptions) => {
    rail.scrollLeft = options.left ?? rail.scrollLeft;
  });
  Object.defineProperty(rail, "scrollTo", {
    configurable: true,
    value: scrollTo,
  });
  return scrollTo;
}
describe("DEC-259 montagem canonica da equipe", () => {
  it("DEC521 combina uma faixa completa e duas linhas sem duplicar categorias nem perder a seleção", async () => {
    const f = await fixture();
    view({ onInclude: f.include });
    const nav = screen.getByRole("navigation", {
      name: "Categorias de produtos",
    });
    expect(
      nav.querySelectorAll("[data-operational-category-rail]"),
    ).toHaveLength(1);
    for (const row of f.categories)
      expect(
        within(nav).getAllByRole("button", { name: row.name }),
      ).toHaveLength(1);
    fireEvent.click(
      within(nav).getByRole("button", { name: "Expandir categorias" }),
    );
    expect(
      nav.querySelectorAll("[data-operational-category-rail]"),
    ).toHaveLength(2);
    for (const row of f.categories)
      expect(
        within(nav).getAllByRole("button", { name: row.name }),
      ).toHaveLength(1);
    const secondary = nav.querySelector(
      '[data-operational-category-rail="secondary"]',
    )!;
    const chosen = f.categories[3];
    fireEvent.click(
      within(secondary as HTMLElement).getByRole("button", {
        name: chosen.name,
      }),
    );
    expect(
      within(nav).getByRole("button", { name: "Abrir busca" }),
    ).toBeTruthy();
    fireEvent.click(
      within(nav).getByRole("button", { name: "Recolher categorias" }),
    );
    expect(
      nav.querySelectorAll("[data-operational-category-rail]"),
    ).toHaveLength(1);
    expect(
      within(nav)
        .getByRole("button", { name: chosen.name })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(f.include).not.toHaveBeenCalled();
  });

  it("DEC521 revela a categoria selecionada só no eixo horizontal e permite deslizar para explorar sem retornar à seleção", async () => {
    const f = await fixture();
    view({ onInclude: f.include });
    const nav = screen.getByRole("navigation", {
      name: "Categorias de produtos",
    });
    const button = within(nav).getByRole("button", {
      name: f.categories[3].name,
    });
    const rail = button.closest<HTMLDivElement>(
      "[data-operational-category-rail]",
    )!;
    const scrollTo = mockCategoryRail(rail, button as HTMLButtonElement);
    const scrollIntoView = vi.fn();
    Object.defineProperty(button, "scrollIntoView", { value: scrollIntoView });
    const pageScroll = vi.spyOn(window, "scrollTo");
    fireEvent.click(button);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 192, behavior: "auto" });
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(pageScroll).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-pressed")).toBe("true");
    scrollTo.mockClear();
    rail.scrollLeft = 250;
    fireEvent.scroll(rail);
    expect(rail.scrollLeft).toBe(250);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(f.include).not.toHaveBeenCalled();
  });

  it("DEC521 Home e End revelam o foco horizontal sem selecionar nem incluir produtos", async () => {
    const f = await fixture();
    view({ onInclude: f.include });
    const nav = screen.getByRole("navigation", {
      name: "Categorias de produtos",
    });
    const rail = nav.querySelector<HTMLDivElement>(
      "[data-operational-category-rail]",
    )!;
    const buttons = within(rail).getAllByRole("button");
    const first = buttons[0] as HTMLButtonElement;
    const last = buttons.at(-1) as HTMLButtonElement;
    const scrollTo = mockCategoryRail(rail, last);
    vi.spyOn(first, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(-rail.scrollLeft, 0, 44, 44),
    );
    act(() => first.focus({ preventScroll: true }));
    fireEvent.keyDown(first, { key: "End" });
    expect(document.activeElement).toBe(last);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 192, behavior: "auto" });
    expect(first.getAttribute("aria-pressed")).toBe("true");
    expect(last.getAttribute("aria-pressed")).toBe("false");
    fireEvent.keyDown(last, { key: "Home" });
    expect(document.activeElement).toBe(first);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "auto" });
    expect(f.include).not.toHaveBeenCalled();
  });

  it("DEC521 pesquisa agrupa os resultados por categoria sem alterar os produtos ou incluir itens", async () => {
    const f = await fixture();
    const otherCategory = f.categories.find(
      (row) => row._id !== f.product.categoryId,
    )!;
    const productCategory = f.categories.find(
      (row) => row._id === f.product.categoryId,
    )!;
    const other = {
      ...f.product,
      _id: "other-product",
      name: `${f.product.name} especial`,
      categoryId: otherCategory._id,
    };
    const products = [f.product, other];
    const original = read.getMockImplementation()!;
    const before = JSON.stringify(products);
    read.mockImplementation((name, args) =>
      name.endsWith("listProducts") ? products : original(name, args),
    );
    view({ onInclude: f.include });
    expect(
      screen.queryByRole("textbox", { name: "Buscar produto" }),
    ).toBeNull();
    fireEvent.change(openSearch(), { target: { value: f.product.name } });
    expect(screen.getByText(/2 resultados para/)).toBeTruthy();
    expect(
      within(
        screen.getByRole("region", { name: productCategory.name }),
      ).getByRole("button", { name: `Incluir ${f.product.name}` }),
    ).toBeTruthy();
    expect(
      within(
        screen.getByRole("region", { name: otherCategory.name }),
      ).getByRole("button", { name: `Incluir ${other.name}` }),
    ).toBeTruthy();
    expect(JSON.stringify(products)).toBe(before);
    expect(f.include).not.toHaveBeenCalled();
  });

  it("DEC521 mantém a seleção inicial pesquisável e fecha sem deixar o foco em controle oculto", async () => {
    const f = await fixture();
    view({
      onInclude: f.include,
      initialSelection: {
        productId: f.product._id as Id<"products">,
        name: f.product.name,
      },
    });
    const search = screen.getByRole("textbox", { name: "Buscar produto" });
    expect((search as HTMLInputElement).value).toBe(f.product.name);
    expect(
      screen.queryByRole("navigation", { name: "Categorias de produtos" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
    expect(document.activeElement).toBe(search);
    fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Todos" }),
    );
    expect(f.include).not.toHaveBeenCalled();
  });

  it("DEC521 mantém a busca acessível quando não existem categorias adicionais", async () => {
    const f = await fixture(),
      original = read.getMockImplementation()!;
    read.mockImplementation((name, args) =>
      name.endsWith("listCategories") ? [] : original(name, args),
    );
    view({ onInclude: f.include });
    expect(
      screen.queryByRole("button", { name: "Expandir categorias" }),
    ).toBeNull();
    const search = openSearch();
    expect(document.activeElement).toBe(search);
    fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Abrir busca" }),
    );
    expect(f.include).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    "DEC455 busca e categoria Pizzas preservam nomes contextuais dia/noite=%s",
    async (night) => {
      const f = await fixture("PIZ-S-001");
      document.documentElement.classList.toggle("dark", night);
      const before = JSON.stringify(f.products);
      view({ onInclude: f.include });
      const search = openSearch();
      fireEvent.change(search, { target: { value: "pizza tradicional" } });
      expect(
        screen.getByRole("button", { name: "Montar Pizza Tradicional" }),
      ).toBeTruthy();
      fireEvent.change(search, { target: { value: "" } });
      fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
      const category = f.categories.find(
        (c) => c._id === f.product.categoryId,
      )!;
      let tab = screen.queryByRole("button", {
        name: category.name,
      });
      if (!tab) {
        fireEvent.click(
          screen.getByRole("button", { name: "Expandir categorias" }),
        );
        tab = screen.getByRole("button", { name: category.name });
      }
      fireEvent.click(tab);
      expect(
        screen.getByRole("button", { name: "Montar Tradicional" }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Montar Pizza Tradicional" }),
      ).toBeNull();
      expect(JSON.stringify(f.products)).toBe(before);
      expect(f.include).not.toHaveBeenCalled();
    },
  );
  it.each([false, true])(
    "DEC455 card público da categoria conserva Tradicional dia/noite=%s",
    async (night) => {
      const f = await fixture("PIZ-S-001");
      document.documentElement.classList.toggle("dark", night);
      render(
        <CatalogReadingSurface>
          <ProductCard
            product={{ ...f.product, source: "structured" }}
            context="category"
            onAdd={vi.fn()}
            onSelect={vi.fn()}
          />
        </CatalogReadingSurface>,
      );
      expect(screen.getByRole("button", { name: "Tradicional" })).toBeTruthy();
      expect(screen.queryByText("Pizza Tradicional")).toBeNull();
    },
  );
  it("DEC436 restringe o catálogo de troca aos produtos elegíveis sem mudar os demais usos", async () => {
    const f = await fixture(),
      original = read.getMockImplementation()!;
    read.mockImplementation((name, args) =>
      name.endsWith("listProducts")
        ? [
            f.product,
            { ...f.product, _id: "outside", name: "Produto fora da troca" },
          ]
        : original(name, args),
    );
    view({ onInclude: f.include, allowedProductIds: [String(f.product._id)] });
    expect(
      screen.getByRole("button", { name: `Incluir ${f.product.name}` }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Incluir Produto fora da troca" }),
    ).toBeNull();
  });
  it("consulta e abrir montagem não grava; pedido precisa estar aberto", async () => {
    const f = await fixture(),
      need = vi.fn(() => true);
    view({ onInclude: f.include, onNeedsOrder: need });
    fireEvent.click(
      screen.getByRole("button", { name: `Incluir ${f.product.name}` }),
    );
    expect(need).toHaveBeenCalledOnce();
    expect(f.include).not.toHaveBeenCalled();
    expect(
      screen.queryByPlaceholderText("Algum detalhe para este item?"),
    ).toBeNull();
  });
  it("preserva retirada, observação e quantidade na inclusão", async () => {
    const f = await fixture();
    view({ onInclude: f.include });
    fireEvent.click(
      screen.getByRole("button", { name: `Incluir ${f.product.name}` }),
    );
    const removal = f.configuration!.complementGroups!.find(
      (group) => group.rules?.interactionType === "removal",
    )!.items[0];
    fireEvent.click(
      screen
        .getAllByRole("button", { name: new RegExp(removal.name, "i") })
        .at(-1)!,
    );
    fireEvent.change(
      screen.getByPlaceholderText("Algum detalhe para este item?"),
      { target: { value: "Bem passado" } },
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: `Aumentar quantidade de ${f.product.name}`,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Incluir ·/ }));
    await waitFor(() => expect(f.include).toHaveBeenCalledOnce());
    expect(f.include.mock.calls[0][0][0]).toMatchObject({
      quantity: 2,
      note: "Bem passado",
      complements: [{ key: removal.documentKey, quantity: 1 }],
      productKey: f.product.documentKey,
    });
    await waitFor(() =>
      expect(
        screen.queryByPlaceholderText("Algum detalhe para este item?"),
      ).toBeNull(),
    );
  });
  it("falha conserva escolhas e bloqueia inclusão repetida durante gravação", async () => {
    const f = await fixture();
    let reject: (reason: Error) => void = () => {};
    f.include.mockImplementationOnce(
      () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    );
    view({ onInclude: f.include });
    fireEvent.click(
      screen.getByRole("button", { name: `Incluir ${f.product.name}` }),
    );
    fireEvent.change(
      screen.getByPlaceholderText("Algum detalhe para este item?"),
      { target: { value: "Preservar" } },
    );
    const submit = screen.getByRole("button", { name: /Incluir ·/ });
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(f.include).toHaveBeenCalledOnce();
    expect(submit.matches(":disabled")).toBe(true);
    reject(new Error("offline"));
    const alert = await screen.findByRole("alert");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(alert.textContent).toContain(
      "Não foi possível confirmar o salvamento. Verifique a conexão e tente novamente.",
    );
    expect(
      (
        screen.getByPlaceholderText(
          "Algum detalhe para este item?",
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Preservar");
    fireEvent.click(submit);
    await waitFor(() => expect(f.include).toHaveBeenCalledTimes(2));
    expect(f.include.mock.calls[1][0]).toEqual(f.include.mock.calls[0][0]);
  });
  it("DEC-347: inclusão no rascunho informa a edição sem anunciar gravação aplicada", async () => {
    const f = await fixture();
    view({
      onInclude: f.include,
      successKind: "info",
      successMessage: "Item incluído na edição.",
    });
    fireEvent.click(
      screen.getByRole("button", { name: `Incluir ${f.product.name}` }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Incluir ·/ }));
    await waitFor(() => expect(f.include).toHaveBeenCalledOnce());
    expect(await screen.findByText("Item incluído na edição.")).toBeTruthy();
    expect(screen.queryByText("Item adicionado.")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.queryByPlaceholderText("Algum detalhe para este item?"),
    ).toBeNull();
  });
  it("DEC-347: fechar inclusão com erro limpa somente o aviso da operação encerrada", async () => {
    const f = await fixture();
    f.include.mockRejectedValueOnce(new Error("offline"));
    view({ onInclude: f.include });
    fireEvent.click(
      screen.getByRole("button", { name: `Incluir ${f.product.name}` }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Incluir ·/ }));
    await screen.findByRole("alert");
    fireEvent.click(
      screen.getByRole("button", { name: "Fechar ficha do produto" }),
    );
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(
      screen.queryByPlaceholderText("Algum detalhe para este item?"),
    ).toBeNull();
    expect(f.include).toHaveBeenCalledOnce();
    expect(screen.queryByText("Item adicionado.")).toBeNull();
  });
  it("produto pendente não apresenta zero nem permite montagem", async () => {
    const f = await fixture();
    const original = read.getMockImplementation()!;
    read.mockImplementation((name, args) =>
      name.endsWith("listProducts")
        ? [
            {
              ...f.product,
              price: 0,
              basePrice: undefined,
              priceFrom: undefined,
              priceStatus: "pendente",
              sellable: false,
            },
          ]
        : original(name, args),
    );
    view({ onInclude: f.include });
    expect(screen.getByText("Preço indisponível")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: `Incluir ${f.product.name}` })
        .matches(":disabled"),
    ).toBe(true);
    expect(screen.queryByText("R$ 0,00")).toBeNull();
  });
  it("pizza abre o montador aprovado, inclusive o caminho de duas metades", async () => {
    const f = await fixture("PIZ-S-001");
    view({ onInclude: f.include });
    fireEvent.click(
      screen
        .getAllByRole("button", { name: "Montar pizza com 2 sabores" })
        .at(-1)!,
    );
    expect(
      await screen.findByRole("heading", { name: "Pizza com 2 sabores" }),
    ).toBeTruthy();
    expect(screen.getAllByText(/Salgada/).length).toBeGreaterThan(0);
    expect(f.include).not.toHaveBeenCalled();
  });
});

describe("DEC-345 — seleção compartilhada do catálogo", () => {
  it("preserva o comportamento público padrão da entrada de pizza", () => {
    const start = vi.fn();
    render(
      <CatalogReadingSurface>
        <PizzaTwoFlavorsEntryCard
          flavors={[
            {
              _id: "public-pizza" as Id<"products">,
              name: "Pizza",
              price: 42,
              pizzaKind: "savory",
            },
          ]}
          onStart={start}
        />
      </CatalogReadingSurface>,
    );
    expect(screen.getByText("R$ 42,00")).toBeTruthy();
    expect(
      screen.getByText("Escolha os sabores e monte do seu jeito."),
    ).toBeTruthy();
    const controls = screen.getAllByRole("button", {
      name: "Montar pizza com 2 sabores",
    });
    expect(controls.every((button) => !button.matches(":disabled"))).toBe(true);
    fireEvent.click(controls.at(-1)!);
    expect(start).toHaveBeenCalledOnce();
  });
  it.each([
    ["dia", "0.9"],
    ["dia", "1"],
    ["dia", "1.14"],
    ["noite", "0.9"],
    ["noite", "1"],
    ["noite", "1.14"],
  ])(
    "permite categoria adicional e busca sem gravar (%s, %s)",
    async (mode, scale) => {
      const f = await fixture();
      const extraCategory = f.categories[3];
      const original = read.getMockImplementation()!;
      read.mockImplementation((name, args) =>
        name.endsWith("listProducts")
          ? [{ ...f.product, categoryId: extraCategory._id }]
          : original(name, args),
      );
      render(
        <div className={mode === "noite" ? "dark" : undefined}>
          <CatalogReadingSurface scaleFactor={scale}>
            <OperationalProductPicker onInclude={f.include} />
          </CatalogReadingSurface>
        </div>,
      );
      const nav = screen.getByRole("navigation", {
        name: "Categorias de produtos",
      });
      expect(
        within(nav).getAllByRole("button", { name: extraCategory.name }),
      ).toHaveLength(1);
      expect(
        within(nav).getAllByRole("button", { pressed: false }),
      ).toHaveLength(f.categories.length);
      const expander = within(nav).getByRole("button", {
        name: "Expandir categorias",
      });
      fireEvent.click(expander);
      expect(expander.getAttribute("aria-expanded")).toBe("true");
      fireEvent.click(
        within(nav).getByRole("button", { name: extraCategory.name }),
      );
      expect(
        within(nav)
          .getByRole("button", { name: extraCategory.name })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      expect(
        screen.queryByRole("textbox", { name: "Buscar produto" }),
      ).toBeNull();
      fireEvent.click(within(nav).getByRole("button", { name: "Abrir busca" }));
      const search = screen.getByRole("textbox", { name: "Buscar produto" });
      expect(document.activeElement).toBe(search);
      expect(
        screen.queryByRole("navigation", { name: "Categorias de produtos" }),
      ).toBeNull();
      fireEvent.change(search, { target: { value: "Não existe" } });
      expect(screen.getByText("Nenhum produto encontrado")).toBeTruthy();
      fireEvent.change(search, { target: { value: f.product.name } });
      expect(
        screen.getByRole("button", { name: `Incluir ${f.product.name}` }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
      expect((search as HTMLInputElement).value).toBe("");
      expect(document.activeElement).toBe(search);
      fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
      expect(
        screen.queryByRole("textbox", { name: "Buscar produto" }),
      ).toBeNull();
      const restoredNav = screen.getByRole("navigation", {
        name: "Categorias de produtos",
      });
      expect(
        within(restoredNav)
          .getByRole("button", { name: extraCategory.name })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      expect(document.activeElement).toBe(
        within(restoredNav).getByRole("button", { name: "Abrir busca" }),
      );
      fireEvent.click(
        within(restoredNav).getByRole("button", {
          name: "Recolher categorias",
        }),
      );
      fireEvent.click(
        within(restoredNav).getByRole("button", { name: "Todos" }),
      );
      expect(
        within(restoredNav)
          .getByRole("button", { name: "Todos" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      expect(f.include).not.toHaveBeenCalled();
    },
  );

  it("cada seletor mantém expansão e termo independentes", async () => {
    const f = await fixture();
    const firstView = view({ onInclude: f.include });
    const secondView = view({ onInclude: f.include });
    const selectors = screen.getAllByRole("navigation", {
      name: "Categorias de produtos",
    });
    const first = within(selectors[0]).getByRole("button", {
      name: "Expandir categorias",
    });
    const second = within(selectors[1]).getByRole("button", {
      name: "Expandir categorias",
    });
    expect(first.getAttribute("aria-controls")).not.toBe(
      second.getAttribute("aria-controls"),
    );
    fireEvent.click(first);
    expect(first.getAttribute("aria-expanded")).toBe("true");
    expect(second.getAttribute("aria-expanded")).toBe("false");
    const firstSearch = openSearch(within(firstView.container));
    fireEvent.change(firstSearch, { target: { value: "Primeira pesquisa" } });
    expect(
      within(secondView.container).queryByRole("textbox", {
        name: "Buscar produto",
      }),
    ).toBeNull();
    const secondSearch = openSearch(within(secondView.container));
    expect((secondSearch as HTMLInputElement).value).toBe("");
    expect((firstSearch as HTMLInputElement).value).toBe("Primeira pesquisa");
    expect(f.include).not.toHaveBeenCalled();
  });

  it("a entrada de duas metades mantém o gate de pedido e disabled", async () => {
    const f = await fixture("PIZ-S-001"),
      need = vi.fn(() => true);
    const { rerender } = view({ onInclude: f.include, onNeedsOrder: need });
    const entry = screen.getByText("Pizza com 2 sabores").closest("article")!;
    expect(entry.parentElement?.className).not.toMatch(/grid|columns/);
    for (const button of within(entry).getAllByRole("button"))
      fireEvent.click(button);
    expect(need).toHaveBeenCalledTimes(4);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(f.include).not.toHaveBeenCalled();
    rerender(
      <CatalogReadingSurface>
        <OperationalProductPicker
          disabled
          onInclude={f.include}
          onNeedsOrder={need}
        />
      </CatalogReadingSurface>,
    );
    for (const button of within(entry).getAllByRole("button")) {
      expect(button.matches(":disabled")).toBe(true);
      fireEvent.click(button);
    }
    expect(need).toHaveBeenCalledTimes(4);
    expect(f.include).not.toHaveBeenCalled();
  });

  it.each(["pendente", "somente P"])(
    "não inventa preço inicial nem libera pizza %s",
    async (state) => {
      const f = await fixture("PIZ-S-001"),
        original = read.getMockImplementation()!;
      read.mockImplementation((name, args) =>
        name.endsWith("listProducts")
          ? [
              {
                ...f.product,
                price: 12,
                basePrice: 12,
                priceFrom: 12,
                sellable: state !== "pendente",
                options: f.product.options.filter(
                  (option) => option.metadata?.size === "P",
                ),
              },
            ]
          : original(name, args),
      );
      view({ onInclude: f.include });
      const entry = screen.getByText("Pizza com 2 sabores").closest("article")!;
      expect(within(entry).getByText("indisponível")).toBeTruthy();
      expect(within(entry).queryByText(/R\$/)).toBeNull();
      for (const button of within(entry).getAllByRole("button"))
        expect(button.matches(":disabled")).toBe(true);
      expect(f.include).not.toHaveBeenCalled();
    },
  );

  it("apresenta somente o preço M/G confirmado de sabores vendáveis", async () => {
    const f = await fixture("PIZ-S-001"),
      original = read.getMockImplementation()!;
    read.mockImplementation((name, args) =>
      name.endsWith("listProducts")
        ? [
            {
              ...f.product,
              priceFrom: 12,
              basePrice: 12,
              options: f.product.options
                .filter((option) => option.metadata?.size === "M")
                .map((option) => ({
                  ...option,
                  price: 73.5,
                  priceStatus: "confirmado",
                })),
            },
            {
              ...f.product,
              _id: "pendente",
              documentKey: "pendente",
              sellable: false,
              options: f.product.options.map((option) => ({
                ...option,
                price: 1,
              })),
            },
          ]
        : original(name, args),
    );
    view({ onInclude: f.include });
    const entry = screen.getByText("Pizza com 2 sabores").closest("article")!;
    expect(within(entry).getByText("R$ 73,50")).toBeTruthy();
    expect(
      within(entry)
        .getAllByRole("button")
        .every((button) => !button.matches(":disabled")),
    ).toBe(true);
    expect(f.include).not.toHaveBeenCalled();
  });
});
