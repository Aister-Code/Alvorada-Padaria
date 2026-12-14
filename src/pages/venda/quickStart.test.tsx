// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
import VendaPage from "./page";
const transport = vi.hoisted(() => ({
  write: vi.fn(),
  nonce: 0,
  configured: false,
}));
const product = {
  _id: "bread",
  name: "Pão francês",
  documentalId: "4001",
  categoryId: "food",
  price: 1,
  active: true,
  sellable: true,
  featured: false,
  hasOptions: false,
  options: [],
};
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "clients/manage:registryState"
        ? {
            general: {
              _id: "general",
              name: "Consumidor final",
              code: 1,
              kind: "general",
              complete: true,
            },
          }
        : getFunctionName(ref) === "catalog/list:listProducts"
          ? [
              transport.configured
                ? {
                    ...product,
                    name: "Misto",
                    hasSizes: true,
                    sizes: [{ label: "Único", price: 12 }],
                    price: 12,
                  }
                : product,
            ]
          : getFunctionName(ref) ===
              "catalog/customizations:getProductConfiguration"
            ? { complementGroups: [], upgrades: [], pizzaConfiguration: null }
            : undefined,
  useMutation: () => transport.write,
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write, query: vi.fn() }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
  clientErrorMessage: () => "Não foi possível salvar. Tente novamente.",
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const operator = {
  operatorId: "QA447",
  name: "Caixa",
  role: "caixa",
  units: ["matriz"],
};
function view() {
  return (
    <OperatorContext.Provider
      value={{
        credential: "a".repeat(64),
        ready: true,
        operator,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <CatalogOperationFeedbackProvider>
        <VendaPage operator={operator} onBack={vi.fn()} />
      </CatalogOperationFeedbackProvider>
    </OperatorContext.Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.configured = false;
  transport.write.mockResolvedValue({ pedidoId: "order", numero: "000001" });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    value: vi.fn(),
    configurable: true,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function select() {
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "4001" },
  });
  fireEvent.keyDown(screen.getByRole("textbox", { name: "Buscar produto" }), {
    key: "Enter",
  });
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: /^Adicionar ·/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
}
it("starts with the general customer and focused search, without creating a sale or exposing initial confirmation/cancel", async () => {
  render(view());
  const search = screen.getByRole("textbox", { name: "Buscar produto" });
  expect(screen.getByLabelText("Cliente do pedido").textContent).toBe(
    "Consumidor final",
  );
  expect(document.activeElement).toBe(search);
  expect(screen.queryByRole("button", { name: "Novo pedido" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Confirmar pedido" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Cancelar pedido" })).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
  await select();
  expect(transport.write).not.toHaveBeenCalled();
  const qty = screen.getByRole("textbox", { name: "Quantidade" });
  fireEvent.change(qty, { target: { value: "15" } });
  fireEvent.keyDown(qty, { key: "Enter" });
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(getFunctionName(transport.write.mock.calls[0][0])).toBe(
    "clients/manage:createOrder",
  );
  expect(transport.write.mock.calls[0][1]).toMatchObject({
    clientId: "general",
    canal: "balcao",
    modalidade: "consumo_local",
    items: [expect.objectContaining({ quantity: 15, expectedUnitCents: 100 })],
  });
  await waitFor(() =>
    expect(screen.queryByRole("textbox", { name: "Quantidade" })).toBeNull(),
  );
});
it("preserves the first item and reuses the opening request after a lost response", async () => {
  transport.write.mockRejectedValueOnce(new Error("offline"));
  render(view());
  await select();
  fireEvent.click(screen.getByRole("button", { name: /^Adicionar ·/ }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: /^Adicionar ·/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
  expect(
    (screen.getByRole("textbox", { name: "Quantidade" }) as HTMLInputElement)
      .value,
  ).toBe("01");
  fireEvent.click(screen.getByRole("button", { name: /^Adicionar ·/ }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
  expect(transport.write.mock.calls[1]).toEqual(transport.write.mock.calls[0]);
});

it("DEC456 abre a venda com o primeiro item configurado em Incluir e retorna o cursor à busca vazia", async () => {
  transport.configured = true;
  render(view());
  const search = screen.getByRole("textbox", { name: "Buscar produto" });
  fireEvent.change(search, { target: { value: "Misto" } });
  fireEvent.keyDown(search, { key: "Enter" });
  await screen.findByPlaceholderText("Algum detalhe para este item?");
  fireEvent.click(
    screen.getByRole("button", { name: "Aumentar quantidade de Misto" }),
  );
  expect(transport.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /^Incluir ·/ }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(getFunctionName(transport.write.mock.calls[0][0])).toBe(
    "clients/manage:createOrder",
  );
  expect(transport.write.mock.calls[0][1]).toMatchObject({
    clientId: "general",
    items: [expect.objectContaining({ quantity: 2, expectedUnitCents: 1200 })],
  });
  await waitFor(() =>
    expect(
      (
        screen.getByRole("textbox", {
          name: "Buscar produto",
        }) as HTMLInputElement
      ).value,
    ).toBe(""),
  );
  expect(screen.queryByRole("button", { name: /^Adicionar ·/ })).toBeNull();
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Buscar produto" }),
    ),
  );
});
