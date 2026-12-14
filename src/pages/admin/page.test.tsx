// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OperatorContext, OperatorDelegationContext } from "@/auth/sessionCredential";
import { deploymentCatalog } from "@/convex/admin/deploymentCatalog";
import AdminPage, { TechnicalManagementLink } from "./page";

const mock = vi.hoisted(() => ({
  expiresAt: 0,
  connected: true,
  check: vi.fn(),
  read: vi.fn(),
}));

vi.mock("convex/react", () => ({
  AuthLoading: () => null,
  Unauthenticated: () => null,
  Authenticated: ({ children }: { children: React.ReactNode }) => children,
  useConvexConnectionState: () => ({ isWebSocketConnected: mock.connected }),
  useQuery: (ref: Parameters<typeof getFunctionName>[0], input: unknown) => {
    if (input === "skip") return undefined;
    if (getFunctionName(ref) === "admin/deployment:capability")
      return mock.expiresAt ? { expiresAt: mock.expiresAt } : null;
    mock.read(input);
    return {
      expiresAt: mock.expiresAt, environment: "production", phases: deploymentCatalog, checks: {},
      indicators: { convex: "Respondendo", pix: "A configurar ou ativar", whatsapp: "A configurar ou ativar",
        push: "A configurar", printer: { enabled: false, ready: false, lastSeenAt: null } },
    };
  },
  useMutation: () => mock.check,
}));
vi.mock("@/components/ui/signin", () => ({ SignInButton: () => <button type="button">Conta</button> }));

const credential = "a".repeat(64);
const operational = (role: string) => ({
  operator: { operatorId: "001", name: "Operador", role, units: ["matriz"] },
  credential, ready: true, login: vi.fn(), logout: vi.fn(),
});

beforeEach(() => {
  mock.expiresAt = 0;
  mock.connected = true;
  mock.read.mockClear();
  mock.check.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

it.each(["proprietaria", "gerente"])("oculta a entrada na Gestão e bloqueia a URL para %s", role => {
  render(<MemoryRouter initialEntries={["/admin"]}><OperatorContext.Provider value={operational(role)}>
    <TechnicalManagementLink /><AdminPage />
  </OperatorContext.Provider></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Acesso restrito" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: /rondonia/i })).toBeNull();
  expect(screen.queryByText("Checklist de Implantação")).toBeNull();
  expect(mock.read).not.toHaveBeenCalled();
});

it("bloqueia a sessão delegada e uma autenticação técnica já expirada", () => {
  mock.expiresAt = Date.now() - 10;
  const { rerender } = render(<MemoryRouter initialEntries={["/admin"]}><AdminPage /></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Acesso restrito" })).toBeTruthy();
  mock.expiresAt = Date.now() + 60_000;
  rerender(<MemoryRouter initialEntries={["/admin"]}><OperatorDelegationContext.Provider value={{
    active: { actorName: "Gerente", unit: "matriz", access: "Consultar" },
    changeUnit: vi.fn(), start: vi.fn(), stop: vi.fn(),
  }}><TechnicalManagementLink /><AdminPage /></OperatorDelegationContext.Provider></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Acesso restrito" })).toBeTruthy();
  expect(screen.queryByText("Checklist de Implantação")).toBeNull();
  expect(mock.read).not.toHaveBeenCalled();
});

it("exibe o checklist técnico e grava a revisão para a filial selecionada", async () => {
  mock.expiresAt = Date.now() + 60_000;
  mock.connected = false;
  render(<MemoryRouter initialEntries={["/admin"]}><AdminPage /></MemoryRouter>);
  expect(screen.getByRole("heading", { name: "Checklist de Implantação" })).toBeTruthy();
  expect(screen.getByText("Sem conexão com o Convex")).toBeTruthy();
  fireEvent.change(screen.getByRole("combobox", { name: "Unidade" }), { target: { value: "filial-1" } });
  const phase = screen.getByText("Servidor e APIs").closest("details")!;
  await act(async () => fireEvent.click(within(phase).getByRole("button", { name: "Confirmar Conta técnica e acessos da equipe" })));
  expect(mock.check).toHaveBeenCalledWith({
    access: { mode: "provider", operatorCredential: undefined },
    unit: "filial-1", itemId: "access", revision: 1, confirmed: true,
  });
  expect(screen.queryByRole("button", { name: "Abrir no Alvorada" })).toBeNull();
});
