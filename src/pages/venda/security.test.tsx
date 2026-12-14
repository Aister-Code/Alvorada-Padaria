// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import type { ClientSummary } from "../clientes/clientRequests";
import VendaPage from "./page";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
  useMutation: () => transport.write,
}));
vi.mock("sonner", () => ({
  toast: { success: transport.success, error: transport.error },
}));
vi.mock("../catalog/page", async (original) => ({
  ...(await original<typeof import("../catalog/page")>()),
  CatalogReadingSurface: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("../catalog/_components/OperationalProductPicker", () => ({
  OperationalProductPicker: () => <div />,
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write, query: vi.fn() }),
  clientRequestId: () => "c".repeat(64),
  clientErrorMessage: () => "Erro ao conectar. Tente novamente.",
}));
vi.mock("./_components/NovoPedidoModal.tsx", () => ({
  default: ({
    unit,
    onConfirm,
  }: {
    unit: string;
    onConfirm: (
      canal: string,
      modalidade: string,
      observacoes: undefined,
      client: ClientSummary,
    ) => Promise<void>;
  }) => (
    <button
      onClick={() =>
        void onConfirm("balcao", "retirada", undefined, {
          _id: "general",
        } as ClientSummary)
      }
    >
      Confirmar rascunho {unit}
    </button>
  ),
}));
beforeEach(() => {
  vi.clearAllMocks();
  transport.read.mockImplementation(() => undefined);
});
afterEach(cleanup);
function page(
  role = "gerente",
  ready = true,
  credential: string | null = "a".repeat(64),
  unit = "filial-1",
) {
  const operator = {
    operatorId: "real",
    name: "Autor da sessão",
    role,
    units: [unit],
  };
  return (
    <OperatorContext.Provider
      value={{ operator, ready, credential, login: vi.fn(), logout: vi.fn() }}
    >
      <VendaPage
        operator={{
          ...operator,
          operatorId: "forged",
          role: "superadmin",
          units: ["outra"],
        }}
        onBack={vi.fn()}
      />
    </OperatorContext.Provider>
  );
}
describe("DEC-283 — PDV usa contexto validado", () => {
  it.each(["delivery", "producao", "estoque", "financeiro", "superadmin"])(
    "perfil %s não entra no PDV",
    (role) => {
      render(page(role));
      expect(transport.read).not.toHaveBeenCalled();
      expect(screen.queryByRole("button", { name: "Novo pedido" })).toBeNull();
    },
  );
  it("aguarda validação e bloqueia após logout", () => {
    const view = render(page("gerente", false));
    expect(transport.read).not.toHaveBeenCalled();
    view.rerender(page("gerente", true, null));
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("abertura usa unidade/sessão reais e dispensa resolver ator publicamente", async () => {
    transport.write.mockResolvedValue({
      pedidoId: "isolated",
      numero: "000777",
    });
    render(page());
    fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo pedido" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar rascunho filial-1" }),
    );
    await act(async () => {});
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      credential: "a".repeat(64),
      unit: "filial-1",
    });
    expect(transport.write.mock.calls[0][1]).not.toHaveProperty("operadorId");
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.includes("resolveOperatorConvexId"),
      ),
    ).toBe(false);
  });
  it("trocar sessão/unidade elimina o rascunho local anterior", async () => {
    transport.write.mockResolvedValue({
      pedidoId: "isolated",
      numero: "000777",
    });
    const view = render(page());
    fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo pedido" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar rascunho filial-1" }),
    );
    await act(async () => {});
    transport.read.mockClear();
    view.rerender(page("gerente", true, "b".repeat(64), "matriz"));
    fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
    expect(screen.getByRole("button", { name: "Novo pedido" })).toBeTruthy();
    expect(
      transport.read.mock.calls.some(([name]) => name === "venda/cart:detail"),
    ).toBe(false);
  });
  it("abertura antiga não exibe sucesso depois de mudar a sessão", async () => {
    let resolve!: (value: { pedidoId: string; numero: string }) => void;
    transport.write.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const view = render(page());
    fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo pedido" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar rascunho filial-1" }),
    );
    view.rerender(page("gerente", true, "b".repeat(64)));
    await act(async () => resolve({ pedidoId: "old", numero: "000777" }));
    expect(transport.success).not.toHaveBeenCalled();
    expect(transport.error).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
    expect(screen.getByRole("button", { name: "Novo pedido" })).toBeTruthy();
  });
});
