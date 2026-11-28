// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import type { Id } from "@/convex/_generated/dataModel";
import { OperatorContext } from "@/auth/sessionCredential";
import {
  AttendancePrintHistory,
  CashPrintJobActions,
} from "./AttendancePrintHistory";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  mutation: vi.fn(),
  show: vi.fn(),
}));
vi.mock("convex/react", () => ({ useQuery: () => transport.read() }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => transport,
  clientRequestId: () => "d".repeat(64),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: transport.show, node: null }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    footer,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    footer: ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        {children}
        {footer}
      </section>
    ) : null,
}));
const scope = { credential: "a".repeat(64), unit: "matriz" },
  order = {
    kind: "presencial" as const,
    pedidoId: "pedido524" as Id<"pedidos">,
  };
const access = (role: string) => ({ operator: { role } }) as never;
beforeEach(() => {
  vi.clearAllMocks();
  transport.mutation.mockResolvedValue({ jobId: "job524" });
  transport.read.mockReturnValue([]);
});
afterEach(cleanup);
describe("DEC524 — histórico auditável de impressão", () => {
  it("não lê dados financeiros para papel de produção sem permissão", () => {
    render(
      <OperatorContext.Provider value={access("producao")}>
        <AttendancePrintHistory {...scope} order={order} />
      </OperatorContext.Provider>,
    );
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("mostra eventos recentes e uma ação por trabalho", () => {
    transport.read.mockReturnValue([
      {
        id: "event2",
        jobId: "job524",
        kind: "payment",
        number: "RCP-2",
        reprint: false,
        action: "sent",
        at: 2000,
        actor: "Caixa",
        state: "sent",
        attempt: 1,
        leaseUntil: null,
      },
      {
        id: "event1",
        jobId: "job524",
        kind: "payment",
        number: "RCP-2",
        reprint: false,
        action: "queued",
        at: 1000,
        actor: "Ruth",
        state: "sent",
        attempt: 0,
        leaseUntil: null,
      },
    ]);
    render(
      <OperatorContext.Provider value={access("caixa")}>
        <AttendancePrintHistory {...scope} order={order} />
      </OperatorContext.Provider>,
    );
    expect(screen.getAllByRole("button", { name: "Reimprimir" })).toHaveLength(
      1,
    );
    const text = screen.getByRole("list", {
      name: "Impressões no caixa",
    }).textContent!;
    expect(text.indexOf("Enviado ao spooler")).toBeLessThan(
      text.indexOf("Solicitação enviada"),
    );
  });
  it("resultado incerto exige marcar conferência antes do reenvio", async () => {
    render(
      <CashPrintJobActions
        scope={scope}
        jobId={"job524" as Id<"cashPrintJobs">}
        state="uncertain"
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Verificar e tentar novamente" }),
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Tentar novamente",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(
      screen.getByRole("checkbox", { name: /Conferi que o papel/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledOnce());
    expect(transport.mutation.mock.calls[0][1]).toMatchObject({
      jobId: "job524",
      confirmedNotPrinted: true,
    });
  });
  it("reimpressão usa o trabalho histórico, sem emitir pelo preço atual", async () => {
    render(
      <CashPrintJobActions
        scope={scope}
        jobId={"job524" as Id<"cashPrintJobs">}
        state="sent"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reimprimir" }));
    await waitFor(() => expect(transport.mutation).toHaveBeenCalled());
    expect(transport.mutation.mock.calls[0][1]).toMatchObject({
      jobId: "job524",
    });
    expect(transport.mutation.mock.calls[0][1]).not.toHaveProperty(
      "expectedFingerprint",
    );
  });
});
