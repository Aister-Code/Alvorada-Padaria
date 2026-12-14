// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { CentralNotification } from "@/convex/administration/contracts";
import { AuthorizationNotice } from "./AuthorizationNotice";
import { OperationalViewport } from "./OperationalViewport";
import { OperationalAttentionProvider } from "./OperationalAttention";
const feedback = vi.hoisted(() => ({
  notify: vi.fn(),
  activate: vi.fn(),
  reconcile: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock("./authorizationFeedback", () => ({
  createAuthorizationFeedback: () => feedback,
  authorizationPreferences: () => ({ vibration: true, system: true }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
const entry: CentralNotification = {
  key: "request:1",
  fingerprint: "1",
  title: "Mesa 4 · desconto de 10%",
  kind: "request",
  source: "message",
  sender: "Ana",
  area: "pedidos",
  date: "2026-10-21T12:00:00Z",
  acknowledged: false,
  requiresAuthorization: true,
  financialAuthorization: true,
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.documentElement.classList.remove("dark");
});
it.each([false, true])(
  "DEC422 entrada não abre modal; autorização permanece até a decisão, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const open = vi.fn(),
      view = (entries: CentralNotification[] | undefined) => (
        <OperationalAttentionProvider>
          <OperationalViewport
            notice={<AuthorizationNotice entries={entries} onOpen={open} />}
          >
            <input aria-label="Pedido" defaultValue="rascunho" />
          </OperationalViewport>
        </OperationalAttentionProvider>
      );
    const mounted = render(view(undefined));
    const input = screen.getByRole("textbox");
    input.focus();
    mounted.rerender(view([entry]));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(input);
    expect(feedback.notify).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /^Urgente · Mesa/ }));
    expect(open).toHaveBeenCalledExactlyOnceWith(entry);
    const second = { ...entry, key: "request:2", fingerprint: "1" };
    mounted.rerender(view([entry, second]));
    expect(feedback.notify).toHaveBeenCalledExactlyOnceWith(second.key);
    expect(screen.getByText("Urgente · 2")).toBeTruthy();
    mounted.rerender(view([{ ...entry, fingerprint: "new-version" }, second]));
    expect(feedback.notify).toHaveBeenCalledOnce();
    mounted.rerender(view([second]));
    expect(screen.getByRole("alert")).toBeTruthy();
    mounted.rerender(view([]));
    expect(screen.queryByRole("alert")).toBeNull();
    expect((input as HTMLInputElement).value).toBe("rascunho");
  },
);
it("DEC451 cadastro/acesso pendente não dispara alerta urgente", () => {
  const view = (entries: CentralNotification[]) => (
    <AuthorizationNotice entries={entries} onOpen={vi.fn()} />
  );
  const first = { ...entry, financialAuthorization: false };
  const mounted = render(view([first]));
  mounted.rerender(view([first, { ...first, key: "pin:2" }]));
  expect(feedback.notify).not.toHaveBeenCalled();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getAllByRole("status")).toHaveLength(2);
});
it("DEC451 informações antigas ficam no menu; chegada nova pode ser recolhida sem ciência", () => {
  const information = {
    ...entry,
    key: "result:old",
    requiresAuthorization: false,
    financialAuthorization: false,
    kind: "result" as const,
  };
  const show = (entries: CentralNotification[]) => (
    <OperationalAttentionProvider>
      <AuthorizationNotice entries={entries} onOpen={vi.fn()} />
    </OperationalAttentionProvider>
  );
  const mounted = render(show([information]));
  expect(screen.queryByRole("complementary")).toBeNull();
  mounted.rerender(show([information, { ...information, key: "result:new" }]));
  expect(screen.getByText("Informativo · 1")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Recolher avisos para o menu" }),
  );
  expect(screen.queryByRole("complementary")).toBeNull();
  expect(feedback.notify).not.toHaveBeenCalled();
});
