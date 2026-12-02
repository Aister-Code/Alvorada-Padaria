// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { EquipmentWorkspace } from "./EquipmentWorkspace";

const reads = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({
  useQuery: (reference: Parameters<typeof getFunctionName>[0], args: unknown) => reads(getFunctionName(reference), args),
}));
vi.mock("./TerminalPanel", () => ({
  TerminalPanel: () => <p>Lista de maquinetas</p>,
  TerminalRegistrationControl: () => <button>Nova maquineta</button>,
}));
vi.mock("../caixa/_components/CashShiftPanel", () => ({
  useCashShiftWorkspace: () => undefined, CashShiftPanel: () => null,
}));
vi.mock("./CashPrintStationPanel", () => ({ CashPrintStationPanel: () => <p>Configuração da Elgin i9</p> }));
vi.mock("../dashboard/_components/OperationalPageGuide", () => ({ OperationalPageGuide: () => null }));
afterEach(cleanup);

it("DEC-ERP-713 troca entre maquinetas, impressão e numerário e usa os destinos do Caixa", () => {
  reads.mockReset().mockImplementation((_name, args) => {
    switch (args.section) {
      case "return": return { section: "return", couriers: ["Entregador 01"], orders: [{ id: "order", courier: "Entregador 01", number: "#000008" }] };
      case "print": return {
        section: "print", station: { id: "station", online: false, enabled: true, printerName: "Elgin i9" },
        pendingJobs: 2, atLeast: false,
      };
      case "cash": return {
        section: "cash", cash: { state: "open", drawerCents: 18000, circulatingCents: 6000,
          openingCents: 15000, couriers: [{ id: "one", name: "Entregador 01", receivedCents: 4000, pendingCents: 2000 }] },
      };
    }
  });
  const scope = { credential: "session", unit: "matriz" };
  const openReturn = vi.fn();
  const openShift = vi.fn();
  render(<EquipmentWorkspace scope={scope} onOpenReturn={openReturn} onOpenCashShift={openShift} />);
  expect(screen.getByRole("button", { name: "Nova maquineta" }).closest("header")).toBeTruthy();
  expect(screen.getByText("Lista de maquinetas")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ver saída" }));
  expect(screen.getByText("Pedido #000008 · Entregue")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Abrir Acerto" }));
  expect(openReturn).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
  fireEvent.click(screen.getByRole("button", { name: "Impressão" }));
  expect(screen.getByText("Offline")).toBeTruthy();
  expect(screen.getByText("2 trabalhos")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Nova maquineta" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Estação de impressão e fila" }));
  expect(screen.getByText("Configuração da Elgin i9")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Fundo de troco" }));
  expect(screen.getByText(/R\$\s*180,00/)).toBeTruthy();
  expect(screen.getByText(/R\$\s*60,00/)).toBeTruthy();
  expect(screen.getByText(/Aguarda aceite.*20,00/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Conferir turno do caixa" }));
  expect(openShift).toHaveBeenCalledOnce();
  expect(reads).toHaveBeenCalledWith("operations/equipmentWorkspace:summary", { ...scope, section: "cash" });
});
