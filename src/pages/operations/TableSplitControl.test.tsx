// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TableSplitControl } from "./TableSplitControl";
const transport = vi.hoisted(() => ({ data: null as unknown, write: vi.fn() }));
vi.mock("convex/react", () => ({ useQuery: () => transport.data }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write }),
  clientRequestId: () => "a".repeat(64),
}));
const scope = {
    credential: "x".repeat(64),
    unit: "matriz",
    mode: "caixa" as const,
  },
  order = { kind: "presencial" as const, pedidoId: "order" as never };
beforeEach(() => {
  transport.data = {
    table: true,
    totalCents: 10001,
    cancelled: false,
    record: null,
    splitProgress: null,
  };
  transport.write.mockReset().mockResolvedValue({ version: 1 });
});
afterEach(cleanup);
describe("DEC-CATALOGO-362 — dividir conta no próprio atendimento", () => {
  it("mantém o resumo fechado e distribui centavos antes de salvar", async () => {
    render(<TableSplitControl scope={scope} order={order} />);
    expect(screen.queryByRole("button", { name: "Salvar divisão" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Dividir conta/ }));
    fireEvent.change(screen.getByLabelText("Pessoas"), {
      target: { value: "3" },
    });
    const money = screen.getAllByLabelText("Valor (R$)") as HTMLInputElement[];
    expect(money.map((i) => i.value)).toEqual(["33,34", "33,34", "33,33"]);
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar divisão" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      ...scope,
      order,
      action: "split_account",
      expectedVersion: 0,
      participants: [
        { id: "person-1", amountCents: 3334 },
        { id: "person-2", amountCents: 3334 },
        { id: "person-3", amountCents: 3333 },
      ],
    });
    expect(transport.write.mock.calls[0][1]).not.toHaveProperty("payment");
    await screen.findByText("Divisão salva.");
  });
  it("preserva o formulário quando o servidor recusa a gravação", async () => {
    transport.write.mockRejectedValue(new Error("conflict"));
    render(<TableSplitControl scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: /Dividir conta/ }));
    fireEvent.change(screen.getByLabelText("Participante 1"), {
      target: { value: "Ana" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar divisão" }));
    await screen.findByRole("alert");
    expect(
      (screen.getByLabelText("Participante 1") as HTMLInputElement).value,
    ).toBe("Ana");
  });
  it("não oferece vaquinha em delivery ou balcão", () => {
    transport.data = { table: false, totalCents: 12000 };
    const { container } = render(
      <TableSplitControl scope={scope} order={order} />,
    );
    expect(container.textContent).toBe("");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("mostra recebido e restante de cada pessoa e bloqueia redistribuição igual após recebimento", () => {
    const fact = {
      at: 1000,
      actor: { name: "Caixa", operatorId: "cashier", role: "caixa" },
    };
    transport.data = {
      table: true,
      totalCents: 12000,
      record: {
        version: 1,
        receipt: { participantId: "person-1", amountCents: 2000 },
        tableSplit: {
          totalCents: 12000,
          participants: [
            { id: "person-1", name: "Ana", amountCents: 6000 },
            { id: "person-2", name: "Bruno", amountCents: 6000 },
          ],
          fact,
        },
      },
      splitProgress: {
        needsReview: false,
        participants: [
          {
            id: "person-1",
            name: "Ana",
            amountCents: 6000,
            receivedCents: 2000,
            remainingCents: 4000,
          },
          {
            id: "person-2",
            name: "Bruno",
            amountCents: 6000,
            receivedCents: 0,
            remainingCents: 6000,
          },
        ],
      },
    };
    render(<TableSplitControl scope={scope} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: /Dividir conta/ }));
    expect(
      screen
        .getByRole("button", { name: "Igualmente" })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(screen.getByText(/^R\$\s*20,00$/)).toBeTruthy();
    expect(screen.getByText(/40,00/)).toBeTruthy();
  });
});
