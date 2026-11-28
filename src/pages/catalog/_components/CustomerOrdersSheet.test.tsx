// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CustomerOrdersSheet } from "./CustomerOrdersSheet";
const chat = vi.hoisted(() => ({ openChat: vi.fn() }));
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
});
describe("DEC-CATALOGO-338: chat em Meus pedidos", () => {
  it("abre a Ajuda na lista e a conversa do pedido proprietário após selecioná-lo", () => {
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
});
