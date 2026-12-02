// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { getFunctionName } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { defaultCourierShiftHours } from "@/convex/operations/courierShiftHours";
import StaffSchedule from "./StaffSchedule";

const state = vi.hoisted(() => ({ reads: vi.fn(), writes: vi.fn() }));
const at = Date.parse("2026-11-30T18:00:00-04:00");
const before = [{ id: "p1", name: "Caixa 01", startAt: at, endAt: at + 3600000 }];
const after = [{ id: "p2", name: "Operador 01", startAt: at, endAt: at + 3600000 }];
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    state.reads(getFunctionName(ref), args);
    if (getFunctionName(ref) === "production/stations:correctionCoverage") return { people: [], rows: [] };
    return {
      hours: defaultCourierShiftHours, version: 3, today: "2026-11-30",
      entries: [
        { ...after[0], date: "2026-11-30", shift: "night", source: "staff" },
        { ...after[0], date: "2026-11-30", shift: "night", source: "staff", function: "producao" },
        { ...after[0], date: "2026-12-01", shift: "night", source: "staff" },
      ],
      changes: [{ id: "audit1", date: "2026-11-30", shift: "night", source: "staff", before, after, actor: "Lúcia", at }],
    };
  },
}));
vi.mock("../../../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: state.writes }),
  clientRequestId: () => "1".repeat(64),
}));

const scope = { credential: "session", unit: "matriz" };
const directory: NonNullable<ComponentProps<typeof StaffSchedule>["directory"]> = [
  { id: "p1" as Id<"operators">, name: "Caixa 01", code: "010", role: "caixa", functions: [], active: true, delivery: false },
  { id: "p2" as Id<"operators">, name: "Operador 01", code: "011", role: "producao", functions: [], active: true, delivery: false },
];

