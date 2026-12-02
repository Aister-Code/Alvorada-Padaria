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
  expect((approve as HTMLButtonElement).disabled).toBe(true);
  const missing = within(screen.getByRole("region", { name: "Campos pendentes" }));
  fireEvent.click(missing.getByRole("button", { name: "Preço" }));
  const price = screen.getByRole("textbox", { name: /Preço de venda/ });
  expect(document.activeElement).toBe(price);
  fireEvent.change(price, { target: { value: "8,90" } });
  fireEvent.click(approve);
  expect(screen.getByRole("heading", { name: "Suco" })).toBeTruthy();
  expect(service.write.mock.calls[0][1]).toMatchObject({ productId: "suco", approve: true, fields: { basePrice: 8.9 } });
  resolve({ draftVersion: 0 });
  await screen.findByRole("heading", { name: "Pão francês" });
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
    : [{ _id: "bebidas", name: "Bebidas" }]);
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
