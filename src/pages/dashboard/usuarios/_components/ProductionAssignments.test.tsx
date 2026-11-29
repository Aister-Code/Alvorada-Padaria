// @vitest-environment jsdom
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { ProductionAssignments } from "./ProductionAssignments";
const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({ credential: "a".repeat(64) }),
}));
vi.mock("convex/react", () => ({ useQuery: () => transport.read() }));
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
describe("atribuição de postos pelo gerente", () => {
  it.each([false, true])("DEC-ERP-701 salva a autorização da unidade a partir de %s", async (current) => {
    person = { ...person, soloShiftAuthorized: current };
    render(<ProductionAssignments unit="matriz" />);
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
});
