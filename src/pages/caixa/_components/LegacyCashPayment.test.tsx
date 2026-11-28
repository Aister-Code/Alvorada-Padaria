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
import { LegacyCashPayment } from "./LegacyCashPayment";
const state = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn(), nonce: 0 }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : state.read(getFunctionName(ref), args),
}));
vi.mock("../../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => String(++state.nonce).padStart(64, "0"),
}));
vi.mock("../../catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar painel" onClick={onClose}>
      ×
    </button>
  ),
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
const scope = {
  credential: "d".repeat(64),
  unit: "filial-1",
  mode: "caixa" as const,
};
const fact = {
  actor: { operatorId: "fixture", name: "Caixa", role: "caixa" },
  at: Date.now(),
};
beforeEach(() => {
  vi.clearAllMocks();
  state.nonce = 0;
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(cleanup);
it.each([false, true])(
  "Cancelar no caixa restaura desconto e formas sem lançar venda, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    state.read.mockImplementation((name: string) =>
      name === "operations/orderPayment:detail"
        ? {
            number: "#359",
            customer: "Cliente",
            fulfillment: "pickup",
            collectionAt: "counter",
            canEdit: true,
            canReceive: true,
            totalCents: 5300,
            totalBrutoCents: 5300,
            discountCents: 0,
            fingerprint: "v0",
            record: null,
            preference: {
              method: "pix",
              cashChange: null,
              cashTenderCents: null,
            },
          }
        : {
            number: "#359",
            customer: "Cliente",
            totalCents: 5300,
            balanceCents: 5300,
            preference: "pix",
            record: null,
            expectedCashCents: 0,
            settlementRequired: false,
            ready: true,
          },
    );
    const registered = vi.fn();
    render(
      <OperatorContext.Provider
        value={{
          credential: scope.credential,
          ready: true,
          operator: {
            operatorId: "010",
            name: "Caixa",
            role: "caixa",
            units: [scope.unit],
          },
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <LegacyCashPayment
          scope={scope}
          pedidoId={"fixture" as never}
          onClose={vi.fn()}
          onRegistered={registered}
        />
      </OperatorContext.Provider>,
    );
    const open = () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Alterar desconto e forma" }),
      );
    open();
    expect(screen.getByText("No balcão")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Desconto (R$)"), {
      target: { value: "500" },
    });
    expect(
      (screen.getByLabelText("Desconto (R$)") as HTMLInputElement).value,
    ).toBe("5,00");
    fireEvent.click(screen.getByRole("button", { name: "Dividir pagamento" }));
    fireEvent.change(screen.getByLabelText("Valor (R$)"), {
      target: { value: "2000" },
    });
    expect(
      (screen.getByLabelText("Restante (R$)") as HTMLInputElement).value,
    ).toBe("28,00");
    fireEvent.change(screen.getByLabelText("Desconto (R$)"), {
      target: { value: "1000" },
    });
    expect(
      (screen.getByLabelText("Restante (R$)") as HTMLInputElement).value,
    ).toBe("23,00");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByLabelText("Desconto (R$)")).toBeNull();
    expect(state.write).not.toHaveBeenCalled();
    expect(registered).not.toHaveBeenCalled();
    open();
    expect(
      (screen.getByLabelText("Desconto (R$)") as HTMLInputElement).value,
    ).toBe("0,00");
    expect(screen.queryByLabelText("Valor (R$)")).toBeNull();
    expect(
      screen
        .getByRole("checkbox", { name: "Pix" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    document.documentElement.classList.remove("dark");
  },
);
it.each([false, true])(
  "Filial conserva primeira parcela e rascunho da segunda na falha, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    let paid = false;
    const record = () =>
      paid
        ? {
            version: 1,
            state: "pending",
            receipt: {
              method: "pix",
              amountCents: 2000,
              tenderCents: null,
              changeCents: null,
              fact,
            },
          }
        : null;
    state.read.mockImplementation((name: string) =>
      name === "operations/orderPayment:detail"
        ? {
            number: "#356",
            customer: "Cliente",
            canEdit: !paid,
            totalCents: 5300,
            totalBrutoCents: 5300,
            discountCents: 0,
            fingerprint: paid ? "v1" : "v0",
            record: record(),
            preference: {
              method: "pix",
              cashChange: null,
              cashTenderCents: null,
            },
          }
        : {
            number: "#356",
            customer: "Cliente",
            totalCents: 5300,
            balanceCents: paid ? 3300 : 5300,
            preference: "pix",
            record: record(),
            expectedCashCents: 0,
            settlementRequired: false,
            ready: true,
          },
    );
    state.write
      .mockResolvedValueOnce({ version: 1 })
      .mockRejectedValueOnce(new Error("Conexão indisponível"));
    const close = vi.fn(),
      registered = vi.fn();
    const component = () => (
      <OperatorContext.Provider
        value={{
          credential: scope.credential,
          ready: true,
          operator: {
            operatorId: "010",
            name: "Caixa",
            role: "caixa",
            units: [scope.unit],
          },
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <LegacyCashPayment
          scope={scope}
          pedidoId={"fixture" as never}
          onClose={close}
          onRegistered={registered}
        />
      </OperatorContext.Provider>
    );
    const view = render(component());
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "2000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() => expect(state.write).toHaveBeenCalledTimes(1));
    expect(state.write.mock.calls[0][1]).toMatchObject({
      unit: "filial-1",
      action: "receive",
      payment: { method: "pix", amountCents: 2000 },
    });
    paid = true;
    view.rerender(component());
    await waitFor(() => expect(screen.getByText(/Falta pagar/)).toBeTruthy());
    const summary = screen.getByRole("region", { name: "Resumo do pagamento" });
    expect(summary.textContent).toMatch(/TotalR\$\s*53,00/);
    expect(summary.textContent).toMatch(/RecebidoR\$\s*20,00/);
    expect(summary.textContent).toMatch(/Falta pagarR\$\s*33,00/);
    fireEvent.change(screen.getByRole("combobox", { name: "Forma recebida" }), {
      target: { value: "credit" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Saldo total" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() => expect(state.write).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getAllByRole("alert").length).toBeGreaterThan(0),
    );
    const afterFailure = screen.getByRole("region", { name: "Resumo do pagamento" });
    expect(afterFailure.textContent).toMatch(/RecebidoR\$\s*20,00/);
    expect(afterFailure.textContent).toMatch(/Falta pagarR\$\s*33,00/);
    expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Forma recebida" }).value).toBe("credit");
    expect(state.write.mock.calls[1][1]).toMatchObject({
      unit: "filial-1",
      payment: { method: "credit", amountCents: 3300 },
    });
    expect(registered).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    document.documentElement.classList.remove("dark");
  },
);
