// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { CourierPeriodsControl } from "./CourierPeriodsControl";
import { defaultCourierShiftHours } from "@/convex/operations/courierShiftHours";
const state = vi.hoisted(() => ({
  role: "gerente",
  read: vi.fn(),
  write: vi.fn(),
  show: vi.fn(),
  schedules: [] as Array<{
    _id: string; frequency: "weekly"; days: number[]; courierIds: string[]; startsOn: string;
    timing: { kind: "fixed"; shift: "night"; hours: { start: string; end: string } };
  }>,
  periods: [] as Array<{ _id: string; courierId: string; name: string; startAt: number; endAt: number; cancelled?: boolean }>,
  nonce: 0,
}));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({ operator: { role: state.role } }),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    state.read(name, args);
    if (name.endsWith(":shiftHours"))
      return { hours: defaultCourierShiftHours, version: 2 };
    if (name.endsWith(":schedules")) return { rows: state.schedules, version: 3 };
    if (name.endsWith(":scheduleDate")) return null;
    if (name.endsWith(":list")) return { page: state.periods, isDone: true, continueCursor: "" };
    return name.endsWith(":available")
      ? { configured: true, version: 3, people: [] }
      : name.endsWith(":couriers")
        ? [{ id: "a", name: "Ana" }, { id: "b", name: "Bruno" }]
        : { page: [], isDone: true, continueCursor: "" };
  },
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (_ref: unknown, args: unknown) => state.write(args),
  }),
  clientRequestId: () => String(++state.nonce).padStart(64, "0"),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    clear: vi.fn(),
    show: state.show,
    node: null,
  }),
}));
beforeEach(() => {
  state.role = "gerente";
  state.nonce = 0;
  state.schedules = [];
  state.periods = [];
  state.read.mockClear();
  state.write.mockReset().mockResolvedValue({ version: 4 });
  state.show.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("DEC702 abre o período futuro preenchido e salva as alterações no mesmo período", async () => {
  vi.setSystemTime(new Date("2026-11-30T17:00:00-04:00"));
  state.periods = [{
    _id: "periodo-futuro", courierId: "a", name: "Ana",
    startAt: Date.parse("2026-11-30T18:00:00-04:00"),
    endAt: Date.parse("2026-12-01T00:00:00-04:00"),
  }];
  render(<CourierPeriodsControl scope={{ credential: "session", unit: "matriz" }} presentation="menu" />);
  fireEvent.click(screen.getByRole("button", { name: "Turnos e horas dos entregadores" }));
  const form = within(screen.getByRole("region", { name: "Formulário de novo período" }));
  expect(form.getByRole("combobox", { name: "Frequência" })).toBeTruthy();
  expect(form.queryByText(/Escolha um período para preencher o horário/)).toBeNull();
  const periods = within(screen.getByRole("region", { name: "Períodos ativos" }));
  expect(form.queryByRole("button", { name: "Editar período" })).toBeNull();
  fireEvent.click(periods.getByRole("button", { name: "Editar período" }));
  const editor = within(screen.getByRole("group", { name: "Editar período" }));
  expect(editor.getByLabelText<HTMLSelectElement>("Entregador").value).toBe("a");
  expect(editor.getByLabelText<HTMLInputElement>("Início").value).toBe("2026-11-30T18:00");
  expect(editor.getByLabelText<HTMLInputElement>("Fim").value).toBe("2026-12-01T00:00");
  fireEvent.change(editor.getByLabelText("Entregador"), { target: { value: "b" } });
  fireEvent.change(editor.getByLabelText("Início"), { target: { value: "2026-11-30T19:00" } });
  fireEvent.change(editor.getByLabelText("Fim"), { target: { value: "2026-12-01T01:00" } });
  fireEvent.click(editor.getByRole("button", { name: "Salvar alterações" }));
  await waitFor(() => expect(state.show).toHaveBeenCalledWith({ kind: "success", message: "Período atualizado." }));
  expect(state.write).toHaveBeenCalledExactlyOnceWith({
    credential: "session", unit: "matriz", editId: "periodo-futuro", courierId: "b",
    startAt: Date.parse("2026-11-30T19:00:00-04:00"), endAt: Date.parse("2026-12-01T01:00:00-04:00"),
    expectedVersion: 3, operationId: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  expect(screen.queryByRole("group", { name: "Editar período" })).toBeNull();
});

it("DEC702 só permite alterar o fim do período em andamento e preserva a precisão do início", async () => {
  vi.setSystemTime(new Date("2026-11-30T20:00:00-04:00"));
  const startAt = Date.parse("2026-11-30T19:00:21-04:00");
  state.periods = [
    { _id: "periodo-atual", courierId: "a", name: "Ana", startAt, endAt: Date.parse("2026-12-01T00:00:00-04:00") },
    { _id: "periodo-encerrado", courierId: "b", name: "Bruno", startAt: startAt - 3600000, endAt: startAt },
    { _id: "periodo-removido", courierId: "b", name: "Bruno", startAt, endAt: startAt + 15000000, cancelled: true },
  ];
  render(<CourierPeriodsControl scope={{ credential: "session", unit: "matriz" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Turnos e horas dos entregadores" }));
  fireEvent.click(screen.getByRole("button", { name: "Editar período" }));
  const editor = within(screen.getByRole("group", { name: "Editar período" }));
  expect(editor.getByLabelText<HTMLSelectElement>("Entregador").disabled).toBe(true);
  expect(editor.getByLabelText<HTMLInputElement>("Início").readOnly).toBe(true);
  fireEvent.change(editor.getByLabelText("Fim"), { target: { value: "2026-12-01T01:00" } });
  fireEvent.click(editor.getByRole("button", { name: "Salvar alterações" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    editId: "periodo-atual", courierId: "a", startAt, endAt: Date.parse("2026-12-01T01:00:00-04:00"),
  })));
});
it("DEC691 registra uma equipe semanal e aponta a configuração de expediente na diária", async () => {
  state.write.mockImplementation(async () => {
    state.schedules = [{
      _id: "escala-teste", frequency: "weekly", days: [1, 2, 3, 4, 5, 6],
      courierIds: ["a", "b"], startsOn: "2026-11-30",
      timing: { kind: "fixed", shift: "night", hours: { start: "18:00", end: "00:00" } },
    }];
    return "escala-teste";
  });
  render(<CourierPeriodsControl scope={{ credential: "session", unit: "matriz" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Turnos e horas dos entregadores" }));
  fireEvent.change(screen.getByLabelText("Frequência"), { target: { value: "weekly" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Ana" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Bruno" }));
  fireEvent.change(screen.getByLabelText("A partir de"), { target: { value: "2026-11-30" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Domingo" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar escala" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    frequency: "weekly", days: [1, 2, 3, 4, 5, 6], courierIds: ["a", "b"], expectedVersion: 3,
    timing: { kind: "fixed", shift: "night", hours: { start: "18:00", end: "00:00" } },
  })));
  expect(await screen.findByText("Escala salva.")).toBeTruthy();
  expect(within(screen.getByRole("region", { name: "Períodos ativos" })).getByText("Ana, Bruno")).toBeTruthy();
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Exceções e acerto" }), { button: 0 });
  const exceptions = within(screen.getByRole("tabpanel", { name: "Exceções e acerto" }));
  expect(exceptions.getByLabelText<HTMLSelectElement>("Escala para exceção ou acerto").value).toBe("escala-teste");
  expect(exceptions.getByLabelText<HTMLInputElement>("Data do período").value).toBe("2026-11-30");
  expect(screen.queryByRole("button", { name: "Salvar escala" })).toBeNull();
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Nova escala" }), { button: 0 });
  fireEvent.change(screen.getByLabelText("Frequência"), { target: { value: "daily" } });
  expect(screen.getByText("Cadastre o expediente da unidade na aba Horários.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Salvar escala" }).hasAttribute("disabled")).toBe(true);
});

it("DEC691 marca e limpa a semana em um toque, com seleção parcial preservada entre abas", () => {
  render(<CourierPeriodsControl scope={{ credential: "session", unit: "matriz" }} presentation="menu" />);
  fireEvent.click(screen.getByRole("button", { name: "Turnos e horas dos entregadores" }));
  fireEvent.change(screen.getByLabelText("Frequência"), { target: { value: "weekly" } });
  const all = screen.getByRole("checkbox", { name: "Toda a semana" });
  const sunday = screen.getByRole("checkbox", { name: "Domingo" });
  const save = screen.getByRole("button", { name: "Salvar escala" });
  fireEvent.click(screen.getByRole("checkbox", { name: "Ana" }));
  expect(all.getAttribute("aria-checked")).toBe("true");
  expect(sunday.getAttribute("aria-checked")).toBe("true");
  expect(save.closest("footer")).toBeTruthy();

  fireEvent.click(sunday);
  expect(all.getAttribute("aria-checked")).toBe("mixed");
  expect(screen.getByText("6 de 7")).toBeTruthy();
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Horários" }), { button: 0 });
  expect(screen.getByRole("tabpanel", { name: "Horários" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Salvar escala" })).toBeNull();
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Nova escala" }), { button: 0 });
  expect(all.getAttribute("aria-checked")).toBe("mixed");

  fireEvent.click(all);
  expect(all.getAttribute("aria-checked")).toBe("true");
  expect(sunday.getAttribute("aria-checked")).toBe("true");
  expect(save.hasAttribute("disabled")).toBe(false);
  fireEvent.click(all);
  expect(all.getAttribute("aria-checked")).toBe("false");
  expect(sunday.getAttribute("aria-checked")).toBe("false");
  expect(save.hasAttribute("disabled")).toBe(true);
  expect(state.write).not.toHaveBeenCalled();
});
it("DEC566 salva duas pessoas no mesmo turno em uma única operação", async () => {
  render(<CourierPeriodsControl scope={{ credential: "session", unit: "matriz" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Turnos e horas dos entregadores" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Ana" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Bruno" }));
  fireEvent.change(screen.getByLabelText("Período"), { target: { value: "morning" } });
  fireEvent.change(screen.getByLabelText("Data do período"), { target: { value: "2026-12-31" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar período" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    courierId: "a",
    additionalCourierIds: ["b"],
    shift: "morning",
    startAt: Date.parse("2026-12-31T06:00:00-04:00"),
    endAt: Date.parse("2026-12-31T12:00:00-04:00"),
  })));
});
it("DEC565 preenche a Noite até o dia seguinte e registra a faixa escolhida", async () => {
  render(<CourierPeriodsControl scope={{ credential: "session", unit: "matriz" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Turnos e horas dos entregadores" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Ana" }));
  fireEvent.change(screen.getByLabelText("Período"), { target: { value: "night" } });
  fireEvent.change(screen.getByLabelText("Data do período"), { target: { value: "2026-12-31" } });
  expect(screen.getByLabelText<HTMLInputElement>("Início").value).toBe("2026-12-31T18:00");
  expect(screen.getByLabelText<HTMLInputElement>("Fim").value).toBe("2027-01-01T00:00");
  fireEvent.click(screen.getByRole("button", { name: "Salvar período" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledWith(expect.objectContaining({
    shift: "night",
    startAt: Date.parse("2026-12-31T18:00:00-04:00"),
    endAt: Date.parse("2027-01-01T00:00:00-04:00"),
  })));
});

it("DEC565 permite editar e salvar os horários da unidade sem criar um período", async () => {
  render(<CourierPeriodsControl scope={{ credential: "session", unit: "matriz" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Turnos e horas dos entregadores" }));
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Horários" }), { button: 0 });
  fireEvent.change(screen.getByLabelText("Noite · Fim"), { target: { value: "01:30" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar horários" }));
  expect(await screen.findByText("Horários salvos.")).toBeTruthy();
  expect(state.write).toHaveBeenCalledExactlyOnceWith({
    credential: "session",
    unit: "matriz",
    expectedVersion: 2,
    hours: { ...defaultCourierShiftHours, night: { start: "18:00", end: "01:30" } },
  });
});

it.each(["gerente", "proprietario"])(
  "%s pode registrar outro período para a mesma pessoa",
  async (role) => {
    state.role = role;
    render(
      <CourierPeriodsControl
        scope={{ credential: "session", unit: "matriz" }}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Turnos e horas dos entregadores" }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Ana" }));
    fireEvent.change(screen.getByLabelText("Início"), {
      target: { value: "2026-10-16T22:00" },
    });
    fireEvent.change(screen.getByLabelText("Fim"), {
      target: { value: "2026-10-17T02:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar período" }));
    await waitFor(() =>
      expect(state.show).toHaveBeenCalledWith({
        kind: "success",
        message: "Período salvo.",
      }),
    );
    expect(state.write).toHaveBeenCalledWith(
      expect.objectContaining({
        courierId: "a",
        expectedVersion: 3,
        startAt: Date.parse("2026-10-16T22:00:00-04:00"),
        endAt: Date.parse("2026-10-17T02:00:00-04:00"),
      }),
    );
  },
);
it("atendente e entregador não recebem configuração gerencial", () => {
  for (const role of ["atendente", "delivery"]) {
    state.role = role;
    const view = render(
      <CourierPeriodsControl
        scope={{ credential: "session", unit: "matriz" }}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    view.unmount();
  }
  expect(state.write).not.toHaveBeenCalled();
});
it("DEC-CATALOGO-382: períodos respeitam os contratos com escopo de avisos da fila", async () => {
  const scope = { credential: "session", unit: "matriz" };
  const queueScope = {
    ...scope,
    mode: "atendimento" as const,
    context: "delivery" as const,
  };
  render(<CourierPeriodsControl scope={queueScope} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Turnos e horas dos entregadores" }),
  );
  expect(state.read).toHaveBeenCalledWith(
    "operations/courierPeriods:available",
    { ...scope, refreshMinute: expect.any(Number) },
  );
  expect(state.read).toHaveBeenCalledWith("operations/dispatch:couriers", {
    ...scope,
    mode: "atendimento",
  });
  expect(state.read).toHaveBeenCalledWith("operations/courierPeriods:list", {
    ...scope,
    paginationOpts: { numItems: 10, cursor: null },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "Ana" }));
  fireEvent.change(screen.getByLabelText("Início"), {
    target: { value: "2026-10-19T10:00" },
  });
  fireEvent.change(screen.getByLabelText("Fim"), {
    target: { value: "2026-10-19T14:00" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Salvar período" }));
  await waitFor(() =>
    expect(state.write).toHaveBeenCalledExactlyOnceWith({
      ...scope,
      courierId: "a",
      startAt: Date.parse("2026-10-19T10:00:00-04:00"),
      endAt: Date.parse("2026-10-19T14:00:00-04:00"),
      expectedVersion: 3,
      operationId: expect.stringMatching(/^[a-f0-9]{64}$/),
    }),
  );
});
