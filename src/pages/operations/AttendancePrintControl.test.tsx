// @vitest-environment jsdom
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ConvexError } from "convex/values";
import type { Id } from "@/convex/_generated/dataModel";
import {
  AttendancePrintBoundary,
  AttendancePrintControl,
} from "./AttendancePrintControl";
const transport = vi.hoisted(() => ({
  query: vi.fn(),
  mutation: vi.fn(),
  show: vi.fn(),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => transport,
  clientRequestId: () => "c".repeat(64),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: transport.show, node: null }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    onClose,
    children,
  }: {
    open: boolean;
    title: string;
    onClose: () => void;
    children: ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        <button onClick={onClose}>Fechar impressão</button>
        {children}
      </section>
    ) : null,
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  order: {
    kind: "presencial" as const,
    pedidoId: "pedido524" as Id<"pedidos">,
  },
};
const sample = () => ({
  fingerprint: "b".repeat(64),
  number: "#000022",
  companyReady: true,
  totalCents: 12000,
  receivedCents: 5000,
  balanceCents: 7000,
  paymentIssue: false,
  payments: [
    {
      key: "receipt",
      method: "cash",
      amountCents: 5000,
      at: 1,
      actor: "Ruth fictícia",
    },
  ],
  station: {
    id: null,
    label: "Caixa · Elgin i9",
    printerName: "",
    copies: 1,
    version: 0,
    enabled: false,
    online: false,
    ready: false,
    lastSeenAt: null,
  },
});
beforeEach(() => {
  vi.clearAllMocks();
  transport.query.mockResolvedValue(sample());
  transport.mutation.mockResolvedValue({
    jobs: ["job524"],
    station: { online: false, ready: false },
  });
});
afterEach(cleanup);
it.each([false, true])(
  "DEC543 impressao pelo protocolo abre opcoes antes de emitir, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    const enter = vi.fn();
    render(
      <AttendancePrintBoundary onEnter={enter}>
        <p>Ficha de origem preservada</p>
        <AttendancePrintControl
          {...scope}
          presentation="protocol"
          protocol="000022"
        />
      </AttendancePrintBoundary>,
    );
    const trigger = screen.getByRole("button", {
      name: "Imprimir pedido 000022",
    });
    expect(trigger.textContent).toBe("Pedido 000022");
    expect(transport.query).not.toHaveBeenCalled();
    expect(transport.mutation).not.toHaveBeenCalled();
    fireEvent.click(trigger);
    const conference = await screen.findByRole("button", {
      name: /Pedido para conferência/,
    });
    expect(enter).toHaveBeenCalledOnce();
    expect(transport.query.mock.calls[0][1]).toEqual(scope);
    expect(transport.mutation).not.toHaveBeenCalled();
    fireEvent.click(conference);
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledOnce());
    expect(transport.mutation.mock.calls[0][1]).toEqual({
      ...scope,
      requestId: "c".repeat(64),
      kind: "conference",
      expectedFingerprint: "b".repeat(64),
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("Ficha de origem preservada")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Imprimir pedido 000022" }),
    ).toBeTruthy();
    document.documentElement.classList.remove("dark");
  },
);
describe("DEC524 — menu de impressão compartilhado", () => {
  it("DEC527 usa a versão da receita para produção, sem recibo ou dados financeiros", async () => {
    transport.query.mockResolvedValue({
      ...sample(),
      companyReady: false,
      productionAvailable: true,
      productionFingerprint: "d".repeat(64),
    });
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    const production = await screen.findByRole("button", {
      name: /Produção por posto/,
    });
    expect((production as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(production);
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledOnce());
    expect(transport.mutation.mock.calls[0][1]).toEqual({
      ...scope,
      requestId: "c".repeat(64),
      kind: "production",
      expectedFingerprint: "d".repeat(64),
    });
  });
  it("DEC527 mantém produção indisponível antes do envio aos postos", async () => {
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    const production = await screen.findByRole("button", {
      name: /Produção por posto/,
    });
    expect((production as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(production);
    expect(transport.mutation).not.toHaveBeenCalled();
  });
  it("não consulta nem emite ao renderizar a ficha recolhida", () => {
    render(<AttendancePrintControl {...scope} />);
    expect(transport.query).not.toHaveBeenCalled();
    expect(transport.mutation).not.toHaveBeenCalled();
  });
  it("abre três opções e envia conferência para a fila, sem print do navegador", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await screen.findByRole("dialog", { name: "Imprimir" });
    expect(
      screen.getByRole("button", { name: /Recibo de pagamento/ }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /Imprimir ambos/ })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /Pedido para conferência/ }),
    );
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledOnce());
    expect(transport.mutation.mock.calls[0][1]).toMatchObject({
      ...scope,
      kind: "conference",
      expectedFingerprint: "b".repeat(64),
    });
    expect(print).not.toHaveBeenCalled();
    expect(transport.show).toHaveBeenLastCalledWith({
      kind: "info",
      message: "Solicitação salva. Aguardando a estação do caixa.",
    });
    print.mockRestore();
  });
  it("recibo parcial escolhe o recebimento registrado, sem prometer quitação", async () => {
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await screen.findByRole("dialog");
    fireEvent.click(
      screen.getByRole("button", { name: /Recibo de pagamento/ }),
    );
    await waitFor(() => expect(transport.mutation).toHaveBeenCalled());
    expect(transport.mutation.mock.calls[0][1]).toMatchObject({
      kind: "payment",
      paymentKeys: ["receipt"],
    });
  });
  it("recebimentos múltiplos permitem selecionar sem somar operações indevidamente", async () => {
    const data = sample();
    data.payments.push({
      key: "supplement:0",
      method: "pix",
      amountCents: 2000,
      at: 2,
      actor: "Ruth fictícia",
    });
    transport.query.mockResolvedValue(data);
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await screen.findByRole("dialog");
    fireEvent.change(
      screen.getByRole("combobox", { name: "Recebimento do recibo" }),
      { target: { value: "receipt" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /Imprimir ambos/ }));
    await waitFor(() => expect(transport.mutation).toHaveBeenCalled());
    expect(transport.mutation.mock.calls[0][1]).toMatchObject({
      kind: "both",
      paymentKeys: ["receipt"],
    });
  });
  it("sem recebimento mantém somente conferência elegível", async () => {
    transport.query.mockResolvedValue({ ...sample(), payments: [] });
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await screen.findByRole("dialog");
    expect(
      (
        screen.getByRole("button", {
          name: /Recibo de pagamento/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: /Imprimir ambos/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: /Pedido para conferência/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
  });
  it("falha de transporte repete a mesma identidade e bloqueia duplo toque", async () => {
    transport.mutation.mockRejectedValueOnce(new Error("offline"));
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await screen.findByRole("dialog");
    fireEvent.click(
      screen.getByRole("button", { name: /Pedido para conferência/ }),
    );
    await waitFor(() =>
      expect(transport.show).toHaveBeenCalledWith({
        kind: "error",
        message: "Não foi possível confirmar o envio. Tente novamente.",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Pedido para conferência/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Pedido para conferência/ }),
    );
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledTimes(2));
    expect(transport.mutation.mock.calls[1][1]).toEqual(
      transport.mutation.mock.calls[0][1],
    );
  });
  it("empresa incompleta e conflito não emitem documento silenciosamente", async () => {
    transport.query.mockResolvedValue({ ...sample(), companyReady: false });
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await screen.findByRole("dialog");
    fireEvent.click(
      screen.getByRole("button", { name: /Pedido para conferência/ }),
    );
    await waitFor(() =>
      expect(transport.show).toHaveBeenCalledWith({
        kind: "error",
        message: "Preencha os dados em Caixa > Empresa e impressão.",
      }),
    );
    expect(transport.mutation).not.toHaveBeenCalled();
  });
  it("fecha o menu antes do seletor e retorna à ficha após enviar", async () => {
    function Scenario() {
      const [menu, setMenu] = useState(true);
      return (
        <AttendancePrintBoundary onEnter={() => setMenu(false)}>
          <p>Ficha de origem</p>
          {menu && (
            <section aria-label="Menu do pedido">
              <AttendancePrintControl {...scope} />
            </section>
          )}
        </AttendancePrintBoundary>
      );
    }
    render(<Scenario />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await screen.findByRole("dialog");
    expect(screen.queryByRole("region", { name: "Menu do pedido" })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /Pedido para conferência/ }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("Ficha de origem")).toBeTruthy();
  });
  it("conflito atualiza opções sem enviar uma segunda vez automaticamente", async () => {
    transport.mutation.mockRejectedValue(new ConvexError("print_conflict"));
    render(<AttendancePrintControl {...scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    await screen.findByRole("dialog");
    fireEvent.click(
      screen.getByRole("button", { name: /Pedido para conferência/ }),
    );
    await waitFor(() => expect(transport.query).toHaveBeenCalledTimes(2));
    expect(transport.mutation).toHaveBeenCalledOnce();
  });
});
