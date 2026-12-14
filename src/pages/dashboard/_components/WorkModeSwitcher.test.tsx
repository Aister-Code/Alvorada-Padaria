// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getQuickSectors, getWorkModes } from "../_lib/modules";
import { WorkModeBar, WorkModeContext, WorkModeRows } from "./WorkModeSwitcher";

const reads = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({
  useQueries: (args: Record<string, unknown>) => {
    reads(args);
    return { delivery: { openCount: 1 } };
  },
}));
vi.mock("../usuarios/_components/ProductionAssignments", () => ({ ProductionAssignments: () => null }));
vi.mock("./OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const modes = getWorkModes({ role: "proprietaria", units: ["matriz"] }, "matriz");
const scope = {
  credential: "fixture", name: "Ruth", unit: "matriz", modes, page: "dashboard",
  canManage: true, disabled: false, select: vi.fn(), openAuthorizations: vi.fn(),
};

it("DEC673 exibe funções, lê pendências por unidade e abre autorizações pelo menu", () => {
  const close = vi.fn();
  render(<WorkModeContext.Provider value={scope}><WorkModeRows close={close} /></WorkModeContext.Provider>);
  expect(screen.getByRole("button", { name: /Gestão/ }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: /Delivery/ }).textContent).toContain("1");
  expect(reads).toHaveBeenCalledWith(expect.objectContaining({
    delivery: expect.objectContaining({ args: expect.objectContaining({ unit: "matriz", homeModule: "Delivery", view: "mine" }) }),
  }));
  fireEvent.click(screen.getByRole("button", { name: /Atendimento/ }));
  expect(scope.select).toHaveBeenCalledWith("acompanhamento");
  expect(close).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Gerenciar autorizações" }));
  expect(scope.openAuthorizations).toHaveBeenCalled();
});

it("DEC673 preserva nome e unidade na função ativa e oferece os lançamentos do Caixa", () => {
  const active = modes.find(({ id }) => id === "caixa");
  const receive = vi.fn();
  render(<WorkModeContext.Provider value={{ ...scope, active, page: "venda", canManage: false }}>
    <WorkModeBar showPending={false} onReceive={receive} />
  </WorkModeContext.Provider>);
  const trigger = screen.getByRole("button", { name: /Trocar função.*Ruth/ });
  expect(trigger.textContent).toContain("Caixa · Matriz");
  fireEvent.click(screen.getByRole("button", { name: "Receber pedidos" }));
  expect(receive).toHaveBeenCalledOnce();
  fireEvent.click(trigger);
  expect(screen.queryByRole("button", { name: "Gerenciar autorizações" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Lançamentos do Caixa" }));
  expect(scope.select).toHaveBeenCalledWith("caixa", true);
});

it("DEC-ERP-701 mostra o selo e abre Mesas diretamente pelo seletor superior", () => {
  const quickAccess = {
    sectors: getQuickSectors({ role: "gerente", units: ["matriz"] }, "matriz", true, true),
    selected: "presencial" as const,
    onSelect: vi.fn(),
    disabled: false,
  };
  render(<WorkModeContext.Provider value={{ ...scope, active: modes.find(({ id }) => id === "caixa"), quickAccess }}>
    <WorkModeBar showPending={false} />
  </WorkModeContext.Provider>);
  const trigger = screen.getByRole("button", { name: /Trocar função.*Ruth/ });
  expect(trigger.textContent).toContain("Multitarefa Ativa");
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("button", { name: "Mesas" }));
  expect(quickAccess.onSelect).toHaveBeenCalledWith("mesas");
  expect(scope.select).not.toHaveBeenCalled();
});
