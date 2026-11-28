// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { getFunctionName } from "convex/server";
import { OperationalSaleEntry } from "./OperationalSaleEntry";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
const product = {
  _id: "bread",
  name: "Pão francês",
  documentalId: "4001",
  categoryId: "food",
  price: 1,
  active: true,
  sellable: true,
  featured: true,
  hasOptions: false,
  options: [],
};
const imageFixture = vi.hoisted(() => ({
  products: null as unknown[] | null,
  configurations: {} as Record<string, unknown>,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "catalog/list:listProducts"
        ? (imageFixture.products ?? [product])
        : (imageFixture.configurations[
            (args as { productId?: string })?.productId ?? ""
          ] ?? {
            complementGroups: [],
            upgrades: [],
            pizzaConfiguration: null,
          }),
}));
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  imageFixture.products = null;
  imageFixture.configurations = {};
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
  vi.unstubAllGlobals();
});
it.each(["pao frances", "PÃO FRANCES", "pao francez", "pao frnaces"])(
  "finds %s without adding or changing the stored product name",
  (query) => {
    const include = vi.fn();
    render(
      <CatalogOperationFeedbackProvider>
        <OperationalSaleEntry onInclude={include} />
      </CatalogOperationFeedbackProvider>,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
      target: { value: query },
    });
    expect(screen.getByRole("button", { name: /Pão francês/ })).toBeTruthy();
    expect(include).not.toHaveBeenCalled();
  },
);
it("does not approximate a mistyped numeric product code", () => {
  render(
    <CatalogOperationFeedbackProvider>
      <OperationalSaleEntry onInclude={vi.fn()} />
    </CatalogOperationFeedbackProvider>,
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "4002" },
  });
  expect(screen.queryByRole("button", { name: /Pão francês/ })).toBeNull();
});

it.each([
  "pizza",
  "tradicional",
  "pizza tradicional",
  "pizza tradiconal",
  "PIZ-S-001",
])(
  "DEC455 encontra Pizza Tradicional por %s sem alterar cadastro ou lançar item",
  (query) => {
    const snapshot = JSON.parse(
      readFileSync(".codex/qa/453-catalog.json", "utf8"),
    );
    imageFixture.products = snapshot.products;
    const before = JSON.stringify(snapshot.products);
    const include = vi.fn();
    render(
      <CatalogOperationFeedbackProvider>
        <OperationalSaleEntry onInclude={include} />
      </CatalogOperationFeedbackProvider>,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
      target: { value: query },
    });
    expect(
      screen.getByRole("button", { name: /^Pizza Tradicional\s*R\$/ }),
    ).toBeTruthy();
    expect(JSON.stringify(snapshot.products)).toBe(before);
    expect(include).not.toHaveBeenCalled();
  },
);

it.each([false, true])(
  "DEC455 mostra o nome completo na ficha operacional dia/noite=%s e conserva payload e preço",
  async (night) => {
    const snapshot = JSON.parse(
      readFileSync(".codex/qa/453-catalog.json", "utf8"),
    );
    imageFixture.products = snapshot.products;
    imageFixture.configurations = snapshot.configurations;
    const original = JSON.stringify(snapshot);
    const selected = snapshot.products.find(
      (p: { documentalId: string }) => p.documentalId === "PIZ-S-001",
    );
    document.documentElement.classList.toggle("dark", night);
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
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
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      value: vi.fn(),
      configurable: true,
    });
    const include = vi.fn().mockResolvedValue(undefined);
    render(
      <CatalogOperationFeedbackProvider>
        <OperationalSaleEntry onInclude={include} />
      </CatalogOperationFeedbackProvider>,
    );
    const search = screen.getByRole("textbox", { name: "Buscar produto" });
    fireEvent.change(search, { target: { value: "pizza tradicional" } });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(
      await screen.findByRole("heading", { name: "Pizza Tradicional" }),
    ).toBeTruthy();
    expect(
      (await screen.findByRole("img", { name: "Tradicional" })).getAttribute(
        "src",
      ),
    ).toBe("/catalog/pizzas/tradicional-v1.jpg");
    expect(include).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Incluir · R$ 50,00" }));
    await waitFor(() => expect(include).toHaveBeenCalledOnce());
    expect(
      (
        screen.getByRole("textbox", {
          name: "Buscar produto",
        }) as HTMLInputElement
      ).value,
    ).toBe("");
    expect(screen.queryByRole("button", { name: /^Adicionar/ })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(search));
    expect(include.mock.calls[0][0][0]).toMatchObject({
      productKey: selected.documentKey,
      quantity: 1,
      expectedUnitCents: 5000,
      pizza: { mode: "single", size: "M", flavorKeys: [selected.documentKey] },
    });
    expect(JSON.stringify(snapshot)).toBe(original);
  },
);

