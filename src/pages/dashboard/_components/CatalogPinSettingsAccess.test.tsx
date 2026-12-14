// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import { CatalogPinSettingsAccess } from "./CatalogPinSettingsAccess";
import CatalogAttendanceSettings from "./CatalogAttendanceSettings";
const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  settings: {
    contacts: [{ name: "Principal", phone: "5569992720689" }],
    activeIndex: 0,
  },
}));
vi.mock("convex/react", () => ({
  useMutation: () => mocks.save,
  useQuery: () => mocks.settings,
}));
vi.mock("sonner", () => ({
  toast: { success: mocks.success, error: mocks.error },
}));
const base = {
  ready: true,
  credential: "a".repeat(64),
  operator: {
    operatorId: "010",
    name: "Teste",
    role: "gerente",
    units: ["matriz"],
  },
  login: vi.fn(),
  logout: vi.fn(),
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("DEC-CATALOGO-285: configuração vinculada à sessão", () => {
  it.each(["gerente", "proprietaria", "proprietario"])(
    "preserva o acesso do perfil %s",
    (role) => {
      render(
        <OperatorContext.Provider
          value={{ ...base, operator: { ...base.operator, role } }}
        >
          <CatalogPinSettingsAccess operatorId="010">
            {({ access }) => (
              <span>
                {access.operatorId} {access.unit}
              </span>
            )}
          </CatalogPinSettingsAccess>
        </OperatorContext.Provider>,
      );
      expect(screen.getByText("010 matriz")).toBeDefined();
    },
  );
  it.each([
    { ready: false },
    { credential: null },
    { operator: null },
    { operator: { ...base.operator, role: "caixa" } },
    { operator: { ...base.operator, role: "superadmin" } },
    { operator: { ...base.operator, units: ["filial-1"] } },
    { operator: { ...base.operator, operatorId: "011" } },
  ])("não mantém formulário fora do contexto autorizado %#", (patch) => {
    render(
      <OperatorContext.Provider value={{ ...base, ...patch }}>
        <CatalogPinSettingsAccess operatorId="010">
          {() => <span>Formulário privado</span>}
        </CatalogPinSettingsAccess>
      </OperatorContext.Provider>,
    );
    expect(screen.queryByText("Formulário privado")).toBeNull();
  });
  it("mantém confirmação de PIN e envia credencial e unidade reais", async () => {
    mocks.save.mockResolvedValue({});
    render(
      <OperatorContext.Provider value={base}>
        <CatalogAttendanceSettings operatorId="010" />
      </OperatorContext.Provider>,
    );
    fireEvent.change(screen.getAllByLabelText("Nome")[0], {
      target: { value: "Contato editado" },
    });
    fireEvent.change(screen.getByLabelText("Confirme seu PIN para salvar"), {
      target: { value: "4826" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar atendimento" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
    expect(mocks.save).toHaveBeenCalledWith({
      credential: base.credential,
      unit: "matriz",
      operatorId: "010",
      pinHash: "pin_4826",
      contacts: [{ name: "Contato editado", phone: "5569992720689" }],
      activeIndex: 0,
    });
  });
  it.each(["success", "failure"])(
    "troca de sessão limpa PIN/rascunho e não apresenta feedback atrasado de %s",
    async (result) => {
      let finish: (value?: unknown) => void = () => {};
      mocks.save.mockImplementation(
        () =>
          new Promise((resolve, reject) => {
            finish = result === "success" ? resolve : reject;
          }),
      );
      const view = render(
        <OperatorContext.Provider value={base}>
          <CatalogAttendanceSettings operatorId="010" />
        </OperatorContext.Provider>,
      );
      fireEvent.change(screen.getAllByLabelText("Nome")[0], {
        target: { value: "Rascunho antigo" },
      });
      fireEvent.change(screen.getByLabelText("Confirme seu PIN para salvar"), {
        target: { value: "4826" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar atendimento" }),
      );
      view.rerender(
        <OperatorContext.Provider
          value={{ ...base, credential: "b".repeat(64) }}
        >
          <CatalogAttendanceSettings operatorId="010" />
        </OperatorContext.Provider>,
      );
      expect(
        (
          screen.getByLabelText(
            "Confirme seu PIN para salvar",
          ) as HTMLInputElement
        ).value,
      ).toBe("");
      expect(
        (screen.getAllByLabelText("Nome")[0] as HTMLInputElement).value,
      ).toBe("Principal");
      finish(result === "success" ? {} : Error("offline"));
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Salvar atendimento" }),
        ).toBeDefined(),
      );
      expect(mocks.success).not.toHaveBeenCalled();
      expect(mocks.error).not.toHaveBeenCalled();
    },
  );
});
