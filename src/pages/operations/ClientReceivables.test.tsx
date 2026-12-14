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
import type { ReactNode } from "react";
import { ClientReceivablesPayment as ClientReceivables } from "./ClientReceivables";
const transport = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  write: vi.fn(),
  notice: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.data[getFunctionName(ref)],
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "f".repeat(64),
}));
vi.mock("@/components/providers/operationToast", () => ({
  toast: {
    success: (...args: unknown[]) => transport.notice(...args),
    error: (...args: unknown[]) => transport.notice(...args),
  },
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    title,
    open,
    footer,
    onClose,
    busy,
  }: {
    children: ReactNode;
    title: string;
    open: boolean;
    footer?: ReactNode;
    onClose: () => void;
    busy?: boolean;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <button disabled={busy} onClick={onClose}>
          Voltar ao atendimento
        </button>
        {children}
        {footer}
      </div>
    ) : null,
}));
vi.mock("./PaymentSubmitDock", () => ({
  PaymentSubmitDock: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "atendimento" as const,
};
const clientId = "client" as never;
function fixture() {
  const accounts = [
    {
      key: "pdv:first/1",
      orderKey: "pdv:first",
      order: { kind: "presencial", pedidoId: "first" },
      number: "#000001",
      installment: 1,
      balanceCents: 4000,
      dueAt: Date.now() - 86400000,
      openedAt: 1,
      totalCents: 4000,
      receivedCents: 0,
      version: 0,
      fingerprint: "first-fingerprint",
      blocked: false,
      awaitingInvoice: false,
      lines: [
        {
          key: "misto",
          name: "Misto",
          quantity: 2,
          totalCents: 4000,
          paidCents: 0,
          remainingCents: 4000,
        },
      ],
    },
    {
      key: "pdv:second/1",
      orderKey: "pdv:second",
      order: { kind: "presencial", pedidoId: "second" },
      number: "#000002",
      installment: 1,
      balanceCents: 3500,
      dueAt: Date.now() + 86400000,
      openedAt: 2,
      totalCents: 3500,
      receivedCents: 0,
      version: 0,
      fingerprint: "second-fingerprint",
      blocked: false,
      awaitingInvoice: false,
      lines: [
        {
          key: "cake",
          name: "Bolo",
          quantity: 1,
          totalCents: 3500,
          paidCents: 0,
          remainingCents: 3500,
        },
      ],
    },
  ];
  return {
    name: "Cliente de demonstração",
    accounts,
    balanceCents: 7500,
    overdueCents: 4000,
    serverNow: Date.now(),
    addresses: [],
    history: [],
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  transport.data = {
    "clients/receivables:list": fixture(),
    "operations/finance:detail": {
      totalCents: 4000,
      balanceCents: 4000,
      ready: false,
      delivery: false,
      table: false,
      cancelled: false,
      preference: "cash",
      equipment: { configured: false, rows: [] },
      record: null,
    },
    "agenda/operational:collaborators": [
      { _id: "collector", name: "Entregador de teste", operatorId: "006" },
    ],
  };
  transport.write.mockResolvedValue({ id: "receipt", replay: false });
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);
const submit = () =>
  screen.getByRole("button", {
    name: "Registrar pagamento",
  }) as HTMLButtonElement;
async function enter(value: string) {
  fireEvent.change(screen.getByLabelText("Valor recebido (R$)"), {
    target: { value },
  });
  await waitFor(() =>
    expect(
      screen.getAllByRole("checkbox", { name: /^Pedido #/, checked: true })
        .length,
    ).toBeGreaterThan(0),
  );
  const selected = screen.getAllByRole("checkbox", {
    name: /^Pedido #/,
    checked: true,
  });
  for (const account of selected) {
    const items = within(account.closest("fieldset")!).getByRole("button", {
      name: /^Ver itens/,
    });
    if (items.getAttribute("aria-expanded") === "false") fireEvent.click(items);
  }
}
function agree() {
  fireEvent.change(
    screen.getByLabelText("O que ficou combinado para o restante?"),
    { target: { value: "Cliente pagará o restante na próxima semana" } },
  );
}
describe("customer receivable payment screen", () => {
  it.each([
    ["atendimento", true],
    ["caixa", false],
  ] as const)(
    "DEC553 e DEC554 organizam o recebimento e mostram a pendência junto do botão em %s",
    async (mode, delivery) => {
      transport.data["operations/finance:detail"] = {
        ...(transport.data["operations/finance:detail"] as object),
        delivery,
      };
      render(
        <ClientReceivables
          scope={{ ...scope, mode }}
          clientId={clientId}
          onClose={vi.fn()}
        />,
      );
      const value = screen.getByLabelText(
        "Valor recebido (R$)",
      ) as HTMLInputElement;
      expect(value.value).toBe("");
      expect(value.disabled).toBe(false);
      expect(submit().disabled).toBe(true);
      expect(screen.getByText("Informe o valor recebido.")).toBeTruthy();
      expect(
        screen.getByText("Total a receber").parentElement?.textContent,
      ).toMatch(/75,00/);
      await enter("6000");
      expect(
        screen
          .getAllByRole("heading", { level: 3 })
          .map((heading) => heading.textContent),
      ).toEqual([
        "Pagamento",
        "Troco",
        "Distribuição por conta",
        "Resumo do recebimento",
        "Acordo do restante",
      ]);
      expect(
        (
          screen.getAllByLabelText(
            "Abater nesta conta (R$)",
          )[0] as HTMLInputElement
        ).value,
      ).toBe("40,00");
      expect(
        (
          screen.getAllByLabelText(
            "Abater nesta conta (R$)",
          )[1] as HTMLInputElement
        ).value,
      ).toBe("20,00");
      expect(submit().disabled).toBe(true);
      const agreement = screen.getByLabelText(
        "O que ficou combinado para o restante?",
      ) as HTMLInputElement;
      expect(agreement.required).toBe(true);
      expect(
        document
          .getElementById(agreement.getAttribute("aria-describedby")!)
          ?.textContent?.trim(),
      ).toBe("Obrigatório no pagamento parcial.");
      const feedback = submit().previousElementSibling;
      expect(feedback?.textContent).toContain("Preencha o acordo do restante.");
      expect(submit().getAttribute("aria-describedby")).toBe(feedback?.id);
      fireEvent.change(agreement, { target: { value: "ab" } });
      expect(
        screen.getByText(
          "Complete o acordo do restante com pelo menos 3 caracteres.",
        ),
      ).toBeTruthy();
      expect(submit().disabled).toBe(true);
      expect(transport.write).not.toHaveBeenCalled();
      agree();
      expect(submit().disabled).toBe(false);
      expect(screen.queryByText("Para registrar o pagamento")).toBeNull();
      fireEvent.click(submit());
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
      const payload = transport.write.mock.calls[0][1];
      expect(payload.clientId).toBe("client");
      expect(payload.mode).toBe(mode);
      expect(
        payload.allocations.map((a: { amountCents: number }) => a.amountCents),
      ).toEqual([4000, 2000]);
      expect(payload.reason).toMatch(/próxima semana/);
    },
  );
  it("preserves manual values when the receipt changes and requires exact distribution", async () => {
    render(
      <ClientReceivables scope={scope} clientId={clientId} onClose={vi.fn()} />,
    );
    await enter("6000");
    const fields = screen.getAllByLabelText("Abater nesta conta (R$)");
    fireEvent.change(fields[0], { target: { value: "2500" } });
    fireEvent.change(fields[1], { target: { value: "3500" } });
    agree();
    expect(submit().disabled).toBe(false);
    fireEvent.change(screen.getByLabelText("Valor recebido (R$)"), {
      target: { value: "7000" },
    });
    await waitFor(() => expect(submit().disabled).toBe(true));
    const after = screen.getAllByLabelText(
      "Abater nesta conta (R$)",
    ) as HTMLInputElement[];
    expect(after.map((a) => a.value)).toEqual(["25,00", "35,00"]);
    expect(
      screen.getByText("Falta distribuir").parentElement?.textContent,
    ).toMatch(/10,00/);
    expect(submit().previousElementSibling?.textContent).toMatch(
      /Distribua mais .*10,00 entre as contas/,
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("makes collection scheduling explicit, with date, time, person and address", async () => {
    render(
      <ClientReceivables scope={scope} clientId={clientId} onClose={vi.fn()} />,
    );
    await enter("1000");
    agree();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Agendar pagamento do restante" }),
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Colaborador vai cobrar" }),
    );
    expect(submit().disabled).toBe(true);
    expect(submit().previousElementSibling?.textContent).toContain(
      "Para agendar, informe data, horário, responsável e endereço da cobrança.",
    );
    fireEvent.change(screen.getByLabelText("Data"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText("Horário"), {
      target: { value: "14:30" },
    });
    fireEvent.change(screen.getByLabelText("Responsável"), {
      target: { value: "collector" },
    });
    expect(submit().previousElementSibling?.textContent).toContain(
      "Para agendar, informe endereço da cobrança.",
    );
    fireEvent.change(screen.getByLabelText("Endereço da cobrança"), {
      target: { value: "Rua de teste, 10" },
    });
    expect(submit().disabled).toBe(false);
    fireEvent.click(submit());
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1].appointment).toEqual({
      kind: "collection",
      date: "2026-12-01",
      time: "14:30",
      responsibleId: "collector",
      address: "Rua de teste, 10",
    });
  });
  it("DEC553 permite quitar todas as contas depois de iniciar um agendamento do restante", async () => {
    const close = vi.fn();
    render(
      <ClientReceivables scope={scope} clientId={clientId} onClose={close} />,
    );
    await enter("1000");
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Agendar pagamento do restante" }),
    );
    expect(submit().disabled).toBe(true);
    await enter("7500");
    expect(
      screen.queryByLabelText("O que ficou combinado para o restante?"),
    ).toBeNull();
    expect(screen.queryByText("Para registrar o pagamento")).toBeNull();
    expect(submit().disabled).toBe(false);
    fireEvent.click(submit());
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(transport.write).toHaveBeenCalledOnce();
    expect(transport.write.mock.calls[0][1].appointment).toBeUndefined();
  });
  it("returns to the source without recording a payment when Back is touched", () => {
    const close = vi.fn();
    render(
      <ClientReceivables scope={scope} clientId={clientId} onClose={close} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao atendimento" }),
    );
    expect(close).toHaveBeenCalledTimes(1);
    expect(transport.write).not.toHaveBeenCalled();
  });
});
