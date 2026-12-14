// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { ChefHat } from "lucide-react";
import { OrderHistoryPrelude } from "./OrderHistoryPrelude";
import type { OrderHistoryPrelude as Facts } from "@/convex/operations/orderHistoryPrelude";
import { OrderStepTimeline } from "../catalog/_components/OrderStepTimeline";
vi.mock("convex/react", () => ({ useQuery: vi.fn() }));
const data: Facts = {
  initial: [
    {
      key: "received",
      label: "Pedido recebido",
      icon: "received",
      at: 1000,
      actor: null,
      note: null,
    },
    {
      key: "accepted",
      label: "Pedido aceito",
      icon: "accepted",
      at: 2000,
      actor: "Ruth",
      note: null,
    },
  ],
  conference: [
    {
      key: "numbered",
      label: "Cestinhas numeradas",
      icon: "basket",
      at: 3000,
      actor: "Maria",
      note: "12, 13",
    },
  ],
  dispatch: [
    {
      key: "departed",
      label: "Saída para entrega",
      icon: "delivery",
      at: 4000,
      actor: "João",
      note: null,
    },
  ],
};
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
describe("DEC369: histórico anterior compartilhado", () => {
  it.each([false, true])(
    "preserva marcos e atores no tema noite=%s, sem etapas futuras clicáveis",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      const v = render(<OrderHistoryPrelude data={data} />);
      expect(
        screen
          .getAllByRole("listitem")
          .map((e) => e.getAttribute("aria-label")),
      ).toEqual([
        "Cestinhas numeradas: Concluído",
        "Pedido aceito: Concluído",
        "Pedido recebido: Concluído",
      ]);
      expect(screen.getByText("Maria · 12, 13")).toBeTruthy();
      expect(screen.queryByRole("button")).toBeNull();
      expect(screen.queryByText("Saída para entrega")).toBeNull();
      v.rerender(<OrderHistoryPrelude data={data} through="dispatch" />);
      expect(screen.getByText("Saída para entrega")).toBeTruthy();
      v.rerender(<OrderHistoryPrelude data={data} through="initial" />);
      expect(screen.queryByText("Cestinhas numeradas")).toBeNull();
    },
  );
  it("datas ausentes não viram horários novos e mantém atual/próxima do setor", () => {
    render(
      <>
        <OrderHistoryPrelude
          data={{ ...data, initial: [{ ...data.initial[0], at: null }] }}
          through="initial"
        />
        <OrderStepTimeline
          steps={[
            {
              key: "current",
              label: "Conferência do entregador",
              icon: ChefHat,
              completed: false,
              current: true,
              startedAt: null,
              completedAt: null,
            },
            {
              key: "next",
              label: "Saída para entrega",
              icon: ChefHat,
              completed: false,
              startedAt: null,
              completedAt: null,
            },
            {
              key: "future",
              label: "Entrega ao cliente",
              icon: ChefHat,
              completed: false,
              startedAt: null,
              completedAt: null,
            },
          ]}
          current={{
            label: "Conferência do entregador",
            caption: "",
            status: "current",
          }}
          title="Entrega"
          presentation="history"
        />
      </>,
    );
    expect(
      within(screen.getByRole("region", { name: "Atendimento" })).queryByRole(
        "time",
      ),
    ).toBeNull();
    expect(screen.getByText("Pedido recebido")).toBeTruthy();
    expect(screen.getByText("Conferência do entregador")).toBeTruthy();
    expect(screen.getByText("Saída para entrega")).toBeTruthy();
    expect(screen.queryByText("Entrega ao cliente")).toBeNull();
  });
});
