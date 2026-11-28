// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Inbox } from "./Inbox";
import { getFunctionName } from "convex/server";
const transport = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    transport.read(getFunctionName(ref), args),
}));
const row = {
  threadId: "thread",
  target: { kind: "help" },
  name: "Ana",
  status: "pending",
  version: 1,
  lastSeq: 1,
  lastIncomingSeq: 1,
  lastReadSeq: 0,
  unreadCount: 1,
  pending: true,
  updatedAt: 1,
  lastMessage: {
    text: "Preciso de ajuda",
    kind: "text",
    at: 1,
    seq: 1,
    authorKind: "customer",
  },
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.read.mockReturnValue({
    page: [row],
    isDone: true,
    continueCursor: "",
  });
});
afterEach(cleanup);
describe("DEC-338 — conversas nativas no ERP", () => {
  it("usa a unidade autorizada e abre thread nativa, sem endereço WhatsApp", async () => {
    const open = vi.fn();
    const { container } = render(
      <Inbox credential={"a".repeat(64)} unit="matriz" onOpen={open} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Ana/ }));
    expect(open).toHaveBeenCalledWith({ kind: "thread", threadId: "thread" });
    expect(transport.read).toHaveBeenCalledWith("chat/native:inbox", {
      scope: {
        audience: "operator",
        credential: "a".repeat(64),
        unit: "matriz",
      },
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(screen.getByLabelText("Resposta pendente")).toBeTruthy();
    expect(container.querySelector('a[href*="wa.me"]')).toBeNull();
  });
  it("troca de sessão elimina nomes da sessão anterior", async () => {
    const view = render(
      <Inbox credential="first" unit="matriz" onOpen={vi.fn()} />,
    );
    expect(await screen.findByText("Ana")).toBeTruthy();
    transport.read.mockReturnValue({
      page: [],
      isDone: true,
      continueCursor: "",
    });
    view.rerender(<Inbox credential="second" unit="filial" onOpen={vi.fn()} />);
    expect(screen.queryByText("Ana")).toBeNull();
    expect(
      await screen.findByText("Nenhuma conversa nesta unidade."),
    ).toBeTruthy();
  });
});
