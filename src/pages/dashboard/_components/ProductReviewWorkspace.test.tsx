// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ProductReviewWorkspace } from "./ProductReviewWorkspace";

const service = vi.hoisted(() => ({ query: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : service.query(getFunctionName(ref), args),
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: service.write }),
}));
vi.mock("./OperationalPageGuide", () => ({ OperationalPageGuide: () => null }));
vi.mock("./OperationalDialog", () => ({
  OperationalDialog: ({ children, footer, title }: { children: React.ReactNode; footer?: React.ReactNode; title: string }) =>
    <section role="dialog" aria-label={title}>
      <div data-operational-dialog-body>{children}</div>
      {footer && <div data-operational-dialog-footer>{footer}</div>}
    </section>,
}));
const props = { scope: { credential: "test", unit: "matriz" }, onClose: vi.fn() };
const products = [
  { id: "suco", name: "Suco", notes: [], draft: false },
  { id: "pao", name: "Pão francês", notes: [], draft: false },
];
type Args = { productId: string };
const unitCosts = { source: "purchase", sources: {
  purchase: { cents: 425, revision: "purchase:1", entry: null },
  recipe: { revision: "0", components: [] }, reference: { revision: "0" },
} };
const item = (productId: string) => ({
  fingerprint: productId, draftVersion: 0, staleDraft: false, active: true, hasLegacySizes: false,
  name: productId === "suco" ? "Suco" : "Pão francês", options: [],
  fields: {
    name: productId, categoryId: "bebidas", description: "", origin: "revendido",
    available: true, unavailableReason: "", optionPrices: [], basePrice: 0,
    costCents: 425, costSource: "purchase", sector: "conveniencia", saleUnit: "unidade",
  },
  photoUrl: "/produto.jpg",
});
beforeEach(() => {
  service.query.mockImplementation((name: string, args: Args) => {
    if (name.endsWith(":reviewQueue")) return products;
    if (name.endsWith(":reviewDetail")) return item(args.productId);
    if (name === "catalog/unitProductCosts:read") return unitCosts;
    return [{ _id: "bebidas", name: "Bebidas" }];
  });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("DEC-ERP-716 destaca preço zerado e avança só após o Convex confirmar", async () => {
  let resolve: (value: { draftVersion: number }) => void = () => {};
  service.write.mockImplementation(() => new Promise(done => { resolve = done; }));
  render(<ProductReviewWorkspace {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Suco" }));
  const approve = await screen.findByRole("button", { name: "Salvar e ir para o próximo" });
  expect(approve.closest("[data-operational-dialog-body]")).toBeNull();
  expect(approve.closest("[data-operational-dialog-footer]")).toBeTruthy();
  expect((approve as HTMLButtonElement).form).toBeTruthy();
  const missing = within(screen.getByRole("region", { name: "Campos pendentes" }));
  const pendingToggle = missing.getByRole("button", { name: "Falta preencher · 1" });
  expect(pendingToggle.getAttribute("aria-expanded")).toBe("false");
  expect(missing.queryByRole("button", { name: "Preço" })).toBeNull();
  fireEvent.click(approve);
  expect(service.write).not.toHaveBeenCalled();
  expect(pendingToggle.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(pendingToggle);
  fireEvent.click(missing.getByRole("button", { name: "Preço" }));
  const price = screen.getByRole("textbox", { name: /Preço de venda/ });
  expect(document.activeElement).toBe(price);
  fireEvent.change(price, { target: { value: "8,90" } });
  fireEvent.click(approve);
  expect(screen.getByRole("heading", { name: "Suco" })).toBeTruthy();
  expect(service.write.mock.calls[0][1]).toMatchObject({ productId: "suco", approve: true, expectedCostRevision: "purchase:1", fields: { basePrice: 8.9, costCents: 425 } });
  resolve({ draftVersion: 0 });
  await screen.findByRole("heading", { name: "Pão francês" });
  expect(screen.getByRole("button", { name: "Falta preencher · 1" }).getAttribute("aria-expanded")).toBe("false");
});

it("DEC-ERP-718 recolhe os atalhos e separa preços por opção da classificação e do custo", () => {
  const read = service.query.getMockImplementation()!;
  const details = item("suco");
  service.query.mockImplementation((name, args) => name.endsWith(":reviewDetail") ? {
    ...details, options: [{ id: "small", label: "300 ml" }, { id: "large", label: "500 ml" }],
    fields: { ...details.fields, optionPrices: [{ optionId: "small", price: 18 }, { optionId: "large", price: 0 }] },
  } : read(name, args));
  render(<ProductReviewWorkspace {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Suco" }));

  const prices = within(screen.getByRole("group", { name: "Preços de venda" }));
  expect(prices.getByRole("textbox", { name: "300 ml · Venda (R$)" })).toHaveProperty("value", "18,00");
  expect(prices.getByRole("textbox", { name: "500 ml · Venda (R$)" })).toBeTruthy();
  const cost = within(screen.getByRole("group", { name: "Classificação e custo" }));
  expect(cost.getByRole("combobox", { name: "Setor comercial" })).toBeTruthy();
  expect(cost.getByRole("combobox", { name: "Unidade de venda" })).toBeTruthy();
  expect(cost.getByRole("combobox", { name: "Fonte do custo" })).toBeTruthy();
  expect(cost.getByRole("textbox", { name: "Preço de custo (R$/un.)" })).toHaveProperty("value", "4,25");

  const pending = within(screen.getByRole("region", { name: "Campos pendentes" }));
  const toggle = pending.getByRole("button", { name: "Falta preencher · 1" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(toggle);
  expect(pending.getByRole("button", { name: "Preço · 500 ml" })).toBeTruthy();
  fireEvent.click(toggle);
  expect(pending.queryByRole("button", { name: "Preço · 500 ml" })).toBeNull();
});

it("DEC-ERP-716 salva rascunho incompleto e preserva o formulário quando a versão diverge", async () => {
  service.write.mockResolvedValue({ draftVersion: 1 });
  const view = render(<ProductReviewWorkspace {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Suco" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));
  await waitFor(() => expect(screen.getByText("Rascunho salvo.")).toBeTruthy());
  expect(service.write.mock.calls[0][1]).toMatchObject({ productId: "suco", approve: false, fields: { basePrice: 0 } });
  service.query.mockImplementation((name, args) => name.endsWith(":reviewQueue") ? products
    : name.endsWith(":reviewDetail") ? { ...item(args.productId), fingerprint: "concorrente", draftVersion: 2 }
    : name === "catalog/unitProductCosts:read" ? unitCosts : [{ _id: "bebidas", name: "Bebidas" }]);
  view.rerender(<ProductReviewWorkspace {...props} />);
  expect(screen.getByRole("alert").textContent).toMatch(/mudou/);
  expect(screen.getByRole("heading", { name: "Suco" })).toBeTruthy();
});

it("DEC-ERP-716 usa controles legíveis e mantém o seletor nativo de foto funcional", () => {
  render(<ProductReviewWorkspace {...props} />);
  expect(screen.getByRole("searchbox", { name: "Buscar produto" }).className).toContain("border-[#a6a997]");
  fireEvent.click(screen.getByRole("button", { name: "Suco" }));
  fireEvent.click(screen.getByText("Dados do produto"));
  const origin = screen.getByRole("combobox", { name: "Origem" });
  expect(origin.closest("[data-review-field]")?.className).toContain("col-span-2");
  fireEvent.change(origin, { target: { value: "produzido" } });
  expect(screen.getByRole("option", { name: "Produção própria", selected: true })).toBeTruthy();
  const picker = screen.getByLabelText("Foto do produto");
  const activate = vi.spyOn(picker, "click");
  fireEvent.click(screen.getByRole("button", { name: "Trocar foto" }));
  expect(activate).toHaveBeenCalledOnce();
});

it("DEC-ERP-718 pré-seleciona Padaria e abre a compra sem perder a revisão", () => {
  const read = service.query.getMockImplementation()!;
  service.query.mockImplementation((name, args) => name.endsWith(":reviewDetail") ? {
    ...item(args.productId), fields: { ...item(args.productId).fields, name: "Bolo churros", sector: undefined },
  } : read(name, args));
  render(<ProductReviewWorkspace {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Suco" }));
  const source = screen.getByLabelText("Fonte do custo", { selector: "select" });
  const cost = screen.getByRole("textbox", { name: /Preço de custo/ });
  expect(source.compareDocumentPosition(cost) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(cost).toHaveProperty("value", "4,25");
  expect(screen.getByLabelText("Setor comercial")).toHaveProperty("value", "padaria");
  fireEvent.change(screen.getByLabelText("Setor comercial"), { target: { value: "pizzaria" } });
  expect(screen.getByLabelText("Setor comercial")).toHaveProperty("value", "pizzaria");
  fireEvent.click(screen.getByRole("button", { name: "Editar custo originário" }));
  expect(screen.getByRole("dialog", { name: "Entrada de compra" })).toBeTruthy();
  expect(screen.getByRole("dialog", { name: "Revisar cadastro" })).toBeTruthy();
  expect(service.write).not.toHaveBeenCalled();
});
