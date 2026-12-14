// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import type { ClientProfile, ClientSummary } from "./clientRequests";
import CustomerEditor from "./CustomerEditor";
import CustomerPicker from "./CustomerPicker";
import ClientesPage from "./page";
import { toast } from "sonner";

const state = vi.hoisted(() => ({
  mutation: vi.fn(),
  manager: false,
  profile: undefined as ClientProfile | undefined,
  rows: [] as ClientSummary[],
  loadMore: vi.fn(),
  orderRead: vi.fn(),
  orderMore: vi.fn(),
  native: [] as { key: string; at: number; number: string; channel: string; status: string; totalCents: number }[],
  catalog: [] as { key: string; at: number; number: string; channel: string; status: string; totalCents: number }[],
  moreNative: false,
}));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    mutation = state.mutation;
  },
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => ({
    credential: "a".repeat(64),
    operator: { role: state.manager ? "gerente" : "caixa" },
    ready: true,
  }),
}));
vi.mock("convex/react", () => ({
  useQuery: (query: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(query) === "clients/manage:get"
      ? state.profile
      : {
          general: {
            _id: "general",
            code: 1,
            kind: "general",
            name: "Consumidor final",
            complete: true,
          },
        },
  usePaginatedQuery: (query: Parameters<typeof getFunctionName>[0], args: "skip" | { unit: string; source?: "native" | "catalog" }) => {
    if (getFunctionName(query) === "clients/manage:orders") {
      state.orderRead(args);
      return {
        results: args === "skip" ? [] : args.source === "catalog" ? state.catalog : state.native,
        status: args !== "skip" && args.source === "native" && state.moreNative ? "CanLoadMore" : "Exhausted",
        isLoading: false,
        loadMore: state.orderMore,
      };
    }
    return {
      results: args === "skip" ? [] : state.rows.filter(row => row.unit === args.unit),
      status: "CanLoadMore",
      loadMore: state.loadMore,
    };
  },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
const client = {
  _id: "client-one",
  code: 2,
  unit: "matriz",
  kind: "catalog",
  name: "Cliente teste",
  phone: "69999990000",
  complete: false,
  ruralCustomer: false,
  version: 1,
} as ClientSummary;
beforeEach(() => {
  vi.clearAllMocks();
  state.manager = false;
  state.profile = undefined;
  state.rows = [];
  state.native = [];
  state.catalog = [];
  state.moreNative = false;
  state.mutation.mockResolvedValue(client);
  HTMLElement.prototype.scrollTo = vi.fn();
});
afterEach(cleanup);
it("DEC-CATALOGO-240 lista pedidos paginados no cadastro e mantém as contas restritas à Matriz", async () => {
  state.rows = [client, { ...client, _id: "branch-client" as ClientSummary["_id"], unit: "filial-1", name: "Cliente Filial" }];
  state.native = Array.from({ length: 20 }, (_, i) => ({
    key: "native-" + i, number: String(100 + i), at: 1700000000000 - i * 1000, channel: "Mesas",
    status: i === 0 ? "Quitado" : "Em aberto", totalCents: 1000,
  }));
  state.catalog = [{
    key: "catalog-1", number: "000007", at: 1700000000500, channel: "Cardápio · Retirada", status: "Aceito", totalCents: 900,
  }];
  state.moreNative = true;
  const operator = { operatorId: "011", name: "Caixa", role: "caixa", units: ["matriz", "filial-1"] };
  const page = <ClientesPage operator={operator} onBack={() => {}} />;
  const view = render(page);
  expect(screen.getByRole("button", { name: "Contas do cliente Cliente teste" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Pedidos de Cliente Filial" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Pedidos de Cliente teste" }));
  const dialog = within(screen.getByRole("dialog", { name: "Pedidos do cliente" }));
  const orders = within(dialog.getByRole("list", { name: "Pedidos do cliente" }));
  expect(orders.getAllByRole("listitem")).toHaveLength(20);
  expect(orders.getAllByRole("listitem")[0].textContent).toContain("Pedido 000007");
  expect(orders.getByText("Quitado")).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "Ver mais pedidos" }));
  await waitFor(() => expect(state.orderMore).toHaveBeenCalledWith(20));
  state.native = [...state.native, {
    key: "native-extra", number: "120", at: 1699999970000, channel: "Balcão", status: "Quitado", totalCents: 2000,
  }];
  state.moreNative = false;
  view.rerender(<ClientesPage operator={operator} onBack={() => {}} />);
  expect(dialog.getByText("Pedido 120")).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "Fechar painel" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Unidade" }), { target: { value: "filial-1" } });
  expect(screen.queryByRole("button", { name: /Contas/ })).toBeNull();
  expect(screen.queryByRole("button", { name: "Pedidos de Cliente teste" })).toBeNull();
  state.orderRead.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Pedidos de Cliente Filial" }));
  expect(state.orderRead).toHaveBeenCalledWith(expect.objectContaining({
    unit: "filial-1", clientId: "branch-client", source: "native",
  }));
  expect(state.orderRead).not.toHaveBeenCalledWith(expect.objectContaining({ source: "catalog" }));
});

function fill() {
  fireEvent.change(screen.getByLabelText("Nome"), {
    target: { value: client.name },
  });
  fireEvent.change(screen.getByLabelText("Telefone"), {
    target: { value: client.phone },
  });
}
describe("DEC-CATALOGO-240: cadastro e seleção no atendimento", () => {
  it("preserva dados após falha e repete o mesmo identificador sem dar falso sucesso", async () => {
    state.mutation.mockRejectedValueOnce(new Error("offline"));
    const saved = vi.fn(),
      closed = vi.fn();
    render(<CustomerEditor unit="matriz" onClose={closed} onSaved={saved} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByText("Não foi possível salvar. Tente novamente.");
    expect(toast.success).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Nome") as HTMLInputElement).value).toBe(
      client.name,
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(saved).toHaveBeenCalledWith(client));
    expect(closed).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledWith("Dados salvos!");
    expect(state.mutation.mock.calls[0][1].requestId).toBe(
      state.mutation.mock.calls[1][1].requestId,
    );
  });
  it("regenera a operação quando o preenchimento muda e caixa apenas solicita autorização", async () => {
    state.mutation.mockRejectedValueOnce(new Error("offline"));
    render(
      <CustomerEditor
        unit="matriz"
        onClose={() => undefined}
        onSaved={() => undefined}
      />,
    );
    fill();
    expect(
      screen.queryByRole("checkbox", { name: "Autorizar cadastro sem CPF" }),
    ).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "Zona rural" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByRole("alert");
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Nome ajustado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Opções do cadastro" }));
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Solicitar autorização ao gerente",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(state.mutation).toHaveBeenCalledTimes(2));
    const args = state.mutation.mock.calls[1][1];
    expect(args.requestId).not.toBe(state.mutation.mock.calls[0][1].requestId);
    expect(args.requestAuthorization).toBe(true);
    expect(args).not.toHaveProperty("authorizeWithoutCpf");
  });
  it("não substitui edição local por uma atualização reativa", async () => {
    state.profile = {
      ...client,
      addresses: [],
      cpf: "",
      cpfAuthorized: false,
      cpfAuthorization: undefined,
      ruralOverride: undefined,
    };
    state.mutation.mockRejectedValueOnce(new ConvexError("client_conflict"));
    const element = (
      <CustomerEditor
        unit="matriz"
        clientId={client._id}
        onClose={() => undefined}
        onSaved={() => undefined}
      />
    );
    const rendered = render(element);
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Edição local" },
    });
    state.profile = { ...state.profile, name: "Outra aba", version: 2 };
    rendered.rerender(
      <CustomerEditor
        unit="matriz"
        clientId={client._id}
        onClose={() => undefined}
        onSaved={() => undefined}
      />,
    );
    expect((screen.getByLabelText("Nome") as HTMLInputElement).value).toBe(
      "Edição local",
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByRole("alert");
    expect(state.mutation.mock.calls[0][1].expectedVersion).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Usar dados atuais" }));
    expect((screen.getByLabelText("Nome") as HTMLInputElement).value).toBe(
      "Outra aba",
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(state.mutation).toHaveBeenCalledTimes(2));
    expect(state.mutation.mock.calls[1][1].expectedVersion).toBe(2);
  });
  it("gerente registra motivo para condição rural e dispensa de CPF", async () => {
    state.manager = true;
    render(
      <CustomerEditor
        unit="matriz"
        onClose={() => undefined}
        onSaved={() => undefined}
      />,
    );
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Endereço opcional" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Zona rural" }));
    fireEvent.click(screen.getByRole("button", { name: "Opções do cadastro" }));
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Autorizar cadastro sem CPF" }),
    );
    expect(
      (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Conferido pelo gerente" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(state.mutation).toHaveBeenCalledOnce());
    expect(state.mutation.mock.calls[0][1]).toMatchObject({
      ruralOverride: true,
      authorizeWithoutCpf: true,
      reason: "Conferido pelo gerente",
    });
  });
  it("sugere a localização no endereço novo e pede confirmação", () => {
    render(
      <CustomerEditor
        unit="matriz"
        onClose={() => undefined}
        onSaved={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Endereço opcional" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar endereço" }));
    expect((screen.getByLabelText("Cidade 1") as HTMLInputElement).value).toBe(
      "Alvorada do Oeste",
    );
    expect((screen.getByLabelText("UF 1") as HTMLInputElement).value).toBe(
      "RO",
    );
    expect((screen.getByLabelText("CEP 1") as HTMLInputElement).value).toBe(
      "76.930-000",
    );
    expect(
      screen
        .getByRole("checkbox", { name: "Cidade, UF e CEP confirmados" })
        .getAttribute("aria-checked"),
    ).toBe("false");
  });
  it("oferece 0001 no balcão e orienta sobre cadastro incompleto sob demanda", () => {
    state.rows = [client];
    const changed = vi.fn();
    const rendered = render(
      <CustomerPicker
        unit="matriz"
        delivery={false}
        value={null}
        onChange={changed}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "0001 · Consumidor final" }),
    );
    expect(changed.mock.calls[0][0].code).toBe(1);
    fireEvent.click(
      screen.getByRole("button", { name: /0002 · Cliente teste/ }),
    );
    expect(changed).toHaveBeenCalledWith(client);
    rendered.rerender(
      <CustomerPicker
        unit="matriz"
        delivery={false}
        value={client}
        onChange={changed}
      />,
    );
    expect(screen.queryByText(/o cadastro fica incompleto/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Informações sobre CPF" }));
    expect(screen.getByText(/o cadastro fica incompleto/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    expect(screen.getAllByRole("status")[0].textContent).toBe(
      "0002 · Cliente teste",
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver mais" }));
    expect(state.loadMore).toHaveBeenCalledWith(10);
  });
  it("retira consumidor final das opções de entrega", () => {
    render(
      <CustomerPicker
        unit="matriz"
        delivery
        value={null}
        onChange={() => undefined}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "0001 · Consumidor final" }),
    ).toBeNull();
  });
});
