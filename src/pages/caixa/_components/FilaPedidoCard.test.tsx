// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import FilaPedidoCard from "./FilaPedidoCard";
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
it.each([false, true])(
  "DEC342: Caixa preserva pagamento e contato sem tornar o cabeçalho um botão, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const fechar = vi.fn();
    render(
      <FilaPedidoCard
        numero="001"
        customer="Ana"
        modalidade="balcao"
        canalOrigem="pdv"
        dataAbertura="2026-10-13T10:00:00"
        totalBruto={24}
        onClick={fechar}
        itemCount={1}
        itemSummary="1 × Café"
        facts={{
          itemSummary: "1 × Café",
          itemCount: 1,
          basketNumbers: [],
          phone: "69999887766",
          payment: {
            method: "pix",
            cashChange: null,
            cashTenderCents: null,
            changeCents: null,
          },
        }}
      />,
    );
    const card = within(screen.getByRole("article", { name: "Pedido #001" }));
    expect(card.queryByRole("link", { name: "Abrir WhatsApp do cliente: 69999887766" })).toBeNull();
    expect(card.getByRole("button", { name: "Fechar venda" })).toBeTruthy();
    fireEvent.click(card.getByRole("button", { name: "Expandir pedido #001" }));
    expect(card.getByRole("link", { name: "Abrir WhatsApp do cliente: 69999887766" })).toBeTruthy();
    expect(
      card.getByRole("region", { name: "Pagamento" }).textContent,
    ).toContain("Pix");
    expect(card.queryByRole("button", { name: "Pedido #001" })).toBeNull();
    expect(card.queryByText("1 × Café")).toBeNull();
    fireEvent.click(
      card.getByRole("button", { name: /^Pedido(?: #[^\s]+ ·)? 01 item$/ }),
    );
    expect(card.getByText("1 × Café")).toBeTruthy();
    expect(fechar).not.toHaveBeenCalled();
    fireEvent.click(card.getByRole("button", { name: "Fechar venda" }));
    expect(fechar).toHaveBeenCalledOnce();
  },
);
