// @vitest-environment jsdom
import { useEffect, useState } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OrderQueueGrid,
  ReceptionQueuePresentation,
  receptionQueueViewStorageKey,
} from "./OrderQueueLayout";
import { OrderSummaryCard, OperationalOrderHeading } from "./OrderSummaryCard";
import { InlineOrderSection } from "./InlineOrderSection";
import { OrderItemCard } from "./OrderItemCard";
import { AdministrativeArrivalsPanel } from "../../dashboard/_components/AdministrativeArrivalNotice";
import type { CentralNotification } from "@/convex/administration/contracts";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

const item = {
  name: "Pizza grande — nome que permanece completo",
  quantity: 1,
  unitCents: 5000,
  size: "Grande",
  border: "Catupiry",
  note: "Embalar separadamente",
  composition: [],
  sections: [
    {
      label: "1ª metade · Calabresa",
      description: "Calabresa, muçarela e cebola",
      removals: ["Sem cebola"],
      additions: [],
    },
    {
      label: "2ª metade · Frango",
      description: "Frango, muçarela e milho",
      removals: ["Sem milho"],
      additions: ["Catupiry"],
    },
    { label: "Pizza inteira", removals: ["Sem orégano"], additions: [] },
  ],
};

function Receipt({ read, accept }: { read: () => void; accept: () => void }) {
  const [busy, setBusy] = useState(false);
  function Items() {
    useEffect(read, []);
    return <OrderItemCard {...item} />;
  }
  return (
    <OrderSummaryCard
      compact
      operational
      title="Pedido #000020"
      protocol="000020"
      itemCount={1}
      totalCents={5000}
      heading={
        <OperationalOrderHeading
          name="Cliente com nome completo para leitura"
          timestamp="2026-10-21T15:00:00Z"
        />
      }
      orderItems={
        <InlineOrderSection title="Pedido" open={false}>
          <Items />
        </InlineOrderSection>
      }
      sections={
        <InlineOrderSection title="Histórico do pedido">
          Evento preservado
        </InlineOrderSection>
      }
      footerAction={
        <button
          disabled={busy}
          onClick={() => {
            accept();
            setBusy(true);
          }}
        >
          {busy ? "Aceitando…" : "Aceitar"}
        </button>
      }
    />
  );
}