beforeEach(() => {
  vi.setSystemTime(new Date("2026-11-30T18:30:00-04:00"));
  state.reads.mockClear();
  state.writes.mockReset().mockResolvedValue("saved");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("DEC-ERP-706 abre o Dia e reserva Histórico aos meses encerrados, sem edição", () => {
  render(<StaffSchedule scope={scope} directory={directory} query="" role="" />);
  expect(state.reads).toHaveBeenLastCalledWith("operations/staffSchedules:list", { ...scope, from: "2026-11-30", to: "2026-11-30" });
  const today = screen.getByRole("heading", { name: "Hoje · 30/11" });
  const filters = screen.getByRole("button", { name: "Filtros e período" });
  expect(today.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(filters.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("button", { name: "Semana" })).toBeNull();
  expect(screen.queryByLabelText("Turno")).toBeNull();
  expect(screen.getByRole("article", { name: "Operador 01" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Escalar colaborador" })).toBeTruthy();
  fireEvent.click(filters);
  fireEvent.click(screen.getByRole("button", { name: "Semana" }));
  expect(state.reads).toHaveBeenLastCalledWith("operations/staffSchedules:list", { ...scope, from: "2026-11-30", to: "2026-12-06" });
  fireEvent.click(screen.getByRole("button", { name: "Mês" }));
  expect(state.reads).toHaveBeenLastCalledWith("operations/staffSchedules:list", { ...scope, from: "2026-11-01", to: "2026-11-30" });
  fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
  expect(state.reads).toHaveBeenLastCalledWith("operations/staffSchedules:list", { ...scope, from: "2026-10-01", to: "2026-10-31" });
  expect(screen.getByRole("button", { name: "Próximo período" }).hasAttribute("disabled")).toBe(true);
  expect(screen.queryByRole("button", { name: "Escalar colaborador" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Disponibilidade e substituições" })).toBeNull();
});

it("DEC-ERP-704 abre a cobertura da unidade em Escala, ao lado de Escalar colaborador", () => {
  render(<StaffSchedule scope={{ ...scope, unit: "filial-1" }} directory={directory} />);
  const coverage = screen.getByRole("button", { name: "Disponibilidade e substituições" });
  expect(coverage.parentElement).toBe(screen.getByRole("button", { name: "Escalar colaborador" }).parentElement);
  fireEvent.click(coverage);
  expect(coverage.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("region", { name: "Disponibilidade para correções" })).toBeTruthy();
  expect(state.reads).toHaveBeenCalledWith("production/stations:correctionCoverage", { ...scope, unit: "filial-1" });
  fireEvent.click(coverage);
  expect(screen.queryByRole("region", { name: "Disponibilidade para correções" })).toBeNull();
});

it("DEC-ERP-704 o ícone abre antes/depois, autoria e data e a troca mantém o contexto do turno", async () => {
  render(<StaffSchedule scope={scope} directory={directory} query="" role="" />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir alterações de Noite em 30/11" }));
  const audit = within(screen.getByRole("dialog", { name: "Alterações do turno" }));
  expect(audit.getByText("Antes")).toBeTruthy();
  expect(audit.getByText(/Caixa 01/)).toBeTruthy();
  expect(audit.getByText("Depois")).toBeTruthy();
  expect(audit.getByText(/Operador 01/)).toBeTruthy();
  expect(audit.getByText(/Lúcia.*30\/11\/2026/)).toBeTruthy();
  fireEvent.click(audit.getByRole("button", { name: "Fechar painel" }));
  fireEvent.click(screen.getByRole("button", { name: "Ações de Operador 01" }));
  fireEvent.click(screen.getByRole("button", { name: "Trocar" }));
  const form = within(screen.getByRole("dialog", { name: "Trocar colaborador" }));
  fireEvent.change(form.getByLabelText("Quem vai assumir"), { target: { value: "p1" } });
  fireEvent.click(form.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(screen.getByText("Troca registrada.")).toBeTruthy());
  expect(state.writes).toHaveBeenCalledOnce();
  expect(state.writes.mock.calls[0][1]).toMatchObject({
    ...scope, date: "2026-11-30", shift: "night", source: "staff", addId: "p1", removeId: "p2",
    expectedRevision: JSON.stringify(["audit1", 3]),
  });
});

it("DEC-ERP-706 expande dois dias da Semana sem navegar e mantém os estados dos turnos independentes", async () => {
  render(<StaffSchedule scope={scope} directory={directory} />);
  fireEvent.click(screen.getByRole("button", { name: "Filtros e período" }));
  const week = screen.getByRole("button", { name: "Semana" });
  fireEvent.click(week);
  const monday = screen.getByRole("button", { name: /30\/11.*1 pessoa/ });
  const tuesday = screen.getByRole("button", { name: /01\/12.*1 pessoa/ });
  const details = (button: HTMLElement) => within(document.getElementById(button.getAttribute("aria-controls")!)!);
  expect(monday.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(tuesday);
  expect(tuesday.getAttribute("aria-expanded")).toBe("true");
  expect(week.getAttribute("aria-pressed")).toBe("true");
  const mondayNight = details(monday).getByRole("button", { name: /Noite.*1 pessoa/ });
  const tuesdayNight = details(tuesday).getByRole("button", { name: /Noite.*1 pessoa/ });
  fireEvent.click(mondayNight);
  expect(details(mondayNight).getAllByRole("article")).toHaveLength(1);
  expect(details(mondayNight).getByText(/Apoio no preparo/)).toBeTruthy();
  expect(tuesdayNight.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(tuesdayNight);
  fireEvent.click(monday);
  expect(monday.getAttribute("aria-expanded")).toBe("false");
  expect(details(tuesdayNight).getByRole("article", { name: "Operador 01" })).toBeTruthy();
  fireEvent.click(monday);
  expect(details(monday).getByRole("button", { name: /Noite.*1 pessoa/ }).getAttribute("aria-expanded")).toBe("true");

  fireEvent.click(details(tuesdayNight).getByRole("button", { name: "Ações de Operador 01" }));
  fireEvent.click(details(tuesdayNight).getByRole("button", { name: "Remover" }));
  const dialog = within(screen.getByRole("dialog", { name: "Remover da escala" }));
  fireEvent.click(dialog.getByRole("button", { name: "Remover função" }));
  await waitFor(() => expect(state.writes).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    date: "2026-12-01", shift: "night", removeId: "p2",
  })));
});

it("DEC-ERP-712 preserva a busca por nome ou código ao recolher os filtros", () => {
  render(<StaffSchedule scope={scope} directory={directory} />);
  const filters = screen.getByRole("button", { name: "Filtros e período" });
  fireEvent.click(filters);
  const search = screen.getByRole("searchbox", { name: "Nome ou código" });
  fireEvent.change(search, { target: { value: "sem correspondência" } });
  expect(screen.queryByRole("article", { name: "Operador 01" })).toBeNull();
  fireEvent.change(search, { target: { value: directory.find(person => person.name === "Operador 01")!.code } });
  fireEvent.click(filters);
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(screen.getByRole("article", { name: "Operador 01" })).toBeTruthy();
});

it("DEC-ERP-706 recolhe as fichas no Dia e mantém o total e o atalho de auditoria", () => {
  render(<StaffSchedule scope={scope} directory={directory} />);
  const night = screen.getByRole("button", { name: /Noite.*1 pessoa/ });
  expect(night.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(night);
  expect(night.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("article", { name: "Operador 01" })).toBeNull();
  expect(screen.getByRole("button", { name: /Noite.*1 pessoa/ })).toBe(night);
  expect(screen.getByRole("button", { name: "Abrir alterações de Noite em 30/11" })).toBeTruthy();
  fireEvent.click(night);
  expect(screen.getByRole("article", { name: "Operador 01" })).toBeTruthy();
});
