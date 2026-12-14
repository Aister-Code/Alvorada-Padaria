// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NativeChatAlerts } from "./NativeChatAlerts";
const state = vi.hoisted(() => ({
  data: undefined as unknown,
  openChat: vi.fn(),
  close: vi.fn(),
  notify: vi.fn(),
  activeScope: null as unknown,
  activeThreadId: null as string | null,
  activeTarget: null as unknown,
}));
vi.mock("convex/react", () => ({
  useQuery: (_ref: unknown, args: unknown) => {
    if (state.data instanceof Error) throw state.data;
    return args === "skip" ? undefined : state.data;
  },
}));
vi.mock("./NativeChatProvider", () => ({
  useNativeChat: () => ({
    openChat: state.openChat,
    closeChatForScope: state.close,
    notifyArrival: state.notify,
    activeScope: state.activeScope,
    activeThreadId: state.activeThreadId,
    activeTarget: state.activeTarget,
  }),
}));
vi.mock("@/pages/dashboard/_components/OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: React.ReactNode }) =>
    children,
}));
const scope = {
  audience: "operator" as const,
  credential: "a".repeat(64),
  unit: "matriz",
};
const customer = { audience: "customer" as const, credential: "c".repeat(64) };
const arrival = (seq: number) => ({
  threadId: "thread",
  target: { kind: "help" },
  name: "Ana",
  status: "pending",
  pending: true,
  lastIncomingSeq: seq,
  lastReadSeq: 0,
  unreadCount: seq,
  preview: "Preciso de ajuda",
  at: seq,
});
const context = (entries: unknown[]) => ({
  available: true,
  unreadCount: entries.length,
  arrivals: entries,
  orders: [],
});
beforeEach(() => {
  vi.clearAllMocks();
  state.activeScope = state.activeThreadId = state.activeTarget = null;
  state.data = context([arrival(1)]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("DEC-338 native visible arrival notices", () => {
  it("operator starts silently, a new sequence shows a central notice without stealing focus, and X only dismisses the notice", async () => {
    const view = render(
      <>
        <input aria-label="Trabalho atual" />
        <NativeChatAlerts scope={scope} />
      </>,
    );
    const input = screen.getByRole("textbox");
    input.focus();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(state.notify).not.toHaveBeenCalled();
    state.data = context([arrival(2)]);
    view.rerender(
      <>
        <input aria-label="Trabalho atual" />
        <NativeChatAlerts scope={scope} />
      </>,
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.queryByText("Alvorada")).toBeNull();
    expect(document.activeElement).toBe(input);
    expect(state.notify).toHaveBeenCalledOnce();
    fireEvent.click(
      screen.getByRole("button", { name: "Dispensar aviso de mensagem" }),
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      (state.data as { arrivals: Array<{ pending: boolean }> }).arrivals[0]
        .pending,
    ).toBe(true);
    state.data = context([arrival(3)]);
    view.rerender(
      <>
        <input aria-label="Trabalho atual" />
        <NativeChatAlerts scope={scope} />
      </>,
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
  it("customer returning with unread receives a silent notice and a persistent minimized counter until real reading", () => {
    const view = render(<NativeChatAlerts scope={customer} />);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Alvorada")).toBeTruthy();
    expect(screen.queryByText("Ana")).toBeNull();
    expect(state.notify).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Dispensar aviso de mensagem" }),
    );
    const counter = screen.getByRole("button", {
      name: "1 mensagem não lida. Abrir conversa",
    });
    fireEvent.click(counter);
    expect(state.openChat).toHaveBeenCalledWith(customer, {
      kind: "thread",
      threadId: "thread",
    });
    state.data = context([]);
    view.rerender(<NativeChatAlerts scope={customer} />);
    expect(screen.queryByRole("button", { name: /não lida/ })).toBeNull();
  });
  it("a help notice opens its exact thread, never an ambiguous operator help target or an automatic acknowledgement", async () => {
    state.data = context([]);
    const view = render(<NativeChatAlerts scope={scope} />);
    state.data = context([arrival(1)]);
    view.rerender(<NativeChatAlerts scope={scope} />);
    fireEvent.click(await screen.findByRole("button", { name: "Responder" }));
    expect(state.openChat).toHaveBeenCalledWith(scope, {
      kind: "thread",
      threadId: "thread",
    });
  });
  it("matching open chat suppresses the second notice while its persisted pending state remains", () => {
    state.activeScope = customer;
    state.activeThreadId = "thread";
    render(<NativeChatAlerts scope={customer} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      (state.data as { arrivals: Array<{ pending: boolean }> }).arrivals[0]
        .pending,
    ).toBe(true);
  });
  it("scope unmount, permission denial and query errors remove stale private notices without crashing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = render(
      <>
        <p>Página preservada</p>
        <NativeChatAlerts scope={customer} />
      </>,
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    state.data = { ...context([]), available: false };
    view.rerender(
      <>
        <p>Página preservada</p>
        <NativeChatAlerts scope={customer} />
      </>,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(state.close).toHaveBeenCalledWith(customer);
    state.data = new Error("revoked");
    view.rerender(
      <>
        <p>Página preservada</p>
        <NativeChatAlerts scope={scope} />
      </>,
    );
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getByText("Página preservada")).toBeTruthy();
    view.unmount();
    expect(state.close).toHaveBeenCalledWith(scope);
  });
});
