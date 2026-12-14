// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConvexError } from "convex/values";
import { getFunctionName } from "convex/server";
import { ProductionPrintControl } from "./ProductionPrintControl";
import type { ProductionPrintDocument } from "@/convex/operations/fulfillmentContracts";
const transport = vi.hoisted(() => ({
  query: vi.fn(),
  mutation: vi.fn(),
  nonce: 0,
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => transport,
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  order: { kind: "catalog" as const, requestId: "request" as never },
};
const context = { version: 7, printFingerprint: "current" };
const sheet: ProductionPrintDocument = {
  number: "#001",
  label: "Entrega",
  version: 7,
  printedAt: 1000,
  printedBy: "Atendente",
  numbers: [],
  items: [
    {
      name: "Revisão autorizada",
      quantity: 1,
      sector: "cozinha",
      details: ["Sem cebola"],
    },
  ],
};
function popup() {
  const target = {
    document: document.implementation.createHTMLDocument(""),
    opener: window,
    closed: false,
    print: vi.fn(),
    focus: vi.fn(),
    close: vi.fn(),
  };
  vi.spyOn(window, "open").mockReturnValue(target as unknown as Window);
  return target;
}
const click = () =>
  fireEvent.click(
    screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
  );
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.query.mockResolvedValue(context);
  transport.mutation.mockResolvedValue({ version: 8, printDocument: sheet });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("DEC-341 — impressão no topo desde aceite", () => {
  it("sem provider ou consulta no render, valida no clique e imprime somente o ACK do servidor", async () => {
    const target = popup();
    let resolve!: (value: typeof context) => void;
    transport.query.mockReturnValueOnce(
      new Promise((res) => {
        resolve = res;
      }),
    );
    render(<ProductionPrintControl {...scope} />);
    expect(transport.query).not.toHaveBeenCalled();
    expect(transport.mutation).not.toHaveBeenCalled();
    expect(screen.getByRole("button").className).toContain("h-11 w-11");
    click();
    click();
    expect(transport.query).toHaveBeenCalledOnce();
    expect(window.open).toHaveBeenCalledOnce();
    expect(target.print).not.toHaveBeenCalled();
    expect(transport.mutation).not.toHaveBeenCalled();
    resolve(context);
    await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
    expect(getFunctionName(transport.query.mock.calls[0][0])).toBe(
      "operations/fulfillment:productionPrintContext",
    );
    expect(transport.query.mock.calls[0][1]).toEqual(scope);
    expect(getFunctionName(transport.mutation.mock.calls[0][0])).toBe(
      "operations/fulfillment:change",
    );
    expect(transport.mutation.mock.calls[0][1]).toEqual({
      ...scope,
      action: "print",
      expectedVersion: 7,
      printFingerprint: "current",
      operationId: "1".padStart(64, "0"),
    });
    expect(target.document.querySelector(".paper")?.textContent).toContain(
      "Revisão autorizada",
    );
    expect(transport.mutation).toHaveBeenCalledOnce();
  });
  it("janela bloqueada não consulta nem registra uma impressão", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    render(<ProductionPrintControl {...scope} />);
    click();
    expect(transport.query).not.toHaveBeenCalled();
    expect(transport.mutation).not.toHaveBeenCalled();
  });
  it("pedido indisponível ou não aceito não registra ficha nem imprime", async () => {
    const target = popup();
    transport.query.mockResolvedValueOnce(null);
    render(<ProductionPrintControl {...scope} />);
    click();
    await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
    expect(transport.mutation).not.toHaveBeenCalled();
    expect(target.print).not.toHaveBeenCalled();
  });
  it.each(["client_unauthenticated", "client_forbidden"])(
    "%s no registro bloqueia impressão após a leitura",
    async (code) => {
      const target = popup();
      transport.mutation.mockRejectedValueOnce(new ConvexError(code));
      render(<ProductionPrintControl {...scope} />);
      click();
      await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
      expect(target.print).not.toHaveBeenCalled();
      expect(target.document.querySelector(".paper")).toBeNull();
    },
  );
  it("resposta perdida repete a operação original mesmo com versão atualizada na consulta", async () => {
    const target = popup();
    transport.mutation.mockRejectedValueOnce(new Error("offline"));
    render(<ProductionPrintControl {...scope} />);
    click();
    await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
    const first = transport.mutation.mock.calls[0][1];
    transport.query.mockResolvedValueOnce({ ...context, version: 8 });
    click();
    await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
    expect(transport.mutation.mock.calls[1][1]).toEqual(first);
  });
  it("conflito exige novo gesto com versão atual, sem imprimir a tentativa rejeitada", async () => {
    const target = popup();
    transport.mutation.mockRejectedValueOnce(
      new ConvexError("conference_conflict"),
    );
    render(<ProductionPrintControl {...scope} />);
    click();
    await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
    expect(target.print).not.toHaveBeenCalled();
    const first = transport.mutation.mock.calls[0][1];
    transport.query.mockResolvedValueOnce({ ...context, version: 8 });
    click();
    await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
    const second = transport.mutation.mock.calls[1][1];
    expect(second.expectedVersion).toBe(8);
    expect(second.operationId).not.toBe(first.operationId);
  });
  it("troca de sessão/unidade durante leitura fecha a janela e não envia ação antiga", async () => {
    const target = popup();
    let resolve!: (value: typeof context) => void;
    transport.query.mockReturnValueOnce(
      new Promise((res) => {
        resolve = res;
      }),
    );
    const view = render(<ProductionPrintControl {...scope} />);
    click();
    view.rerender(
      <ProductionPrintControl
        {...scope}
        credential={"b".repeat(64)}
        unit="filial-1"
      />,
    );
    resolve(context);
    await waitFor(() => expect(target.close).toHaveBeenCalled());
    expect(transport.mutation).not.toHaveBeenCalled();
    expect(target.print).not.toHaveBeenCalled();
  });
  it("ACK sem ficha autorizada não usa snapshot local nem produz falso sucesso", async () => {
    const target = popup();
    transport.mutation.mockResolvedValueOnce({ version: 8 });
    render(<ProductionPrintControl {...scope} />);
    click();
    await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
    expect(target.print).not.toHaveBeenCalled();
  });
});
describe("DEC344 — mesmo controle para emissão anterior ao aceite", () => {
  it.each([false, true])(
    "modo escuro %s só valida/grava no clique e imprime a prévia do servidor",
    async (dark) => {
      const target = popup();
      transport.mutation.mockResolvedValueOnce({
        version: 7,
        printDocument: { ...sheet, preliminary: "awaiting_acceptance" },
      });
      render(
        <div className={dark ? "dark" : undefined}>
          <ProductionPrintControl {...scope} preliminary />
        </div>,
      );
      expect(transport.query).not.toHaveBeenCalled();
      expect(transport.mutation).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
      await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
      expect(getFunctionName(transport.query.mock.calls[0][0])).toBe(
        "operations/orderPrints:context",
      );
      expect(getFunctionName(transport.mutation.mock.calls[0][0])).toBe(
        "operations/orderPrints:emit",
      );
      expect(transport.mutation.mock.calls[0][1]).toEqual({
        ...scope,
        expectedVersion: 7,
        printFingerprint: "current",
        operationId: "1".padStart(64, "0"),
      });
      expect(target.document.querySelector(".paper")?.textContent).toContain(
        "Aguardando aceite",
      );
      expect(
        target.document.querySelector(".paper")?.textContent,
      ).not.toContain("Cestinhas");
    },
  );
  it("mudança de etapa durante leitura conserva a emissão original sem trocar pela ficha operacional", async () => {
    const target = popup();
    let resolve!: (value: typeof context) => void;
    transport.query.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    transport.mutation.mockResolvedValueOnce({
      version: 7,
      printDocument: { ...sheet, preliminary: "awaiting_acceptance" },
    });
    const view = render(<ProductionPrintControl {...scope} preliminary />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
    view.rerender(<ProductionPrintControl {...scope} />);
    resolve(context);
    await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
    expect(target.close).not.toHaveBeenCalled();
    expect(transport.mutation).toHaveBeenCalledOnce();
    expect(getFunctionName(transport.mutation.mock.calls[0][0])).toBe(
      "operations/orderPrints:emit",
    );
    expect(target.document.querySelector(".paper")?.textContent).toContain(
      "Aguardando aceite",
    );
  });
  it("resposta perdida mantém nonce e recupera somente o recibo da primeira tentativa", async () => {
    const target = popup();
    transport.mutation.mockRejectedValueOnce(new Error("offline"));
    render(<ProductionPrintControl {...scope} preliminary />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
    await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
    const first = transport.mutation.mock.calls[0][1];
    transport.query.mockResolvedValueOnce({ ...context, version: 8 });
    fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
    await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
    expect(transport.mutation.mock.calls[1][1]).toEqual(first);
  });
  it("conflito da prévia limpa a tentativa e exige novo clique com revisão atual", async () => {
    const target = popup();
    transport.mutation.mockRejectedValueOnce(
      new ConvexError("order_print_conflict"),
    );
    render(<ProductionPrintControl {...scope} preliminary />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
    await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
    expect(transport.mutation).toHaveBeenCalledOnce();
    expect(target.print).not.toHaveBeenCalled();
    const old = transport.mutation.mock.calls[0][1];
    transport.query.mockResolvedValueOnce({
      version: 8,
      printFingerprint: "updated",
    });
    fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
    await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
    expect(transport.query).toHaveBeenCalledTimes(2);
    expect(transport.mutation.mock.calls[1][1].operationId).not.toBe(
      old.operationId,
    );
    expect(transport.mutation.mock.calls[1][1].printFingerprint).toBe(
      "updated",
    );
  });
  it("recupera a emissão confirmada após aceite de outro operador sem reler contexto indisponível", async () => {
    const target = popup();
    const preliminarySheet = {
      ...sheet,
      preliminary: "awaiting_acceptance" as const,
    };
    transport.mutation.mockRejectedValueOnce(new Error("response lost"));
    transport.mutation.mockResolvedValueOnce({
      version: 7,
      printDocument: preliminarySheet,
    });
    render(<ProductionPrintControl {...scope} preliminary />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
    await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
    expect(target.print).not.toHaveBeenCalled();
    const persistedAttempt = transport.mutation.mock.calls[0][1];
    // Another operator accepted the request: a fresh preliminary context would
    // be null. Replay must recover the prior receipt rather than create another.
    transport.query.mockResolvedValue(null);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
    await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
    expect(transport.query).toHaveBeenCalledTimes(1);
    expect(transport.mutation).toHaveBeenCalledTimes(2);
    expect(transport.mutation.mock.calls[1][1]).toEqual(persistedAttempt);
    expect(target.document.querySelector(".paper")?.textContent).toContain(
      "Aguardando aceite",
    );
  });
  it("nonce da emissão preliminar sobrevive ao estado aceito no mesmo card e retenta na API original", async () => {
    const target = popup();
    transport.mutation.mockRejectedValueOnce(
      new Error("response lost after commit"),
    );
    transport.mutation.mockResolvedValueOnce({
      version: 7,
      printDocument: { ...sheet, preliminary: "awaiting_acceptance" },
    });
    const view = render(<ProductionPrintControl {...scope} preliminary />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir pedido" }));
    await waitFor(() => expect(target.close).toHaveBeenCalledOnce());
    const original = transport.mutation.mock.calls[0][1];
    transport.query.mockResolvedValue(null);
    view.rerender(<ProductionPrintControl {...scope} preliminary={false} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
    );
    await waitFor(() => expect(target.print).toHaveBeenCalledOnce());
    expect(transport.query).toHaveBeenCalledTimes(1);
    expect(transport.mutation).toHaveBeenCalledTimes(2);
    expect(getFunctionName(transport.mutation.mock.calls[1][0])).toBe(
      "operations/orderPrints:emit",
    );
    expect(transport.mutation.mock.calls[1][1]).toEqual(original);
    expect(original).not.toHaveProperty("preliminary");
    expect(target.document.querySelector(".paper")?.textContent).toContain(
      "Aguardando aceite",
    );
  });
});
