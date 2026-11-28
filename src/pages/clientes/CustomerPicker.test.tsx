// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import CustomerPicker from "./CustomerPicker";
import type { ClientSummary } from "./clientRequests";
import type { Id } from "@/convex/_generated/dataModel";
const general: ClientSummary = {
  _id: "general" as Id<"clientRegistrations">,
  code: 1,
  unit: "matriz",
  name: "Consumidor final",
  phone: "",
  kind: "general",
  complete: true,
  ruralCustomer: false,
  version: 1,
};
const client: ClientSummary = {
  _id: "client" as Id<"clientRegistrations">,
  code: 2,
  unit: "matriz",
  name: "Cliente fictício",
  phone: "69999990000",
  kind: "catalog",
  complete: false,
  ruralCustomer: false,
  version: 1,
};
const transport = vi.hoisted(() => ({
  status: "Exhausted",
  load: vi.fn(),
  read: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: () => ({ general }),
  usePaginatedQuery: (_: unknown, args: unknown) => {
    transport.read(args);
    return {
      results: [general, client],
      status: transport.status,
      loadMore: transport.load,
    };
  },
}));
vi.mock("./CustomerEditor", () => ({ default: () => null }));
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  transport.status = "Exhausted";
});
function view(
  delivery = false,
  value: ClientSummary | null = null,
  onChange = vi.fn(),
) {
  return (
    <OperatorContext.Provider
      value={{
        credential: "a".repeat(64),
        operator: {
          operatorId: "test",
          name: "Teste",
          role: "atendente",
          units: ["matriz"],
        },
        ready: true,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <CustomerPicker
        unit="matriz"
        delivery={delivery}
        value={value}
        onChange={onChange}
      />
    </OperatorContext.Provider>
  );
}
describe("seleção real de cliente no PDV", () => {
  it("atalho 0001 único seleciona cliente real e possui estado acessível", () => {
    const change = vi.fn();
    const { rerender } = render(view(false, null, change));
    const button = screen.getByRole("button", {
      name: "0001 · Consumidor final",
    });
    fireEvent.click(button);
    expect(change).toHaveBeenCalledWith(general);
    rerender(view(false, general, change));
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(
      screen.getAllByRole("button", { name: "0001 · Consumidor final" }),
    ).toHaveLength(1);
  });
  it("delivery exclui Consumidor final e oferece ajuda de CPF sob demanda", () => {
    render(view(true, client));
    expect(
      screen.queryByRole("button", { name: "0001 · Consumidor final" }),
    ).toBeNull();
    expect(screen.queryByText(/Cadastro incompleto/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Informações sobre CPF" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: `Editar cliente ${client.name}` }),
    ).toBeTruthy();
  });
  it("busca passa código e unidade ao cadastro existente; paginação real é conservada", () => {
    transport.status = "CanLoadMore";
    render(view());
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar cliente" }), {
      target: { value: "0002" },
    });
    expect(transport.read).toHaveBeenCalledWith({
      credential: "a".repeat(64),
      unit: "matriz",
      search: "0002",
    });
    expect(
      transport.read.mock.calls.filter(
        ([args]) =>
          args !== "skip" && (args as { search?: string }).search === "0002",
      ),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Ver mais" }));
    expect(transport.load).toHaveBeenCalledWith(10);
  });
  it("continua a busca textual por páginas para não ocultar sugestões de nomes posteriores", () => {
    transport.status = "CanLoadMore";
    render(view());
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar cliente" }), {
      target: { value: "joaoo" },
    });
    expect(transport.load).toHaveBeenCalledWith(100);
  });
});
