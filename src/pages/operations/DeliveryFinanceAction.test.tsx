// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps, ReactNode } from "react";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { DeliveryFinanceAction } from "./DeliveryFinanceAction";
import { OrderActionsMenu } from "./OrderActionsMenu";
import { OrderSummaryCard } from "../catalog/_components/OrderSummaryCard";
import { OperatorContext } from "@/auth/sessionCredential";
const mock = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  role: "delivery",
  forms: vi.fn(),
  write: vi.fn(),
  renderPayment: false,
  terminals: {} as Record<string, unknown>,
  outing: null as Record<string, unknown> | null,
}));
vi.mock("../clientes/clientRequests", async (importOriginal) => ({
  ...await importOriginal<typeof import("../clientes/clientRequests")>(),
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      mock.write(getFunctionName(ref), args),
  }),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === "skip") return undefined;
    switch (getFunctionName(ref)) {
      case "operations/terminals:list": return mock.terminals;
      case "operations/terminals:settlement": return mock.outing;
      case "operations/finance:detail": return mock.data;
      case "operations/finance:events": return { page: [] };
    }
  },
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/auth/sessionCredential")>(),
  useOperatorAccess: () => ({ operator: { role: mock.role } }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("./PaymentControl", async (importOriginal) => {
  const { PaymentControl } = await importOriginal<typeof import("./PaymentControl")>();
  return {
    PaymentControl: (props: ComponentProps<typeof PaymentControl>) => {
      mock.forms(props);
      return mock.renderPayment ? <PaymentControl {...props} /> : <div>Formulário financeiro canônico</div>;
    },
  };
});
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    title,
    onClose,
    open = true,
  }: {
    children: ReactNode;
    title: string;
    onClose: () => void;
    open?: boolean;
  }) => open ? (
    <div role="dialog" aria-label={title}>
      <button onClick={onClose}>Fechar</button>
      {children}
    </div>
  ) : null,
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "delivery" as const,
};
const order = { kind: "presencial" as const, pedidoId: "fixture" as never };
function view() {
  return render(<DeliveryFinanceAction scope={scope} order={order} />);
}
beforeEach(() => {
  mock.role = "delivery";
  mock.renderPayment = false;
  mock.forms.mockClear();
  mock.write.mockReset().mockResolvedValue({ version: 2 });
  mock.terminals = { cashier: false, rows: [] };
  mock.outing = null;
  mock.data = {
    cancelled: false,
    completion: { completed: false },
    balanceCents: 0,
    settlementRequired: true,
    record: {},
    returnRequired: true,
    storeReturn: { at: 1 },
  };
});
afterEach(cleanup);
describe("DEC381 próxima ação financeira", () => {
  it("preserva recebimento autorizado no atendimento sem transformá-lo em recebimento de entregador", () => {
    mock.role = "atendente";
    mock.data.balanceCents = 1700;
    render(
      <DeliveryFinanceAction
        scope={{ ...scope, mode: "atendimento" }}
        order={order}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Receber pagamento" }));
    expect(mock.forms).toHaveBeenCalledWith(
      expect.objectContaining({ scope: { ...scope, mode: "atendimento" } }),
    );
  });
  it("recebe apenas o saldo pendente, usando o formulário existente", () => {
    mock.data.balanceCents = 1700;
    view();
    const button = screen.getByRole("button", { name: "Receber pagamento" });
    expect(button.className).toContain("#946112");
    expect(button.className).toContain("dark:!bg-[#efc36e]");
    fireEvent.click(button);
    expect(
      screen.getByRole("dialog", { name: "Receber pagamento" }),
    ).toBeTruthy();
    expect(mock.forms).toHaveBeenCalledWith(
      expect.objectContaining({
        order,
        scope,
        showHistory: false,
        showProgress: false,
      }),
    );
  });
  it("apresenta acerto com modo delivery e não confere caixa com perfil entregador", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Apresentar acerto" }));
    expect(mock.forms).toHaveBeenCalledWith(expect.objectContaining({ scope }));
    cleanup();
    mock.data.record = { presented: { fact: { at: 2 } } };
    view();
    expect(
      screen
        .getByRole("button", { name: "Aguardando caixa" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen.queryByRole("button", { name: "Conferir acerto da entrega" }),
    ).toBeNull();
  });
  it.each(["gerente", "proprietaria", "proprietario", "caixa"])(
    "usa somente o acesso existente de caixa para %s",
    (role) => {
      mock.role = role;
      mock.data.record = { presented: { fact: { at: 2 } } };
      view();
      const check = screen.getByRole("button", { name: "Conferir acerto da entrega" });
      expect(check.className).toContain("#946112");
      fireEvent.click(check);
      expect(mock.forms).toHaveBeenCalledWith(
        expect.objectContaining({ scope: { ...scope, mode: "caixa" } }),
      );
    },
  );
  it("mantém impedimentos, volta pendente e conclusão distintos", () => {
    mock.data.storeReturn = null;
    view();
    expect(
      screen
        .getByRole("button", { name: "Aguardando volta à loja" })
        .hasAttribute("disabled"),
    ).toBe(true);
    cleanup();
    mock.data.storeReturn = { at: 1 };
    mock.data.dispatchIssue = "Revisar";
    view();
    expect(
      screen
        .getByRole("button", { name: "Apresentar acerto" })
        .hasAttribute("disabled"),
    ).toBe(true);
    cleanup();
    mock.data.completion = { completed: true };
    view();
    const completed = screen.getByRole("button", { name: "Concluído" });
    expect(completed.className).toContain("dark:!bg-[#67d594]");
    expect(completed.hasAttribute("disabled")).toBe(true);
  });
  it("DEC591 usa o formulário canônico com a versão da entrega na cobrança em rota", () => {
    mock.data.balanceCents = 1700;
    render(<DeliveryFinanceAction scope={scope} order={order} deliveryVersion={3} />);
    fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento e entrega" }));
    expect(mock.forms).toHaveBeenCalledWith(expect.objectContaining({
      deliveryVersion: 3,
      scope: expect.objectContaining({ mode: "delivery" }),
    }));
  });
  it("mantém devolução pendente no caixa quando houver excedente", () => {
    mock.data.balanceCents = -500;
    view();
    expect(
      screen
        .getByRole("button", { name: "Devolução pendente" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });
  it("DEC601 mostra as escolhas por maquineta e libera o acerto de um aparelho mantido", () => {
    const sipag = { id: "sipag" as never, name: "Sipag" };
    const extra = { id: "extra" as never, name: "Extra" };
    const assignedTo = "courier" as never;
    const linked = [{ key: "pdv:fixture", number: "000004" }, { key: "pdv:second", number: "000005" }];
    mock.outing = { courier: "Entregador", equipment: [
      { ...sipag, status: "ready", canChoose: true, canKeep: true, orders: linked },
      { ...extra, status: "pending", canUndo: true, orders: [{ key: "pdv:other", number: "000006" }] },
    ] };
    const renderAction = () => (
      <DeliveryFinanceAction
        scope={scope}
        order={order}
        returnedDispatch={{ assignedTo, equipment: [sipag, extra] }}
        settlementEquipment={[sipag, extra]}
      />
    );
    const { rerender } = render(renderAction());
    expect(screen.getByText("2 pedidos")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Devolver Sipag" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Manter Sipag" })).toBeTruthy();
    expect(screen.queryByText(/Com o entregador/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Apresentar acerto" })).toBeNull();

    mock.outing = { courier: "Entregador", equipment: [
      { ...sipag, status: "kept", canChoose: true, orders: linked },
      { ...extra, status: "pending", canUndo: true, orders: [{ key: "pdv:other", number: "000006" }] },
    ] };
    rerender(renderAction());
    const kept = within(screen.getByRole("region", { name: "Sipag" }));
    expect(kept.getByText("Mantida para próximas saídas")).toBeTruthy();
    expect(kept.getByRole("button", { name: "Pedir devolução de Sipag" })).toBeTruthy();
    expect(kept.queryByRole("button", { name: "Devolver Sipag" })).toBeNull();
    expect(screen.getByRole("button", { name: "Apresentar acerto" })).toBeTruthy();
  });

  it("DEC601 mantém a maquineta na ficha do Caixa nos estados sem botões", async () => {
    mock.role = "caixa";
    const sipag = { id: "sipag" as never, name: "Sipag" };
    const setTerminal = (status: "ready" | "pending" | "returned") => {
      mock.outing = { courier: "Entregador 01", equipment: [{
        ...sipag, status, version: 1, canConfirm: status === "pending",
        orders: [{ key: "pdv:fixture", number: "000004" }],
      }] };
    };
    const card = () => (
      <OrderSummaryCard title="Pedido 000004" protocol="000004" operational counterSheet
        deliveryFocus revealDetails totalCents={2700}
        facts={{
          itemSummary: "Pedido", basketNumbers: [],
          deliveryPayment: {
            totalCents: 2700, receivedCents: 2700, balanceCents: 0, status: "paid",
            received: [{ method: "credit", amountCents: 2700 }], remaining: [],
            tenderCents: null, changeCents: null, exactCash: false,
          },
        }}
        settlement={{
          footerContent: <DeliveryFinanceAction scope={scope} order={order} settlementEquipment={[sipag]} />,
        }}
      />
    );
    setTerminal("ready");
    const { rerender } = render(card());
    const equipment = screen.getByRole("region", { name: "Maquinetas da saída" });
    expect(within(equipment).getByText("Sipag")).toBeTruthy();
    expect(within(equipment).getByText("1 pedido")).toBeTruthy();
    expect(within(equipment).getByText("Pedido 000004")).toBeTruthy();
    expect(within(equipment).queryByRole("button")).toBeNull();
    expect(equipment.closest("[data-order-card-action-row]")).toBeNull();
    const finance = screen.getByText("Pago").closest("[data-order-card-delivery-finance]");
    expect(finance).toBeTruthy();
    expect(finance!.compareDocumentPosition(equipment) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Aguardando a decisão do entregador sobre a maquineta.")).toBeTruthy();

    setTerminal("pending");
    rerender(card());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirmar recebimento físico" })));
    expect(mock.write).toHaveBeenCalledWith("operations/terminals:change", expect.objectContaining({ action: "return" }));

    setTerminal("returned");
    rerender(card());
    expect(screen.getByText("Recebimento confirmado pelo Caixa")).toBeTruthy();
    expect(screen.getByText("Acerto disponível para o entregador apresentar.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apresentar acerto" })).toBeNull();

    mock.data.record = { presented: { fact: { at: 2 } } };
    rerender(card());
    expect(screen.getByRole("button", { name: "Conferir acerto da entrega" })).toBeTruthy();
  });

  it("DEC-ERP-727 confirma a maquineta em um toque e libera o acerto na ficha do Caixa", async () => {
    mock.role = "caixa";
    mock.data.storeReturn = { at: 2 };
    mock.data.record = { presented: { fact: { at: 2 } } };
    const terminal = { id: "sipag" as never, name: "Sipag" };
    const setTerminal = (status: "pending" | "returned") => {
      mock.outing = { courier: "Entregador 01", equipment: [{
        ...terminal, status, version: 1, canConfirm: status === "pending", orders: [{ key: "pdv:fixture", number: "000004" }],
      }] };
    };
    const view = () => <OrderSummaryCard title="Pedido #000004" protocol="000004" operational counterSheet deliveryFocus
      settlement={{ compact: true, footerContent: <DeliveryFinanceAction scope={{ ...scope, mode: "atendimento" }}
        order={order} settlementEquipment={[terminal]} /> }} />;
    setTerminal("pending");
    const mounted = render(view());
    const recolher = screen.getByRole("button", { name: "Confirmar recebimento físico" });
    expect(recolher.closest("[data-order-card-primary-action]")).toBeTruthy();
    await act(async () => fireEvent.click(recolher));
    expect(mock.write).toHaveBeenCalledWith("operations/terminals:change", expect.objectContaining({ action: "return" }));
    setTerminal("returned");
    mounted.rerender(view());
    expect(screen.getByRole("button", { name: "Concluir acerto" })).toBeTruthy();
  });

  it.each([300, 0])("DEC-ERP-726 apresenta os valores do acerto e alinha a ação secundária, taxa=%s", (deliveryCents) => {
    mock.role = "caixa";
    mock.renderPayment = true;
    const totalCents = 2400 + deliveryCents;
    const actor = { operatorId: "courier", name: "Entregador 01", role: "delivery" };
    mock.data = {
      ...mock.data,
      number: "#000001",
      delivery: true,
      totalCents,
      expectedCashCents: 0,
      charges: { delivery: true, deliveryKnown: true, consistent: true,
        subtotalCents: 2400, discountCents: 0, deliveryCents, totalCents },
      record: { version: 1, receipt: { method: "credit", amountCents: totalCents, fact: { at: 1, actor } },
        presented: { cashCents: 0, fact: { at: 2, actor } } },
    };
    render(<OrderSummaryCard title="Pedido #000001" protocol="000001" operational counterSheet deliveryFocus
      settlement={{ compact: true, footerContent: <DeliveryFinanceAction scope={{ ...scope, mode: "atendimento" }}
        order={order} settlementEquipment={[]} /> }} />);
    fireEvent.click(screen.getByRole("button", { name: "Concluir acerto" }));

    const modal = within(screen.getByRole("dialog", { name: "Concluir acerto" }));
    const subtotal = modal.getByText("Subtotal");
    const total = modal.getByText("Total", { exact: true });
    expect(subtotal.parentElement?.textContent).toMatch(/R\$\s*24,00/);
    expect(total.parentElement?.textContent).toMatch(deliveryCents ? /R\$\s*27,00/ : /R\$\s*24,00/);
    if (deliveryCents) {
      const fee = modal.getByText("Taxa de entrega", { exact: true });
      expect(fee.parentElement?.textContent).toMatch(/R\$\s*3,00/);
      expect(subtotal.compareDocumentPosition(fee) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(fee.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    } else {
      expect(modal.queryByText("Taxa de entrega")).toBeNull();
    }
    expect(modal.getByRole("button", { name: "Problema no pagamento" }).classList.contains("w-full")).toBe(true);
    expect(modal.getByRole("button", { name: "Conferir acerto da entrega" })).toBeTruthy();
  });

  it("mantém o acerto aberto, informa o bloqueio físico e conclui após a liberação", async () => {
    mock.role = "caixa";
    mock.renderPayment = true;
    const actor = { operatorId: "courier", name: "Entregador 01", role: "delivery" };
    mock.data = {
      ...mock.data,
      number: "#000001",
      delivery: true,
      totalCents: 2700,
      expectedCashCents: 0,
      record: { version: 1, receipt: { method: "credit", amountCents: 2700, fact: { at: 1, actor } },
        presented: { cashCents: 0, fact: { at: 2, actor } } },
    };
    const card = () => <OrderSummaryCard title="Pedido #000001" protocol="000001" operational counterSheet deliveryFocus
      settlement={{ compact: true, footerContent: <DeliveryFinanceAction scope={{ ...scope, mode: "atendimento" }}
        order={order} settlementEquipment={[]} /> }} />;
    const { rerender } = render(card());
    fireEvent.click(screen.getByRole("button", { name: "Concluir acerto" }));
    const modal = within(screen.getByRole("dialog", { name: "Concluir acerto" }));
    const check = modal.getByRole<HTMLButtonElement>("button", { name: "Conferir acerto da entrega" });

    mock.write.mockRejectedValueOnce(new ConvexError("finance_settlement_equipment_pending"));
    await act(async () => fireEvent.click(check));
    const prompt = "Confirme o recebimento físico da maquineta no Caixa antes de conferir o acerto.";
    expect(modal.getByText(prompt)).toBeTruthy();
    expect(modal.queryByText("Não foi possível salvar. Tente novamente.")).toBeNull();

    mock.data = { ...mock.data, settlementBlocker: "finance_settlement_return_pending" };
    rerender(card());
    expect(modal.getByText("Registre a volta do entregador à loja antes de conferir o acerto.")).toBeTruthy();
    expect(check.disabled).toBe(true);
    fireEvent.click(check);
    expect(mock.write).toHaveBeenCalledTimes(1);

    mock.data = { ...mock.data, settlementBlocker: "cash_shift_in_closing" };
    rerender(card());
    expect(modal.getByText(/use Voltar à conferência no Turno do Caixa/)).toBeTruthy();
    expect(check.disabled).toBe(true);

    mock.data = { ...mock.data, settlementBlocker: null };
    rerender(card());
    await act(async () => fireEvent.click(check));
    expect(mock.write).toHaveBeenLastCalledWith("operations/finance:change", expect.objectContaining({
      order,
      mode: "caixa",
      action: "check",
      expectedVersion: 1,
      cashCents: 0,
    }));
    expect(modal.queryByText(prompt)).toBeNull();
  });

  it.each(["caixa", "delivery"])("DEC601 mostra no menu mobile as correções autorizadas para %s", (role) => {
    mock.role = role;
    const terminal = { id: "sipag", name: "Sipag", status: "returned", canCorrect: role === "caixa",
      orders: [{ key: "pdv:fixture", number: "000004" }], history: [] };
    mock.outing = { courier: "Entregador 01", equipment: [terminal] };
    mock.data.totalCents = 2700;
    mock.data.record = { version: 1, receipt: { amountCents: 2700, method: "credit", fact: { at: 2 } } };
    render(
      <OperatorContext.Provider value={{
        credential: scope.credential, ready: true,
        operator: { operatorId: "001", name: "Operador", role, units: ["matriz"] },
        login: vi.fn(), logout: async () => {},
      }}>
        <OrderActionsMenu scope={scope} order={order} deliverySettlement
          deliveryDetails={{ info: null, payment: null }} />
      </OperatorContext.Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    const menu = within(screen.getByRole("dialog", { name: "Detalhes do pedido" }));
    expect(menu.getByRole("button", { name: "Histórico da saída" })).toBeTruthy();
    if (role === "caixa") {
      expect(menu.getByRole("button", { name: "Corrigir pagamento" })).toBeTruthy();
      fireEvent.click(menu.getByRole("button", { name: "Corrigir devolução" }));
      const correction = within(screen.getByRole("dialog", { name: "Corrigir devolução" }));
      expect(correction.getByLabelText("Motivo da correção")).toBeTruthy();
      fireEvent.click(correction.getByRole("button", { name: "Fechar" }));
      fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
      fireEvent.click(within(screen.getByRole("dialog", { name: "Detalhes do pedido" }))
        .getByRole("button", { name: "Corrigir pagamento" }));
      expect(within(screen.getByRole("dialog", { name: "Corrigir pagamento" }))
        .getByRole("button", { name: "Ajustar registro" })).toBeTruthy();
    } else {
      expect(menu.queryByRole("button", { name: "Corrigir pagamento" })).toBeNull();
      expect(menu.queryByRole("button", { name: "Corrigir devolução" })).toBeNull();
      fireEvent.click(menu.getByRole("button", { name: "Histórico da saída" }));
      expect(screen.getByRole("dialog", { name: "Histórico da saída" })).toBeTruthy();
    }
  });
});