describe("DEC420 — Recebidos aprovado", () => {
  it("DEC-CATALOGO-711 fixa Lista no Delivery e preserva a Grade nas outras filas", () => {
    localStorage.setItem("alvorada_order_queue_view", "grid");
    localStorage.setItem(receptionQueueViewStorageKey, "grid");
    const { container } = render(
      <>
        <ReceptionQueuePresentation enabled fixedList>
          <OrderQueueGrid>Delivery</OrderQueueGrid>
        </ReceptionQueuePresentation>
        <OrderQueueGrid>Balcão</OrderQueueGrid>
      </>,
    );
    expect([...container.querySelectorAll("[data-order-queue-layout]")]
      .map((queue) => queue.getAttribute("data-order-queue-layout"))).toEqual(["list", "grid"]);
    expect(localStorage.getItem(receptionQueueViewStorageKey)).toBe("grid");
    expect(localStorage.getItem("alvorada_order_queue_view")).toBe("grid");
  });
  it.each(
    (["list", "grid"] as const).flatMap((layout) =>
      [false, true].map((night) => [layout, night] as const),
    ),
  )(
    "expande uma vez, preserva escolhas/receita e mantém o aceite em %s, noite=%s",
    (layout, night) => {
      localStorage.setItem(receptionQueueViewStorageKey, layout);
      document.documentElement.classList.toggle("dark", night);
      const read = vi.fn(),
        accept = vi.fn();
      render(
        <ReceptionQueuePresentation enabled>
          <Receipt read={read} accept={accept} />
        </ReceptionQueuePresentation>,
      );
      expect(read).not.toHaveBeenCalled();
      const action = screen.getByRole("button", { name: "Aceitar" });
      fireEvent.click(
        screen.getByRole("button", { name: "Expandir pedido #000020" }),
      );
      expect(read).toHaveBeenCalledOnce();
      expect(screen.getByRole("heading", { name: item.name })).toBeTruthy();
      for (const text of ["Sem cebola", "Sem milho", "Sem orégano", item.note])
        expect(screen.getByText(text, { exact: false })).toBeTruthy();
      expect(
        screen.getByRole("heading", { name: "1ª metade · Calabresa" }),
      ).toBeTruthy();
      expect(
        screen.getByRole("heading", { name: "2ª metade · Frango" }),
      ).toBeTruthy();
      expect(
        screen.getByRole("heading", { name: "Pizza inteira" }),
      ).toBeTruthy();
      const recipe = screen
        .getByText("Composição original")
        .closest("details")!;
      expect(recipe.open).toBe(false);
      fireEvent.click(within(recipe).getByText("Composição original"));
      expect(recipe.open).toBe(true);
      expect(
        within(recipe).getByText(/Calabresa, muçarela e cebola/),
      ).toBeTruthy();
      expect(within(recipe).getByText(/Frango, muçarela e milho/)).toBeTruthy();
      expect(screen.queryByRole("button", { name: /^Pedido #/ })).toBeNull();
      const note = screen.getByText(item.note, { exact: false });
      expect(
        note.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      fireEvent.click(action);
      fireEvent.click(
        screen.getByRole("button", { name: "Recolher pedido #000020" }),
      );
      expect(screen.getByRole("button", { name: "Aceitando…" })).toBe(action);
      expect((action as HTMLButtonElement).disabled).toBe(true);
      expect(accept).toHaveBeenCalledOnce();
    },
  );
  it("mantém a composição visível fora de Recebidos e conserva unidade/kg", () => {
    render(
      <OrderItemCard
        {...item}
        quantity={0.75}
        saleUnit="kg"
        composition={[{ description: "Receita necessária à produção" }]}
      />,
    );
    expect(
      screen.getByText("Receita necessária à produção").closest("details"),
    ).toBeNull();
    expect(screen.getByText(/0,75.*kg.*50,00\/kg/)).toBeTruthy();
  });
});

const order = { kind: "catalog" as const, requestId: "request-420" as never };
function notice(
  key: string,
  source: CentralNotification["source"],
  linked = order,
): CentralNotification {
  return {
    key,
    fingerprint: "1",
    source,
    order: linked,
    orderNumber: "#000020",
    title:
      source === "correction"
        ? "Correção · #000020 · Pizza"
        : "Impedimento na conferência #000020",
    note: "Separação · Embalagem",
    area: "pedidos",
    sender: "Conferência",
    kind: source === "correction" ? "task" : "result",
    date: "2026-10-21T15:00:00Z",
    acknowledged: false,
  };
}
describe("DEC420 — avisos compactos e ciência admitida", () => {
  it.each([false, true])(
    "agrupa o vínculo comprovado sem ciência na correção, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      const correction = notice("correction:1", "correction"),
        result = notice("result:1", "result"),
        acknowledge = vi.fn(),
        open = vi.fn();
      render(
        <AdministrativeArrivalsPanel
          entries={[correction, result]}
          onAcknowledge={acknowledge}
          onOpen={open}
        />,
      );
      const summary = screen.getByRole("button", {
        name: "Pendências da operação",
      });
      expect(summary.getAttribute("aria-expanded")).toBe("false");
      expect(screen.getByText("Pendências · 1 pedido")).toBeTruthy();
      expect(screen.queryByText("2 atualizações na operação")).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Abrir correção" }),
      ).toBeNull();
      fireEvent.click(summary);
      expect(screen.getAllByRole("article")).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Ciente" })).toHaveLength(1);
      fireEvent.click(screen.getByRole("button", { name: "Ciente" }));
      expect(acknowledge).toHaveBeenCalledExactlyOnceWith(result);
      fireEvent.click(screen.getByRole("button", { name: "Abrir correção" }));
      expect(open).toHaveBeenCalledExactlyOnceWith(correction);
      expect(summary.getAttribute("aria-expanded")).toBe("false");
      expect(acknowledge).toHaveBeenCalledExactlyOnceWith(result);
    },
  );
  it("não junta pedidos diferentes pelo mesmo número escrito no título", () => {
    render(
      <AdministrativeArrivalsPanel
        entries={[
          notice("one", "correction"),
          notice("two", "correction", {
            kind: "catalog",
            requestId: "other-request" as never,
          }),
        ]}
        onAcknowledge={vi.fn()}
        onOpen={vi.fn()}
      />,
    );
    expect(screen.getByText("Pendências · 2 pedidos")).toBeTruthy();
  });
});
