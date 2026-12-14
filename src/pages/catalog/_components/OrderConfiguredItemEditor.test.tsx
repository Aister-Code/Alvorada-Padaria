// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import type {
  Product,
  ProductCartSelection,
  PizzaCartSelection,
} from "./ProductSheet";
import { OrderConfiguredItemEditor } from "./OrderConfiguredItemEditor";
import type { BagInput } from "@/convex/catalog/bagContracts";
import type { ReactNode } from "react";
const transport = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
vi.mock("@/pages/dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    title,
  }: {
    children: ReactNode;
    title: string;
  }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
}));
vi.mock("./ProductSheet", () => ({
  default: ({
    product,
    initialSelection,
    onSave,
    onClose,
    persistedUnitCents,
  }: {
    product: Product;
    initialSelection: ProductCartSelection;
    onSave: (product: Product, quantity: number) => void;
    onClose: () => void;
    persistedUnitCents?: number;
  }) => (
    <>
      <pre data-testid="product-choices">
        {JSON.stringify(initialSelection)}
      </pre>
      <output data-testid="persisted-unit">{persistedUnitCents}</output>
      <button onClick={onClose}>Voltar sem salvar</button>
      <button
        onClick={() => {
          onSave(
            {
              ...product,
              cartKey: "configured",
              cartProductSelection: initialSelection,
            },
            initialSelection.quantity,
          );
          onClose();
        }}
      >
        Salvar alterações
      </button>
    </>
  ),
}));
vi.mock("./PizzaBuilder", () => ({
  default: ({
    flavors,
    initialFlavor,
    initialSelection,
    onSave,
    onClose,
  }: {
    flavors: Product[];
    initialFlavor: Product;
    initialSelection: PizzaCartSelection;
    onSave: (product: Product, quantity: number) => void;
    onClose: () => void;
  }) => (
    <>
      <pre data-testid="pizza-choices">
        {JSON.stringify({
          ...initialSelection,
          availableFlavors: flavors.map((row) => row._id),
        })}
      </pre>
      <button
        onClick={() => {
          onSave(
            {
              ...initialFlavor,
              price: 50,
              cartKey: "configured-pizza",
              cartPizzaSelection: initialSelection,
            },
            initialSelection.quantity,
          );
          onClose();
        }}
      >
        Salvar pizza
      </button>
    </>
  ),
}));
const products = [
  {
    _id: "burger",
    documentKey: "burger-key",
    name: "Hambúrguer",
    active: true,
    featured: false,
    basePrice: 18,
    priceStatus: "confirmado",
    options: [],
    priceFrom: 18,
    categoryId: "lanches",
    saleUnit: "unidade",
  },
  {
    _id: "pizza-a",
    productType: "pizza",
    documentKey: "pizza-a-key",
    documentalId: "PIZ-S-001",
    name: "Calabresa",
    active: true,
    featured: false,
    basePrice: 50,
    priceStatus: "confirmado",
    options: [],
    priceFrom: 50,
    categoryId: "pizzas",
  },
  {
    _id: "pizza-b",
    productType: "pizza",
    documentKey: "pizza-b-key",
    documentalId: "PIZ-S-002",
    name: "Frango",
    active: true,
    featured: false,
    basePrice: 50,
    priceStatus: "confirmado",
    options: [],
    priceFrom: 50,
    categoryId: "pizzas",
  },
];
const scope = {
    credential: "a".repeat(64),
    unit: "matriz" as const,
    mode: "atendimento" as const,
  },
  order = { kind: "catalog" as const, requestId: "order" as never };
