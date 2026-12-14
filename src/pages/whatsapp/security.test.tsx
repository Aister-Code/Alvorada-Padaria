// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { OperatorContext } from "@/auth/sessionCredential";
import Page from "./page";

const transport = vi.hoisted(() => ({
  read: vi.fn(), readPage: vi.fn(), write: vi.fn(), open: vi.fn(), start: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
  useMutation:
    (ref: Parameters<typeof getFunctionName>[0]) => (args: unknown) =>
      transport.write(getFunctionName(ref), args),
  usePaginatedQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => ({
    results: args === "skip" ? [] : transport.readPage(getFunctionName(ref), args),
    status: "Exhausted",
    loadMore: vi.fn(),
  }),
}));
vi.mock("../chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ openChat: transport.open, activeScope: null }),
}));

const credential = "a".repeat(64);
const anotherCredential = "b".repeat(64);
const conversation = {
  threadId: "real-conversation",
  target: { kind: "help" },
  name: "Cliente de teste",
  status: "pending",
  version: 1,
  lastSeq: 1,
  lastIncomingSeq: 1,
  lastReadSeq: 0,
  unreadCount: 1,
  pending: true,
  updatedAt: 1,
};
const emptyInbox = { page: [], isDone: true, continueCursor: "" };
const inbox = { ...emptyInbox, page: [conversation] };
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  transport.read.mockImplementation((name: string) =>
    name === "chat/native:inbox" ? inbox : undefined,
  );
  transport.readPage.mockReturnValue([]);
  transport.write.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function page(role = "gerente", ready = true, token: string | null = credential, unit = "matriz") {
  return (
    <OperatorContext.Provider value={{
      operator: { operatorId: "real", name: "Autor validado", role, units: [unit] },
      credential: token,
      ready,
      login: vi.fn(),
      logout: vi.fn(),
    }}>
      <Page
        operator={{
          operatorId: "forged",
          name: "Identidade forjada",
          role: "superadmin",
          units: ["outra"],
        }}
        onBack={vi.fn()}
        onLogout={vi.fn()}
        onStartOrder={transport.start}
      />
    </OperatorContext.Provider>
  );
}
const inboxArgs = (token: string, unit: string) => ({
  scope: { audience: "operator", credential: token, unit },
  paginationOpts: { numItems: 20, cursor: null },
});

describe("DEC338 — Conversas usa o contexto validado e a autorização do chat nativo", () => {
  it.each(["admin", "superadmin", "producao", "delivery", "estoque", "financeiro"])(
    "%s preserva a resposta restrita do servidor e não acessa contatos legados",
    async (role) => {
      transport.read.mockImplementation((name: string) =>
        name === "chat/native:inbox" ? emptyInbox : undefined,
      );
      render(page(role));
      expect(await screen.findByText("Nenhuma conversa nesta unidade.")).toBeTruthy();
      expect(screen.queryByText("Cliente de teste")).toBeNull();
      expect(transport.read).toHaveBeenCalledWith("chat/native:inbox", inboxArgs(credential, "matriz"));
      expect(transport.read.mock.calls.some(([name]) => name.startsWith("ojc/"))).toBe(false);
      expect(transport.readPage).not.toHaveBeenCalled();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("não consulta antes da validação nem depois de sair", () => {
    const view = render(page("gerente", false));
    expect(transport.read).not.toHaveBeenCalled();
    view.rerender(page("gerente", true, null));
    expect(transport.read).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Acesso não autorizado");
  });
  it.each(["gerente", "proprietaria", "proprietario", "atendente", "caixa"])(
    "%s usa a unidade e a credencial reais",
    async (role) => {
      render(page(role));
      expect(await screen.findByRole("button", { name: /Cliente de teste/ })).toBeTruthy();
      expect(screen.queryByText("Identidade forjada")).toBeNull();
      expect(transport.read).toHaveBeenCalledWith("chat/native:inbox", inboxArgs(credential, "matriz"));
      expect(transport.read.mock.calls.some(([name]) => name.startsWith("ojc/"))).toBe(false);
    },
  );
  it("abre somente a conversa selecionada na sessão e unidade reais", async () => {
    render(page());
    fireEvent.click(await screen.findByRole("button", { name: /Cliente de teste/ }));
    expect(transport.open).toHaveBeenCalledExactlyOnceWith(
      { audience: "operator", credential, unit: "matriz" },
      { kind: "thread", threadId: conversation.threadId },
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("troca de sessão elimina conversas da unidade anterior", async () => {
    const view = render(page());
    expect(await screen.findByText("Cliente de teste")).toBeTruthy();
    transport.read.mockImplementation((name: string) => name === "chat/native:inbox" ? emptyInbox : undefined);
    view.rerender(page("gerente", true, anotherCredential, "filial-1"));
    expect(screen.queryByText("Cliente de teste")).toBeNull();
    expect(await screen.findByText("Nenhuma conversa nesta unidade.")).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith("chat/native:inbox", inboxArgs(anotherCredential, "filial-1"));
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("falha privada remove conteúdo e usa a superfície canônica", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    transport.read.mockImplementation((name: string) => {
      if (name === "chat/native:inbox") throw new ConvexError("client_forbidden");
      return undefined;
    });
    render(page());
    expect(screen.getByRole("alert").textContent).toContain("Acesso não autorizado");
    expect(screen.queryByText("Cliente de teste")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

it("DEC615 abre uma mensagem oficial e inicia a venda pela mesma caixa de Conversas", async () => {
  transport.readPage.mockImplementation((name: string) =>
    name === "ojc/whatsapp:metaInbox" ? [{
      _id: "meta-thread",
      clienteNomeSnapshot: "Cliente WhatsApp",
      clienteTelefoneSnapshot: "5569999990000",
      telefoneNormalizado: "5569999990000",
      ultimoTextoSnapshot: "Quero um misto",
      naoLidas: 1,
    }] : [{
      _id: "meta-message",
      conversaId: "meta-thread",
      direcao: "entrada",
      tipo: "texto",
      texto: "Quero um misto",
      timestamp: "2026-11-16T16:00:00.000Z",
    }],
  );
  render(page("atendente"));
  fireEvent.click(await screen.findByRole("button", { name: /Cliente WhatsApp/ }));
  expect(transport.readPage).toHaveBeenCalledWith("ojc/whatsapp:metaMessages", {
    credential, unit: "matriz", conversaId: "meta-thread",
  });
  expect(transport.write).toHaveBeenCalledWith("ojc/whatsapp:marcarConversaLida", {
    credential, unit: "matriz", conversaId: "meta-thread",
  });
  fireEvent.click(screen.getByRole("button", { name: "Nova venda" }));
  expect(transport.start).toHaveBeenCalledOnce();
});