function configureFixture(night = false) {
  const snapshot = JSON.parse(
    readFileSync(".codex/qa/453-catalog.json", "utf8"),
  );
  imageFixture.products = snapshot.products;
  imageFixture.configurations = snapshot.configurations;
  document.documentElement.classList.toggle("dark", night);
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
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
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    value: vi.fn(),
    configurable: true,
  });
  return snapshot;
}

it.each([
  [false, "PIZ-S-001"],
  [true, "PIZ-S-001"],
  [false, "LAN-005"],
  [true, "LAN-005"],
  [false, "SUC-001"],
  [true, "SUC-001"],
] as const)(
  "DEC456 Incluir lança a ficha uma vez com a quantidade escolhida e retorna à busca (%s/%s)",
  async (night, code) => {
    const snapshot = configureFixture(night);
    const chosen = snapshot.products.find(
      (p: { documentalId: string }) => p.documentalId === code,
    );
    const include = vi.fn().mockResolvedValue(undefined);
    render(
      <CatalogOperationFeedbackProvider>
        <OperationalSaleEntry onInclude={include} />
      </CatalogOperationFeedbackProvider>,
    );
    const search = screen.getByRole("textbox", { name: "Buscar produto" });
    fireEvent.change(search, { target: { value: code } });
    fireEvent.keyDown(search, { key: "Enter" });
    await screen.findByRole("img", { name: chosen.name });
    fireEvent.click(
      screen.getByRole("button", {
        name: `Aumentar quantidade de ${code.startsWith("PIZ") ? "pizza" : chosen.name}`,
      }),
    );
    const note = screen.getByPlaceholderText(/Algum detalhe|Alguma observação/);
    fireEvent.change(note, {
      target: { value: "Conferir quantidade da ficha" },
    });
    if (code.startsWith("PIZ"))
      fireEvent.click(screen.getByRole("button", { name: "Sem orégano" }));
    expect(include).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Incluir ·/ }));
    await waitFor(() => expect(include).toHaveBeenCalledOnce());
    const item = include.mock.calls[0][0][0];
    expect(item).toMatchObject({
      productKey: chosen.documentKey,
      quantity: 2,
      note: "Conferir quantidade da ficha",
    });
    if (code.startsWith("PIZ"))
      expect(item.pizza).toMatchObject({
        size: "M",
        removed: { flavor1: [expect.stringMatching(/orégano/i)] },
      });
    if (code === "SUC-001") expect(item.optionKey).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect((search as HTMLInputElement).value).toBe("");
    expect(screen.queryByRole("textbox", { name: "Quantidade" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Adicionar/ })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(search));
  },
);

it("DEC456 bloqueia clique duplo e conserva a pizza configurada após falha para repetir Incluir", async () => {
  configureFixture();
  let reject!: (reason: Error) => void;
  const include = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<void>((_, fail) => {
          reject = fail;
        }),
    )
    .mockResolvedValue(undefined);
  render(
    <CatalogOperationFeedbackProvider>
      <OperationalSaleEntry onInclude={include} />
    </CatalogOperationFeedbackProvider>,
  );
  const search = screen.getByRole("textbox", { name: "Buscar produto" });
  fireEvent.change(search, { target: { value: "pizza tradicional" } });
  fireEvent.keyDown(search, { key: "Enter" });
  await screen.findByRole("heading", { name: "Pizza Tradicional" });
  fireEvent.click(
    screen.getByRole("button", { name: "Aumentar quantidade de pizza" }),
  );
  fireEvent.change(
    screen.getByPlaceholderText(/Algum detalhe|Alguma observação/),
    {
      target: { value: "Manter montagem" },
    },
  );
  const confirm = screen.getByRole("button", { name: /^Incluir ·/ });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(include).toHaveBeenCalledOnce();
  reject(new Error("offline"));
  await screen.findByRole("alert");
  expect(
    screen.getByRole("heading", { name: "Pizza Tradicional" }),
  ).toBeTruthy();
  expect(
    (
      screen.getByPlaceholderText(
        /Algum detalhe|Alguma observação/,
      ) as HTMLTextAreaElement
    ).value,
  ).toBe("Manter montagem");
  expect(screen.getByText("02")).toBeTruthy();
  await waitFor(() => expect(confirm.matches(":disabled")).toBe(false));
  fireEvent.click(confirm);
  await waitFor(() => expect(include).toHaveBeenCalledTimes(2));
  expect(include.mock.calls[1]).toEqual(include.mock.calls[0]);
  await waitFor(() => expect(document.activeElement).toBe(search));
});

