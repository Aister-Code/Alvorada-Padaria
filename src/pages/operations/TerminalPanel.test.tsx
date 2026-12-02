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
import type { ReactNode } from "react";
import { TerminalPanel, TerminalWorkspaceControl } from "./TerminalPanel";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  nonce: 0,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    title,
    children,
    footer,
  }: {
    title: string;
    children: ReactNode;
    footer: ReactNode;
  }) => (
    <section role="dialog" aria-label={title}>
      {children}
      {footer}
    </section>
  ),
}));
const scope = { credential: "a".repeat(64), unit: "matriz" },
  fact = {
    at: Date.now(),
    actor: { operatorId: "cash", name: "Jailson", role: "caixa" },
  };
const device = {
  id: "device",
  name: "Maquineta A",
  brand: "Sipag",
  terminalNumber: "T-001",
  active: true,
  version: 3,
  updated: fact,
};
const base = {
  manager: true,
  cashier: true,
  rows: [device],
  people: [{ id: "courier", name: "Motoboy", code: "010" }],
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.read.mockImplementation((name) => name === "operations/terminals:activeShifts" ? [] : base);
  transport.write.mockResolvedValue({ id: "device", version: 4 });
});
afterEach(cleanup);
describe("DEC-276: maquinetas no Caixa e responsabilidade no celular", () => {
  it("DEC-CATALOGO-711 mostra o contador em uso e omite o zero", () => {
    const onOpen = vi.fn();
    transport.read.mockReturnValue({
      ...base,
      rows: [device, { ...device, holderId: "ana" }, { ...device, holderId: "rui" }],
    });
    const { rerender } = render(<TerminalWorkspaceControl presentation="menu" scope={scope} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: /Maquinetas.*2 em uso/ }));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(transport.read).toHaveBeenCalledWith("operations/terminals:list", scope);
    transport.read.mockReturnValue(base);
    rerender(<TerminalWorkspaceControl presentation="menu" scope={scope} onOpen={onOpen} />);
    expect(screen.getByRole("button", { name: "Maquinetas" })).toBeTruthy();
  });
  it("DEC-ERP-712 exibe a custódia e os pedidos expansíveis e mantém o retorno no rodapé", () => {
    const onOpenReturn = vi.fn();
    const terminalData = {
      ...base,
      rows: [{ ...device, holderId: "courier", holderName: "Motoboy", issued: fact,
        deliveries: [{ number: "#000008", state: "delivered", cardCents: 2700, returnedToStore: false }],
      }],
    };
    transport.read.mockImplementation(name => name === "operations/dispatch:list"
      ? { page: [{ dispatch: { assignedName: "Motoboy" } }] } : terminalData);
    const workspace = <TerminalWorkspaceControl presentation="dialog" scope={scope} onClose={vi.fn()} onOpenReturn={onOpenReturn} />;
    const { rerender } = render(workspace);
    const card = within(screen.getByRole("article", { name: device.name }));
    expect(card.getByText("Terminal T-001")).toBeTruthy();
    expect(card.getByText("Em uso")).toBeTruthy();
    expect(card.getByText("Motoboy")).toBeTruthy();
    const withdrawal = card.getByText("Retirada registrada").nextElementSibling!;
    expect(within(withdrawal as HTMLElement).getByText(fact.actor.name)).toBeTruthy();
    expect(withdrawal.querySelector("time")?.getAttribute("datetime")).toBe(new Date(fact.at).toISOString());
    expect(withdrawal.querySelector("time")?.textContent).toMatch(/\d{2}\/\d{2}\/\d{4}.*\d{2}:\d{2}/);
    const linked = card.getByRole("button", { name: "Pedidos vinculados" });
    expect(linked.getAttribute("aria-description")).toBe("1");
    expect(card.queryByText("#000008")).toBeNull();
    fireEvent.click(linked);
    expect(card.getByText("#000008")).toBeTruthy();
    expect(card.getByText("Entregue · Cartão")).toBeTruthy();
    expect(card.getByText(/R\$\s*27,00/)).toBeTruthy();
    const footer = within(screen.getByRole("complementary", { name: "Retorno à loja" }));
    expect(footer.getByText("Pendente · Motoboy")).toBeTruthy();
    fireEvent.click(footer.getByRole("button", { name: "Ver saída" }));
    expect(onOpenReturn).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Confirmar recebimento da maquineta" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
    transport.read.mockImplementation(name => name === "operations/dispatch:list"
      ? { page: [{ dispatch: { assignedName: "Motoboy" } }] } : { ...base, rows: [device] });
    rerender(<TerminalWorkspaceControl presentation="dialog" scope={scope} onClose={vi.fn()} onOpenReturn={onOpenReturn} />);
    expect(card.getByText("Disponível")).toBeTruthy();
    expect(card.getByText("Responsável · Caixa")).toBeTruthy();
    expect(card.queryByText("Retirada registrada")).toBeNull();
    expect(card.queryByRole("button", { name: "Pedidos vinculados" })).toBeNull();
    expect(footer.getByText("Pendente · Motoboy")).toBeTruthy();
  });
  it("não cadastra equipamentos automaticamente e oferece cadastro apenas ao proprietário", () => {
    transport.read.mockReturnValue({ ...base, rows: [] });
    render(<TerminalPanel scope={scope} />);
    expect(screen.getByText("Nenhuma maquineta cadastrada.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nova maquineta" })).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("DEC-ERP-713 permite escolher destino e abre o relatório da ficha selecionada", async () => {
    const other = { ...device, id: "device-b", name: "Maquineta B", holderId: "courier", holderName: "Motoboy" };
    transport.read.mockImplementation(name => name === "operations/terminals:history" ? { page: [], isDone: true } : {
      ...base, rows: [device, other], custodyPeople: [{ id: "mesa", name: "Operadora de mesas", code: "011", delivery: false }],
    });
    render(<TerminalPanel scope={scope} />);
    const card = within(screen.getByRole("article", { name: "Maquineta B" }));
    fireEvent.click(card.getByRole("button", { name: "Relatório" }));
    const report = within(screen.getByRole("dialog", { name: "Relatório de maquinetas" }));
    expect((report.getByLabelText("Maquineta") as HTMLSelectElement).value).toBe("device-b");
    fireEvent.click(card.getByRole("button", { name: "Trocar responsável" }));
    fireEvent.change(card.getByLabelText("Setor"), { target: { value: "mesas" } });
    fireEvent.change(card.getByLabelText("Colaborador"), { target: { value: "mesa" } });
    fireEvent.click(card.getByRole("button", { name: "Confirmar transferência" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledWith("operations/terminals:changeCustody",
      expect.objectContaining({ action: "request", terminalId: "device-b", destination: { sector: "mesas", operatorId: "mesa" } })));
  });
  it("Caixa controla retirada/devolução, preservando cadastro restrito e toque amplo", async () => {
    transport.read.mockReturnValue({
      ...base,
      manager: false,
      rows: [
        { ...device, holderId: "courier", holderName: "Motoboy", issued: fact,
          custody: { accepted: fact, returnRequested: fact },
          deliveries: [{ number: "#000008", state: "delivered", cardCents: 2700, returnedToStore: false }] },
      ],
    });
    render(<TerminalPanel scope={scope} />);
    expect(
      screen.queryByRole("button", { name: /^Editar maquineta / }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Nova maquineta" })).toBeNull();
    expect(screen.getByText("Devolução pendente")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pedidos vinculados" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("#000008")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Trocar responsável" }));
    expect(screen.getByRole("radio", { name: "Recolher para o Caixa" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Solicitar troca" })).toBeTruthy();
    const receive = screen.getByRole("button", { name: "Confirmar recebimento da maquineta" });
    expect(receive.className).toContain("min-h-11");
    fireEvent.click(receive);
    expect(
      screen.getByText("Confirme após receber a maquineta no Caixa."),
    ).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Confirmar recebimento",
      }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/terminals:change",
      expect.objectContaining({
        ...scope,
        terminalId: "device",
        action: "return",
        expectedVersion: 3,
      }),
    ]);
  });
  it("DEC591 entregador solicita devolução e não confirma recebimento no Caixa", async () => {
    transport.read.mockReturnValue({
      ...base,
      manager: false,
      cashier: false,
      people: [],
      rows: [{ ...device, holderId: "courier", holderName: "Motoboy" }],
    });
    render(<TerminalPanel scope={scope} />);
    expect(
      screen.getByRole("button", { name: "Informar problema" }),
    ).toBeTruthy();
    for (const name of [
      "Nova maquineta",
      `Editar maquineta ${device.name}`,
      "Transferir",
      "Confirmar recebimento da maquineta",
      "Histórico",
      "Relatório",
    ])
      expect(screen.queryByRole("button", { name })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Devolver maquineta" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledWith(
      "operations/terminals:change", expect.objectContaining({ action: "request_return", terminalId: device.id }),
    ));
  });
  it("falha de rede mantém campos e reutiliza nonce somente para a mesma operação", async () => {
    transport.write.mockRejectedValue(new Error("network"));
    render(<TerminalPanel scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Nova maquineta" }));
    fireEvent.change(screen.getByLabelText("Nome *"), {
      target: { value: "Cielo da loja" },
    });
    fireEvent.change(screen.getByLabelText("Número do terminal *"), {
      target: { value: "REAL-123" },
    });
    fireEvent.change(screen.getByLabelText("Marca *"), {
      target: { value: "Cielo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Não foi possível salvar. Tente novamente.",
      ),
    );
    expect((screen.getByLabelText("Nome *") as HTMLInputElement).value).toBe(
      "Cielo da loja",
    );
    const first = transport.write.mock.calls[0][1];
    expect(first.identity).toEqual({
      name: "Cielo da loja",
      brand: "Cielo",
      terminalNumber: "REAL-123",
      active: true,
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1].operationId).toBe(
      first.operationId,
    );
    fireEvent.change(screen.getByLabelText("Número do terminal *"), {
      target: { value: "REAL-124" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(3));
    expect(transport.write.mock.calls[2][1].operationId).not.toBe(
      first.operationId,
    );
  });
  it("atualização em outra aba não troca a versão da edição aberta nem sobrescreve automaticamente", async () => {
    transport.write.mockRejectedValue(new ConvexError("terminal_conflict"));
    const view = render(<TerminalPanel scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: /^Editar maquineta / }));
    fireEvent.change(screen.getByLabelText("Nome *"), {
      target: { value: "Meu rascunho" },
    });
    fireEvent.change(screen.getByLabelText("Motivo *"), {
      target: { value: "Nova etiqueta" },
    });
    transport.read.mockReturnValue({
      ...base,
      rows: [{ ...device, version: 4, name: "Outra aba" }],
    });
    view.rerender(<TerminalPanel scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Maquineta atualizada",
      ),
    );
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      expectedVersion: 3,
      identity: { name: "Meu rascunho" },
    });
    expect((screen.getByLabelText("Nome *") as HTMLInputElement).value).toBe(
      "Meu rascunho",
    );
    expect(transport.write).toHaveBeenCalledTimes(1);
  });
  it("retirada seleciona pessoa identificada; ocorrência não transforma devolução em automática", async () => {
    render(<TerminalPanel scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Retirar" }));
    fireEvent.change(screen.getByLabelText("Entregador *"), {
      target: { value: "courier" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Registrar retirada" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      action: "issue",
      courierId: "courier",
      expectedVersion: 3,
    });
    cleanup();
    transport.read.mockReturnValue({
      ...base,
      rows: [
        {
          ...device,
          issue: "Sem bateria",
          holderId: "courier",
          holderName: "Motoboy",
          custody: { accepted: fact, returnRequested: fact },
        },
      ],
    });
    render(<TerminalPanel scope={scope} />);
    expect(screen.getByRole("alert").textContent).toBe("Sem bateria");
    expect(screen.queryByRole("button", { name: "Transferir" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Confirmar recebimento da maquineta" }),
    ).toBeTruthy();
  });
  it("histórico exibe colaborador, responsável anterior/atual, motivo e paginação", () => {
    transport.read.mockImplementation((name) =>
      name === "operations/terminals:history"
        ? {
            page: [
              {
                _id: "event",
                action: "transfer",
                actor: fact.actor,
                at: fact.at,
                before: JSON.stringify({ holderName: "Entregador A" }),
                after: JSON.stringify({ holderName: "Entregador B" }),
                note: "Troca de turno",
              },
            ],
            isDone: false,
            continueCursor: "next",
          }
        : base,
    );
    render(<TerminalPanel scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(screen.getByText("Entregador A → Entregador B")).toBeTruthy();
    expect(screen.getByText("Troca de turno")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Carregar mais" })).toBeTruthy();
  });
  it("DEC591 acompanha turno e abre o relatório de custódia no Caixa", () => {
    const shift = { periodId: "shift", startAt: fact.at - 60000, endAt: fact.at + 3600000 };
    const row = { ...device, holderId: "courier", holderName: "Motoboy", issued: fact, holderShift: shift };
    transport.read.mockImplementation((name) => {
      if (name === "operations/terminals:activeShifts") return [shift];
      if (name === "operations/terminals:history") return {
        page: [{
          _id: "event", action: "issue", actor: fact.actor, at: fact.at,
          before: JSON.stringify({}), after: JSON.stringify(row),
        }], isDone: true,
      };
      return {
        ...base, rows: [row], people: [...base.people, { id: "other", name: "Segundo entregador", code: "011" }],
      };
    });
    render(<TerminalPanel scope={scope} />);
    expect(screen.queryByRole("button", { name: "Transferir" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Relatório" }));
    const report = within(screen.getByRole("dialog", { name: "Relatório de maquinetas" }));
    expect(report.getByText("Com Motoboy")).toBeTruthy();
    expect(report.getByText("Caixa → Motoboy")).toBeTruthy();
    expect(report.getByText(/Turno de destino/)).toBeTruthy();
  });
});
