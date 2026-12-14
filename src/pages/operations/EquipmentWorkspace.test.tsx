// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { CashTurnNumerario, EquipmentWorkspace } from "./EquipmentWorkspace";

const reads = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({
  useQuery: (reference: Parameters<typeof getFunctionName>[0], args: unknown) => reads(getFunctionName(reference), args),
}));
vi.mock("./TerminalPanel", () => ({
  TerminalPanel: () => <p>Lista de maquinetas</p>,
  TerminalRegistrationControl: () => <button>Nova maquineta</button>,
}));
vi.mock("./CashPrintStationPanel", () => ({ CashPrintStationPanel: () => <p>Configuração da Elgin i9</p> }));
vi.mock("../dashboard/_components/OperationalPageGuide", () => ({ OperationalPageGuide: () => null }));
afterEach(cleanup);

it("DEC-ERP-714 concentra as abas em Maquinetas e Impressoras, com retorno separado", () => {
  reads.mockReset().mockImplementation((_name, args) => {
    switch (args.section) {
      case "return": return { section: "return", couriers: ["Entregador 01"], orders: [{ id: "order", courier: "Entregador 01", number: "#000008" }] };
      case "print": return {
        section: "print", station: { id: "station", online: false, enabled: true, printerName: "Elgin i9" },
        pendingJobs: 2, atLeast: false,
      };
    }
  });
  const scope = { credential: "session", unit: "matriz" };
  const openReturn = vi.fn();
  render(<EquipmentWorkspace scope={scope} onOpenReturn={openReturn} />);
  expect(screen.getByRole("button", { name: "Nova maquineta" }).closest("header")).toBeTruthy();
  expect(screen.getByText("Lista de maquinetas")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ver saída" }));
  expect(screen.getByText("Pedido #000008 · Entregue")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Abrir Acerto" }));
  expect(openReturn).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
  fireEvent.click(screen.getByRole("button", { name: "Impressoras" }));
  expect(screen.getByText("Offline")).toBeTruthy();
  expect(screen.getByText("2 trabalhos")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Nova maquineta" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Estação de impressão e fila" }));
  expect(screen.getByText("Configuração da Elgin i9")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Fundo de troco" })).toBeNull();
  expect(reads.mock.calls.some(([, args]) => args.section === "cash")).toBe(false);
});

it("DEC-ERP-714 exibe saldo e troco do turno como valores separados", () => {
  const scope = { credential: "session", unit: "matriz" };
  reads.mockReset().mockReturnValue({
    section: "cash", cash: { state: "open", drawerCents: 18000, circulatingCents: 6000,
      openingCents: 15000, couriers: [{ id: "one", name: "Entregador 01", receivedCents: 4000, pendingCents: 2000 }] },
  });
  render(<CashTurnNumerario scope={scope} />);
  expect(screen.getByText(/R\$\s*180,00/)).toBeTruthy();
  expect(screen.getByText(/R\$\s*60,00/)).toBeTruthy();
  expect(screen.getByText(/Aguarda aceite.*20,00/)).toBeTruthy();
  expect(reads).toHaveBeenCalledWith("operations/equipmentWorkspace:summary", { ...scope, section: "cash" });
});