it.each([false, true])(
  "DEC456 lança o peso da ficha sem substituir por 01 (%s)",
  async (night) => {
    configureFixture(night);
    imageFixture.products = [
      {
        ...product,
        name: "Mucarela",
        saleUnit: "kg",
        price: 80,
        hasSizes: true,
        sizes: [{ label: "Único", price: 80 }],
      },
    ];
    imageFixture.configurations = {};
    const include = vi.fn().mockResolvedValue(undefined);
    render(
      <CatalogOperationFeedbackProvider>
        <OperationalSaleEntry onInclude={include} />
      </CatalogOperationFeedbackProvider>,
    );
    const search = screen.getByRole("textbox", { name: "Buscar produto" });
    fireEvent.change(search, { target: { value: "Mucarela" } });
    fireEvent.keyDown(search, { key: "Enter" });
    const weight = await screen.findByRole("textbox", {
      name: "Peso em kg de Mucarela",
    });
    fireEvent.change(weight, { target: { value: "0,250" } });
    fireEvent.click(screen.getByRole("button", { name: /^Incluir ·/ }));
    await waitFor(() => expect(include).toHaveBeenCalledOnce());
    expect(include.mock.calls[0][0][0]).toMatchObject({
      quantity: 0.25,
      expectedUnitCents: 8000,
    });
    await waitFor(() => expect(document.activeElement).toBe(search));
    expect((search as HTMLInputElement).value).toBe("");
  },
);
it("reveals quantity and Add only after selection; success collapses and returns search focus", async () => {
  const include = vi.fn().mockResolvedValue(undefined);
  render(
    <CatalogOperationFeedbackProvider>
      <OperationalSaleEntry onInclude={include} />
    </CatalogOperationFeedbackProvider>,
  );
  expect(screen.queryByText("Pão francês")).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Quantidade" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: /^Adicionar(?: ·|$)/ }),
  ).toBeNull();
  const search = screen.getByRole("textbox", { name: "Buscar produto" });
  fireEvent.change(search, { target: { value: "P" } });
  expect(screen.queryByRole("textbox", { name: "Quantidade" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: /^Adicionar(?: ·|$)/ }),
  ).toBeNull();
  fireEvent.change(search, { target: { value: "4001" } });
  fireEvent.click(screen.getByRole("button", { name: /Pão francês/ }));
  const qty = screen.getByRole("textbox", {
    name: "Quantidade",
  }) as HTMLInputElement;
  await waitFor(() => expect(document.activeElement).toBe(qty));
  expect(qty.value).toBe("01");
  expect(qty.selectionEnd).toBe(2);
  expect(include).not.toHaveBeenCalled();
  fireEvent.change(qty, { target: { value: "15" } });
  fireEvent.click(screen.getByRole("button", { name: /^Adicionar(?: ·|$)/ }));
  await waitFor(() => expect(include).toHaveBeenCalledTimes(1));
  expect(include.mock.calls[0][0][0].quantity).toBe(15);
  await waitFor(() =>
    expect(screen.queryByRole("textbox", { name: "Quantidade" })).toBeNull(),
  );
  expect((search as HTMLInputElement).value).toBe("");
  await waitFor(() => expect(document.activeElement).toBe(search));
  fireEvent.change(search, { target: { value: "P" } });
  expect(screen.queryByRole("textbox", { name: "Quantidade" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: /^Adicionar(?: ·|$)/ }),
  ).toBeNull();
});
it("keeps selection and qty after failed launch; prevents double submit", async () => {
  let reject!: (error: Error) => void;
  const include = vi.fn(
    () =>
      new Promise<void>((_, r) => {
        reject = r;
      }),
  );
  render(
    <CatalogOperationFeedbackProvider>
      <OperationalSaleEntry onInclude={include} />
    </CatalogOperationFeedbackProvider>,
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "Pão" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Pão francês/ }));
  const button = screen.getByRole("button", { name: /^Adicionar(?: ·|$)/ });
  await waitFor(() =>
    expect((button as HTMLButtonElement).disabled).toBe(false),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Quantidade" }), {
    target: { value: "8" },
  });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(include).toHaveBeenCalledTimes(1);
  reject(new Error("offline"));
  await waitFor(() =>
    expect((button as HTMLButtonElement).disabled).toBe(false),
  );
  expect(
    (screen.getByRole("textbox", { name: "Quantidade" }) as HTMLInputElement)
      .value,
  ).toBe("8");
});
it("clearing a pending selection releases confirmation and hides the entry controls", async () => {
  const pending = vi.fn();
  const include = vi.fn();
  render(
    <CatalogOperationFeedbackProvider>
      <OperationalSaleEntry onInclude={include} onPendingChange={pending} />
    </CatalogOperationFeedbackProvider>,
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "Pão" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Pão francês/ }));
  await waitFor(() => expect(pending).toHaveBeenLastCalledWith(true));
  fireEvent.change(screen.getByRole("textbox", { name: "Quantidade" }), {
    target: { value: "1,5" },
  });
  expect(
    (
      screen.getByRole("button", {
        name: /^Adicionar(?: ·|$)/,
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.keyDown(screen.getByRole("textbox", { name: "Quantidade" }), {
    key: "Enter",
  });
  expect(include).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
  await waitFor(() => expect(pending).toHaveBeenLastCalledWith(false));
  expect(screen.queryByRole("textbox", { name: "Quantidade" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: /^Adicionar(?: ·|$)/ }),
  ).toBeNull();
});

it.each([
  [false, "PIZ-S-001", "/catalog/pizzas/tradicional-v1.jpg"],
  [true, "PIZ-S-001", "/catalog/pizzas/tradicional-v1.jpg"],
  [false, "LAN-005", "/catalog/lanches/x-salada-v1.jpg"],
  [true, "LAN-005", "/catalog/lanches/x-salada-v1.jpg"],
  [false, "SUC-001", "/catalog/lote-300/suco-acerola-copo-500ml-v1.jpg"],
  [true, "SUC-001", "/catalog/lote-300/suco-acerola-copo-500ml-v1.jpg"],
] as const)(
  "DEC453 mostra a foto aprovada na configuração de %s/%s sem lançar o item",
  async (night, code, image) => {
    const snapshot = JSON.parse(
      readFileSync(".codex/qa/453-catalog.json", "utf8"),
    ) as {
      products: Array<{ _id: string; documentalId: string; name: string }>;
      configurations: Record<string, unknown>;
    };
    imageFixture.products = snapshot.products;
    imageFixture.configurations = snapshot.configurations;
    const selected = snapshot.products.find((p) => p.documentalId === code)!;
    document.documentElement.classList.toggle("dark", night);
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
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      value: vi.fn(),
      configurable: true,
    });
    const include = vi.fn();
    render(
      <CatalogOperationFeedbackProvider>
        <OperationalSaleEntry onInclude={include} />
      </CatalogOperationFeedbackProvider>,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
      target: { value: code },
    });
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(selected.name) }),
    );
    const photo = await screen.findByRole("img", { name: selected.name });
    expect(photo.getAttribute("src")).toBe(image);
    expect(include).not.toHaveBeenCalled();
    expect(selected).not.toHaveProperty("imageUrl");
  },
);

