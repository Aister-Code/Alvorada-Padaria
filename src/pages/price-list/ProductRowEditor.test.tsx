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
import type { PriceProduct } from "./selection";
import { ProductRowEditor } from "./ProductRowEditor";
const transport = vi.hoisted(() => ({
  edit: vi.fn(),
  toggle: vi.fn(),
  availability: undefined as unknown,
  unitCosts: undefined as unknown,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : getFunctionName(ref) === "catalog/unitProductCosts:read" ? transport.unitCosts : transport.availability,
  useMutation: (ref: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(ref).endsWith("editForManagement")
      ? transport.edit
      : transport.toggle,
}));
const product = {
  _id: "product",
  categoryId: "category",
  name: "Biscoito de polvilho",
  active: true,
  origin: "produzido",
  featured: false,
  basePrice: 1,
  priceStatus: "confirmado",
  version: "4",
  options: [],
  hasOptions: false,
  sellable: true,
  source: "structured",
} as unknown as PriceProduct;
const view = () =>
  render(
    <ProductRowEditor
      product={product}
      categories={[{ _id: product.categoryId, name: "Padaria" }]}
      credential="test"
    />,
  );
beforeEach(() => {
  transport.edit.mockReset().mockResolvedValue(undefined);
  transport.toggle.mockReset().mockResolvedValue(undefined);
  transport.unitCosts = undefined;
});
afterEach(cleanup);
describe("DEC-CATALOGO-297: edição na linha", () => {
  it("DEC-ERP-718 começa pela fonte, lê só o custo escolhido e deixa trocar o setor", () => {
    transport.unitCosts = { source: "purchase", sources: {
      purchase: { revision: "entry", cents: 450, entry: null },
      recipe: { revision: "0", components: [] }, reference: { revision: "0" },
    } };
    view();
    fireEvent.click(screen.getByRole("button", { name: "Editar Biscoito de polvilho" }));
    const source = screen.getByLabelText("Fonte do custo");
    const cost = screen.getByLabelText(/Preço de custo/);
    expect(source.compareDocumentPosition(cost) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cost).toHaveProperty("value", "4,50");
    expect(screen.getByLabelText("Setor comercial")).toHaveProperty("value", "padaria");
    fireEvent.change(source, { target: { value: "recipe" } });
    expect(cost).toHaveProperty("value", "");
    expect(screen.getByRole("button", { name: "Editar custo originário" })).toBeTruthy();
  });
  it("abre e cancela o rascunho sem gravar", () => {
    view();
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Biscoito de polvilho" }),
    );
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Rascunho" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("form")).toBeNull();
    expect(transport.edit).not.toHaveBeenCalled();
  });
  it("salva nome e preço na linha com versão, sem aceitar autoria informada pelo cliente", async () => {
    view();
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Biscoito de polvilho" }),
    );
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Biscoito Alvorada" },
    });
    fireEvent.change(screen.getByLabelText("Preço (R$)"), {
      target: { value: "4,50" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe("Produto salvo."),
    );
    expect(transport.edit.mock.calls[0][0]).toMatchObject({
      name: "Biscoito Alvorada",
      basePrice: 4.5,
      expectedVersion: "4",
      unit: "matriz",
      optionPrices: [],
    });
    expect(transport.edit.mock.calls[0][0]).not.toHaveProperty("updatedBy");
    expect(screen.getByRole("status").className).toContain("bg-emerald-50");
  });
  it("mantém campos após falha e impede cliques enquanto grava", async () => {
    let reject!: (error: Error) => void;
    transport.edit.mockImplementation(
      () =>
        new Promise((_, no) => {
          reject = no;
        }),
    );
    view();
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Biscoito de polvilho" }),
    );
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Revisado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(
      (screen.getByRole("button", { name: "Salvando…" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(
      true,
    );
    reject(new ConvexError("Conflito de versão."));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Conflito de versão."),
    );
    expect((screen.getByLabelText("Nome") as HTMLInputElement).value).toBe(
      "Revisado",
    );
    expect(screen.queryByText("Produto salvo.")).toBeNull();
  });
  it("desliga pela chave com ID e versão atuais", async () => {
    view();
    fireEvent.click(
      screen.getByRole("switch", { name: "Ativar Biscoito de polvilho" }),
    );
    await waitFor(() =>
      expect(transport.toggle).toHaveBeenCalledWith({
        credential: "test",
        unit: "matriz",
        productId: "product",
        expectedVersion: "4",
        active: false,
      }),
    );
  });
  it("registra o problema antes da correção e verifica depois de salvar no detalhe gerencial", async () => {
    const order: string[] = [];
    transport.edit.mockImplementation(async () => {
      order.push("product");
    });
    const before = vi.fn(async () => {
      order.push("snapshot");
    });
    const after = vi.fn(async () => {
      order.push("verify");
    });
    render(
      <ProductRowEditor
        product={product}
        categories={[{ _id: product.categoryId, name: "Padaria" }]}
        credential="test"
        initiallyEditing
        beforeSave={before}
        onSaved={after}
        saveLabel="Salvar e resolver"
      />,
    );
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Nome confirmado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar e resolver" }));
    await waitFor(() => expect(after).toHaveBeenCalledOnce());
    expect(order).toEqual(["snapshot", "product", "verify"]);
    expect(screen.queryByText("Produto salvo.")).toBeNull();
  });
  it("não grava correção se o registro da análise falha", async () => {
    render(
      <ProductRowEditor
        product={product}
        categories={[{ _id: product.categoryId, name: "Padaria" }]}
        credential="test"
        initiallyEditing
        beforeSave={async () => {
          throw new ConvexError("Pendência alterada.");
        }}
        saveLabel="Salvar e resolver"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar e resolver" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Pendência alterada."),
    );
    expect(transport.edit).not.toHaveBeenCalled();
  });
});

it("DEC629 exige escolha explícita da disponibilidade antes de salvar na origem", async () => {
  transport.availability = { fingerprint: "availability-1", activeCount: 0 };
  render(
    <ProductRowEditor
      product={product}
      categories={[{ _id: product.categoryId, name: "Padaria" }]}
      credential="test"
      initiallyEditing
      reviewAvailability
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "Confirme a disponibilidade",
    ),
  );
  expect(transport.edit).not.toHaveBeenCalled();
  fireEvent.change(
    screen.getByRole("combobox", { name: "Disponibilidade na Matriz" }),
    { target: { value: "available" } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(transport.edit).toHaveBeenCalledOnce());
  expect(transport.edit.mock.calls[0][0]).toMatchObject({
    availability: {
      available: true,
      expectedFingerprint: "availability-1",
      reason: "",
    },
  });
});
