// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import {
  ProductionPrintEvents,
  ProductionPrintHistory,
} from "./ProductionPrintHistory";

const transport = vi.hoisted(() => ({ read: vi.fn(), data: null as unknown }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    transport.read(name, args);
    if (name === "operations/orderPrints:history") return transport.data;
    if (name === "operations/dineIn:history") return [];
    return undefined;
  },
}));
const scope = {
  credential: "f".repeat(64),
  unit: "filial-1",
  order: {
    kind: "presencial" as const,
    pedidoId: "own-order" as Id<"pedidos">,
  },
};
function event(
  id: string,
  action = "print",
  at = Date.UTC(2026, 9, 13, 17, 55),
) {
  return {
    _id: id,
    action,
    fact: {
      at,
      actor: {
        operatorId: "operator",
        name: "Operadora fictícia",
        role: "gerente",
      },
    },
  } as Pick<Doc<"orderConferenceEvents">, "_id" | "action" | "fact">;
}
beforeEach(() => {
  transport.read.mockClear();
  transport.data = null;
});
afterEach(cleanup);

describe("DEC343 — impressão histórica factual", () => {
  it.each([false, true])(
    "só lê a mesma referência ao expandir, inclusive no modo escuro %s",
    (dark) => {
      transport.data = [event("print-1")];
      const { container } = render(
        <div className={dark ? "dark" : undefined}>
          <InlineOrderSection title="Histórico do pedido">
            <ProductionPrintHistory {...scope} />
          </InlineOrderSection>
        </div>,
      );
      expect(transport.read).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Histórico do pedido" }),
      );
      expect(transport.read).toHaveBeenCalledWith(
        "operations/orderPrints:history",
        scope,
      );
      expect(screen.getByText("Ficha de produção emitida")).toBeTruthy();
      expect(screen.getByText(/Operadora fictícia/).textContent).toContain(
        "13/10/2026, 13:55",
      );
      expect(container.querySelector("time")?.dateTime).toBe(
        "2026-10-13T17:55:00.000Z",
      );
      expect(screen.getAllByRole("button")).toHaveLength(1);
      expect(
        screen.queryByText(
          /impressão concluída|preparo confirmado|pedido assumido/i,
        ),
      ).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Histórico do pedido" }),
      );
      expect(screen.queryByText("Ficha de produção emitida")).toBeNull();
    },
  );

  it("reaproveita eventos carregados, mantém reemissões e ignora outras ações", () => {
    render(
      <ProductionPrintEvents
        events={[
          event("second", "print", Date.UTC(2026, 9, 13, 18)),
          event("claim", "claim"),
          event("first"),
        ]}
      />,
    );
    expect(transport.read).not.toHaveBeenCalled();
    const rows = screen
      .getByRole("list", { name: "Impressões do pedido" })
      .querySelectorAll("li");
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("14:00");
    expect(rows[1].textContent).toContain("13:55");
  });

  it("não fabrica impressão quando não há evento, incluindo histórico de cancelados", () => {
    const view = render(<ProductionPrintHistory {...scope} />);
    expect(screen.queryByRole("list")).toBeNull();
    transport.data = [event("historic-print")];
    view.rerender(<ProductionPrintHistory {...scope} />);
    expect(
      screen.getByRole("list", { name: "Impressões do pedido" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("une emissões preliminares e operacionais sem progressão, inclusive antes do aceite", () => {
    transport.data = [
      { ...event("preprint"), preliminary: "awaiting_acceptance" },
      { ...event("presencial"), preliminary: "awaiting_forwarding" },
      event("production"),
    ];
    render(<ProductionPrintHistory {...scope} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("Pedido emitido · Aguardando aceite")).toBeTruthy();
    expect(screen.getByText("Pedido emitido · Aguardando envio")).toBeTruthy();
    expect(screen.getByText("Ficha de produção emitida")).toBeTruthy();
    expect(
      transport.read.mock.calls.filter(([name]) => name === "operations/orderPrints:history"),
    ).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
