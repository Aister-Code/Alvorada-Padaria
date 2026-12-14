// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { getFunctionName } from "convex/server";
import { afterEach, expect, it, vi } from "vitest";
import type { CashShiftRow } from "@/convex/operations/cashShiftContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { CashShiftPanel as ShiftPanel, useCashShiftWorkspace } from "./CashShiftPanel";
import { AccountsPanel } from "../../operations/AccountsPanel";

const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
const network = vi.hoisted(() => ({ write: vi.fn() }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref)),
  useMutation: () => transport.write,
  usePaginatedQuery: () => ({ results: [], status: "Exhausted" }),
}));
vi.mock("../../clientes/clientRequests", async importOriginal => ({
  ...await importOriginal<typeof import("../../clientes/clientRequests")>(),
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => network.write(getFunctionName(ref), args),
  }),
}));

const scope = { credential: "a".repeat(64), unit: "matriz" };
const shiftId = "shift-657" as Id<"cashShifts">;
const actor = { operatorId: "operator-657", name: "Lúcia", role: "caixa" };
const fact = { at: Date.UTC(2026, 10, 23, 13), actor };
const ledger = { expectedCents: 10000, balanceCents: 10000, custodyCents: 0, pendingCount: 0, unknownCount: 0, rows: [] };

function CashShiftPanel(props: Omit<ComponentProps<typeof ShiftPanel>, "workspace">) {
  return <ShiftPanel {...props} workspace={useCashShiftWorkspace(props.scope)} />;
}

afterEach(() => {
  cleanup();
  transport.read.mockReset();
  transport.write.mockReset();
  network.write.mockReset();
});

it("DEC-ERP-727 registra a volta no próprio checklist e libera o repasse após as pendências", async () => {
  const order = { kind: "presencial", pedidoId: "order-727" };
  const row = { key: "route-727", order, version: 3, courier: "Entregador 02", ready: true };
  const data = { shift: { _id: shiftId, owner: actor, opened: fact, status: "open", transfers: [], openingCents: 10000 },
    ledger: { ...ledger, closingChecklist: { returns: [row], equipment: [], settlements: [] } }, canClose: true };
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? data : []);
  const view = render(<CashShiftPanel scope={scope} period="shift" />);
  fireEvent.click(screen.getByRole("button", { name: "Fechamento de caixa" }));
  fireEvent.change(screen.getByLabelText("Dinheiro contado (R$)"), { target: { value: "10000" } });
  expect(screen.getByRole("button", { name: "Continuar" }).getAttribute("aria-disabled")).toBe("true");
  const pending = within(screen.getByRole("region", { name: "Pendências para fechar" }));
  fireEvent.click(pending.getByRole("button", { name: "Registrar volta" }));
  await waitFor(() => expect(network.write).toHaveBeenCalledWith("operations/dispatch:change", expect.objectContaining({
    ...scope, cashShiftId: shiftId, mode: "atendimento", order, action: "return_store", expectedVersion: row.version,
  })));
  data.ledger.closingChecklist.returns = [];
  view.rerender(<CashShiftPanel scope={scope} period="shift" />);
  expect(pending.getByText("Tudo resolvido")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Continuar" }).getAttribute("aria-disabled")).toBeNull();
});

it("DEC-ERP-727 permite retomar a conferência do turno enquanto o cofre aguarda confirmação", async () => {
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? {
    shift: { _id: shiftId, owner: actor, opened: fact, status: "closing", openingCents: 10000,
      counted: { cents: 10000, fact }, transfers: [{ destination: "safe", amountCents: 10000, reference: "L-727" }] },
    ledger, canClose: false, viewerId: actor.operatorId,
  } : []);
  transport.write.mockResolvedValue(shiftId);
  render(<CashShiftPanel scope={scope} period="shift" />);
  fireEvent.click(screen.getByRole("button", { name: /^Fechamento de caixa/ }));
  fireEvent.click(screen.getByRole("button", { name: "Voltar à conferência" }));
  const dialog = within(screen.getByRole("dialog", { name: "Voltar à conferência" }));
  fireEvent.change(dialog.getByLabelText("Motivo"), { target: { value: "Revisar acerto da saída" } });
  fireEvent.click(dialog.getByRole("button", { name: "Retomar turno" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledWith(expect.objectContaining({
    ...scope, action: "cancel", shiftId, reference: "Revisar acerto da saída",
  })));
});

it("DEC674 deixa o aviso de responsável no corpo apenas no Extrato", () => {
  const owner = "Lúcia · Caixa Teste 603";
  const accessNotice = "A lista mostra os turnos que seu perfil pode consultar.";
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace"
    ? { activeOwner: owner }
    : { rows: [], limited: true });

  const view = render(<CashShiftPanel scope={scope} period="day" />);
  expect(screen.queryByText(/Lúcia/)).toBeNull();
  expect(screen.getByText("Nenhum lançamento disponível neste período.")).toBeTruthy();
  expect(screen.queryByText(accessNotice)).toBeNull();

  view.rerender(<CashShiftPanel scope={scope} period="shift" />);
  expect(screen.queryByText(/Lúcia/)).toBeNull();
  expect(screen.getByText("Nenhum lançamento disponível neste período.")).toBeTruthy();
  expect(screen.queryByText(accessNotice)).toBeNull();

  view.rerender(<CashShiftPanel scope={scope} period="day" statement />);
  expect(screen.getByText(`Turno sob responsabilidade de ${owner}.`)).toBeTruthy();
  expect(screen.getByText("Nenhum lançamento neste período.")).toBeTruthy();
  expect(screen.getByText(accessNotice)).toBeTruthy();
});