it("DEC493 encontra produto por grafia imperfeita e separa aproximação fraca sem incluir automaticamente", () => {
  imageFixture.products = [{ ...product, _id: "calabresa", name: "Calabresa" }];
  const include = vi.fn();
  render(
    <CatalogOperationFeedbackProvider>
      <OperationalSaleEntry onInclude={include} />
    </CatalogOperationFeedbackProvider>,
  );
  const search = screen.getByRole("textbox", { name: "Buscar produto" });
  fireEvent.change(search, { target: { value: "calbra" } });
  expect(
    screen.getByRole("region", { name: "Outras aproximações" }).textContent,
  ).toContain("Calabresa");
  expect(include).not.toHaveBeenCalled();
  fireEvent.change(search, { target: { value: "calbres" } });
  expect(screen.getByRole("button", { name: /Calabresa/ })).toBeTruthy();
  expect(
    screen.queryByRole("region", { name: "Outras aproximações" }),
  ).toBeNull();
  expect(include).not.toHaveBeenCalled();
});
it("DEC462 permite iniciar dois sabores no PDV com o mesmo montador do catálogo", async () => {
  const snapshot = JSON.parse(
    readFileSync(".codex/qa/453-catalog.json", "utf8"),
  );
  imageFixture.products = snapshot.products.map((p: { _id: string }) => ({
    ...p,
    catalogPizzaKind:
      snapshot.configurations[p._id]?.pizzaConfiguration?.pizzaKind,
  }));
  imageFixture.configurations = snapshot.configurations;
  const include = vi.fn();
  render(
    <CatalogOperationFeedbackProvider>
      <OperationalSaleEntry onInclude={include} />
    </CatalogOperationFeedbackProvider>,
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "dois sabores" },
  });
  expect(screen.queryByText("Nenhum produto encontrado")).toBeNull();
  fireEvent.click(
    screen.getAllByRole("button", { name: "Montar pizza com 2 sabores" })[0],
  );
  expect(await screen.findByRole("button", { name: "Doce" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Salgada" })).toBeTruthy();
  expect(include).not.toHaveBeenCalled();
});
