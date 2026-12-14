// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { convexTest } from "convex-test";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import { OperationalItemEditor } from "./OperationalItemEditor";
import {
  bagUnavailableMessage,
  type BagInput,
} from "@/convex/catalog/bagContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { resolveOperationalItem } from "@/convex/catalog/bagResolver";
import { CatalogReadingSurface } from "../page";
import userEvent from "@testing-library/user-event";
const read = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : read(getFunctionName(ref), args),
}));
afterEach(() => {
  cleanup();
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

async function fixture(
  pizza: false | "single" | "double" = false,
  feedbackOwner: "editor" | "caller" = "editor",
) {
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
  const products = await t.query(api.catalog.list.listProducts, {});
  const product = products.find(
    (p) => p.documentalId === (pizza ? "PIZ-S-001" : "ART-001"),
  )!;
  const configurations = await Promise.all(
    products.map((p) =>
      t.query(api.catalog.customizations.getProductConfiguration, {
        productId: p._id,
      }),
    ),
  );
  const config = configurations[products.indexOf(product)]!,
    removal = config.complementGroups!.find(
      (g) => g.rules?.interactionType === "removal",
    )!.items[0];
  const pizzas = products
    .filter((p) => p.documentalId?.startsWith("PIZ-S-"))
    .slice(0, 2);
  let input: BagInput = {
    itemKey: "editing",
    productKey: product.documentKey!,
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: pizza ? [] : [{ key: removal.documentKey!, quantity: 1 }],
    upgradeKey: null,
    note: "Bem passado",
    expectedUnitCents: 0,
    pizza: pizza
      ? {
          mode: pizza,
          size: "G",
          flavorKeys: pizzas
            .slice(0, pizza === "single" ? 1 : 2)
            .map((p) => p.documentKey!),
          borderKey: "none",
          removed: { flavor1: [removal.name], flavor2: [] },
          previewComplements: [],
        }
      : null,
  };
  const resolved = await t.run((ctx) => resolveOperationalItem(ctx, input));
  input = { ...input, expectedUnitCents: resolved.unitCents };
  let draft = {
    input,
    revision: "original",
    item: {
      _id: "item",
      produtoId: product._id,
      configurationSnapshot: resolved,
    },
  };
  read.mockImplementation((name, args) =>
    name.endsWith("cart:draft")
      ? draft
      : name.endsWith("listProducts")
        ? products
        : name.endsWith("getProductConfiguration")
          ? configurations[products.findIndex((p) => p._id === args.productId)]
          : null,
  );
  const save = vi.fn().mockResolvedValue(undefined),
    close = vi.fn(),
    remove = vi.fn();
  const props = {
    credential: "a".repeat(64),
    unit: "matriz",
    pedidoId: "order" as Id<"pedidos">,
    itemId: "item" as Id<"itensPedido">,
    feedbackOwner,
    onSave: save,
    onClose: close,
  };
  const ui = (
    <CatalogReadingSurface>
      <OperationalItemEditor {...props} />
    </CatalogReadingSurface>
  );
  return {
    input,
    removal,
    save,
    close,
    remove,
    removeUi: (
      <CatalogReadingSurface>
        <OperationalItemEditor {...props} onRemove={remove} />
      </CatalogReadingSurface>
    ),
    ui,
    stagedUi: (initialInput: BagInput) => (
      <CatalogReadingSurface>
        <OperationalItemEditor {...props} initialInput={initialInput} />
      </CatalogReadingSurface>
    ),
    update: () => {
      draft = {
        ...draft,
        input: { ...input, note: "Outra aba", quantity: 9 },
        revision: "changed",
      };
    },
  };
}
describe("DEC-261 edição com montagem canônica", () => {
  it.each([false, "single"] as const)(
    "DEC462 retirada usa ação canônica na ficha %s sem salvar ou fechar antecipadamente",
    async (pizza) => {
      const f = await fixture(pizza);
      render(f.removeUi);
      fireEvent.click(await screen.findByRole("button", { name: /^Remover / }));
      expect(f.remove).toHaveBeenCalledOnce();
      expect(f.save).not.toHaveBeenCalled();
      expect(f.close).not.toHaveBeenCalled();
    },
  );
  it("DEC-461 reabre as opções do rascunho sem substituir pela versão persistida", async () => {
    const f = await fixture();
    render(
      f.stagedUi({
        ...f.input,
        quantity: 3,
        note: "Rascunho preservado",
        complements: [],
      }),
    );
    expect(
      (
        screen.getByPlaceholderText(
          "Algum detalhe para este item?",
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Rascunho preservado");
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações/ }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][0]).toMatchObject({
      quantity: 3,
      note: "Rascunho preservado",
      complements: [],
    });
  });
  it("reabre retirada, observação e quantidade registradas para salvar sem perda", async () => {
    const f = await fixture();
    render(f.ui);
    expect(
      (
        screen.getByPlaceholderText(
          "Algum detalhe para este item?",
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Bem passado");
    const saveControl = screen.getByRole("button", {
      name: /Salvar alterações/,
    });
    expect(saveControl.textContent).not.toContain("·");
    expect(saveControl.firstElementChild?.classList.contains("flex-col")).toBe(
      true,
    );
    const integrated = saveControl.closest("[data-catalog-integrated-action]");
    const help = screen.getByRole("button", { name: "Abrir ajuda" });
    expect(integrated?.contains(help)).toBe(true);
    expect(saveControl.contains(help)).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações/ }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0]).toEqual([
      expect.objectContaining({
        itemKey: "editing",
        quantity: 2,
        note: "Bem passado",
        complements: [{ key: f.removal.documentKey, quantity: 1 }],
      }),
      "original",
    ]);
  });
  it("falha e atualização de outra aba não substituem a edição local nem sua revisão", async () => {
    const f = await fixture();
    const rendered = render(f.ui);
    f.save.mockRejectedValueOnce(new Error("offline"));
    fireEvent.change(
      screen.getByPlaceholderText("Algum detalhe para este item?"),
      { target: { value: "Preservar texto" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações/ }));
    const alert = await screen.findByRole("alert");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(alert.textContent).toContain(
      "Não foi possível confirmar o salvamento. Verifique a conexão e tente novamente.",
    );
    expect(f.close).not.toHaveBeenCalled();
    f.update();
    rendered.rerender(f.ui);
    expect(
      (
        screen.getByPlaceholderText(
          "Algum detalhe para este item?",
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Preservar texto");
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações/ }));
    await waitFor(() => expect(f.save).toHaveBeenCalledTimes(2));
    expect(f.save.mock.calls[1][0]).toMatchObject({
      note: "Preservar texto",
      quantity: 2,
    });
    expect(f.save.mock.calls[1][1]).toBe("original");
  });
  it("DEC-347: caller conserva escolhas e bloqueia duplicidade sem emitir outra mensagem", async () => {
    const f = await fixture(false, "caller");
    let reject!: (error: Error) => void;
    f.save.mockImplementationOnce(
      () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    );
    render(f.ui);
    const note = screen.getByPlaceholderText(
      "Algum detalhe para este item?",
    ) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "Manter edição" } });
    const save = screen.getByRole("button", { name: /Salvar alterações/ });
    fireEvent.click(save);
    fireEvent.click(save);
    expect(f.save).toHaveBeenCalledOnce();
    expect(save.matches(":disabled")).toBe(true);
    expect(screen.queryByText("Salvando...")).toBeNull();
    expect(f.close).not.toHaveBeenCalled();
    await act(async () => reject(new Error("offline")));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("Alteração salva.")).toBeNull();
    expect(note.value).toBe("Manter edição");
    expect(f.close).not.toHaveBeenCalled();
    expect(save.matches(":disabled")).toBe(false);
    fireEvent.click(save);
    await waitFor(() => expect(f.save).toHaveBeenCalledTimes(2));
    expect(f.save.mock.calls[1]).toEqual(f.save.mock.calls[0]);
    expect(screen.queryByText("Alteração salva.")).toBeNull();
  });
  it("DEC-347: conversão local não mapeada informa erro mesmo quando caller possui o transporte", async () => {
    const f = await fixture(false, "caller");
    const original = read.getMockImplementation()!;
    read.mockImplementation((name, args) => {
      const result = original(name, args);
      if (name.endsWith("cart:draft"))
        return {
          ...result,
          input: { ...result.input, legacySizeIndex: 1 },
        };
      if (name.endsWith("listProducts"))
        return result.map((product: { documentKey?: string }) =>
          product.documentKey === f.input.productKey
            ? {
                ...product,
                options: [],
                hasSizes: true,
                legacySizes: [
                  { label: "P", extraPrice: 0 },
                  { label: "M", extraPrice: 0 },
                ],
                fallbackConfiguration: {
                  pizzaConfiguration: {
                    maxFlavorsBySize: { P: 1, M: 2, G: 2 },
                    pricingPolicy: "media_arredondada_050",
                  },
                  pizzaFlavors: [
                    {
                      documentKey: "legacy-second",
                      name: "Segundo sabor legado",
                      options: [
                        {
                          documentKey: "legacy-second-M",
                          optionType: "pizza_tamanho",
                          metadata: { size: "M" },
                          price: 12,
                          priceStatus: "confirmado",
                        },
                      ],
                    },
                  ],
                },
              }
            : product,
        );
      return result;
    });
    render(f.ui);
    const note = screen.getByPlaceholderText(
      "Algum detalhe para este item?",
    ) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "Preservar antes de mapear" } });
    const second = screen.getByRole("combobox", {
      name: "Segundo sabor",
    }) as HTMLSelectElement;
    fireEvent.change(second, { target: { value: "legacy-second" } });
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações/ }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(bagUnavailableMessage);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(f.save).not.toHaveBeenCalled();
    expect(f.close).not.toHaveBeenCalled();
    expect(note.value).toBe("Preservar antes de mapear");
    expect(second.value).toBe("legacy-second");
    expect(screen.queryByText("Alteração salva.")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para a sacola" }),
    );
    expect(f.close).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
  it("reabre duas metades com retiradas e salva pela montagem da pizza", async () => {
    const f = await fixture("double");
    render(f.ui);
    const save = await screen.findByRole("button", {
      name: /Salvar alterações/,
    });
    const help = screen.getByRole("button", { name: "Abrir ajuda" });
    await userEvent.click(help);
    expect(screen.getByRole("dialog", { name: "Ajuda" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Ajuda" })).toBeNull(),
    );
    expect(
      screen.getByRole("button", { name: /Salvar alterações/ }),
    ).toBeTruthy();
    expect(f.save).not.toHaveBeenCalled();
    expect(f.close).not.toHaveBeenCalled();
    fireEvent.click(save);
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][0]).toMatchObject({
      quantity: 2,
      note: "Bem passado",
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: f.input.pizza!.flavorKeys,
        removed: f.input.pizza!.removed,
      },
    });
  });
  it.each(["single", "double"] as const)(
    "mantém Salvar alterações completo e valor em coluna, separados da Ajuda na edição %s",
    async (mode) => {
      const f = await fixture(mode);
      render(f.ui);
      const save = await screen.findByRole("button", {
        name: /Salvar alterações/,
      });
      const help = screen.getByRole("button", { name: "Abrir ajuda" });
      const integrated = save.closest("[data-catalog-integrated-action]");
      expect(integrated?.contains(help)).toBe(true);
      expect(save.contains(help)).toBe(false);
      const priceComposition =
        mode === "single"
          ? save.querySelector('[aria-live="polite"][aria-atomic="true"]')
          : save.firstElementChild;
      expect(priceComposition?.classList.contains("flex-col")).toBe(true);
      expect(priceComposition?.classList.contains("min-w-0")).toBe(true);
      expect(
        save.querySelector("[data-catalog-action-label]")?.textContent,
      ).toBe("Salvar alterações");
      expect(
        screen.getByRole("button", { name: "Aumentar quantidade de pizza" }),
      ).toBeTruthy();
      expect(f.save).not.toHaveBeenCalled();
    },
  );
});