const input: BagInput = {
  itemKey: "source-key",
  productKey: "burger-key",
  quantity: 2,
  optionKey: "size-key",
  legacySizeIndex: null,
  complements: [
    { key: "without-onion", quantity: 1 },
    { key: "cheese", quantity: 2 },
  ],
  upgradeKey: "upgrade-key",
  note: "Bem passado",
  expectedUnitCents: 1800,
  pizza: null,
};
beforeEach(() => {
  transport.read.mockReset();
});
afterEach(cleanup);
function fixture(pizza = false, withoutBorder = false) {
  let draft = {
    input: pizza
      ? {
          ...input,
          productKey: "pizza-a-key",
          optionKey: null,
          upgradeKey: null,
          expectedUnitCents: 5000,
          pizza: {
            mode: "double" as const,
            size: "G" as const,
            flavorKeys: ["pizza-a-key", "pizza-b-key"],
            borderKey: withoutBorder ? null : "catupiry",
            removed: { flavor1: ["Cebola"], flavor2: ["Milho"] },
            previewComplements: [{ key: "global-cheese", quantity: 1 }],
          },
        }
      : input,
    productId: pizza ? "pizza-a" : "burger",
    pizzaKind: pizza ? "salgada" : null,
    fingerprint: "original",
    unitCents: pizza ? 5000 : 1800,
  };
  transport.read.mockImplementation((name) =>
    name.endsWith("configurationDraft") ? draft : products,
  );
  const save = vi.fn().mockResolvedValue(undefined),
    close = vi.fn();
  const props = {
    scope,
    order,
    itemKey: input.itemKey,
    expectedFingerprint: "original",
    onSave: save,
    onClose: close,
  };
  return {
    props,
    save,
    close,
    change: () => {
      draft = {
        ...draft,
        input: { ...draft.input, quantity: 9, note: "Outra aba" },
        fingerprint: "changed",
      };
    },
  };
}
describe("DEC-340 ficha canônica pinada para proposta de alteração", () => {
  it("DEC478 abre item novo a partir da prévia sem consultar chave ainda inexistente", async () => {
    const f = fixture();
    render(
      <OrderConfiguredItemEditor
        {...f.props}
        previewDraft={{
          input,
          productId: "burger" as never,
          pizzaKind: null,
          fingerprint: "original",
          unitCents: 1800,
          canSaveDirect: false,
        }}
      />,
    );
    await screen.findByTestId("product-choices");
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.endsWith("configurationDraft"),
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][0]).toMatchObject({
      itemKey: input.itemKey,
      quantity: 2,
      note: input.note,
    });
  });
  it.each([
    ["client_unauthenticated", "Sessão encerrada. Faça login novamente."],
    ["bag_review_required", "Preço atualizado. Revise antes de salvar."],
  ])(
    "DEC-347: erro %s fica vermelho e conserva a ficha para nova tentativa",
    async (code, text) => {
      const f = fixture();
      f.save.mockRejectedValueOnce(new ConvexError(code));
      render(<OrderConfiguredItemEditor {...f.props} />);
      await screen.findByTestId("product-choices");
      const before = screen.getByTestId("product-choices").textContent;
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar alterações" }),
      );
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe(text);
      expect(alert.className).toContain("bg-red-50");
      expect(screen.getByTestId("product-choices").textContent).toBe(before);
      expect(f.close).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar alterações" }),
      );
      await waitFor(() => expect(f.save).toHaveBeenCalledTimes(2));
      expect(f.save.mock.calls[1]).toEqual(f.save.mock.calls[0]);
      await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
      expect(f.close).not.toHaveBeenCalled();
    },
  );
  it("reabre quantidade, opção, retiradas/adicionais, upgrade e observação mantendo chave e fingerprint", async () => {
    const f = fixture();
    render(<OrderConfiguredItemEditor {...f.props} />);
    expect(
      JSON.parse((await screen.findByTestId("product-choices")).textContent!),
    ).toMatchObject({
      quantity: 2,
      selectedOptionKey: "size-key",
      selectedComplements: { "without-onion": 1, cheese: 2 },
      selectedUpgradeKey: "upgrade-key",
      observation: "Bem passado",
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save).toHaveBeenCalledWith(
      expect.objectContaining({
        ...input,
        complements: expect.arrayContaining(input.complements),
      }),
      "original",
      { name: "Hambúrguer", configurationChanged: false },
    );
    expect(transport.read).toHaveBeenCalledWith(
      "operations/changes:configurationDraft",
      expect.objectContaining({
        credential: scope.credential,
        order,
        itemKey: input.itemKey,
        expectedFingerprint: "original",
      }),
    );
    expect(
      transport.read.mock.calls.some(([name]) =>
        String(name).includes("cart:"),
      ),
    ).toBe(false);
  });
  it("reabre dois sabores, tamanho, borda, retiradas por metade e adicionais sem perder escolhas", async () => {
    const f = fixture(true);
    render(<OrderConfiguredItemEditor {...f.props} />);
    const choices = JSON.parse(
      (await screen.findByTestId("pizza-choices")).textContent!,
    );
    expect(choices).toMatchObject({
      mode: "double",
      selectedFlavorKind: "savory",
      selectedSize: "G",
      flavor1Key: "pizza-a-key",
      flavor2Key: "pizza-b-key",
      borderKey: "catupiry",
      removedIngredients: { flavor1: ["Cebola"], flavor2: ["Milho"] },
      selectedPreviewComplements: { "global-cheese": 1 },
      observation: "Bem passado",
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar pizza" }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][0]).toMatchObject({
      itemKey: input.itemKey,
      quantity: 2,
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: ["pizza-a-key", "pizza-b-key"],
        borderKey: "catupiry",
        removed: { flavor1: ["Cebola"], flavor2: ["Milho"] },
        previewComplements: [{ key: "global-cheese", quantity: 1 }],
      },
    });
  });
  it("não sobrescreve escolhas/fingerprint pinados quando a consulta muda e não duplica salvar em voo", async () => {
    const f = fixture();
    let resolve!: () => void;
    f.save.mockImplementation(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    const view = render(<OrderConfiguredItemEditor {...f.props} />);
    await screen.findByTestId("product-choices");
    f.change();
    view.rerender(<OrderConfiguredItemEditor {...f.props} />);
    expect(
      JSON.parse(screen.getByTestId("product-choices").textContent!),
    ).toMatchObject({ quantity: 2, observation: "Bem passado" });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][1]).toBe("original");
    resolve();
  });
  it("troca de sessão limpa a ficha pinada e draft inelegível não vira escolha vazia", async () => {
    const f = fixture(),
      view = render(<OrderConfiguredItemEditor {...f.props} />);
    await screen.findByTestId("product-choices");
    transport.read.mockImplementation((name) =>
      name.endsWith("configurationDraft") ? null : products,
    );
    view.rerender(
      <OrderConfiguredItemEditor
        {...f.props}
        scope={{ ...scope, credential: "b".repeat(64) }}
      />,
    );
    expect(screen.queryByTestId("product-choices")).toBeNull();
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(f.save).not.toHaveBeenCalled();
  });
  it("reabrir ficha mantém escolhas já editadas no rascunho e a quantidade/observação atuais", async () => {
    const f = fixture();
    render(
      <OrderConfiguredItemEditor
        {...f.props}
        draftInput={{
          ...input,
          complements: [{ key: "cheese", quantity: 3 }],
          upgradeKey: "edited-upgrade",
        }}
        quantity={4}
        note="Observação revista no formulário"
      />,
    );
    expect(
      JSON.parse((await screen.findByTestId("product-choices")).textContent!),
    ).toMatchObject({
      quantity: 4,
      selectedComplements: { cheese: 3 },
      selectedUpgradeKey: "edited-upgrade",
      observation: "Observação revista no formulário",
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][0]).toMatchObject({
      itemKey: input.itemKey,
      quantity: 4,
      complements: [{ key: "cheese", quantity: 3 }],
      upgradeKey: "edited-upgrade",
      note: "Observação revista no formulário",
    });
    expect(f.save.mock.calls[0][1]).toBe("original");
  });
  it("DEC-343: preço autorizado é exibido e quantidade/observação não viram mudança comercial", async () => {
    const f = fixture();
    render(
      <OrderConfiguredItemEditor
        {...f.props}
        unitCents={4500}
        quantity={3}
        note="Nota revista"
      />,
    );
    expect((await screen.findByTestId("persisted-unit")).textContent).toBe(
      "4500",
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][0]).toMatchObject({
      quantity: 3,
      note: "Nota revista",
    });
    expect(f.save.mock.calls[0][2]).toMatchObject({
      configurationChanged: false,
    });
  });
  it("DEC-343: pizza sem borda normaliza null/none e preserva preço autorizado na edição da nota", async () => {
    const f = fixture(true, true);
    render(
      <OrderConfiguredItemEditor
        {...f.props}
        unitCents={7700}
        note="Nota revista"
      />,
    );
    await screen.findByTestId("pizza-choices");
    fireEvent.click(screen.getByRole("button", { name: "Salvar pizza" }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][2]).toMatchObject({
      configurationChanged: false,
    });
    expect(f.save.mock.calls[0][0]).toMatchObject({
      note: "Nota revista",
      pizza: { borderKey: "none" },
    });
  });
  it("DEC-343: alteração comercial recalcula e back nunca dispara salvamento", async () => {
    const f = fixture();
    const view = render(
      <OrderConfiguredItemEditor
        {...f.props}
        draftInput={{ ...input, complements: [{ key: "cheese", quantity: 3 }] }}
      />,
    );
    await screen.findByTestId("product-choices");
    fireEvent.click(screen.getByRole("button", { name: "Voltar sem salvar" }));
    expect(f.close).toHaveBeenCalledOnce();
    expect(f.save).not.toHaveBeenCalled();
    view.unmount();
    render(
      <OrderConfiguredItemEditor
        {...f.props}
        draftInput={{ ...input, complements: [{ key: "cheese", quantity: 3 }] }}
      />,
    );
    await screen.findByTestId("product-choices");
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(f.save).toHaveBeenCalledOnce());
    expect(f.save.mock.calls[0][0].complements).toEqual([
      { key: "cheese", quantity: 3 },
    ]);
    expect(f.save.mock.calls[0][2]).toMatchObject({
      configurationChanged: true,
    });
  });
});
