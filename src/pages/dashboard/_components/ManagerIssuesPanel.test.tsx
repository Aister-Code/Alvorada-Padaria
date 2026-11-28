// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { AttentionIssue } from "@/convex/catalog/managerIssues";
import { ManagerIssuesPanel } from "./ManagerIssuesPanel";
const state = vi.hoisted(() => ({ query: vi.fn(), mutation: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: state.query,
  useMutation:
    (ref: Parameters<typeof getFunctionName>[0]) => (args: unknown) =>
      state.mutation(getFunctionName(ref), args),
}));
vi.mock("./OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    footer,
    onClose,
    busy,
  }: {
    open: boolean;
    title: string;
    children: React.ReactNode;
    footer: React.ReactNode;
    onClose: () => void;
    busy: boolean;
  }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        <button disabled={busy} onClick={onClose}>
          Fechar detalhe
        </button>
        {children}
        {footer}
      </div>
    ) : null,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
const manual = {
  key: "manual:1",
  groupKey: "manual:1",
  source: "manual",
  area: "financeiro",
  title: "Recibo",
  note: "Conferir recibo",
  type: "manual",
  priority: "decision",
  date: "2026-10-08",
  collaboratorId: "010",
  collaborator: "Gerente Teste",
  status: "open",
  version: 1,
  reason: "",
  updatedAt: "",
  updatedByName: "",
} as AttentionIssue;
const pin = {
  ...manual,
  key: "pin:1",
  groupKey: "pin:1",
  source: "pin",
  area: "acessos",
  title: "Colaborador Teste",
  note: "Solicitação de redefinição de PIN.",
  type: "pin",
  resetId: "reset",
} as AttentionIssue;
const auto = {
  ...manual,
  key: "catalog:1",
  groupKey: "product",
  source: "catalog",
  area: "catalogo",
  title: "Leite",
  note: "Conferir o volume da embalagem.",
  type: "volumes",
  productId: "product",
} as AttentionIssue;
let rows = [manual, pin, auto];
const lastList = () =>
  state.query.mock.calls
    .filter(([ref]) => getFunctionName(ref) === "catalog/managerIssues:list")
    .at(-1)![1];
const view = () =>
  render(
    <ManagerIssuesPanel
      open
      credential="test"
      unit="matriz"
      units={["matriz"]}
      onUnitChange={vi.fn()}
      onBusyChange={vi.fn()}
    />,
  );
beforeEach(() => {
  vi.clearAllMocks();
  rows = [manual, pin, auto];
  state.mutation.mockResolvedValue({ success: true });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  state.query.mockImplementation((ref, args) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(ref);
    if (name === "catalog/managerIssues:list")
      return {
        page: rows.map((i) => ({
          key: i.groupKey,
          title: i.title,
          area: i.area,
          issues: [i],
        })),
        total: 3,
        counts: { open: 3, analysis: 0, history: 0 },
        areaCounts: { catalogo: 1, financeiro: 5, acessos: 1 },
        collaborators: [{ id: "010", name: "Gerente Teste" }],
        types: ["manual", "pin", "volumes"],
        isDone: false,
        continueCursor: "attention:20",
      };
    if (name === "catalog/managerIssues:events") return [];
    return [];
  });
});
afterEach(cleanup);
describe("DEC-CATALOGO-307: operação móvel por área", () => {
  it("usa setores reais, Em análise e filtros recolhidos sem mutações na leitura", () => {
    view();
    expect(
      screen.getByRole("heading", { name: /Financeiro e caixa/ }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /Em análise/ })).toBeTruthy();
    expect(screen.queryByText(/tratamento/)).toBeNull();
    expect(screen.queryByLabelText("Data inicial")).toBeNull();
    expect(state.mutation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Filtros/ }));
    expect(screen.getByLabelText("Data inicial")).toBeTruthy();
  });
  it("reinicia paginação nos filtros e impede período invertido", () => {
    view();
    fireEvent.click(
      screen.getByRole("button", { name: "Ver todas de Financeiro e caixa" }),
    );
    expect(lastList().filters.area).toBe("financeiro");
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(lastList().paginationOpts.cursor).toBe("attention:20");
    fireEvent.change(screen.getByLabelText("Buscar pendência"), {
      target: { value: "Leite" },
    });
    expect(lastList()).toMatchObject({
      filters: { search: "Leite" },
      paginationOpts: { cursor: null },
    });
    fireEvent.click(screen.getByRole("button", { name: /Em análise/ }));
    expect(lastList().filters.state).toBe("analysis");
    fireEvent.click(screen.getByRole("button", { name: /Filtros/ }));
    fireEvent.change(screen.getByLabelText("Data inicial"), {
      target: { value: "2026-10-09" },
    });
    fireEvent.change(screen.getByLabelText("Data final"), {
      target: { value: "2026-10-08" },
    });
    expect(lastList()).toBe("skip");
    expect(screen.getByRole("alert").textContent).toContain("data final");
  });
  it("cancelar e apagar manual exigem motivo e usam arquivo auditável", async () => {
    view();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Recibo: Conferir recibo" }),
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Cancelar solicitação",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("Motivo ou solução"), {
      target: { value: "Duplicado" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apagar da lista" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(state.mutation).toHaveBeenCalledWith(
      "catalog/managerIssues:change",
      expect.objectContaining({
        key: "manual:1",
        expectedVersion: 1,
        status: "archived",
        reason: "Duplicado",
        credential: "test",
        unit: "matriz",
      }),
    );
  });
  it("descarta rascunho manual ao cancelar edição e mantém problema automático na origem", () => {
    view();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Recibo: Conferir recibo" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar apontamento" }));
    fireEvent.change(screen.getByLabelText("Título"), {
      target: { value: "Rascunho" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar edição" }));
    fireEvent.click(screen.getByRole("button", { name: "Editar apontamento" }));
    expect((screen.getByLabelText("Título") as HTMLInputElement).value).toBe(
      "Recibo",
    );
    expect(state.mutation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Fechar detalhe" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Abrir Leite: Conferir o volume da embalagem.",
      }),
    );
    expect(
      screen.queryByRole("button", { name: "Apagar da lista" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Cancelar solicitação" }),
    ).toBeNull();
  });
  it("aprova PIN pela mutação existente e trata concorrência sem falso sucesso", async () => {
    state.mutation.mockResolvedValue({ success: false });
    view();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Abrir Colaborador Teste: Solicitação de redefinição de PIN.",
      }),
    );
    expect(
      screen.queryByRole("button", { name: "Resolver pendência" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "já foi encerrada",
      ),
    );
    expect(state.mutation).toHaveBeenCalledWith("auth/pinReset:approveReset", {
      credential: "test",
      unit: "matriz",
      resetId: "reset",
    });
  });
  it("registra apontamento nas áreas autorizadas sem inserir exemplos automaticamente", async () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Nova pendência" }));
    fireEvent.change(screen.getByLabelText("Título"), {
      target: { value: "Conferir recebimento" },
    });
    fireEvent.change(screen.getByLabelText("Problema"), {
      target: { value: "Quantidade divergente" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pendência" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(state.mutation).toHaveBeenCalledWith(
      "catalog/managerIssues:create",
      {
        credential: "test",
        unit: "matriz",
        title: "Conferir recebimento",
        note: "Quantidade divergente",
        area: "catalogo",
        priority: "decision",
      },
    );
  });
});
