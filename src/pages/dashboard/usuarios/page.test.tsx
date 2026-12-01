// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { afterEach, expect, it, vi } from "vitest";
import UsuariosPage from "./page";

const session = { operatorId: "001", name: "Ruth", role: "proprietaria", units: ["matriz"] };
const transport = vi.hoisted(() => ({ write: vi.fn() }));
const operators = [
  { _id: "ruth", operatorId: "001", name: "Ruth", role: "proprietaria", active: true },
  { _id: "active", operatorId: "003", name: "Operador 01", role: "producao", active: true },
  { _id: "inactive", operatorId: "004", name: "Operador 02", role: "producao", active: false },
];

vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({ credential: "session", operator: session }),
}));
vi.mock("@/pages/catalog/page", () => ({
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => <button onClick={onClose}>Fechar painel</button>,
}));
vi.mock("@/pages/dashboard/_components/OperationalPageHeader", () => ({
  OperationalPageHeader: ({ title, navigationActions }: { title: string; navigationActions?: React.ReactNode }) =>
    <header><h1>{title}</h1>{navigationActions}</header>,
}));
vi.mock("./_components/OperatorFormModal", () => ({
  default: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? <div role="dialog" aria-label="Cadastro de operador"><button onClick={onClose}>Cancelar</button></div> : null,
}));
vi.mock("./_components/StaffSchedule", () => ({
  default: ({ operatorId }: { operatorId?: string }) => <div>Escala: {operatorId ?? "Todos"}</div>,
}));
vi.mock("convex/react", async importOriginal => ({
  ...await importOriginal<typeof import("convex/react")>(),
  useQuery: (ref: Parameters<typeof getFunctionName>[0]) => {
    switch (getFunctionName(ref)) {
      case "operators/manage:listOperatorsByUnit": return operators;
      case "operations/staffPermissions:individualExtras": return [{ action: "review_refund", enabled: false, revision: null }];
      case "production/stations:correctionCoverage": return { people: [], rows: [] };
      case "production/stations:list": return [{
        id: "active", code: "003", name: "Operador 01", role: "producao",
        stations: [], functions: ["atendente"], shareCatalog: false, whatsappAttendance: false, version: 0,
      }, {
        id: "padeiro", code: "005", name: "Padeiro 01", role: "producao",
        stations: [], functions: [], shareCatalog: false, whatsappAttendance: false, version: 0,
      }];
      default: return [];
    }
  },
  useMutation: () => transport.write,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  transport.write.mockReset();
});

function chooseStatus(value: string) {
  fireEvent.change(screen.getByRole("combobox", { name: "Situação" }), { target: { value } });
}

it("DEC-ERP-704 reúne status no topo e preserva filtros ao voltar da escala individual", () => {
  render(<UsuariosPage operator={session} onBack={() => {}} />);
  expect(screen.queryByText("Operador 02")).toBeNull();
  chooseStatus("inactive");
  expect(screen.queryByRole("button", { name: "Ver escala de Operador 01" })).toBeNull();
  fireEvent.change(screen.getByRole("searchbox", { name: "Nome ou código" }), { target: { value: "004" } });
  fireEvent.click(screen.getByRole("button", { name: "Ver escala de Operador 02" }));
  expect(screen.getByText("Escala: inactive")).toBeTruthy();
  expect(screen.queryByRole("searchbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Colaboradores" }));
  expect(screen.getByRole<HTMLSelectElement>("combobox", { name: "Situação" }).value).toBe("inactive");
  const search = screen.getByRole<HTMLInputElement>("searchbox", { name: "Nome ou código" });
  expect(search.value).toBe("004");
  fireEvent.change(search, { target: { value: "" } });
  chooseStatus("all");
  expect(screen.getByRole("button", { name: "Ver escala de Operador 01" })).toBeTruthy();
  expect(screen.getByText("Operador 02")).toBeTruthy();
});

it("DEC-ERP-704 coloca cadastro junto à busca e abre os atalhos da ficha sob as permissões vigentes", () => {
  vi.stubGlobal("innerWidth", 360);
  render(<UsuariosPage operator={session} onBack={() => {}} />);
  const search = screen.getByRole("searchbox");
  const create = screen.getByRole("button", { name: "Novo operador" });
  expect(search.parentElement).toBe(create.parentElement);
  fireEvent.click(create);
  fireEvent.click(within(screen.getByRole("dialog", { name: "Cadastro de operador" })).getByRole("button", { name: "Cancelar" }));

  const calendar = screen.getByRole("button", { name: "Ver escala de Operador 01" });
  const extras = screen.getByRole("button", { name: "Permissões de Operador 01" });
  expect(calendar.parentElement).toBe(extras.parentElement);
  expect(screen.queryByRole("button", { name: "Permissões de Ruth" })).toBeNull();
  fireEvent.click(extras);
  const access = screen.getByRole("article", { name: "Funções de Operador 01" });
  expect(within(access).getByRole("switch", { name: "Atendimento" })).toBeTruthy();
  fireEvent.click(within(access).getByText("Outras permissões"));
  expect(within(access).getByRole("checkbox", { name: "Conferir devolução" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Colaboradores" }));
  expect(screen.getByRole<HTMLButtonElement>("switch", { name: "Conta ativa de Ruth" }).disabled).toBe(true);
  fireEvent.click(screen.getByRole("switch", { name: "Conta ativa de Operador 01" }));
  expect(screen.getByRole("dialog", { name: "Desativar Operador 01?" })).toBeTruthy();
});

it("DEC-ERP-705 confirma a ativação antes de enviar a alteração de estado", async () => {
  transport.write.mockResolvedValue({ success: true });
  render(<UsuariosPage operator={session} onBack={() => {}} />);
  chooseStatus("inactive");
  fireEvent.click(screen.getByRole("switch", { name: "Conta ativa de Operador 02" }));
  const dialog = within(screen.getByRole("dialog", { name: "Ativar Operador 02?" }));
  expect(transport.write).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledWith({
    credential: "session", unit: "matriz", operatorId: "004", active: true,
  }));
});

it("DEC-ERP-704 mantém as funções na aba própria e a disponibilidade no menu", () => {
  render(<UsuariosPage operator={session} onBack={() => {}} />);
  expect(screen.queryByRole("region", { name: "Permissões" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Permissões" }));
  const permissions = screen.getByRole("region", { name: "Permissões" });
  expect(screen.queryByRole("searchbox")).toBeNull();
  fireEvent.change(within(permissions).getByRole("combobox", { name: "Colaborador" }), { target: { value: "padeiro" } });
  expect(within(permissions).getByRole("switch", { name: "Atendimento" }).getAttribute("aria-checked")).toBe("false");

  const trigger = screen.getByRole("button", { name: "Menu · Usuários e Permissões" });
  fireEvent.click(trigger);
  const menu = screen.getByRole("dialog", { name: "Menu · Usuários e Permissões" });
  const actions = within(menu).getByRole("region", { name: "Nesta tela" });
  expect(within(actions).getAllByRole("button").map(button => button.textContent)).toEqual([
    "Disponibilidade e substituições",
  ]);
  expect(within(menu).queryByRole("region", { name: "Geral" })).toBeNull();
  expect(within(menu).queryByRole("region", { name: "Preferências" })).toBeNull();
  fireEvent.click(within(menu).getByRole("button", { name: "Disponibilidade e substituições" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("region", { name: "Permissões" })).toBeNull();
  const coverage = screen.getByRole("button", { name: "Disponibilidade e substituições" });
  expect(coverage.getAttribute("aria-expanded")).toBe("true");
  expect(document.activeElement).toBe(coverage);
});
