// @vitest-environment jsdom
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { ProductionAssignments } from "./ProductionAssignments";
const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({ credential: "a".repeat(64) }),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => args === "skip"
    ? undefined
    : getFunctionName(ref) === "operations/staffPermissions:individualExtras"
      ? [{ action: "review_refund", enabled: false, revision: null }]
      : getFunctionName(ref) === "operations/staffPermissions:preview"
        ? { eligible: 2, changed: [{ id: "person", code: "003", name: "Tradicionais" }], revision: "reviewed" }
        : transport.read(),
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "b".repeat(64),
}));
let person: {
  id: never;
  code: string;
  name: string;
  role: string;
  stations: ("tradicionais" | "separacao")[];
  functions: ("atendente" | "caixa")[];
  soloShiftAuthorized?: boolean;
  shareCatalog: boolean;
  whatsappAttendance: boolean;
  version: number;
};
beforeEach(() => {
  vi.clearAllMocks();
  person = {
    id: "person" as never,
    code: "003",
    name: "Tradicionais",
    role: "caixa",
    stations: [],
    functions: [],
    shareCatalog: false,
    whatsappAttendance: false,
    version: 0,
  };
  transport.read.mockImplementation(() => [person]);
  transport.write.mockResolvedValue({ version: 1 });
});
afterEach(cleanup);

function openCashier() {
  fireEvent.click(screen.getByRole("button", { name: /^Caixa/ }));
  fireEvent.click(screen.getByRole("button", { name: /003.*Tradicionais/ }));
}

describe("atribuição de postos pelo gerente", () => {
  it.each([false, true])("DEC-ERP-701 salva a autorização da unidade a partir de %s", async (current) => {
    person = { ...person, soloShiftAuthorized: current };
    render(<ProductionAssignments unit="matriz" />);
    openCashier();
    const toggle = screen.getByRole("checkbox", { name: "Operação Enxuta / Turno Sozinho" });
    expect(toggle.getAttribute("aria-checked")).toBe(String(current));
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledWith(
      "production/stations:save", expect.objectContaining({ unit: "matriz", operatorRef: "person", soloShiftAuthorized: !current }),
    ));
  });
  it("seleciona funções acumuladas com marcador canônico e salva vínculo explícito", async () => {
    render(<ProductionAssignments unit="matriz" />);
    openCashier();
    fireEvent.click(screen.getByRole("checkbox", { name: "Tradicionais" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Separação" }));
    expect(
      screen
        .getByRole("checkbox", { name: "Tradicionais" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("checkbox", { name: "Atendimento" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Caixa" }));
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Compartilhar cardápio" }),
    );
    expect(
      screen
        .getByRole("checkbox", { name: "Atender conversas de clientes" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "production/stations:save",
        expect.objectContaining({
          operatorRef: "person",
          stations: ["tradicionais", "separacao"],
          functions: ["atendente", "caixa"],
          shareCatalog: true,
          whatsappAttendance: false,
          expectedVersion: 0,
          unit: "matriz",
        }),
      ),
    );
  });
  it("edição remota exige revisão sem sobrescrever a escolha local", () => {
    const view = render(<ProductionAssignments unit="matriz" />);
    openCashier();
    fireEvent.click(screen.getByRole("checkbox", { name: "Tradicionais" }));
    person = { ...person, stations: ["separacao"], version: 1 };
    view.rerender(<ProductionAssignments unit="matriz" />);
    expect(screen.getByRole("alert").textContent).toBe(
      "Vínculos atualizados. Revise os postos.",
    );
    expect(
      screen.getByRole("button", { name: "Salvar" }).hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Revisar" }));
    expect(
      screen
        .getByRole("checkbox", { name: "Separação" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-ERP-704 agrupa pelo cargo principal e reabre a ficha com o rascunho", () => {
    const attendant = { ...person, id: "attendant", code: "004", name: "Atendente 01", role: "atendente", functions: ["caixa"] };
    person = { ...person, functions: ["atendente"] };
    transport.read.mockReturnValue([person, attendant]);
    const view = render(<ProductionAssignments unit="matriz" />);
    const cashier = screen.getByRole("button", { name: /^Caixa/ });
    expect(cashier.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: /003.*Tradicionais/ })).toBeNull();
    openCashier();
    const functions = screen.getByRole("article", { name: "Funções de Tradicionais" });
    expect(within(functions).getByRole("checkbox", { name: "Atendimento" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(functions).getByRole("checkbox", { name: "Compartilhar cardápio" }));
    fireEvent.click(screen.getByRole("button", { name: /^Atendimento/ }));
    expect(cashier.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: /003.*Tradicionais/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /004.*Atendente 01/ }));
    expect(screen.getAllByRole("article")).toHaveLength(1);
    openCashier();
    expect(screen.getByRole("checkbox", { name: "Compartilhar cardápio" }).getAttribute("aria-checked")).toBe("true");
    view.rerender(<ProductionAssignments unit="filial-1" />);
    expect(screen.getByRole("button", { name: /^Caixa/ }).getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("article")).toBeNull();
  });
  it("DEC-ERP-705 envia a função e a autorização extra no mesmo salvamento", async () => {
    render(<ProductionAssignments unit="matriz" />);
    openCashier();
    fireEvent.click(screen.getByRole("checkbox", { name: "Atendimento" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Conferir devolução" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledWith(
      "operations/staffPermissions:saveIndividual", expect.objectContaining({
        operatorId: "person", unit: "matriz", assignment: expect.objectContaining({ functions: ["atendente"] }),
        extras: [{ action: "review_refund", expected: null, enabled: true }],
      }),
    ));
  });
  it("DEC-ERP-705 exige revisar os nomes antes de aplicar o lote", async () => {
    transport.write.mockResolvedValue({ changed: 1 });
    render(<ProductionAssignments unit="matriz" showScope />);
    fireEvent.click(screen.getByRole("button", { name: "Setor" }));
    expect(screen.queryByRole("button", { name: "Aplicar alterações" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Revisar alterações" }));
    expect(screen.getByText("003 · Tradicionais")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Aplicar alterações" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledWith(
      "operations/staffPermissions:applyBatch", expect.objectContaining({ sector: "producao", revision: "reviewed" }),
    ));
  });
});
