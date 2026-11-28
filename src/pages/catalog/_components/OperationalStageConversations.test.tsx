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
import { OperationalStageConversations } from "./OperationalStageConversations";
vi.mock("@/pages/dashboard/_components/OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: React.ReactNode }) =>
    children,
}));
const state = vi.hoisted(() => ({
  available: true,
  queries: vi.fn(),
  pages: vi.fn(),
  writes: vi.fn(),
  openChat: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: unknown, args: unknown) => state.queries(ref, args),
  useMutation: () => state.writes,
  usePaginatedQuery: (ref: unknown, args: unknown) => args === "skip"
    ? { results: [], status: "Exhausted" }
    : state.pages(ref, args),
}));
vi.mock("@/pages/chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ openChat: state.openChat }),
}));
const props = {
  credential: "a".repeat(64),
  unit: "matriz",
  label: "Recebidos",
  selection: { kind: "catalog" as const, view: "received" as const },
};
it("DEC523 distingue conversa da lupa com o mesmo balão e alvo de toque", () => {
  const ui = render(<OperationalStageConversations {...props} />);
  const button = screen.getByRole("button", { name: "Conversas de Recebidos" });
  expect(button.className).toContain("w-11");
  expect(
    ui.container
      .querySelector("[data-operational-conversation-icon]")
      ?.getAttribute("class"),
  ).toContain("--operational-conversation-color");
});
const contact = (name: string, id: string, recipientKey = "context-ana") => {
  const order = { kind: "catalog" as const, requestId: id as never };
  return {
    name,
    recipientKey,
    target: { kind: "order", order },
    order,
    threadId: null,
    protocol: `#${id}`,
    submittedAt: 1000,
    status: null,
  };
};
beforeEach(() => {
  vi.clearAllMocks();
  state.available = true;
  state.pages.mockReturnValue({ results: [], status: "Exhausted" });
  state.writes.mockResolvedValue(undefined);
  state.queries.mockImplementation(
    (ref: Parameters<typeof getFunctionName>[0]) => {
      const name = getFunctionName(ref);
      if (name.endsWith(":available")) return state.available;
      if (name === "ojc/whatsapp:metaUnread") return 3;
      if (name === "operations/stageConversations:page")
        return {
          page: [contact("Ana", "338001")],
          isDone: true,
          continueCursor: "",
        };
      if (name === "chat/native:conversation")
        return {
          name: "Ana",
          threadId: null,
          status: null,
          version: 0,
          pending: false,
        };
      throw new Error(`Consulta inesperada ${name}`);
    },
  );
});
afterEach(cleanup);
describe("DEC616 painel de conversas do Delivery", () => {
  it("mostra as duas abas, conta mensagens e abre com a fila de pedidos vazia", async () => {
    const configure = vi.fn();
    state.pages.mockImplementation((ref: Parameters<typeof getFunctionName>[0]) => ({
      status: "Exhausted",
      results: getFunctionName(ref) === "ojc/whatsapp:metaInbox" ? [{
        _id: "meta-test", clienteNomeSnapshot: "Marina Lima",
        telefoneNormalizado: "5569999990000", ultimoTextoSnapshot: "Quero trocar o misto", naoLidas: 3,
      }] : [{
        _id: "message-test", timestamp: "2026-11-16T16:00:00Z", direcao: "entrada",
        tipo: "texto", texto: "Quero trocar o misto",
      }],
    }));
    render(<OperationalStageConversations {...props} disabled whatsapp={{ onConfigure: configure }} />);
    const trigger = screen.getByRole("button", { name: "Conversas de Recebidos" });
    expect(trigger.hasAttribute("disabled")).toBe(false);
    expect(trigger.querySelector("[data-whatsapp-unread]")?.textContent).toBe("3");
    expect(state.pages).not.toHaveBeenCalled();
    fireEvent.click(trigger);
    expect(screen.getByRole("tab", { name: /WhatsApp/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "Pedidos da etapa" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Marina Lima/ }));
    expect(screen.getByText("Quero trocar o misto")).toBeTruthy();
    expect(state.writes).toHaveBeenCalledWith({ credential: props.credential, unit: props.unit, conversaId: "meta-test" });
    fireEvent.click(screen.getByRole("button", { name: "Voltar às conversas do WhatsApp" }));
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Pedidos da etapa" }), { button: 0, ctrlKey: false });
    expect(await screen.findByRole("button", { name: "Ana" })).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole("tab", { name: /WhatsApp/ }), { button: 0, ctrlKey: false });
    fireEvent.click(screen.getByRole("button", { name: "Configurar WhatsApp" }));
    expect(configure).toHaveBeenCalledOnce();
    expect(screen.queryByRole("tab", { name: "Pedidos da etapa" })).toBeNull();
  });

  it("permite abrir o WhatsApp quando o diretório da etapa está indisponível, sem apresentar Gestão ao atendente", () => {
    state.available = false;
    render(<OperationalStageConversations {...props} whatsapp={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Conversas de Recebidos" }));
    expect(screen.getByText("Nenhuma conversa do WhatsApp nesta unidade.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Configurar WhatsApp" })).toBeNull();
  });
});
it("DEC535 contador verde abre a conversa da fila sem mutação e sem ponto duplicado", () => {
  render(
    <OperationalStageConversations {...props} counter={{ count: 2 }} pending />,
  );
  const button = screen.getByRole("button", { name: "Conversas de Recebidos" });
  expect(button.textContent).toBe("2");
  expect(button.className).toContain("#166b42");
  expect(document.querySelector("[data-stage-contact-pending]")).toBeNull();
  fireEvent.click(button);
  expect(
    screen.getByRole("heading", { name: "Conversas · Recebidos" }),
  ).toBeTruthy();
  expect(state.writes).not.toHaveBeenCalled();
});
it("DEC535 não apresenta zero enquanto o contador não foi carregado", () => {
  render(
    <OperationalStageConversations {...props} counter={{ count: undefined }} />,
  );
  const button = screen.getByRole("button", { name: "Conversas de Recebidos" });
  expect(button.textContent).toBe("—");
  expect(button.hasAttribute("disabled")).toBe(true);
});
describe("DEC-338 conversas nativas por contexto e etapa", () => {
  it("esconde o atalho sem autorização e pode desativar uma etapa vazia", () => {
    state.available = false;
    const view = render(<OperationalStageConversations {...props} />);
    expect(screen.queryByRole("button")).toBeNull();
    state.available = true;
    view.rerender(<OperationalStageConversations {...props} disabled />);
    expect(
      (
        screen.getByRole("button", {
          name: "Conversas de Recebidos",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
  it("lista nomes sem busca ou itens e abre a conversa dentro do ERP, sem WhatsApp ou writes", async () => {
    render(<OperationalStageConversations {...props} pending />);
    expect(
      document.querySelector("[data-stage-contact-pending]"),
    ).not.toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Conversas de Recebidos" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Ana" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Conversar com Ana — #338001" }),
    );
    expect(state.openChat).toHaveBeenCalledWith(
      { audience: "operator", credential: props.credential, unit: props.unit },
      { kind: "order", order: contact("Ana", "338001").order },
    );
    expect(state.writes).not.toHaveBeenCalled();
    expect(document.body.innerHTML).not.toContain("wa.me");
  });
  it("agrupa somente o mesmo contexto entre páginas, sem duplicar pedidos", async () => {
    state.queries.mockImplementation(
      (
        ref: Parameters<typeof getFunctionName>[0],
        args: { paginationOpts?: { cursor: string | null } },
      ) => {
        const name = getFunctionName(ref);
        if (name.endsWith(":available")) return true;
        if (name === "chat/native:conversation")
          return { name: "Ana", threadId: null, status: null, pending: false };
        return args.paginationOpts?.cursor
          ? {
              page: [contact("Ana", "338001"), contact("Ana", "338002")],
              isDone: true,
              continueCursor: "",
            }
          : {
              page: [contact("Ana", "338001")],
              isDone: false,
              continueCursor: "more",
            };
      },
    );
    render(<OperationalStageConversations {...props} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Conversas de Recebidos" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Ver mais clientes" }),
    );
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: "Ana" })).toHaveLength(1),
    );
    fireEvent.click(screen.getByRole("button", { name: "Ana" }));
    expect(screen.getByText("#338001", { exact: false })).toBeTruthy();
    expect(screen.getByText("#338002", { exact: false })).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: /^Conversar com/ }),
    ).toHaveLength(2);
  });
  it("não junta contextos independentes que autodeclararam o mesmo telefone e nome", async () => {
    state.queries.mockImplementation(
      (ref: Parameters<typeof getFunctionName>[0]) => {
        if (getFunctionName(ref).endsWith(":available")) return true;
        if (getFunctionName(ref) === "chat/native:conversation")
          return { name: "Ana", status: null, pending: false };
        return {
          page: [
            { ...contact("Ana", "338001", "context-a"), phone: "69999990000" },
            { ...contact("Ana", "338002", "context-b"), phone: "69999990000" },
          ],
          isDone: true,
          continueCursor: "",
        };
      },
    );
    render(<OperationalStageConversations {...props} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Conversas de Recebidos" }),
    );
    const people = await screen.findAllByRole("button", { name: "Ana" });
    expect(people).toHaveLength(2);
    fireEvent.click(people[0]);
    expect(screen.getByText("#338001", { exact: false })).toBeTruthy();
    expect(screen.queryByText("#338002", { exact: false })).toBeNull();
    expect(screen.queryByText("69999990000")).toBeNull();
  });
  it("fechar reabre com página inicial e trocar seleção não conserva dados privados de outra etapa", async () => {
    const view = render(<OperationalStageConversations {...props} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Conversas de Recebidos" }),
    );
    await screen.findByRole("button", { name: "Ana" });
    fireEvent.click(screen.getByRole("button", { name: "Fechar conversas" }));
    await waitFor(() => expect(screen.queryByText("Ana")).toBeNull());
    view.rerender(
      <OperationalStageConversations
        {...props}
        label="Aceitos"
        selection={{ kind: "catalog", view: "accepted" }}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Conversas de Aceitos" }),
    );
    await screen.findByRole("button", { name: "Ana" });
    expect(
      state.queries.mock.calls.some(
        ([ref, args]) =>
          getFunctionName(ref) === "operations/stageConversations:page" &&
          args.selection.view === "accepted" &&
          args.paginationOpts.cursor === null,
      ),
    ).toBe(true);
  });
});
