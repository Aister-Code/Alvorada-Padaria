// @vitest-environment jsdom
import { StrictMode, type ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import { NativeChatProvider, useNativeChat } from "./NativeChatProvider";
const state = vi.hoisted(() => ({
  conversation: { threadId: "thread" } as unknown,
  read: vi.fn(),
  mounts: vi.fn(),
  cleanup: vi.fn(),
  feedback: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    state.read(getFunctionName(ref), args);
    if (state.conversation instanceof Error) throw state.conversation;
    return state.conversation;
  },
}));
vi.mock("./useChatAlerts", () => ({
  createNativeChatFeedback: () => state.feedback(),
}));
vi.mock("./ChatPanel", async () => {
  const React = await import("react");
  return {
    ChatPanel: ({
      scope,
      target,
      onClose,
    }: {
      scope: { credential: string };
      target: { kind: string };
      onClose: () => void;
    }) => {
      React.useEffect(() => {
        state.mounts(scope.credential, target.kind);
        return () => state.cleanup();
      }, [scope.credential, target.kind]);
      return (
        <section aria-label="Chat conectado">
          <p>{scope.credential}</p>
          <button onClick={onClose}>Fechar chat</button>
        </section>
      );
    },
  };
});
const credential = "a".repeat(64);
function Controls() {
  const chat = useNativeChat();
  return (
    <>
      <p>Aplicação preservada</p>
      <button
        onClick={() =>
          chat.openChat(
            { audience: "operator", credential, unit: "matriz" },
            { kind: "help" },
          )
        }
      >
        Abrir operador
      </button>
      <button
        onClick={() =>
          chat.openChat(
            { audience: "customer", credential: "c".repeat(64) },
            { kind: "help" },
          )
        }
      >
        Abrir cliente
      </button>
      <button
        onClick={() =>
          chat.openChat(
            { audience: "customer", credential: "d".repeat(64) },
            { kind: "help" },
          )
        }
      >
        Trocar cliente
      </button>
      <button
        onClick={() =>
          chat.closeChatForScope({
            audience: "customer",
            credential: "c".repeat(64),
          })
        }
      >
        Revogar cliente
      </button>
    </>
  );
}
function view(
  children: ReactNode = <Controls />,
  currentCredential: string | null = credential,
  units = ["matriz"],
) {
  return (
    <OperatorContext.Provider
      value={{
        credential: currentCredential,
        ready: true,
        operator: currentCredential
          ? { operatorId: "fixture", name: "Ruth", role: "gerente", units }
          : null,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <NativeChatProvider>{children}</NativeChatProvider>
    </OperatorContext.Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  state.conversation = { threadId: "thread" };
  state.feedback.mockImplementation(() => ({
    activate: vi.fn(),
    notify: vi.fn(),
    dispose: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("DEC-338 native provider identity and lifecycle", () => {
  it("opens only after an explicit request and uses a read without external links", async () => {
    render(view());
    expect(state.read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Abrir operador" }));
    expect(screen.getByRole("region", { name: "Chat conectado" })).toBeTruthy();
    expect(state.read).toHaveBeenCalledWith("chat/native:conversation", {
      scope: { audience: "operator", credential, unit: "matriz" },
      target: { kind: "help" },
    });
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar chat" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Chat conectado" }),
      ).toBeNull(),
    );
    expect(state.cleanup).toHaveBeenCalledOnce();
  });
  it("credential/logout/unit changes unmount private drafts and leave the application usable", () => {
    const instance = render(view());
    fireEvent.click(screen.getByRole("button", { name: "Abrir operador" }));
    instance.rerender(view(<Controls />, credential, ["filial"]));
    expect(screen.queryByRole("region", { name: "Chat conectado" })).toBeNull();
    expect(screen.getByText("Aplicação preservada")).toBeTruthy();
    instance.rerender(view(<Controls />, null));
    expect(screen.queryByText(credential)).toBeNull();
  });
  it("switching customer credentials remounts the panel; revocation closes only its matching scope", () => {
    render(view());
    fireEvent.click(screen.getByRole("button", { name: "Abrir cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Trocar cliente" }));
    expect(state.cleanup).toHaveBeenCalledOnce();
    expect(screen.queryByText("c".repeat(64))).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Revogar cliente" }));
    expect(screen.getByText("d".repeat(64))).toBeTruthy();
  });
  it("denied/null and query failures close private UI without crashing the global application", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.conversation = null;
    const instance = render(view());
    fireEvent.click(screen.getByRole("button", { name: "Abrir operador" }));
    expect(screen.queryByRole("region", { name: "Chat conectado" })).toBeNull();
    state.conversation = new Error("revoked");
    instance.rerender(view());
    fireEvent.click(screen.getByRole("button", { name: "Abrir operador" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Chat conectado" }),
      ).toBeNull(),
    );
    expect(screen.getByText("Aplicação preservada")).toBeTruthy();
  });
  it("StrictMode creates a live gesture listener after simulated cleanup and releases it on unmount", () => {
    const instance = render(<StrictMode>{view()}</StrictMode>);
    fireEvent.pointerDown(document);
    const live = state.feedback.mock.results.at(-1)!.value;
    expect(live.activate).toHaveBeenCalledOnce();
    instance.unmount();
    expect(live.dispose).toHaveBeenCalledOnce();
    fireEvent.pointerDown(document);
    expect(live.activate).toHaveBeenCalledOnce();
  });
});
