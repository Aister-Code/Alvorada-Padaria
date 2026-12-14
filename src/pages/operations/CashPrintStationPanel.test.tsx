// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { CashPrintStationPanel } from "./CashPrintStationPanel";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  mutation: vi.fn(),
  show: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0]) =>
    transport.read(getFunctionName(ref)),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => transport,
  clientRequestId: () => "e".repeat(64),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: transport.show, node: null }),
}));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const station = {
  id: "station524",
  label: "Caixa · Elgin i9",
  printerName: "Elgin i9",
  copies: 1,
  version: 1,
  enabled: true,
  online: false,
  ready: false,
  lastSeenAt: null,
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.read.mockImplementation((name) =>
    name.endsWith(":recent") ? [] : { manager: true, station },
  );
  transport.mutation.mockResolvedValue({ station, connectionSecret: null });
});
afterEach(cleanup);
describe("DEC524 — perfil da estação do caixa", () => {
  it("DEC527 só habilita a emissão automática por escolha do gestor", async () => {
    render(<CashPrintStationPanel scope={scope} />);
    const choice = screen.getByRole("checkbox", {
      name: "Imprimir produção por posto ao enviar para preparo",
    });
    expect(choice.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(choice);
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração" }),
    );
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledOnce());
    expect(transport.mutation.mock.calls[0][1]).toMatchObject({
      productionOnSend: true,
      expectedVersion: 1,
    });
  });
  it("caixa consulta sem renovar conexão ou mudar configuração", () => {
    transport.read.mockImplementation((name) =>
      name.endsWith(":recent") ? [] : { manager: false, station },
    );
    render(<CashPrintStationPanel scope={scope} />);
    expect(
      (
        screen.getByRole("textbox", {
          name: "Nome da impressora no Windows",
        }) as HTMLInputElement
      ).readOnly,
    ).toBe(true);
    expect(
      screen.queryByRole("button", { name: "Salvar configuração" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Gerar nova chave de conexão" }),
    ).toBeNull();
    expect(
      screen.queryByRole("checkbox", {
        name: "Imprimir produção por posto ao enviar para preparo",
      }),
    ).toBeNull();
  });
  it("salva somente a configuração autorizada e mostra chave apenas no retorno da gravação", async () => {
    transport.mutation.mockResolvedValue({
      station,
      connectionSecret: "f".repeat(64),
    });
    render(<CashPrintStationPanel scope={scope} />);
    fireEvent.change(
      screen.getByRole("textbox", { name: "Nome da impressora no Windows" }),
      { target: { value: "Elgin i9 Caixa" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração" }),
    );
    await screen.findByLabelText("Chave de conexão");
    expect(transport.mutation.mock.calls[0][1]).toMatchObject({
      ...scope,
      expectedVersion: 1,
      printerName: "Elgin i9 Caixa",
      copies: 1,
      renewConnection: false,
    });
    expect(
      (screen.getByLabelText("Chave de conexão") as HTMLInputElement).type,
    ).toBe("password");
  });
  it("teste usa a fila e não abre janela do navegador", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<CashPrintStationPanel scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Testar impressão" }));
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledOnce());
    expect(getFunctionName(transport.mutation.mock.calls[0][0])).toBe(
      "operations/attendancePrints:test",
    );
    expect(print).not.toHaveBeenCalled();
    print.mockRestore();
  });
  it("sem estação configurada não oferece teste físico como pronto", () => {
    transport.read.mockImplementation((name) =>
      name.endsWith(":recent")
        ? []
        : {
            manager: true,
            station: {
              ...station,
              id: null,
              printerName: "",
              version: 0,
              enabled: false,
            },
          },
    );
    render(<CashPrintStationPanel scope={scope} />);
    expect(screen.getByRole("status").textContent).toContain(
      "Aguardando configuração",
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Testar impressão",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
});
