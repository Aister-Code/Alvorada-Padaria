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
  detail: null as null | {
    pedido: Record<string, unknown>;
    itens: Record<string, unknown>[];
  },
}));
const general = {
  _id: "general",
  name: "Consumidor final",
  code: 1,
  kind: "general",
  complete: true,
  version: 1,
  unit: "matriz",
  phone: "",
  ruralCustomer: false,
};
const ana = {
  ...general,
  _id: "ana",
  name: "Ana teste",
  code: 2,
  kind: "presencial",
  phone: "69999990000",
};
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
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(ref);
    if (name === "clients/manage:registryState") return { general };
    if (name === "clients/manage:deliveryContact")
      return { name: ana.name, addresses: [] };
    if (name === "venda/cart:detail") return transport.detail;
    if (name === "catalog/list:listProducts") return [product];
    if (name === "catalog/customizations:getProductConfiguration")
      return { complementGroups: [], upgrades: [], pizzaConfiguration: null };
    return undefined;
  },
  usePaginatedQuery: () => ({
    results: [general, ana],
    status: "Exhausted",
    loadMore: vi.fn(),
  }),
  useMutation: () => transport.write,
}));
vi.mock("@/pages/clientes/clientRequests", async (load) => ({
  ...(await load<typeof import("@/pages/clientes/clientRequests")>()),
  useClientRequests: () => ({ mutation: transport.write, query: vi.fn() }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const operator = {
  operatorId: "QA448",
  name: "Caixa teste",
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
  transport.detail = null;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  transport.write.mockImplementation(async (ref, args) => {
    const name = getFunctionName(ref);
    if (name === "clients/manage:save")
      return { ...ana, name: args.profile.name };
    if (name === "clients/manage:createOrder") {
      transport.detail = {
        pedido: {
          _id: "order",
          numero: "000001",
          status: "aberto",
          clientRegistrationId: args.clientId,
          clienteNomeSnapshot:
            args.clientId === "ana" ? ana.name : general.name,
          totalLiquido: 15,
          modalidadeAtendimento: "consumo_local",
          canalOrigem: "balcao",
        },
        itens: [
          {
            _id: "line",
            nomeProdutoSnapshot: "Pão francês",
            quantidade: 15,
            precoProdutoSnapshot: 1,
            subtotal: 15,
            statusEntidade: "ativo",
          },
        ],
      };
      return { pedidoId: "order", numero: "000001" };
    }
    if (name === "clients/manage:selectForOrder" && transport.detail) {
      transport.detail = {
        ...transport.detail,
        pedido: {
          ...transport.detail.pedido,
          clientRegistrationId: ana._id,
          clienteNomeSnapshot: ana.name,
        },
      };
      return { clientId: ana._id };
    }
    throw Error("Ação fora do teste");
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function stageProduct() {
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "4001" },
  });
  fireEvent.keyDown(screen.getByRole("textbox", { name: "Buscar produto" }), {
    key: "Enter",
  });
  await screen.findByRole("textbox", { name: "Quantidade" });
  fireEvent.change(screen.getByRole("textbox", { name: "Quantidade" }), {
    target: { value: "15" },
  });
}
it("selects before the first item without opening a sale or discarding the pending product and quantity", async () => {
  render(view());
  await stageProduct();
  fireEvent.click(screen.getByRole("button", { name: "Cliente do pedido" }));
  fireEvent.click(screen.getByRole("button", { name: "0002 · Ana teste" }));
  expect(transport.write).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Cliente do pedido").textContent).toBe(ana.name);
  expect(
    (screen.getByRole("textbox", { name: "Quantidade" }) as HTMLInputElement)
      .value,
  ).toBe("15");
  fireEvent.click(screen.getByRole("button", { name: /^Adicionar ·/ }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(transport.write.mock.calls[0][1]).toMatchObject({
    clientId: "ana",
    items: [expect.objectContaining({ quantity: 15 })],
  });
});
it("retries only the customer change with the same request, retaining items and total", async () => {
  render(view());
  await stageProduct();
  fireEvent.click(screen.getByRole("button", { name: /^Adicionar ·/ }));
  await waitFor(() =>
    expect(screen.getAllByText("R$ 15,00").length).toBeGreaterThan(0),
  );
  const before = structuredClone(transport.detail);
  transport.write.mockRejectedValueOnce(Error("offline"));
  fireEvent.click(screen.getByRole("button", { name: "Cliente do pedido" }));
  fireEvent.click(screen.getByRole("button", { name: "0002 · Ana teste" }));
  const retry = await screen.findByRole("button", { name: "Tentar novamente" });
  expect(transport.detail).toEqual(before);
  fireEvent.click(retry);
  await waitFor(() =>
    expect(screen.queryByRole("dialog", { name: "Cliente" })).toBeNull(),
  );
  expect(transport.write).toHaveBeenCalledTimes(3);
  expect(getFunctionName(transport.write.mock.calls[1][0])).toBe(
    "clients/manage:selectForOrder",
  );
  expect(transport.write.mock.calls[1][1]).toEqual(
    transport.write.mock.calls[2][1],
  );
  expect(transport.detail?.itens).toEqual(before?.itens);
  expect(transport.detail?.pedido.totalLiquido).toBe(15);
});
it("creates and selects through the canonical editor without opening an empty order; closing the picker preserves the client", async () => {
  render(view());
  fireEvent.click(screen.getByRole("button", { name: "Cliente do pedido" }));
  fireEvent.click(screen.getByRole("button", { name: "Novo cliente" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Nome" }), {
    target: { value: "Cliente novo" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Telefone" }), {
    target: { value: "69999990000" },
  });
  expect(
    screen
      .getByRole("button", { name: /^Endereço/ })
      .getAttribute("aria-expanded"),
  ).toBe("false");
  fireEvent.click(
    screen.getByRole("button", { name: "Cadastrar e selecionar" }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByLabelText("Cliente do pedido").textContent).toBe(
    "Cliente novo",
  );
  expect(transport.write).toHaveBeenCalledOnce();
  expect(getFunctionName(transport.write.mock.calls[0][0])).toBe(
    "clients/manage:save",
  );
  expect(transport.write.mock.calls[0][1].profile.addresses).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Cliente do pedido" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.getByLabelText("Cliente do pedido").textContent).toBe(
    "Cliente novo",
  );
});