it.each([
  ["open", "2. Conferência da gaveta"],
  ["closing", "Repasses e confirmações"],
  ["closed", "Comprovante do fechamento"],
] as const)("abre a etapa certa do Fechamento com o turno %s", (status, heading) => {
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? {
    shift: { _id: shiftId, owner: actor, opened: fact, status, transfers: [],
      counted: status === "open" ? undefined : { cents: 10000, fact } },
    ledger, canClose: status === "open", viewerId: actor.operatorId,
  } : []);
  render(<CashShiftPanel scope={scope} period="shift" />);
  const cash = within(screen.getByRole("region", { name: "Caixa do turno" }));
  const closing = within(cash.getByRole("region", { name: "Fechamento de caixa" }));
  const trigger = closing.getByRole("button", { name: /^Fechamento de caixa/ });
  const contentRole = status === "open" ? "heading" : "region";
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(trigger);
  expect(closing.getByRole(contentRole, { name: heading })).toBeTruthy();
  expect(cash.getByRole("heading", { name: "Lançamentos" })).toBeTruthy();
  fireEvent.click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(closing.queryByRole(contentRole, { name: heading })).toBeNull();
});

it("DEC671 mantém o fechamento abaixo da lista vazia e habilita o aceite quando o repasse é destinado ao operador", () => {
  const caixa01 = { operatorId: "caixa-01", name: "Caixa 01", role: "caixa" };
  let incoming = false;
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace"
    ? {
        activeOwner: actor.name,
        canClose: false,
        viewerId: caixa01.operatorId,
        incoming,
        shift: incoming ? {
          _id: shiftId, owner: actor, opened: fact, status: "closing",
          counted: { cents: 10000, fact },
          transfers: [{ destination: "handoff", amountCents: 10000, recipient: caixa01 }],
        } : null,
      }
    : { rows: [], limited: true });

  const view = render(<CashShiftPanel scope={scope} period="shift" />);
  const closing = screen.getByRole("region", { name: "Fechamento de caixa" });
  const trigger = within(closing).getByRole<HTMLButtonElement>("button", { name: "Fechamento de caixa" });
  expect(trigger.disabled).toBe(true);
  expect(screen.queryByRole("button", { name: /^(Trocar|Receber) turno$/ })).toBeNull();
  expect(screen.getByText("Nenhum lançamento disponível neste período.")
    .compareDocumentPosition(closing) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(trigger);
  expect(within(closing).queryByRole("region", { name: "Repasses e confirmações" })).toBeNull();

  view.rerender(<CashShiftPanel scope={scope} period="day" />);
  expect(trigger.disabled).toBe(true);
  expect(screen.getByText("Nenhum lançamento disponível neste período.")).toBeTruthy();
  incoming = true;
  view.rerender(<CashShiftPanel scope={scope} period="day" />);
  expect(trigger.disabled).toBe(false);
  fireEvent.click(trigger);
  expect(within(closing).getByRole("button", { name: "Aceitar repasse" })).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();

  view.rerender(<CashShiftPanel scope={scope} period="day" statement />);
  expect(screen.queryByRole("region", { name: "Fechamento de caixa" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Receber turno" })).toBeNull();
});

it("unifica os recebimentos nos grupos recolhidos e preserva a conta e o repasse no detalhe", async () => {
  const origin = { kind: "shift", shiftId } as const;
  const shiftRows: CashShiftRow[] = [
    { key: "pix", origin, name: "Pix do turno", at: fact.at, method: "pix", paymentMethod: "pix", cents: 3500,
      account: { id: "bank-1" as Id<"financialAccounts">, version: 1, code: "009", name: "Conta Pix" } },
    { key: "credit", origin, name: "Crédito do turno", at: fact.at, method: "credit", paymentMethod: "credit", cents: 5000, terminal: "Sipag" },
  ];
  const dayRows: CashShiftRow[] = [
    { key: "pix-earlier", origin, name: "Pix de outro turno", at: fact.at, method: "pix", paymentMethod: "pix", cents: 8500 },
    { key: "paid-credit", origin, name: "Crédito liquidado", at: fact.at, method: "credit", paymentMethod: "credit", cents: 5000, terminal: "Sipag",
      payout: { destination: "Sicoob", cents: 4800, reference: "TRX-657", at: fact.at } },
    { key: "payout", origin, name: "Repasse bancário", at: fact.at, method: "bank", cents: 4800 },
    ...shiftRows,
  ];
  transport.read.mockImplementation(name => {
    if (name === "operations/cashShift:workspace") return {
      shift: { _id: shiftId, status: "open", owner: actor, opened: fact }, ledger: { ...ledger, rows: shiftRows }, canClose: true,
    };
    if (name === "operations/cashShift:dayLedger") return {
      rows: dayRows.map(row => ({ ...row, runningCents: 10000, shiftId })), limited: false,
    };
    return null;
  });

  const screenView = render(<CashShiftPanel scope={scope} period="day" />);
  const group = (label: string) => screen.getByText(label, { selector: "summary strong" }).closest("details")!;
  const openGroup = (label: string) => fireEvent.click(group(label).querySelector("summary")!);
  const openEntry = async (name: string) => {
    fireEvent.click(screen.getByRole("button", { name: "Ações de " + name }));
    fireEvent.click(await screen.findByRole("button", { name: "Ver lançamento" }));
  };
  expect(screen.queryByText("Recebimentos digitais")).toBeNull();
  expect(screenView.container.querySelectorAll("details[open]")).toHaveLength(0);
  expect(group("Pix").querySelector("summary")?.textContent).toMatch(/120,00/);
  expect(group("Cartão de crédito").querySelector("summary")?.textContent).toMatch(/100,00/);
  expect(screen.getByText("Saldo esperado na gaveta").nextElementSibling?.textContent).toMatch(/100,00/);
  const closing = screen.getByRole("button", { name: "Fechamento de caixa" });
  expect(closing.querySelector("svg.lucide-clipboard-check")).toBeTruthy();

  openGroup("Cartão de crédito");
  await openEntry("Crédito liquidado");
  expect(screen.getByText(/Líquido confirmado em Sicoob.*48,00/)).toBeTruthy();
  expect(screen.getByText(/TRX-657/)).toBeTruthy();
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  openGroup("Cartão de crédito");

  screenView.rerender(<CashShiftPanel scope={scope} period="shift" />);
  expect(screenView.container.querySelectorAll("details[open]")).toHaveLength(0);
  expect(screen.queryByText("Crédito liquidado")).toBeNull();
  expect(group("Cartão de crédito").querySelector("summary")?.textContent).toMatch(/50,00/);
  expect(group("Pix").querySelector("summary")?.textContent).toMatch(/35,00/);
  expect(screen.getByText("Saldo esperado na gaveta").nextElementSibling?.textContent).toMatch(/100,00/);
  expect(screen.getByRole("button", { name: "Fechamento de caixa" })).toBe(closing);

  openGroup("Pix");
  await openEntry("Pix do turno");
  expect(screen.getByText("Conta de recebimento · 009 · Conta Pix")).toBeTruthy();
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  openGroup("Cartão de crédito");
  await openEntry("Crédito do turno");
  expect(screen.getByText("Adquirente · Sipag")).toBeTruthy();
  expect(screen.getByText("Repasse a confirmar")).toBeTruthy();
});

it.each(["9300", "10700"])("exibe só Revisar ajuste na contagem com diferença %s", value => {
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? {
    shift: { _id: shiftId, owner: actor, opened: fact, status: "open", transfers: [] },
    ledger, canClose: true, viewerId: actor.operatorId,
  } : { accounts: [], employees: [] });
  render(<CashShiftPanel scope={scope} period="shift" />);
  fireEvent.click(screen.getByRole("button", { name: "Trocar turno" }));
  fireEvent.change(screen.getByLabelText("Dinheiro contado (R$)"), { target: { value } });
  expect(screen.getByRole("button", { name: "Revisar ajuste" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
});

it("DEC-ERP-701 envia o fechamento individual ao cofre pela própria ficha do turno", async () => {
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? {
    shift: { _id: shiftId, owner: actor, opened: fact, status: "open", transfers: [] },
    ledger: { ...ledger, expectedCents: 10000, balanceCents: 10000 },
    canClose: true, viewerId: actor.operatorId, soloShiftAuthorized: true,
  } : []);
  transport.write.mockResolvedValue(shiftId);
  render(<CashShiftPanel scope={scope} period="shift" />);
  fireEvent.click(screen.getByRole("button", { name: "Trocar turno" }));
  fireEvent.change(screen.getByLabelText("Dinheiro contado (R$)"), { target: { value: "10000" } });
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByText(/Operando sozinho\?/)).toBeTruthy();
  fireEvent.click(screen.getByRole("radio", { name: "Enviar ao cofre" }));
  fireEvent.change(screen.getByLabelText("Lacre ou recibo do cofre"), { target: { value: "Lacre 701" } });
  fireEvent.click(screen.getByRole("button", { name: "Fechar Turno com Envio ao Cofre" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(transport.write).toHaveBeenCalledWith(expect.objectContaining({
    action: "close", destination: "safe", shiftId, cashCents: 10000, reference: "Lacre 701", soloClose: true,
  }));
});

it("DEC683 registra repasse, pendências e excedente sem sair dos lançamentos", async () => {
  const workspace = {
    shift: { _id: shiftId, owner: actor, opened: fact, status: "open", transfers: [] },
    ledger: { ...ledger, expectedCents: 28500, balanceCents: 28500 }, canClose: true, viewerId: actor.operatorId,
  };
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? workspace :
    name === "operations/cashShift:recipients" ? [{ id: "marcos", name: "Marcos", code: "002" }] : { rows: [], limited: false });
  transport.write.mockResolvedValue(shiftId);
  const onOpenStatement = vi.fn();
  const view = render(<CashShiftPanel scope={scope} period="day" onOpenStatement={onOpenStatement} />);
  const title = screen.getByRole("heading", { name: "Lançamentos" });
  const toolbar = within(title.parentElement!);
  expect(toolbar.getAllByRole("button").map(button => button.getAttribute("aria-label") || button.textContent)).toEqual([
    "Trocar turno", "Extrato", "Novo lançamento",
  ]);
  fireEvent.click(toolbar.getByRole("button", { name: "Extrato" }));
  expect(onOpenStatement).toHaveBeenCalledOnce();
  fireEvent.click(toolbar.getByRole("button", { name: "Trocar turno" }));
  expect(screen.getByRole("heading", { name: "2. Conferência da gaveta" })).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Dinheiro contado (R$)"), { target: { value: "28500" } });
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByRole("heading", { name: "Transferir turno" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Próximo operador"), { target: { value: "marcos" } });
  fireEvent.change(screen.getByLabelText("Fica no caixa (R$)"), { target: { value: "10000" } });
  const tasks = within(screen.getByRole("region", { name: "Pendências para o próximo turno" }));
  fireEvent.click(tasks.getByRole("button", { name: "Adicionar pendência" }));
  fireEvent.click(tasks.getByRole("button", { name: "Adicionar pendência" }));
  fireEvent.click(within(tasks.getByRole("group", { name: "Pendência 2" })).getByRole("button", { name: "Remover" }));
  fireEvent.change(tasks.getByLabelText("Pendência"), { target: { value: "Anexar comprovante do Pix" } });
  fireEvent.change(tasks.getByLabelText("Responsável"), { target: { value: "next" } });
  fireEvent.change(tasks.getByLabelText("Prazo"), { target: { value: "2026-11-25T16:00" } });
  expect(screen.getByText("Excedente para o cofre").nextElementSibling?.textContent).toMatch(/185,00/);
  fireEvent.change(screen.getByLabelText("Lacre ou recibo do cofre"), { target: { value: "LC-663" } });
  fireEvent.click(screen.getByRole("button", { name: "Registrar repasse" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(transport.write).toHaveBeenCalledWith(expect.objectContaining({
    action: "close", shiftId, destination: "handoff", cashCents: 28500, recipientId: "marcos", openingCents: 10000, reference: "LC-663",
    handoffTasks: [{ title: "Anexar comprovante do Pix", responsibleId: "marcos", dueAt: Date.UTC(2026, 10, 25, 20) }],
  }));

  const marcos = { operatorId: "marcos", name: "Marcos", role: "caixa" };
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? {
    ...workspace, canClose: false, viewerId: marcos.operatorId, incoming: true,
    shift: { ...workspace.shift, status: "closing", counted: { cents: 28500, fact }, transfers: [
      { destination: "handoff", amountCents: 10000, recipient: marcos },
      { destination: "safe", amountCents: 18500, reference: "LC-663" },
    ] },
  } : { rows: [], limited: false });
  view.rerender(<CashShiftPanel scope={scope} period="day" />);
  const closing = within(screen.getByRole("region", { name: "Fechamento de caixa" }));
  expect(closing.getByRole("region", { name: "Repasses e confirmações" })).toBeTruthy();
  expect(closing.queryByRole("button", { name: "Confirmar recebimento no cofre" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Trocar turno" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Receber turno" }));
  expect(closing.getByText("Valor a receber").nextElementSibling?.textContent).toMatch(/100,00/);
  expect(transport.write).toHaveBeenCalledOnce();
  fireEvent.change(closing.getByLabelText("Dinheiro recebido (R$)"), { target: { value: "9900" } });
  fireEvent.click(closing.getByRole("button", { name: "Confirmar valor recebido" }));
  const transferNotice = within(screen.getByRole("dialog", { name: "Pendência" }));
  expect(transferNotice.getByRole("alert").textContent).toMatch(/valor recebido precisa bater/);
  fireEvent.click(transferNotice.getByRole("button", { name: "OK" }));
  expect(transport.write).toHaveBeenCalledOnce();
  fireEvent.change(closing.getByLabelText("Dinheiro recebido (R$)"), { target: { value: "10000" } });
  fireEvent.click(closing.getByRole("button", { name: "Confirmar valor recebido" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
  expect(transport.write).toHaveBeenLastCalledWith(expect.objectContaining({
    action: "confirm", shiftId, destination: "handoff", cashCents: 10000,
  }));
  expect(screen.getByRole("heading", { name: "Lançamentos" })).toBeTruthy();
  expect(closing.getByText("Aguardando confirmação")).toBeTruthy();
});

it.each([
  { sequence: "repasse primeiro", safeConfirmed: false },
  { sequence: "cofre primeiro", safeConfirmed: true },
])("DEC682 e DEC683 mostram as pendências e o turno conforme as confirmações ($sequence)", async ({ safeConfirmed }) => {
  const marcos = { operatorId: "marcos-id", name: "Marcos · Repasse Teste 603", role: "caixa" };
  const tasks = [{ title: "Anexar comprovante do Pix", responsible: marcos, dueAt: Date.UTC(2026, 10, 25, 20) }];
  const handoff = { destination: "handoff", amountCents: 10000, recipient: marcos, tasks };
  const safe = { destination: "safe", amountCents: 18500, confirmed: safeConfirmed ? fact : undefined };
  const before = {
    _id: shiftId, owner: actor, opened: fact, status: "closing", counted: { cents: 28500, fact },
    transfers: [handoff, safe],
  };
  const openShift = {
    _id: "shift-marcos", previousShiftId: shiftId, owner: marcos,
    openingCents: 10000, opened: fact, status: "open", transfers: [],
  };
  let active: typeof before | typeof openShift = before;
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? {
    shift: active, ledger, viewerId: marcos.operatorId, canClose: active === openShift,
    ...(active === openShift ? { receivedHandoff: { from: actor, tasks } } : {}),
  } : { rows: [], limited: false });
  transport.write.mockResolvedValue(shiftId);
  const onOpenStatement = vi.fn();
  let panelKey = "aceite";
  const renderPanel = () => <CashShiftPanel key={panelKey} scope={scope} period="day" compactHandoff initialHandoff onOpenStatement={onOpenStatement} />;
  const view = render(renderPanel());
  const closing = within(screen.getByRole("region", { name: "Receber turno" }));
  expect(closing.getByRole("heading", { name: "Receber turno" })).toBeTruthy();
  expect(closing.getByText("Repasse de Lúcia").nextElementSibling?.textContent).toMatch(/100,00/);
  const incoming = within(closing.getByRole("region", { name: "Pendências do repasse" }));
  expect(incoming.getByText("Anexar comprovante do Pix")).toBeTruthy();
  expect(incoming.getByText(/Marcos · Até/).textContent).toContain("16:00");
  expect(closing.queryByText("Cofre da Matriz")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Lançamentos" })).toBeNull();
  const input = closing.getByLabelText("Dinheiro recebido (R$)");
  const confirm = closing.getByRole<HTMLButtonElement>("button", { name: "Confirmar recebimento" });
  expect(confirm.getAttribute("aria-disabled")).toBe("true");
  for (const value of ["9900", "10100"]) {
    fireEvent.change(input, { target: { value } });
    fireEvent.click(confirm);
    const notice = within(screen.getByRole("dialog", { name: "Pendência" }));
    expect(notice.getByRole("alert").textContent).toMatch(/Confira a contagem.*100,00/);
    fireEvent.click(notice.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(document.activeElement).toBe(input));
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(transport.write).not.toHaveBeenCalled();
  }
  fireEvent.change(input, { target: { value: "10000" } });
  expect(closing.queryByRole("alert")).toBeNull();
  fireEvent.click(confirm);
  await waitFor(() => expect(screen.queryByRole("region", { name: "Receber turno" })).toBeNull());
  expect(transport.write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    action: "confirm", shiftId, destination: "handoff", cashCents: 10000,
  }));
  expect(screen.queryByText("Repasse recebido. Turno de Marcos aberto.")).toBeNull();
  if (!safeConfirmed) {
    const confirmedHandoff = { ...handoff, confirmed: { ...fact, actor: marcos } };
    active = { ...before, transfers: [confirmedHandoff, safe] };
    view.rerender(renderPanel());
    expect(screen.getByText("Repasse recebido. Aguardando confirmação do cofre pela gerência.")).toBeTruthy();
    panelKey = "retorno-ao-caixa";
    view.rerender(renderPanel());
    expect(screen.getByText("Repasse recebido. Aguardando confirmação do cofre pela gerência.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Pendências após a troca" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Trocar turno" })).toBeNull();
    const closingButton = screen.getByRole("button", { name: "Fechamento de caixa, 1 pendente" });
    fireEvent.click(closingButton);
    const registered = within(screen.getByRole("region", { name: "Pendências registradas" }));
    expect(registered.getByText("Anexar comprovante do Pix")).toBeTruthy();
    expect(registered.getByText(/Marcos · Até/).textContent).toContain("16:00");
    expect(screen.getByLabelText(/Cofre da Matriz, Aguardando confirmação/)).toBeTruthy();
    fireEvent.click(closingButton);
  }
  active = openShift;
  view.rerender(renderPanel());
  expect(screen.getByText("Repasse recebido. Turno de Marcos aberto.")).toBeTruthy();
  expect(screen.queryByText("Repasse recebido. Aguardando confirmação do cofre pela gerência.")).toBeNull();
  const opened = within(screen.getByRole("region", { name: "Pendências após a troca" }));
  expect(opened.getByText("Anexar comprovante do Pix")).toBeTruthy();
  expect(opened.getByText("Registrado no turno de Lúcia.")).toBeTruthy();
  expect(screen.getByText("Saldo esperado na gaveta").nextElementSibling?.textContent).toMatch(/100,00/);
  expect(screen.getByRole("button", { name: "Trocar turno" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Receber turno" })).toBeNull();
});

it("mostra o saldo a confirmar e as ações de repasse e cofre conforme o perfil", async () => {
  const ruth = { operatorId: "ruth", name: "Ruth", role: "gerente" };
  const marcos = { operatorId: "marcos", name: "Marcos · Repasse de teste", role: "gerente" };
  let viewerId = ruth.operatorId;
  let safeConfirmed = false;
  transport.read.mockImplementation(name => name === "operations/cashShift:workspace" ? {
    shift: { _id: shiftId, owner: { ...actor, name: "Lúcia · Caixa de teste" }, opened: fact, status: "closing", counted: { cents: 28500, fact }, transfers: [
      { destination: "handoff", amountCents: 10000, recipient: marcos },
      { destination: "safe", amountCents: 18500, reference: "LC-664", confirmed: safeConfirmed ? { ...fact, actor: ruth } : undefined },
    ] },
    ledger: { ...ledger, balanceCents: safeConfirmed ? 10000 : 28500 }, canReceiveSafe: true, viewerId,
  } : undefined);
  transport.write.mockResolvedValue(shiftId);
  const panel = <CashShiftPanel scope={scope} period="shift" />;
  const view = render(panel);
  const closing = within(screen.getByRole("region", { name: "Fechamento de caixa" }));
  const trigger = closing.getByRole("button", { name: "Fechamento de caixa, 2 pendentes" });
  fireEvent.click(trigger);
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  const totals = closing.getByText("Contado").closest("dl")!;
  expect(within(totals).getByText("Recebido").nextElementSibling?.textContent).toMatch(/0,00/);
  expect(closing.getByText("A confirmar").nextElementSibling?.textContent).toMatch(/285,00/);
  expect(closing.getByText("Responsável · Lúcia")).toBeTruthy();
  const handoff = closing.getByText("Repasse para Marcos").closest("details")!;
  const safe = closing.getByText("Cofre da Matriz").closest("details")!;
  expect(handoff.open).toBe(false);
  expect(safe.open).toBe(false);
  fireEvent.click(handoff.querySelector("summary")!);
  expect(handoff.open).toBe(true);
  expect(within(handoff).getByText("Marcos · Repasse de teste")).toBeTruthy();
  fireEvent.click(safe.querySelector("summary")!);
  expect(safe.open).toBe(true);
  expect(within(safe).getByText("Lacre ou recibo · LC-664")).toBeTruthy();
  expect(closing.queryByRole("button", { name: "Aceitar repasse" })).toBeNull();
  viewerId = marcos.operatorId;
  view.rerender(<CashShiftPanel scope={scope} period="shift" />);
  expect(closing.getByRole("button", { name: "Aceitar repasse" })).toBeTruthy();
  expect(closing.getByRole("button", { name: "Confirmar recebimento no cofre" })).toBeTruthy();

  viewerId = ruth.operatorId;
  view.rerender(<CashShiftPanel scope={scope} period="shift" />);
  fireEvent.click(closing.getByRole("button", { name: "Confirmar recebimento no cofre" }));
  fireEvent.change(closing.getByLabelText("Dinheiro recebido (R$)"), { target: { value: "18500" } });
  fireEvent.click(closing.getByRole("button", { name: "Confirmar valor recebido" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledWith(expect.objectContaining({
    action: "confirm", shiftId, destination: "safe", cashCents: 18500,
  })));
  safeConfirmed = true;
  view.rerender(<CashShiftPanel scope={scope} period="shift" />);
  expect(within(totals).getByText("Recebido").nextElementSibling?.textContent).toMatch(/185,00/);
  expect(within(safe).getByText("Confirmado")).toBeTruthy();
  expect(closing.getByText("A confirmar").nextElementSibling?.textContent).toMatch(/100,00/);
  expect(closing.queryByRole("button", { name: "Confirmar recebimento no cofre" })).toBeNull();
  const updatedTitle = closing.getByRole("button", { name: "Fechamento de caixa, 1 pendente" });
  fireEvent.click(updatedTitle);
  expect(updatedTitle.getAttribute("aria-expanded")).toBe("false");
});

it("mostra naturezas alinhadas nos grupos e mantém o cofre em Contas financeiras", () => {
  transport.read.mockReturnValue({ canEdit: true, initialAvailable: false, rows: [
    { _id: "energy", code: "302", name: "Energia elétrica", kind: "expense", planGroup: "fixed", active: true, reservedCodes: ["302"] },
    { _id: "safe", code: "009-COFRE", name: "Cofre da Matriz", kind: "movement", financialRole: "safe", active: true, reservedCodes: ["009-COFRE"] },
  ] });
  const opened = render(<AccountsPanel scope={scope} cashView="plan" />);
  expect(screen.getByRole("heading", { name: "Plano de contas" })).toBeTruthy();
  const fixed = screen.getByText("Despesas fixas").closest("summary")!;
  expect(within(fixed).getByText("Despesa")).toBeTruthy();
  const payroll = screen.getByText("Folha e encargos").closest("summary")!;
  expect(payroll.className).toBe(fixed.className);
  expect(screen.getByText("Energia elétrica")).toBeTruthy();
  expect(screen.queryByText("Cofre da Matriz")).toBeNull();
  opened.rerender(<AccountsPanel scope={scope} cashView="financial" />);
  expect(screen.getByRole("heading", { name: "Contas financeiras" })).toBeTruthy();
  expect(screen.getByText("Cofre da Matriz")).toBeTruthy();
  expect(screen.queryByText("Energia elétrica")).toBeNull();
});

it("combina os filtros e abre o estorno somente para a parcela registrada", async () => {
  const order = { kind: "presencial", pedidoId: "pedido-660" as Id<"pedidos"> } as const;
  const orderOrigin = { kind: "order", order, eventId: "evento-660" as Id<"orderFinancialEvents"> } as const;
  const rows: CashShiftRow[] = [
    { key: "cash", number: "000032", origin: orderOrigin, at: fact.at, name: "Recebimento de pedido", method: "cash", paymentMethod: "cash", cents: 2000,
      paymentReceipt: { index: 0, amountCents: 2000, at: fact.at } },
    { key: "credit", number: "000032", origin: orderOrigin, at: fact.at, name: "Recebimento de pedido", method: "credit", paymentMethod: "credit", cents: 5000,
      paymentReceipt: { index: 1, amountCents: 5000, at: fact.at } },
    { key: "refund", number: "000031", origin: orderOrigin, at: fact.at, name: "Devolução ao cliente", method: "credit", paymentMethod: "credit", cents: -1250 },
    { key: "opening", origin: { kind: "shift", shiftId }, at: fact.at, name: "Fundo de abertura", method: "cash", cents: 10000 },
  ];
  transport.read.mockImplementation(name => {
    if (name === "operations/cashShift:workspace") return { ledger };
    if (name === "operations/cashShift:dayLedger") return { rows: rows.map(row => ({ ...row, runningCents: 10000, shiftId })), limited: false };
    if (name === "operations/finance:detail") return { delivery: true, dispatchState: "delivered", storeReturn: fact, totalCents: 7000,
      record: { version: 4, receipt: { method: "cash", amountCents: 2000, fact }, supplements: [{ method: "credit", amountCents: 5000, fact }] } };
    return null;
  });
  render(<CashShiftPanel scope={scope} period="day" />);
  fireEvent.change(screen.getByLabelText("Forma de pagamento"), { target: { value: "credit" } });
  expect(screen.queryByText("Fundo de abertura")).toBeNull();
  expect(screen.getByText("Devolução ao cliente #000031")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Tipo de lançamento"), { target: { value: "credit" } });
  expect(screen.queryByText("Devolução ao cliente #000031")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ações de Recebimento de pedido #000032" }));
  fireEvent.click(await screen.findByRole("button", { name: "Registrar estorno de cartão" }));
  expect(await screen.findByText(/Valor registrado.*50,00/)).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "Estorno já realizado na maquineta" })).toBeTruthy();
  expect(screen.queryByLabelText("Recebimento", { exact: true })).toBeNull();
});

it("agrupa por meio, ordena por horário e mantém o saldo cronológico no detalhe", async () => {
  const origin = { kind: "shift", shiftId } as const;
  const rows: (CashShiftRow & { runningCents: number; shiftId: Id<"cashShifts"> })[] = [
    { key: "pix-late", name: "Pix recebido depois", at: fact.at + 120000, method: "pix", paymentMethod: "pix", cents: 7000, runningCents: 14500, origin, shiftId },
    { key: "pix-early", name: "Pix recebido primeiro", at: fact.at + 60000, method: "pix", paymentMethod: "pix", cents: 3000, runningCents: 12300, origin, shiftId },
    { key: "pix-refund", name: "Devolução Pix", at: fact.at + 180000, method: "pix", paymentMethod: "pix", cents: -1500, runningCents: 14500, origin, shiftId },
    { key: "open", name: "Fundo de abertura", at: fact.at, method: "cash", cents: 10000, runningCents: 10000, origin, shiftId },
    { key: "transfer", name: "Transferência bancária", at: fact.at + 150000, method: "movement", cents: 5000, runningCents: 14500, shiftId,
      origin: { kind: "manual", movementId: "manual-661" as Id<"cashManualMovements">, operation: "transfer" } },
  ];
  transport.read.mockImplementation(name => {
    if (name === "operations/cashShift:workspace") return { ledger: { ...ledger, balanceCents: 14500 }, shift: { _id: shiftId, status: "open" } };
    if (name === "operations/cashShift:dayLedger") return { rows, limited: false };
    if (name === "operations/cashShift:manualMovementOptions") return { shiftId, financial: [], classifications: [] };
    return null;
  });
  const view = render(<CashShiftPanel scope={scope} period="day" />);
  const pixGroup = screen.getByText("Pix", { selector: "summary strong" }).closest("details")!;
  expect(pixGroup.open).toBe(false);
  fireEvent.click(pixGroup.querySelector("summary")!);
  const pix = screen.getByRole("list", { name: "Pix" });
  expect(within(pix).getAllByRole("listitem").map(item => item.querySelector("strong")?.textContent)).toEqual([
    "Pix recebido primeiro", "Pix recebido depois", "Devolução Pix",
  ]);
  expect(pix.previousElementSibling?.textContent).toMatch(/Subtotal líquido.*85,00/);
  expect(screen.getByText("Movimentos sem pagamento").closest("summary")?.textContent).toMatch(/Subtotal líquido.*100,00/);
  expect(screen.getByText("Saldo esperado na gaveta").nextElementSibling?.textContent).toMatch(/145,00/);
  expect(screen.queryByText("Saldo caixa")).toBeNull();

  expect(screen.getByText("Tipo de lançamento").classList.contains("sr-only")).toBe(true);
  expect(screen.getByText("Forma de pagamento", { selector: "label span" }).classList.contains("sr-only")).toBe(true);
  const actions = screen.getByRole("button", { name: "Ações de Pix recebido primeiro" });
  expect(actions.classList.contains("size-11")).toBe(true);
  expect(actions.classList.contains("text-muted-foreground")).toBe(true);
  fireEvent.click(actions);
  fireEvent.click(await screen.findByRole("button", { name: "Ver lançamento" }));
  expect(screen.getByText("Saldo da gaveta naquele horário").nextElementSibling?.textContent).toMatch(/123,00/);
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });

  fireEvent.change(screen.getByLabelText("Forma de pagamento"), { target: { value: "pix" } });
  const trigger = screen.getByRole("button", { name: "Novo lançamento" });
  expect(trigger.parentElement).toBe(screen.getByRole("heading", { name: "Lançamentos" }).parentElement);
  fireEvent.click(trigger);
  expect(screen.getByRole("heading", { name: "Novo lançamento" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
  expect((screen.getByLabelText("Forma de pagamento") as HTMLSelectElement).value).toBe("pix");

  view.rerender(<CashShiftPanel scope={scope} period="day" statement />);
  expect(screen.getByText("Tipo de lançamento").classList.contains("sr-only")).toBe(false);
  expect(screen.getByText("Forma de pagamento").classList.contains("sr-only")).toBe(false);
  expect(screen.getByRole("button", { name: "Ações de Pix recebido primeiro" }).classList.contains("text-muted-foreground")).toBe(false);
});
