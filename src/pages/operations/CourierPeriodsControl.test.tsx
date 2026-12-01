// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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
    if (name.endsWith(":schedules")) return { rows: [], version: 3 };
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
  state.read.mockClear();
  state.write.mockReset().mockResolvedValue({ version: 4 });
  state.show.mockClear();
});
afterEach(cleanup);
it("DEC691 registra uma equipe semanal e aponta a configuração de expediente na diária", async () => {
  state.write.mockResolvedValue("escala-teste");
  render(<CourierPeriodsControl scope={{ credential: "session", unit: "matriz" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Turnos e horas dos entregadores" }));
  fireEvent.change(screen.getByLabelText("Frequência"), { target: { value: "weekly" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Ana" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Bruno" }));
  fireEvent.click(screen.getByRole("button", { name: "Dom" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar escala" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    frequency: "weekly", days: [1, 2, 3, 4, 5, 6], courierIds: ["a", "b"], expectedVersion: 3,
    timing: { kind: "fixed", shift: "night", hours: { start: "18:00", end: "00:00" } },
  })));
  expect(await screen.findByText("Escala salva.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Frequência"), { target: { value: "daily" } });
  expect(screen.getByText("Cadastre o expediente da unidade em Configurar horários.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Salvar escala" }).hasAttribute("disabled")).toBe(true);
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
  fireEvent.click(screen.getByRole("button", { name: "Configurar horários" }));
  fireEvent.change(screen.getByLabelText("Noite · Fim"), { target: { value: "01:30" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar horários" }));
  await waitFor(() => expect(state.show).toHaveBeenCalledWith({
    kind: "success",
    message: "Horários salvos.",
  }));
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
