// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { OperatorContext } from "@/auth/sessionCredential";
import type { Id } from "@/convex/_generated/dataModel";
import TodayAgendaCard, { type TodayAgendaItem } from "./TodayAgendaCard";
const feedback = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const drafts = vi.hoisted(() => new Map<string, { id: string; value: unknown }>());
vi.mock("@/lib/localDrafts", () => ({
  readLocalDraft: async (scope: unknown) => drafts.get(JSON.stringify(scope)),
  writeLocalDraft: async (scope: unknown, record: { id: string; value: unknown }) => { drafts.set(JSON.stringify(scope), structuredClone(record)); },
  removeLocalDraft: async (scope: unknown, id: string) => drafts.get(JSON.stringify(scope))?.id === id && drafts.delete(JSON.stringify(scope)),
}));
vi.mock("sonner", () => ({ toast: feedback }));
vi.mock("convex/react", () => ({
  useQuery: () => ({ page: [], isDone: true, continueCursor: "" }),
}));
vi.mock("@/pages/catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button onClick={onClose} aria-label="Fechar painel">
      Fechar
    </button>
  ),
}));
vi.mock("./OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
const managerId = "manager" as Id<"operators">,
  cookId = "cook" as Id<"operators">;
const people = [
  {
    _id: managerId,
    name: "Gerente fictício",
    operatorId: "M257",
    role: "gerente",
  },
  {
    _id: cookId,
    name: "Cozinheiro fictício",
    operatorId: "K257",
    role: "producao",
  },
];
const task: TodayAgendaItem = {
  _id: "task1" as Id<"tarefasAgenda">,
  titulo: "Conferir estoque",
  dataReferencia: "2026-10-06",
  horario: "10:00",
  prioridade: "attention",
  status: "pendente",
  responsavelId: cookId,
  responsavelNome: "Cozinheiro fictício",
  criadoPorNome: "Gerente fictício",
  criadaEm: "2026-10-06T12:00:00Z",
  atualizadaEm: "2026-10-06T12:00:00Z",
  version: 3,
};
function view(
  overrides: Partial<React.ComponentProps<typeof TodayAgendaCard>> = {},
) {
  const create = vi.fn().mockResolvedValue(undefined),
    update = vi.fn().mockResolvedValue(undefined),
    complete = vi.fn().mockResolvedValue(undefined),
    configure = vi.fn(),
    full = vi.fn();
  render(
    <OperatorContext.Provider
      value={{
        credential: "a".repeat(64),
        operator: {
          operatorId: "M257",
          name: "Gerente fictício",
          role: "gerente",
          units: ["matriz"],
        },
        ready: true,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <TodayAgendaCard
        items={[]}
        unit="matriz"
        view={{ period: "today", scope: "own" }}
        collaborators={people}
        currentOperatorId={managerId}
        currentOperatorName="Gerente fictício"
        canCreateForOthers
        onConfigure={configure}
        onViewFullAgenda={full}
        onCreateAgenda={create}
        onUpdateAgenda={update}
        onCompleteAgenda={complete}
        {...overrides}
      />
    </OperatorContext.Provider>,
  );
  return { create, update, complete, configure, full };
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  drafts.clear();
});

it("DEC-ERP-717 retoma o rascunho, mostra conflito e salva só depois de revisar a versão atual", async () => {
  vi.stubGlobal("indexedDB", {});
  view({ items: [task] });
  fireEvent.click(screen.getByRole("button", { name: /Conferir estoque/ }));
  fireEvent.click(screen.getByRole("button", { name: "Ajustar" }));
  fireEvent.change(screen.getByLabelText("Compromisso *"), { target: { value: "Conferir freezer" } });
  await screen.findByText("Salvo neste aparelho");
  cleanup();
  const { update } = view({ items: [{ ...task, version: 4 }] });
  fireEvent.click(await screen.findByRole("button", { name: "Retomar rascunho da Agenda" }));
  expect(screen.getByLabelText("Compromisso *")).toHaveProperty("value", "Conferir freezer");
  expect(screen.getByRole("button", { name: "Salvar" })).toHaveProperty("disabled", true);
  fireEvent.click(screen.getByRole("button", { name: "Revisar na versão atual" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await screen.findByText("Confirmado no servidor");
  expect(update.mock.calls[0][0]).toMatchObject({ expectedVersion: 4, titulo: "Conferir freezer" });
  expect(drafts.size).toBe(0);
});
describe("DEC-CATALOGO-257 — fluxo real da Agenda", () => {
  it("agenda vazia não mostra exemplos e carregamento é distinto", () => {
    view();
    expect(screen.getByText("Agenda livre neste período.")).toBeTruthy();
    expect(screen.queryByText("Fornecedor")).toBeNull();
    cleanup();
    view({ loading: true });
    expect(screen.getByRole("status").textContent).toBe("Carregando…");
    expect(screen.queryByText("Agenda livre neste período.")).toBeNull();
  });
  it("seleciona colaborador identificado e envia sua identidade, com sucesso só após persistência", async () => {
    const { create } = view();
    fireEvent.click(screen.getByRole("button", { name: "Criar agenda" }));
    fireEvent.change(screen.getByLabelText("Compromisso *"), {
      target: { value: "Revisar estoque" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Cozinheiro fictício/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    expect(create.mock.calls[0][0]).toMatchObject({
      titulo: "Revisar estoque",
      responsavelId: cookId,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(feedback.success).toHaveBeenCalledWith("Compromisso salvo.");
  });
  it("falha mantém os campos e a mesma chave para tentar novamente sem duplicar", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(Error("offline"))
      .mockResolvedValueOnce(undefined);
    view({ onCreateAgenda: save });
    fireEvent.click(screen.getByRole("button", { name: "Criar agenda" }));
    fireEvent.change(screen.getByLabelText("Compromisso *"), {
      target: { value: "Revisar estoque" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Não foi possível salvar o compromisso.",
      ),
    );
    expect(
      (screen.getByLabelText("Compromisso *") as HTMLTextAreaElement).value,
    ).toBe("Revisar estoque");
    expect(feedback.success).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save.mock.calls[0][0].operationId).toBe(
      save.mock.calls[1][0].operationId,
    );
  });
  it("ajuste mantém versão original e conflito preserva edição", async () => {
    const update = vi
      .fn()
      .mockRejectedValue({ data: { code: "VERSION_CONFLICT" } });
    view({ items: [task], onUpdateAgenda: update });
    fireEvent.click(screen.getByRole("button", { name: /Conferir estoque/ }));
    fireEvent.click(screen.getByRole("button", { name: "Ajustar" }));
    fireEvent.change(screen.getByLabelText("Compromisso *"), {
      target: { value: "Conferir freezer" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(update.mock.calls[0][0]).toMatchObject({
      taskId: task._id,
      expectedVersion: 3,
      titulo: "Conferir freezer",
    });
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Compromisso alterado",
      ),
    );
    expect(
      (screen.getByLabelText("Compromisso *") as HTMLTextAreaElement).value,
    ).toBe("Conferir freezer");
  });
  it("configurar ou criar não abre agenda completa; Escape devolve foco", async () => {
    const { full, configure } = view();
    fireEvent.click(screen.getByRole("button", { name: "Configurar Agenda" }));
    expect(configure).toHaveBeenCalledOnce();
    expect(full).not.toHaveBeenCalled();
    const trigger = screen.getByRole("button", { name: "Criar agenda" });
    trigger.focus();
    fireEvent.click(trigger);
    await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(trigger);
    expect(full).not.toHaveBeenCalled();
  });
  it("tarefas homônimas têm identidade própria e pendência é contada uma vez", () => {
    view({
      items: [
        task,
        { ...task, _id: "task2" as Id<"tarefasAgenda">, status: "atrasada" },
      ],
    });
    expect(
      screen.getAllByRole("button", { name: /Conferir estoque/ }),
    ).toHaveLength(2);
    expect(screen.getByText("Pendências nesta página: 2")).toBeTruthy();
  });
});
