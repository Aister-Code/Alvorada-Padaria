// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OrderReviewEditor } from "./OrderReviewEditor";
import type { CartReview } from "./OrderReview";
vi.mock("convex/react", () => ({ useQuery: () => [] }));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({}),
}));
afterEach(cleanup);
function fixture() {
  const review = {
    pedido: { _id: "order" },
    itens: [
      {
        _id: "weight",
        produtoId: "cheese",
        nomeProdutoSnapshot: "Queijo",
        quantidade: 0.25,
        precoProdutoSnapshot: 40,
        subtotal: 10,
        catalogSnapshot: { saleUnit: "kg" },
      },
      {
        _id: "bread",
        produtoId: "bread-product",
        nomeProdutoSnapshot: "Pão",
        quantidade: 1,
        precoProdutoSnapshot: 2,
        subtotal: 2,
      },
    ],
  } as unknown as CartReview;
  const onSave = vi.fn().mockResolvedValue(undefined),
    onClose = vi.fn();
  render(
    <OrderReviewEditor
      review={review}
      credential="test"
      unit="matriz"
      onSave={onSave}
      onClose={onClose}
    />,
  );
  return { review, onSave, onClose };
}
it("DEC461 peso inválido bloqueia salvar; peso válido atualiza total sem arredondar para unidades", async () => {
  const f = fixture(),
    original = JSON.stringify(f.review);
  const input = screen.getByRole("textbox", { name: "Peso em kg de Queijo" });
  fireEvent.change(input, { target: { value: "0,1234" } });
  expect(
    (
      screen.getByRole("button", {
        name: "Salvar alterações",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.change(input, { target: { value: "0,375" } });
  expect(screen.getByText("R$ 17,00")).toBeTruthy();
  expect(JSON.stringify(f.review)).toBe(original);
  expect(f.onSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
  await waitFor(() =>
    expect(f.onSave).toHaveBeenCalledWith([
      { itemId: "weight", quantity: 0.375, note: "" },
    ]),
  );
});
it("DEC461 retirada é rascunho, impede pedido vazio e manter não grava", () => {
  const f = fixture(),
    original = JSON.stringify(f.review);
  fireEvent.click(screen.getByRole("button", { name: "Remover Queijo" }));
  fireEvent.click(screen.getByRole("button", { name: "Remover Pão" }));
  expect(
    (
      screen.getByRole("button", {
        name: "Salvar alterações",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Manter" }));
  expect(f.onClose).toHaveBeenCalledOnce();
  expect(f.onSave).not.toHaveBeenCalled();
  expect(JSON.stringify(f.review)).toBe(original);
});
