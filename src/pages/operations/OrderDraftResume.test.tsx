// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import { getFunctionName } from "convex/server";
import { OrderDraftResume } from "./OrderDraftResume";
const bridge = vi.hoisted(() => ({
  query: vi.fn(),
  venda: null as null | Record<string, unknown>,
  table: null as null | Record<string, unknown>,
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => bridge,
  clientErrorMessage: () => "Erro ao conectar. Tente novamente.",
}));
vi.mock("../catalog/_components/OperationalCatalogLayer", () => ({
  OperationalCatalogLayer: ({ children }: { children: () => ReactNode }) =>
    children(),
}));
vi.mock("../venda/page", () => ({
  default: (props: Record<string, unknown>) => {
    bridge.venda = props;
    return <button onClick={props.onBack as () => void}>PDV original</button>;
  },
}));
vi.mock("../presencial/TablesPanel", () => ({
  TablesPanel: (props: Record<string, unknown>) => {
    bridge.table = props;
    return <p>Comanda original</p>;
  },
}));
const target = {
  kind: "pdv",
  pedidoId: "draft",
  numero: "000025",
  canalOrigem: "balcao",
  modalidade: "consumo_local",
};
const close = vi.fn();
function view(credential = "fixture") {
  return (
    <OperatorContext.Provider
      value={{
        credential,
        ready: true,
        operator: {
          operatorId: "QA",
          name: "Teste",
          role: "gerente",
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <OrderDraftResume
        scope={{ credential, unit: "matriz" }}
        pedidoId={"draft" as never}
        onClose={close}
      />
    </OperatorContext.Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  bridge.venda = null;
  bridge.table = null;
  bridge.query.mockResolvedValue(target);
});
afterEach(cleanup);
describe("DEC471 — abrir o editor factual sem gravar", () => {
  it("abre o PDV nativo com o mesmo pedido, origem e callbacks de retorno", async () => {
    render(view());
    await screen.findByRole("button", { name: "PDV original" });
    expect(getFunctionName(bridge.query.mock.calls[0][0])).toBe(
      "venda/cart:resumeTarget",
    );
    expect(bridge.query.mock.calls[0][1]).toEqual({
      credential: "fixture",
      unit: "matriz",
      pedidoId: "draft",
    });
    expect(bridge.venda?.initialOrder).toEqual(target);
    expect(bridge.venda?.onOrderClosed).toBe(close);
    fireEvent.click(screen.getByRole("button", { name: "PDV original" }));
    expect(close).toHaveBeenCalledOnce();
  });
  it("abre a comanda vinculada em vez do PDV", async () => {
    bridge.query.mockResolvedValue({
      kind: "table",
      pedidoId: "draft",
      comandaId: "account",
      tableKey: "salao:01",
    });
    render(view());
    await screen.findByText("Comanda original");
    expect(bridge.table?.screen).toEqual({
      kind: "comanda",
      key: "salao:01",
      id: "account",
    });
    expect(bridge.venda).toBeNull();
  });
  it("erro na validação não abre outro pedido e permite tentar novamente", async () => {
    bridge.query.mockRejectedValueOnce(new Error("conflict"));
    render(view());
    await screen.findByRole("alert");
    expect(bridge.venda).toBeNull();
    expect(bridge.table).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await screen.findByRole("button", { name: "PDV original" });
    expect(bridge.query).toHaveBeenCalledTimes(2);
  });
  it("descarta uma resposta da sessão anterior", async () => {
    let finish!: (result: typeof target) => void;
    bridge.query.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { rerender } = render(view("old"));
    rerender(view("new"));
    await screen.findByRole("button", { name: "PDV original" });
    finish({ ...target, numero: "old" });
    await waitFor(() => expect(bridge.venda?.initialOrder).toEqual(target));
  });
});
