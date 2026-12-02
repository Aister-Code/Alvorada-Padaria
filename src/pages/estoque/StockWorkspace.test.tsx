// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { afterEach, expect, it, vi } from "vitest";
import { StockWorkspace } from "./StockWorkspace";

const mocks = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: FunctionReference<"query">, args: unknown) =>
    args === "skip" ? undefined : mocks.read(getFunctionName(ref), args),
  useMutation: (ref: FunctionReference<"mutation">) => (args: unknown) => mocks.write(getFunctionName(ref), args),
}));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const scope = { credential: "a".repeat(64), unit: "matriz" };
const data = {
  openedAt: null, frequencyDays: 7, today: "2026-12-02", suggestedDay: null,
  negative: [], moreNegative: false, pending: null, recount: null, bench: [], reviews: [],
};
function view(manager: boolean) {
  return <StockWorkspace {...scope} manager={manager} units={["matriz"]} onSelectUnit={vi.fn()} />;
}

it("DEC-ERP-725 permite enviar a contagem física e reserva a abertura ao gerente", async () => {
  const item = { productId: "in-01", name: "Alface", measure: "kg", quantityMilli: 1250, revision: 3 };
  mocks.read.mockImplementation(name => name.endsWith(":search") ? [item] : data);
  mocks.write.mockResolvedValue("inventory-id");
  const { rerender } = render(view(false));
  fireEvent.click(screen.getByRole("button", { name: "Inventário" }));
  fireEvent.change(screen.getByRole("searchbox", { name: "Buscar item" }), { target: { value: "Alface" } });
  fireEvent.click(screen.getByRole("button", { name: /^Alface/ }));
  fireEvent.change(screen.getByRole("textbox", { name: /^Alface/ }), { target: { value: "1,1" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar contagem" }));
  await waitFor(() => expect(mocks.write).toHaveBeenCalledWith("stock/operations:submitInventory", {
    ...scope, opening: true, requestId: expect.stringMatching(/^[a-f0-9]{64}$/),
    lines: [{ productId: item.productId, measure: "kg", revision: 3, countedMilli: 1100 }],
  }));
  await screen.findByText("Contagem enviada para aprovação.");
  mocks.read.mockReturnValue({ ...data, pending: {
    _id: "inventory-id", opening: true, submitted: { actor: { name: "Conferente" } },
    lines: [{ ...item, expectedMilli: 1250, countedMilli: 1100 }],
  } });
  rerender(view(false));
  expect(screen.getByText("Diferença -0,15 kg")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Aprovar e ativar baixa" })).toBeNull();
  rerender(view(true));
  mocks.write.mockResolvedValue("approved");
  fireEvent.click(screen.getByRole("button", { name: "Aprovar e ativar baixa" }));
  await waitFor(() => expect(mocks.write).toHaveBeenCalledWith("stock/operations:reviewInventory", {
    ...scope, inventoryId: "inventory-id", approve: true, note: "",
  }));
  expect(await screen.findByText("Contagem inicial aprovada. Baixa automática ativa.")).toBeTruthy();
});
