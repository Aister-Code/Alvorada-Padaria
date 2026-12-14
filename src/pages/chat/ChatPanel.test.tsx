// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import { ChatPanel } from "./ChatPanel";
const state = vi.hoisted(() => ({
  read: vi.fn(),
  send: vi.fn(),
  prepare: vi.fn(),
  upload: vi.fn(),
  cancel: vi.fn(),
  markRead: vi.fn(),
  status: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : state.read(getFunctionName(ref), args),
  useMutation: (ref: Parameters<typeof getFunctionName>[0]) =>
    ({
      "chat/native:send": state.send,
      "chat/native:markRead": state.markRead,
      "chat/native:setStatus": state.status,
      "chat/nativeMedia:prepareUpload": state.prepare,
      "chat/nativeMedia:completeUpload": state.upload,
      "chat/nativeMedia:cancelUpload": state.cancel,
    })[getFunctionName(ref)],
}));
vi.mock("../catalog/page", () => ({
  CatalogReadingSurface: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar painel" onClick={onClose}>
      ×
    </button>
  ),
}));
vi.mock("./ChatMedia", () => ({
  ChatMedia: ({
    file,
    attachment,
  }: {
    file?: File;
    attachment?: { fileName: string };
  }) => <div>{file?.name ?? attachment?.fileName}</div>,
}));
vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  uploadChatMedia: state.upload,
}));
const scope = { audience: "customer" as const, credential: "c".repeat(64) };
const virtual = {
  threadId: null,
  target: { kind: "help" },
  name: "Atendimento Alvorada",
  status: null,
  version: 0,
  lastSeq: 0,
  lastIncomingSeq: 0,
  lastReadSeq: 0,
  unreadCount: 0,
  pending: false,
  updatedAt: 0,
};
beforeEach(() => {
  vi.clearAllMocks();
  state.read.mockImplementation((name: string) =>
    name === "chat/native:conversation"
      ? virtual
      : { page: [], isDone: true, continueCursor: "" },
  );
  state.send.mockResolvedValue({
    threadId: "thread",
    messageId: "message",
    seq: 1,
    version: 1,
  });
  state.prepare.mockResolvedValue({
    attachmentId: "attachment",
    path: "/chat/media",
    expiresAt: Date.now() + 600000,
  });
  state.upload.mockResolvedValue({ attachmentId: "attachment" });
  state.cancel.mockResolvedValue(null);
  state.markRead.mockResolvedValue(null);
  state.status.mockResolvedValue({ version: 1, status: "active" });
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  });
});
afterEach(cleanup);
function panel() {
  return render(
    <ChatPanel scope={scope} target={{ kind: "help" }} onClose={vi.fn()} />,
  );
}
describe("DEC-338 — envio nativo, sem simulação", () => {
  it("abrir não envia e sucesso só limpa o texto depois da confirmação do servidor", async () => {
    let acknowledge!: (value: unknown) => void;
    state.send.mockReturnValue(
      new Promise((resolve) => {
        acknowledge = resolve;
      }),
    );
    const view = panel();
    expect(state.send).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
      target: { value: "Quero confirmar meu pedido" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(state.send).toHaveBeenCalledWith({
      scope,
      target: { kind: "help" },
      text: "Quero confirmar meu pedido",
      operationId: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
    expect(
      (screen.getByRole("textbox", { name: "Mensagem" }) as HTMLTextAreaElement)
        .value,
    ).toBe("Quero confirmar meu pedido");
    expect(
      screen
        .getByRole("button", { name: "Enviando..." })
        .hasAttribute("disabled"),
    ).toBe(true);
    await act(async () => {
      acknowledge({
        threadId: "thread",
        messageId: "message",
        seq: 1,
        version: 1,
      });
    });
    expect(
      (screen.getByRole("textbox", { name: "Mensagem" }) as HTMLTextAreaElement)
        .value,
    ).toBe("");
    expect(view.container.querySelector('a[href*="wa.me"]')).toBeNull();
  });
  it("falha mantém rascunho e retry usa a mesma chave, sem duplicar mensagem", async () => {
    state.send.mockRejectedValueOnce(new Error("Falha na conexão"));
    panel();
    fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
      target: { value: "Preciso de ajuda" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(
      (screen.getByRole("textbox", { name: "Mensagem" }) as HTMLTextAreaElement)
        .value,
    ).toBe("Preciso de ajuda");
    const operationId = state.send.mock.calls[0][0].operationId;
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(state.send).toHaveBeenCalledTimes(2));
    expect(state.send.mock.calls[1][0].operationId).toBe(operationId);
  });
  it("escolher arquivo não faz upload nem envio; falha no envio reaproveita upload confirmado", async () => {
    state.send.mockRejectedValueOnce(new Error("Falha na conexão"));
    panel();
    fireEvent.change(
      screen.getByLabelText("Escolher arquivo para a conversa"),
      {
        target: {
          files: [
            new File(["%PDF-1.7"], "pedido.pdf", { type: "application/pdf" }),
          ],
        },
      },
    );
    expect(await screen.findByText("pedido.pdf")).toBeTruthy();
    expect(state.prepare).not.toHaveBeenCalled();
    expect(state.upload).not.toHaveBeenCalled();
    expect(state.send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(state.upload).toHaveBeenCalledOnce();
    expect(state.send.mock.calls[0][0].attachmentId).toBe("attachment");
    const operationId = state.send.mock.calls[0][0].operationId;
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(state.send).toHaveBeenCalledTimes(2));
    expect(state.prepare).toHaveBeenCalledOnce();
    expect(state.upload).toHaveBeenCalledOnce();
    expect(state.send.mock.calls[1][0].operationId).toBe(operationId);
    expect(state.send.mock.calls[1][0].attachmentId).toBe("attachment");
  });
  it("tab oculta não marca mensagens lidas; retornar visível marca o seq observado", async () => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
    state.read.mockImplementation((name: string) =>
      name === "chat/native:conversation"
        ? { ...virtual, threadId: "thread", status: "pending", lastSeq: 2 }
        : {
            page: [
              {
                messageId: "message",
                threadId: "thread",
                seq: 2,
                authorKind: "operator",
                authorName: "Atendente",
                text: "Como posso ajudar?",
                attachment: null,
                createdAt: 1000,
              },
            ],
            isDone: true,
            continueCursor: "",
          },
    );
    panel();
    expect(state.markRead).not.toHaveBeenCalled();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    fireEvent(document, new Event("visibilitychange"));
    await waitFor(() =>
      expect(state.markRead).toHaveBeenCalledWith({
        scope,
        threadId: "thread",
        throughSeq: 2,
      }),
    );
    expect(state.status).not.toHaveBeenCalled();
  });
  it("cliente não recebe controles administrativos de assumir/atendido", () => {
    state.read.mockImplementation((name: string) =>
      name === "chat/native:conversation"
        ? { ...virtual, threadId: "thread", status: "pending" }
        : { page: [], isDone: true, continueCursor: "" },
    );
    panel();
    expect(screen.queryByRole("button", { name: "Assumir" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Atendido" })).toBeNull();
    expect(state.status).not.toHaveBeenCalled();
  });
  it("o cliente vê Alvorada como destinatário e o colaborador vê o nome do cliente", () => {
    state.read.mockImplementation((name: string) =>
      name === "chat/native:conversation"
        ? {
            ...virtual,
            name: "Ana Silva",
            threadId: "thread",
            status: "pending",
          }
        : { page: [], isDone: true, continueCursor: "" },
    );
    const view = panel();
    expect(screen.getByText("Alvorada")).toBeTruthy();
    expect(screen.queryByText("Ana Silva")).toBeNull();
    view.rerender(
      <ChatPanel
        scope={{
          audience: "operator",
          credential: "d".repeat(64),
          unit: "matriz",
        }}
        target={{ kind: "help" }}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Ana Silva")).toBeTruthy();
    expect(screen.queryByText("Alvorada")).toBeNull();
  });
  it("consultar histórico não marca uma mensagem nova lida até voltar ao final", async () => {
    let seq = 1;
    state.read.mockImplementation((name: string) =>
      name === "chat/native:conversation"
        ? { ...virtual, threadId: "thread", status: "pending", lastSeq: seq }
        : {
            page: [
              {
                messageId: `message-${seq}`,
                threadId: "thread",
                seq,
                authorKind: "operator",
                authorName: "Atendente",
                text: `Resposta ${seq}`,
                attachment: null,
                createdAt: 1000,
              },
            ],
            isDone: true,
            continueCursor: "",
          },
    );
    const view = panel();
    await waitFor(() => expect(state.markRead).toHaveBeenCalledTimes(1));
    const log = screen.getByRole("log");
    Object.defineProperties(log, {
      scrollHeight: { configurable: true, value: 1000 },
      clientHeight: { configurable: true, value: 400 },
      scrollTop: { configurable: true, writable: true, value: 0 },
    });
    fireEvent.scroll(log);
    seq = 2;
    view.rerender(
      <ChatPanel scope={scope} target={{ kind: "help" }} onClose={vi.fn()} />,
    );
    expect(screen.getByText("Resposta 2")).toBeTruthy();
    expect(state.markRead).toHaveBeenCalledTimes(1);
    log.scrollTop = 600;
    fireEvent.scroll(log);
    await waitFor(() => expect(state.markRead).toHaveBeenCalledTimes(2));
    expect(state.markRead.mock.calls[1][0].throughSeq).toBe(2);
  });
  it("sair durante a reserva cancela o anexo sem enviar o arquivo nem a mensagem", async () => {
    let reserved!: (value: unknown) => void;
    state.prepare.mockReturnValue(
      new Promise((resolve) => {
        reserved = resolve;
      }),
    );
    const view = panel();
    fireEvent.change(
      screen.getByLabelText("Escolher arquivo para a conversa"),
      {
        target: {
          files: [
            new File(["%PDF-1.7"], "pedido.pdf", { type: "application/pdf" }),
          ],
        },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(state.prepare).toHaveBeenCalledOnce());
    view.unmount();
    await act(async () => {
      reserved({
        attachmentId: "attachment",
        path: "/chat/media",
        expiresAt: Date.now() + 600000,
      });
    });
    expect(state.cancel).toHaveBeenCalledWith({
      scope,
      attachmentId: "attachment",
    });
    expect(state.upload).not.toHaveBeenCalled();
    expect(state.send).not.toHaveBeenCalled();
  });
  it("uma falha de leitura durante o envio mantém a saída da conversa disponível", async () => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const close = vi.fn();
      state.send.mockReturnValue(new Promise(() => {}));
      const view = render(
        <ChatPanel scope={scope} target={{ kind: "help" }} onClose={close} />,
      );
      fireEvent.change(screen.getByRole("textbox", { name: "Mensagem" }), {
        target: { value: "Olá" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      state.read.mockImplementation(() => {
        throw new Error("chat_unavailable");
      });
      view.rerender(
        <ChatPanel scope={scope} target={{ kind: "help" }} onClose={close} />,
      );
      expect(await screen.findByRole("alert")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
      expect(close).toHaveBeenCalledOnce();
    } finally {
      diagnostic.mockRestore();
    }
  });
});
