// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { CustomerOrdersSheet } from "./CustomerOrdersSheet";
const chat = vi.hoisted(() => ({ openChat: vi.fn() }));
const support = vi.hoisted(() => ({
  phone: null as string | null | undefined,
  protocol: "#000008",
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === "skip") return undefined;
    switch (getFunctionName(ref)) {
      case "catalog/attendance:supportPhone": return support.phone;
      case "catalog/requests:read": return { protocol: support.protocol };
    }
  },
}));
vi.mock("@/pages/chat/NativeChatProvider", () => ({
  useNativeChat: () => chat,
}));
vi.mock("./OrderTracking", () => ({
  TrackingBoundary: ({ children }: { children: React.ReactNode }) => children,
  OrderHistoryPage: ({ onSelect }: { onSelect: (id: string) => void }) => (
    <button onClick={() => onSelect("request-customer")}>
      Pedido fictício
    </button>
  ),
  OrderDetail: () => <p>Detalhes fictícios</p>,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  support.phone = null;
});
describe("DEC-CATALOGO-338: atendimento em Meus pedidos", () => {
  it("usa o chat da lista ou do pedido quando não há WhatsApp configurado", () => {
    render(<CustomerOrdersSheet credential="c" onClose={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Falar com atendente" }),
    );
    expect(chat.openChat).toHaveBeenLastCalledWith(
      { audience: "customer", credential: "c" },
      { kind: "help" },
    );
    fireEvent.click(screen.getByRole("button", { name: "Pedido fictício" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Conversar sobre este pedido" }),
    );
    expect(chat.openChat).toHaveBeenLastCalledWith(
      { audience: "customer", credential: "c" },
      {
        kind: "order",
        order: { kind: "catalog", requestId: "request-customer" },
      },
    );
    expect(screen.getByRole("heading", { name: "Seu pedido" })).toBeTruthy();
    expect(document.querySelector('a[href*="wa.me"]')).toBeNull();
  });

  it("abre o WhatsApp ativo com o protocolo do pedido na mensagem", () => {
    support.phone = "5569999229111";
    render(<CustomerOrdersSheet credential="c" onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Pedido fictício" }));
    const link = screen.getByRole<HTMLAnchorElement>("link", { name: "Conversar sobre este pedido" });
    const url = new URL(link.href);
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/5569999229111");
    expect(url.searchParams.get("text")).toBe("Olá! Preciso de ajuda com o pedido #000008");
    expect(link.target).toBe("_blank");
    expect(chat.openChat).not.toHaveBeenCalled();
  });

  it("espera a configuração antes de oferecer o chat interno", () => {
    support.phone = undefined;
    render(<CustomerOrdersSheet credential="c" onClose={vi.fn()} />);
    const action = screen.getByRole<HTMLButtonElement>("button", { name: "Falar com atendente" });
    expect(action.disabled).toBe(true);
    fireEvent.click(action);
    expect(chat.openChat).not.toHaveBeenCalled();
  });
});
