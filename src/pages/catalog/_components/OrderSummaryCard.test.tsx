// @vitest-environment jsdom
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OrderSummaryCard,
  DeliveryOrderFooterScope,
  useOrderItemsProvided,
  useOrderFactsProvided,
  OperationalOrderHeading,
  formatOperationalOrderTime,
  useOrderCardControls,
} from "./OrderSummaryCard";
import { InlineOrderSection } from "./InlineOrderSection";
import { PreparingDeliveryScope } from "@/pages/catalog-reception/PreparingDelivery";
import { OrderSearchVisitContext } from "@/pages/operations/OrderSearchContext";
import type { Id } from "@/convex/_generated/dataModel";
import type { CentralNotification } from "@/convex/administration/contracts";
import {
  AdministrativeArrivalProvider,
  usePublishAdministrativeAttention,
} from "@/pages/dashboard/_components/AdministrativeArrivalPlacement";
import {
  ReceptionQueuePresentation,
  TableQueuePresentation,
  tableQueueViewStorageKey,
} from "./OrderQueueLayout";
const viewport = vi.hoisted(() => ({ mobile: true }));

it("DEC641 posiciona uma única correção de Em preparo junto às ações da ficha aberta", () => {
  const identity = "catalog:preparing-641";
  const { container } = render(
    <DeliveryOrderFooterScope.Provider value>
      <PreparingDeliveryScope.Provider value={{
        scope: { credential: "test", unit: "matriz" },
        byOrder: new Map([[identity, { key: identity, ids: ["correction:641"], count: 1, actionable: true }]]),
      }}>
        <ReceptionQueuePresentation enabled mobilePreparing>
          <OrderSummaryCard operational counterSheet compact queueLayout="list"
            title="Pedido #000641" protocol="000641" orderIdentity={identity}
            facts={{
              itemSummary: "", basketNumbers: [], journeyStage: "preparing",
              charges: { delivery: true, deliveryKnown: true, consistent: true, subtotalCents: 2400, discountCents: 0, deliveryCents: 300, totalCents: 2700 },
            }}
            heading={<OperationalOrderHeading name="Cliente" />}
            orderItems={<p>Alvorada Burguer</p>}
            footerAction={<button type="button">Enviar para conferência</button>}
          />
        </ReceptionQueuePresentation>
      </PreparingDeliveryScope.Provider>
    </DeliveryOrderFooterScope.Provider>,
  );
  const correction = () => screen.getByRole("button", { name: "Corrigir pedido #000641" });
  expect(container.querySelector("[data-preparing-delivery-card]")).toBeTruthy();
  expect(correction().closest("[data-delivery-order-footer]")).toBeTruthy();
  expect(correction().hasAttribute("data-ready-correction-compact")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Ver mais do pedido #000641" }));
  const actionRow = correction().closest("[data-order-card-action-row]");
  expect(actionRow?.contains(screen.getByRole("button", { name: "Enviar para conferência" }))).toBe(true);
  expect(correction().hasAttribute("data-ready-correction-pulse")).toBe(true);
  expect(correction().hasAttribute("data-ready-correction-compact")).toBe(false);
});

describe("DEC631 rodapé das fichas de Delivery", () => {
  const orderIdentity = "presencial:delivery-631";
  const occurrence: CentralNotification = {
    key: "correction:631",
    fingerprint: "1",
    source: "correction",
    title: "Correção · Misto Quente",
    area: "pedidos",
    sender: "Atendimento",
    kind: "task",
    date: "2026-11-19T14:00:00Z",
    acknowledged: false,
    order: { kind: "presencial", pedidoId: "delivery-631" as Id<"pedidos"> },
  };

  function Card({ stage, entries, open }: {
    stage: string;
    entries: CentralNotification[];
    open: (entry: CentralNotification) => void;
  }) {
    const publish = usePublishAdministrativeAttention();
    useEffect(() => publish?.({ credential: "test", unit: "matriz", entries, open }), [entries, open, publish]);
    return (
      <DeliveryOrderFooterScope.Provider value>
        <ReceptionQueuePresentation enabled mobilePreparing={stage === "preparing"} mobileReady={stage === "ready"}>
          <OrderSummaryCard
            operational
            counterSheet
            compact
            queueLayout="list"
            deliveryFocus={stage === "delivery" || stage === "settlement"}
            title="Pedido #000631"
            protocol="000631"
            orderIdentity={orderIdentity}
            facts={{ itemSummary: "", basketNumbers: [], journeyStage: stage }}
            heading={<OperationalOrderHeading name="Cliente" />}
            orderItems={<p>Detalhes do item</p>}
            sections={<button type="button">Histórico</button>}
          />
        </ReceptionQueuePresentation>
      </DeliveryOrderFooterScope.Provider>
    );
  }

  it.each(["received", "preparing", "ready", "delivery", "settlement", "completed"])(
    "usa o mesmo rodapé recolhido e expandido em %s",
    (stage) => {
      const open = vi.fn();
      const pending = { ...occurrence, canCorrect: true };
      const entries = [pending, { ...pending, key: "correction:632" }];
      const { container } = render(
        <AdministrativeArrivalProvider><Card stage={stage} entries={entries} open={open} /></AdministrativeArrivalProvider>,
      );
      const footer = container.querySelector("[data-delivery-order-footer]")!;
      const toggle = screen.getByRole("button", { name: "Ver mais do pedido #000631" });
      const correction = screen.getByRole("button", { name: "Corrigir pedido #000631" });
      expect(footer.firstElementChild).toBe(correction);
      expect(footer.lastElementChild).toBe(toggle);
      expect(footer.getAttribute("data-delivery-correction-available")).toBe("true");
      expect(screen.queryByText("A corrigir")).toBeNull();
      expect(screen.queryByText("Abrir correção")).toBeNull();
      expect(screen.queryByText("Detalhes do item")).toBeNull();
      fireEvent.click(correction);
      expect(open).toHaveBeenCalledExactlyOnceWith(pending);
      fireEvent.click(toggle);
      expect(screen.getByRole("button", { name: "Ver menos do pedido #000631" })).toBe(toggle);
      expect(screen.getByText("Detalhes do item").compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getByRole("button", { name: "Histórico" }).compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(footer.firstElementChild).toBe(correction);
      expect(footer.getAttribute("data-delivery-correction-available")).toBe("true");
      fireEvent.click(toggle);
      expect(screen.getByRole("button", { name: "Ver mais do pedido #000631" })).toBe(toggle);
      expect(open).toHaveBeenCalledOnce();
    },
  );

  it("só mostra a ação e o pulso enquanto a correção é executável no pedido", () => {
    const open = vi.fn();
    const view = (entries: CentralNotification[]) => (
      <AdministrativeArrivalProvider><Card stage="ready" entries={entries} open={open} /></AdministrativeArrivalProvider>
    );
    const pending = { ...occurrence, canCorrect: true };
    const { container, rerender } = render(view([pending]));
    fireEvent.click(screen.getByRole("button", { name: "Ver mais do pedido #000631" }));
    rerender(view([
      { ...occurrence, status: "correction_check" },
      { ...occurrence, key: "waiting", requiresAuthorization: true },
      { ...pending, key: "other", order: { kind: "presencial", pedidoId: "other" as Id<"pedidos"> } },
    ]));
    expect(screen.queryByRole("button", { name: /^Corrigir/ })).toBeNull();
    expect(container.querySelector("[data-delivery-order-footer]")?.hasAttribute("data-delivery-correction-available")).toBe(false);
    expect(screen.getByRole("button", { name: "Ver menos do pedido #000631" })).toBeTruthy();
  });
});

it.each(["counter", "reception", "table", "commercial"])(
  "DEC543 %s ordena identificacao e horario e usa um unico marcador para toda a lista",
  (kind) => {
    const card = (
      <OrderSummaryCard
        operational
        compact
        queueLayout="grid"
        counterSheet={kind === "counter"}
        title="Pedido #000543"
        protocol="000543"
        attendant={{ id: "001", name: "Ruth" }}
        totalCents={2700}
        itemCount={3}
        heading={
          <OperationalOrderHeading
            name="Cliente"
            timestamp="2025-10-27T14:50:00Z"
          />
        }
        orderItems={
          <section aria-label="Lista completa">
            <p>02 un. Pizza</p>
            <p>01 un. Bebida</p>
          </section>
        }
      />
    );
    const { container } = render(
      kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{card}</ReceptionQueuePresentation>
      ) : kind === "table" ? (
        <TableQueuePresentation enabled>{card}</TableQueuePresentation>
      ) : (
        card
      ),
    );
    const metadata = container.querySelector("[data-order-card-meta]")!;
    const protocol = metadata.querySelector("[data-order-card-protocol]")!;
    const actor = metadata.querySelector("[data-order-card-operator]")!;
    const timestamp = metadata.querySelector("[data-order-card-timestamp]")!;
    expect(protocol.textContent).toBe("Pedido 000543");
    expect(protocol.textContent).not.toContain("#");
    expect(actor.textContent).toContain("001");
    expect(actor.textContent).toContain("Ruth");
    expect(
      protocol.compareDocumentPosition(actor) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      actor.compareDocumentPosition(timestamp) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(timestamp.textContent).toBe("10:50");
    expect(
      container.querySelector("[data-order-card-items-marker]"),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Expandir pedido #000543" }),
    );
    expect(
      container.querySelectorAll("[data-order-card-items-marker]"),
    ).toHaveLength(1);
    expect(screen.getByText("02 un. Pizza")).toBeTruthy();
    expect(screen.getByText("01 un. Bebida")).toBeTruthy();
    expect(timestamp.querySelector("time")?.getAttribute("aria-label")).toBe(
      "27/10/2025 · 10:50",
    );
    expect(timestamp.querySelector("[data-order-card-date]")?.textContent).toBe(
      "27/10/2025",
    );
    expect(
      container.querySelector("[data-order-card-total]")?.textContent,
    ).toContain("27,00");
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #000543" }),
    );
    expect(
      container.querySelector("[data-order-card-items-marker]"),
    ).toBeNull();
    expect(timestamp.textContent).toBe("10:50");
  },
);
it("DEC543 preserva o cabecalho legado e nao marca a lista publica", () => {
  const { container } = render(
    <OrderSummaryCard
      expanded
      title="Pedido publico"
      protocol="000543"
      heading={
        <OperationalOrderHeading
          name="Cliente"
          timestamp="2025-10-27T14:50:00Z"
        />
      }
      orderItems={<p>Itens publicos</p>}
    />,
  );
  expect(screen.getByText("#000543")).toBeTruthy();
  expect(container.querySelector("[data-order-card-print-host]")).toBeNull();
  expect(container.querySelector("[data-order-card-items-marker]")).toBeNull();
});
it("DEC543 usa o horario factual da comanda quando o cabecalho nao o repassa", () => {
  const { container } = render(
    <TableQueuePresentation enabled>
      <OrderSummaryCard
        operational
        accountOpen
        title="Comanda"
        protocol="000543"
        facts={{ ...facts, submittedAt: Date.parse("2025-10-27T14:50:00Z") }}
        heading={<OperationalOrderHeading name="Cliente da mesa" />}
        orderItems={<p>Itens da comanda</p>}
      />
    </TableQueuePresentation>,
  );
  expect(container.querySelector("time")?.dateTime).toBe(
    "2025-10-27T14:50:00.000Z",
  );
  expect(container.querySelector("time")?.getAttribute("aria-label")).toBe(
    "27/10/2025 · 10:50",
  );
  expect(
    container.querySelectorAll("[data-order-card-items-marker]"),
  ).toHaveLength(1);
});

it.each(["counter", "reception", "table", "commercial"])(
  "DEC542 %s mantem o contorno recolhido e expandido e preserva itens e total",
  (kind) => {
    const card = (
      <OrderSummaryCard
        operational
        compact
        queueLayout="grid"
        counterSheet={kind === "counter"}
        title="Pedido #542"
        protocol="542"
        totalCents={2700}
        itemCount={1}
        heading={<OperationalOrderHeading name="Cliente" />}
        orderItems={<p>01 un. Lanche</p>}
        footerAction={<button>Confirmar conferência</button>}
      />
    );
    const ui = render(
      kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{card}</ReceptionQueuePresentation>
      ) : kind === "table" ? (
        <TableQueuePresentation enabled>{card}</TableQueuePresentation>
      ) : (
        card
      ),
    );
    const article = screen.getByRole("article", { name: "Pedido #542" });
    expect(article.getAttribute("data-order-card-frame")).toBe("true");
    fireEvent.click(
      screen.getByRole("button", { name: "Expandir pedido #542" }),
    );
    expect(article.getAttribute("data-order-card-frame")).toBe("true");
    expect(screen.getByText("01 un. Lanche")).toBeTruthy();
    expect(
      article.querySelector("[data-order-card-total]")?.textContent,
    ).toContain("27,00");
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #542" }),
    );
    expect(article.getAttribute("data-order-card-frame")).toBe("true");
    ui.unmount();
  },
);
it.each([false, true])(
  "DEC540 conference author below protocol in collapsed/expanded card (%s)",
  (expanded) => {
    const { container } = render(
      <OrderSummaryCard
        operational
        counterSheet
        compact
        queueLayout="grid"
        revealDetails={expanded}
        title="Pedido #540"
        protocol="540"
        totalCents={12000}
        heading={
          <OperationalOrderHeading name="Cliente" timestamp={Date.now()} />
        }
        facts={{
          itemSummary: "Pizza",
          basketNumbers: [],
          attendant: { id: "001", name: "Atendente" },
          conference: {
            kind: "preparation",
            actor: { id: "008", name: "Conferente" },
            at: Date.now(),
          },
        }}
        orderItems={<p>Pizza</p>}
      />,
    );
    const author = container.querySelector("[data-order-card-conference]")!;
    expect(author.textContent).toContain(
      "Preparo conferido · 008 | Conferente",
    );
    expect(
      container
        .querySelector("[data-order-card-meta]")!
        .compareDocumentPosition(author) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(author.textContent).not.toContain("Atendente");
  },
);
it.each(["counter", "reception", "table", "commercial"])(
  "DEC538 %s separa cabeçalho e itens somente ao expandir e mantém o expansor acessível",
  (kind) => {
    const card = (
      <OrderSummaryCard
        operational
        compact
        queueLayout="grid"
        counterSheet={kind === "counter"}
        title="Pedido #538"
        protocol="538"
        totalCents={900}
        heading={<OperationalOrderHeading name="Cliente" />}
        orderItems={<p>Item para conferir</p>}
      />
    );
    const view = render(
      kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{card}</ReceptionQueuePresentation>
      ) : kind === "table" ? (
        <TableQueuePresentation enabled>{card}</TableQueuePresentation>
      ) : (
        card
      ),
    );
    expect(
      view.container.querySelector("[data-order-card-header-divider]"),
    ).toBeNull();
    const expand = screen.getByRole("button", { name: "Expandir pedido #538" });
    expect(expand.textContent).toContain("Ver mais");
    fireEvent.click(expand);
    const collapse = screen.getByRole("button", {
      name: "Recolher pedido #538",
    });
    expect(collapse.textContent).toContain("Ver menos");
    const divider = view.container.querySelector(
      "[data-order-card-header-divider]",
    )!;
    expect(
      view.container.querySelectorAll("[data-order-card-header-divider]"),
    ).toHaveLength(1);
    expect(
      collapse.compareDocumentPosition(divider) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      divider.compareDocumentPosition(screen.getByText("Item para conferir")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(collapse);
    expect(
      view.container.querySelector("[data-order-card-header-divider]"),
    ).toBeNull();
    expect(screen.queryByText("Item para conferir")).toBeNull();
  },
);
it.each(["counter", "reception", "table", "commercial"])(
  "DEC532 %s apoio da conferencia nunca ocupa a coluna do CTA",
  (kind) => {
    function LegacyConferenceSupport() {
      const card = useOrderCardControls();
      return (
        <>
          {card?.conferenceSupportHost &&
            createPortal(
              <>
                <p>Conferido por Ruth</p>
                <button>Escolher entregador</button>
              </>,
              card.conferenceSupportHost,
            )}
          <button>Liberar para entrega</button>
        </>
      );
    }
    const card = (
      <OrderSummaryCard
        operational
        counterSheet={kind === "counter"}
        revealDetails
        title="Pedido #532"
        totalCents={2700}
        heading={<OperationalOrderHeading name="Cliente" />}
        orderItems={<p>01 un. Lanche</p>}
        footerAction={<LegacyConferenceSupport />}
      />
    );
    const view = render(
      kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{card}</ReceptionQueuePresentation>
      ) : kind === "table" ? (
        <TableQueuePresentation enabled>{card}</TableQueuePresentation>
      ) : (
        card
      ),
    );
    const support = screen.getByText("Conferido por Ruth");
    expect(
      support.closest("[data-order-card-conference-support]"),
    ).toBeTruthy();
    expect(support.closest("[data-order-card-action-row]")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Escolher entregador" })
        .closest("[data-order-card-primary-action]"),
    ).toBeNull();
    expect(
      view.container.querySelector("[data-order-card-primary-action]")
        ?.textContent,
    ).toContain("Liberar para entrega");
  },
);
function FinancialSnapshot530() {
  const publish = useOrderCardControls()?.setFinancialSummary;
  useEffect(() => {
    publish?.({ totalCents: 12000, receivedCents: 5000, balanceCents: 7000 });
  }, [publish]);
  return null;
}
it.each(["counter", "reception", "table", "operational"])(
  "DEC530 %s posiciona pagamento após endereço e operador junto do horário",
  (kind) => {
    const node = (
      <OrderSummaryCard
        title="Cliente"
        operational
        compact
        queueLayout="grid"
        counterSheet={kind === "counter"}
        protocol="000530"
        totalCents={12000}
        itemCount={2}
        heading={
          <OperationalOrderHeading name="Cliente" timestamp={Date.now()} />
        }
        facts={{
          itemSummary: "Pizza",
          basketNumbers: [],
          phone: "69999990000",
          attendant: { id: "001", name: "Ruth" },
          deliveryAddress: {
            logradouro: "Rua teste",
            numero: "10",
            bairro: "Centro",
          },
          payment: {
            method: "pix",
            cashChange: null,
            cashTenderCents: null,
            changeCents: null,
            receivedCents: 5000,
            balanceCents: 7000,
          },
          deliveryPayment: {
            totalCents: 12000,
            receivedCents: 5000,
            balanceCents: 7000,
            status: "partial",
            received: [{ method: "pix", amountCents: 5000 }],
            remaining: [{ method: "cash", amountCents: 7000 }],
            tenderCents: 10000,
            changeCents: 3000,
            exactCash: false,
          },
        }}
        orderItems={<p>Item ativo</p>}
        paymentControl={
          kind === "counter" ? <FinancialSnapshot530 /> : undefined
        }
      />
    );
    const ui = render(
      kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{node}</ReceptionQueuePresentation>
      ) : kind === "table" ? (
        <TableQueuePresentation enabled>{node}</TableQueuePresentation>
      ) : (
        node
      ),
    );
    expect(
      ui.container.querySelector("[data-order-card-header-payment]"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    const address = ui.container.querySelector(
        "[data-order-card-header-address]",
      )!,
      payment = ui.container.querySelector("[data-order-card-header-payment]")!,
      meta = ui.container.querySelector("[data-order-card-meta]")!;
    expect(
      address.compareDocumentPosition(payment) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      payment.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      meta.querySelector("[data-order-card-attendant-inline]")?.textContent,
    ).toBe("001Ruth");
    expect(
      ui.container.querySelectorAll("[data-order-card-attendant]"),
    ).toHaveLength(1);
    expect(screen.getAllByText("Recebido")).toHaveLength(1);
    expect(screen.getAllByText("Na entrega")).toHaveLength(1);
    expect(payment.textContent).not.toMatch(/50,00|70,00|120,00|100,00/);
    expect(screen.getByText("Saldo a pagar")).toBeTruthy();
    expect(screen.getByText(/Troco para/).textContent).toMatch(/100,00.*30,00/);
  },
);
it.each(["counter", "reception", "table", "operational"])(
  "DEC529 %s DEC537 mostra endereço resumido e completo abaixo do cliente, sem Entrega duplicada",
  (kind) => {
    const node = (
      <OrderSummaryCard
        title="Cliente"
        operational
        counterSheet={kind === "counter"}
        compact
        queueLayout="grid"
        protocol="000529"
        totalCents={900}
        itemCount={1}
        heading={
          <OperationalOrderHeading name="Cliente" timestamp={Date.now()} />
        }
        facts={{
          itemSummary: "Misto",
          basketNumbers: [],
          phone: "69999990000",
          attendant: { id: "002", name: "Ruth" },
          deliveryAddress: {
            logradouro: "Rua de teste",
            numero: "12",
            bairro: "Centro",
            cidade: "Alvorada do Oeste",
            uf: "RO",
          },
        }}
        sections={
          <InlineOrderSection title="Entrega">
            <p>Endereço duplicado</p>
          </InlineOrderSection>
        }
        orderItems={<p>Item ativo</p>}
      />
    );
    const ui = render(
      kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{node}</ReceptionQueuePresentation>
      ) : kind === "table" ? (
        <TableQueuePresentation enabled>{node}</TableQueuePresentation>
      ) : (
        node
      ),
    );
    expect(
      ui.container.querySelector(
        "[data-order-card-header-address] [data-order-card-address-compact]",
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    const phone = ui.container.querySelector("[data-order-card-header-phone]")!,
      address = ui.container.querySelector("[data-order-card-header-address]")!,
      meta = ui.container.querySelector("[data-order-card-meta]")!;
    expect(
      phone.compareDocumentPosition(address) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      address.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getAllByText("Rua de teste, 12")).toHaveLength(1);
    expect(screen.queryByText("Endereço duplicado")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Recolher pedido/ }));
    expect(
      ui.container.querySelector(
        "[data-order-card-header-address] [data-order-card-address-compact]",
      ),
    ).toBeTruthy();
  },
);
it("DEC523 identifica a comanda sem promover os demais fatos de ferramentas ao cabeçalho", () => {
  const ui = render(
    <OrderSummaryCard
      title="Comanda"
      operational
      accountOpen
      attendant={{ id: "002", name: "Ruth" }}
      heading={<OperationalOrderHeading name="Cliente" />}
      orderItems={<p>Item ativo</p>}
    />,
  );
  expect(screen.getByLabelText("Atendente: 002 | Ruth")).toBeTruthy();
  expect(
    ui.container.querySelectorAll("[data-order-card-attendant]"),
  ).toHaveLength(1);
  expect(
    ui.container.querySelector("[data-order-card-header-phone]"),
  ).toBeNull();
});
it.each(["counter", "table", "reception", "operational"])(
  "DEC523 mostra autoria factual uma vez na ficha %s e mantém ao expandir",
  (kind) => {
    const node = (
      <OrderSummaryCard
        title="Cliente"
        operational
        counterSheet={kind === "counter"}
        compact
        queueLayout="grid"
        protocol="000523"
        totalCents={900}
        itemCount={1}
        heading={
          <OperationalOrderHeading name="Cliente" timestamp={Date.now()} />
        }
        facts={{
          itemSummary: "Misto",
          basketNumbers: [],
          attendant: { id: "002", name: "Ruth" },
        }}
        orderItems={<p>Item do pedido</p>}
      />
    );
    const ui = render(
      kind === "table" ? (
        <TableQueuePresentation enabled>{node}</TableQueuePresentation>
      ) : kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{node}</ReceptionQueuePresentation>
      ) : (
        node
      ),
    );
    const row = ui.container.querySelector("[data-order-card-attendant]")!;
    expect(row.textContent).toBe("002Ruth");
    expect(
      ui.container.querySelectorAll("[data-order-card-attendant]"),
    ).toHaveLength(1);
    expect(
      ui.container.querySelector("[data-order-card-meta]")?.contains(row),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    expect(screen.getByText("Item do pedido")).toBeTruthy();
    expect(
      ui.container.querySelectorAll("[data-order-card-attendant]"),
    ).toHaveLength(1);
    expect(
      ui.container.querySelector("[data-order-card-attendant]")?.textContent,
    ).toBe("002Ruth");
  },
);
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => viewport.mobile }));

it.each(["counter", "table", "commercial", "reception"])(
  "DEC512 %s DEC537 mantém caixa do parcial e divisória acima do financeiro",
  (kind) => {
    const node = (
      <OrderSummaryCard
        operational
        compact
        queueLayout="grid"
        title="Pedido #508"
        counterSheet={kind === "counter"}
        itemCount={2}
        totalCents={12000}
        heading={<OperationalOrderHeading name="Cliente" />}
        facts={{
          itemSummary: "Pizza",
          basketNumbers: [],
          payment: {
            method: "mixed",
            cashChange: null,
            cashTenderCents: null,
            changeCents: null,
            receivedCents: 5000,
            balanceCents: 7000,
          },
        }}
      />
    );
    const { container } = render(
      kind === "table" ? (
        <TableQueuePresentation enabled>{node}</TableQueuePresentation>
      ) : kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{node}</ReceptionQueuePresentation>
      ) : (
        node
      ),
    );
    expect(screen.getByText("Parcial")).toBeTruthy();
    expect(screen.getByText("A pagar")).toBeTruthy();
    expect(
      container.querySelectorAll("[data-order-card-financial-divider]"),
    ).toHaveLength(1);
    expect(container.textContent).toMatch(
      /120,00.*Parcial.*50,00.*A pagar.*70,00/,
    );
    const countRow = container.querySelector("[data-order-card-item-total]")!;
    expect(countRow.textContent).toMatch(/02 itens.*120,00/);
    expect(countRow.querySelector("strong")?.textContent).toMatch(/120,00/);
    expect(
      countRow.querySelector("[data-order-card-item-total-divider]"),
    ).toBeTruthy();
    expect(
      container
        .querySelector("[data-order-card-balance]")
        ?.contains(screen.getByRole("button", { name: /Expandir pedido/ })),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    expect(screen.queryByText("02 itens")).toBeNull();
    expect(screen.getAllByText("Parcial")).toHaveLength(1);
    expect(screen.getAllByText("Saldo a pagar")).toHaveLength(1);
    expect(screen.queryByText(/Recebido ·/)).toBeNull();
    expect(
      container.querySelector("[data-order-card-financial-expanded]")
        ?.textContent,
    ).toMatch(/Total.*120,00.*Parcial.*50,00.*Saldo a pagar.*70,00/);
    expect(
      container.querySelector("[data-order-card-financial-expanded] strong")
        ?.textContent,
    ).toMatch(/120,00/);
    fireEvent.click(screen.getByRole("button", { name: /Recolher pedido/ }));
    expect(screen.getByText("02 itens")).toBeTruthy();
    expect(screen.getByText("A pagar")).toBeTruthy();
  },
);

it("DEC580 oculta a taxa no pedido quitado e a repõe quando há saldo", () => {
  function card(receivedCents: number) {
    return (
      <OrderSummaryCard
        operational
        counterSheet
        paymentByTotal
        queueLayout="list"
        title="Pedido #580"
        totalCents={2700}
        itemCount={1}
        facts={{
          itemSummary: "Pizza",
          basketNumbers: [],
          charges: {
            delivery: true,
            deliveryKnown: true,
            deliveryCents: 300,
            subtotalCents: 2400,
            discountCents: 0,
            totalCents: 2700,
            consistent: true,
          },
          payment: {
            method: "pix",
            cashChange: null,
            cashTenderCents: null,
            changeCents: null,
            receivedCents,
            balanceCents: 2700 - receivedCents,
          },
        }}
      />
    );
  }

  const { rerender } = render(card(2700));
  expect(screen.getByText("01 item")).toBeTruthy();
  expect(screen.getAllByText(/27,00/).length).toBeGreaterThan(0);
  expect(screen.queryByText(/Entrega/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
  expect(screen.queryByText("Entrega")).toBeNull();

  rerender(card(2000));
  expect(screen.getByText("Entrega")).toBeTruthy();
});

it.each([
  { received: [{ method: "cash", amountCents: 2700 }] as const, expected: "Pago · Dinheiro ·" },
  { received: [{ method: "pix", amountCents: 2700 }] as const, expected: "Pago · Pix ·" },
  { received: [] as const, expected: "Pago ·" },
])("DEC-ERP-726 prefere o recebimento comprovado na faixa de Acerto ($expected)", ({ received, expected }) => {
  const { container } = render(<OrderSummaryCard operational counterSheet compact queueLayout="list"
    title="Pedido #726" protocol="726" totalCents={2700} settlement={{ compact: true }}
    facts={{ itemSummary: "Lanche", basketNumbers: [],
      payment: { method: "credit", cashChange: null, cashTenderCents: null, changeCents: null },
      deliveryPayment: { totalCents: 2700, receivedCents: 2700, balanceCents: 0, received: [...received], remaining: [],
        status: "paid", tenderCents: null, changeCents: null, exactCash: false },
    }} />);
  const finance = container.querySelector("[data-order-card-settlement-finance] p");
  expect(finance?.textContent?.replace(/\s+/g, " ")).toBe(`${expected} R$ 27,00`);
  expect(screen.getByRole("button", { name: "Detalhes do pedido #726" }).getAttribute("aria-expanded")).toBe("false");
});

it("DEC600 mostra a taxa quitada e a forma escolhida só no Acerto expandido", () => {
  function PaidBadge() {
    const host = useOrderCardControls()?.counterPaymentStatusHost;
    return host
      ? createPortal(<span data-financial-tone="paid">Pago</span>, host)
      : null;
  }

  function card(deliveryKnown = true) {
    return (
      <OrderSummaryCard
        operational
        counterSheet
        deliveryFocus
        settlement={{ paymentMethod: "Cartão de crédito" }}
        queueLayout="list"
        title="Pedido 000004"
        totalCents={2700}
        itemCount={1}
        paymentControl={<PaidBadge />}
        facts={{
          itemSummary: "Alvorada Burguer",
          basketNumbers: [],
          charges: {
            delivery: true,
            deliveryKnown,
            deliveryCents: 300,
            subtotalCents: 2400,
            discountCents: 0,
            totalCents: 2700,
            consistent: true,
          },
          deliveryPayment: {
            totalCents: 2700,
            receivedCents: 2700,
            balanceCents: 0,
            received: [{ method: "credit", amountCents: 2700 }],
            remaining: [],
            status: "paid",
            tenderCents: null,
            changeCents: null,
            exactCash: false,
          },
        }}
      />
    );
  }

  const { container, rerender } = render(card());
  const badge = () => container.querySelector("[data-financial-tone=paid]");
  expect(badge()?.parentElement?.className).toBe("contents");
  expect(screen.queryByText("Forma escolhida")).toBeNull();
  expect(screen.queryByText("Entrega")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));

  expect(badge()?.parentElement?.className).toContain("[&>[data-financial-tone=paid]]:hidden");
  const finance = container.querySelector("[data-order-card-delivery-finance]");
  expect(finance?.textContent).toMatch(
    /Pago.*27,00.*Forma escolhida.*Cartão de crédito.*Subtotal.*24,00.*Entrega.*3,00.*Total do pedido.*27,00/,
  );
  expect(screen.getAllByText("Forma escolhida")).toHaveLength(1);

  rerender(card(false));
  expect(screen.queryByText("Entrega")).toBeNull();
});

it("DEC546 mantém Parcial junto ao total e o saldo abaixo no Delivery", () => {
  const { container } = render(
    <OrderSummaryCard
      operational
      counterSheet
      paymentByTotal
      queueLayout="list"
      title="Pedido #546"
      totalCents={5300}
      itemCount={1}
      facts={{
        itemSummary: "Pizza",
        basketNumbers: [],
        charges: {
          delivery: true,
          deliveryKnown: true,
          deliveryCents: 300,
          subtotalCents: 5000,
          discountCents: 0,
          totalCents: 5300,
          consistent: true,
        },
        payment: {
          method: "pix",
          cashChange: null,
          cashTenderCents: null,
          changeCents: null,
          receivedCents: 2000,
          balanceCents: 3300,
        },
      }}
    />,
  );
  function checkSummary() {
    const badge = container.querySelector("[data-order-card-partial-received]");
    expect(badge?.parentElement?.querySelector("strong")?.textContent).toMatch(
      /53,00/,
    );
    expect(badge?.textContent).toMatch(/Parcial.*20,00/);
    expect(
      container.querySelector("[data-order-card-balance]")?.textContent,
    ).toMatch(/33,00/);
  }
  checkSummary();
  const charges = container.querySelector("[data-order-charge-breakdown]");
  expect(charges?.children[0]?.textContent).toMatch(/01 item.*50,00/);
  expect(charges?.children[1]?.textContent).toMatch(/Entrega.*3,00/);
  expect(screen.getAllByText("01 item")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
  checkSummary();
});

describe("DEC502 linha de ações compartilhada", () => {
  function Addition() {
    const card = useOrderCardControls();
    return card?.detailsOpen && card.addItemsHost
      ? createPortal(<button>Adicionar itens</button>, card.addItemsHost)
      : null;
  }
  it.each(
    ["counter", "table", "reception", "commercial", "account"].flatMap((kind) =>
      [false, true].map((night) => [kind, night] as const),
    ),
  )(
    "%s mantém total acima e as ações na mesma linha; noite=%s",
    (kind, night) => {
      document.documentElement.classList.toggle("dark", night);
      const card = (
        <OrderSummaryCard
          operational
          counterSheet={kind === "counter"}
          accountOpen={kind === "account"}
          revealDetails
          title="Pedido #502"
          heading={<OperationalOrderHeading name="Cliente" />}
          totalCents={900}
          orderItems={<p>Item ativo</p>}
          footerAction={<button>Confirmar pedido</button>}
          actions={<Addition />}
        />
      );
      render(
        kind === "table" ? (
          <TableQueuePresentation enabled>{card}</TableQueuePresentation>
        ) : kind === "reception" ? (
          <ReceptionQueuePresentation enabled>
            {card}
          </ReceptionQueuePresentation>
        ) : (
          card
        ),
      );
      const add = screen.getByRole("button", { name: "Adicionar itens" });
      const confirm = screen.getByRole("button", { name: "Confirmar pedido" });
      const row = add.closest("[data-order-card-action-row]")!;
      expect(confirm.closest("[data-order-card-action-row]")).toBe(row);
      expect(row.querySelectorAll("button")).toHaveLength(2);
      const total = row
        .closest("[data-order-card-footer]")!
        .querySelector("[data-order-card-total]")!;
      expect(
        total.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(total.hasAttribute("data-order-card-total-divider")).toBe(true);
      expect(screen.getAllByText("R$ 9,00")).toHaveLength(1);
    },
  );
});

it("DEC514 separa a lista do Total somente quando a ficha mostra itens", () => {
  const card = (
    open: boolean,
    items: boolean,
    count = 1,
    paymentFirst = false,
  ) => (
    <OrderSummaryCard
      operational
      counterSheet
      queueLayout="grid"
      compact
      revealDetails={open}
      title="Pedido #514"
      itemCount={count}
      totalCents={900}
      readingPriority={paymentFirst ? "payment" : undefined}
      heading={<OperationalOrderHeading name="Cliente" />}
      orderItems={items ? <p>Item ativo</p> : undefined}
    />
  );
  const { container, rerender } = render(card(false, true));
  expect(container.querySelector("[data-order-card-total-divider]")).toBeNull();
  rerender(card(true, false));
  expect(container.querySelector("[data-order-card-total-divider]")).toBeNull();
  rerender(card(true, true, 0));
  expect(container.querySelector("[data-order-card-total-divider]")).toBeNull();
  rerender(card(true, true, 1, true));
  expect(container.querySelector("[data-order-card-total-divider]")).toBeNull();
  rerender(card(true, true));
  expect(
    container.querySelectorAll("[data-order-card-total-divider]"),
  ).toHaveLength(1);
  expect(screen.getByText("Item ativo")).toBeTruthy();
  expect(screen.getAllByText("R$ 9,00")).toHaveLength(1);
});

describe("DEC494 ficha nativa encontrada", () => {
  beforeEach(() => {
    localStorage.setItem("alvorada_order_queue_view", "grid");
    vi.stubGlobal("requestAnimationFrame", vi.fn());
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it("abre apenas o pedido da visita e respeita o recolhimento manual", () => {
    render(
      <OrderSearchVisitContext.Provider
        value={{
          order: { kind: "presencial", pedidoId: "wanted" as Id<"pedidos"> },
          onBack: vi.fn(),
        }}
      >
        <OrderSummaryCard
          operational
          counterSheet
          compact
          title="Pedido #000001"
          protocol="000001"
          orderIdentity="presencial:wanted"
          heading="Aister"
          orderItems={<p>Item encontrado</p>}
        />
        <OrderSummaryCard
          operational
          counterSheet
          compact
          title="Pedido #000002"
          protocol="000002"
          orderIdentity="presencial:neighbor"
          heading="Vizinho"
          orderItems={<p>Outro item</p>}
        />
      </OrderSearchVisitContext.Provider>,
    );
    expect(screen.getByText("Item encontrado")).toBeTruthy();
    expect(screen.queryByText("Outro item")).toBeNull();
    const collapse = screen.getByRole("button", { name: /Recolher.*000001/ });
    fireEvent.click(collapse);
    expect(
      screen.getByRole("button", { name: /Expandir.*000001/ }),
    ).toBeTruthy();
    expect(screen.queryByText("Item encontrado")).toBeNull();
  });
});

describe("DEC485 rolagem na expansão operacional", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("visualViewport", undefined);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      window.setTimeout(() => callback(performance.now()), 16),
    );
    vi.stubGlobal("cancelAnimationFrame", (id: number) =>
      window.clearTimeout(id),
    );
    localStorage.setItem("alvorada_order_queue_view", "grid");
    localStorage.setItem(tableQueueViewStorageKey, "grid");
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  function mount(kind: string, buttonTop = 720) {
    const card = (
      <OrderSummaryCard
        compact
        operational
        counterSheet={kind === "counter"}
        title="Pedido #000485"
        protocol="000485"
        totalCents={12100}
        heading={
          <OperationalOrderHeading
            name="Cliente"
            timestamp="2026-10-27T14:50:00Z"
          />
        }
        orderItems={<p>Itens carregados na ficha</p>}
        footerAction={<button>Confirmar pedido</button>}
      />
    );
    const ui = render(
      <>
        <main style={{ overflowY: "auto" }}>
          <p>Outro pedido acima da ficha expandida</p>
          {kind === "table" ? (
            <TableQueuePresentation enabled>{card}</TableQueuePresentation>
          ) : kind === "reception" ? (
            <ReceptionQueuePresentation enabled>
              {card}
            </ReceptionQueuePresentation>
          ) : (
            card
          )}
        </main>
        <footer data-operational-stage-footer>Próxima etapa</footer>
      </>,
    );
    const parent = ui.container.querySelector("main")!;
    const button = ui.container.querySelector<HTMLButtonElement>(
      "[data-order-card-primary-action] button",
    )!;
    const box = (top: number, height: number) =>
      ({
        top,
        bottom: top + height,
        left: 0,
        right: 360,
        width: 360,
        height,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect;
    Object.defineProperties(parent, {
      clientHeight: { value: 600 },
      scrollHeight: { value: 1800 },
    });
    vi.spyOn(parent, "getBoundingClientRect").mockReturnValue(box(100, 600));
    vi.spyOn(button, "getBoundingClientRect").mockImplementation(() =>
      box(buttonTop - parent.scrollTop, 44),
    );
    for (const total of ui.container.querySelectorAll<HTMLElement>(
      "[data-order-card-total]",
    ))
      vi.spyOn(total, "getBoundingClientRect").mockImplementation(() =>
        box(buttonTop - 55 - parent.scrollTop, 32),
      );
    vi.spyOn(
      ui.container.querySelector("footer")!,
      "getBoundingClientRect",
    ).mockReturnValue(box(690, 110));
    vi.spyOn(
      ui.container.querySelector("[data-operational-order-card]")!,
      "getBoundingClientRect",
    ).mockImplementation(() => box(buttonTop - 400 - parent.scrollTop, 700));
    const scroll = vi.fn(({ top }: { top: number }) => {
      parent.scrollTop += top;
    });
    Object.defineProperty(parent, "scrollBy", { value: scroll });
    return { ui, parent, button, scroll };
  }
  it.each(
    ["counter", "table", "reception", "operational"].flatMap((kind) =>
      [false, true].map((night) => [kind, night] as const),
    ),
  )(
    "%s DEC501 alinha pelo cliente após expandir, sem mover ao recolher; noite=%s",
    (kind, night) => {
      document.documentElement.classList.toggle("dark", night);
      const f = mount(kind);
      act(() => vi.advanceTimersByTime(500));
      expect(f.scroll).not.toHaveBeenCalled();
      const expand = screen.getByRole("button", {
        name: "Expandir pedido #000485",
      });
      expand.focus();
      fireEvent.click(expand);
      act(() => vi.advanceTimersByTime(800));
      expect(f.scroll).toHaveBeenCalledOnce();
      expect(
        f.ui.container
          .querySelector("[data-operational-order-card]")!
          .getBoundingClientRect().top,
      ).toBe(112);
      const collapse = screen.getByRole("button", {
        name: "Recolher pedido #000485",
      });
      expect(document.activeElement).toBe(collapse);
      f.scroll.mockClear();
      f.parent.scrollTop = 0;
      // Assistive activation can emit click without pointerdown or keydown.
      fireEvent.click(collapse);
      act(() => vi.advanceTimersByTime(1000));
      expect(f.scroll).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Expandir pedido #000485" }),
      );
    },
  );
  it("recolher antes da estabilização cancela a revelação pendente", () => {
    const f = mount("counter");
    fireEvent.click(
      screen.getByRole("button", { name: "Expandir pedido #000485" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #000485" }),
    );
    act(() => vi.advanceTimersByTime(3500));
    expect(f.scroll).not.toHaveBeenCalled();
  });
  it("preserva posição quando o cabeçalho já está alinhado", () => {
    const f = mount("counter", 512);
    fireEvent.click(
      screen.getByRole("button", { name: "Expandir pedido #000485" }),
    );
    act(() => vi.advanceTimersByTime(800));
    expect(f.scroll).not.toHaveBeenCalled();
  });
  it("não aciona rolagem operacional no resumo público", () => {
    const selected = vi.fn();
    const ui = render(
      <main style={{ overflowY: "auto" }}>
        <OrderSummaryCard
          compact
          title="Pedido público"
          totalCents={12100}
          onSelect={selected}
        />
      </main>,
    );
    const scroll = vi.fn();
    Object.defineProperty(ui.container.querySelector("main")!, "scrollBy", {
      value: scroll,
    });
    fireEvent.click(screen.getByRole("button"));
    act(() => vi.advanceTimersByTime(800));
    expect(selected).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("button", { name: /Expandir pedido/ }),
    ).toBeNull();
    expect(scroll).not.toHaveBeenCalled();
  });
});

it.each(["counter", "table", "reception", "operational"] as const)(
  "DEC482 %s DEC537 reserva metadados para relógio e conserva foco do expansor",
  (kind) => {
    localStorage.setItem("alvorada_order_queue_view", "grid");
    const changed = vi.fn();
    const card = (
      <OrderSummaryCard
        compact
        operational
        counterSheet={kind === "counter"}
        title="Pedido #000024"
        protocol="000024"
        itemCount={1}
        totalCents={6000}
        heading={
          <OperationalOrderHeading
            name="Cliente"
            timestamp="2026-10-27T14:50:00Z"
          />
        }
        actions={<button>Ações do pedido</button>}
        orderItems={<p>Item preservado</p>}
        onDetailsOpenChange={changed}
      />
    );
    const ui = render(
      kind === "table" ? (
        <TableQueuePresentation enabled>{card}</TableQueuePresentation>
      ) : kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{card}</ReceptionQueuePresentation>
      ) : (
        card
      ),
    );
    const meta = ui.container.querySelector("[data-order-card-meta]")!;
    const expand = screen.getByRole("button", {
      name: "Expandir pedido #000024",
    });
    expect(meta.contains(expand)).toBe(false);
    expand.focus();
    fireEvent.click(expand);
    const collapse = screen.getByRole("button", {
      name: "Recolher pedido #000024",
    });
    expect(meta.contains(collapse)).toBe(false);
    expect(
      ui.container
        .querySelector("[data-order-card-timestamp]")
        ?.contains(collapse),
    ).toBe(false);
    expect(document.activeElement).toBe(collapse);
    expect(collapse.getAttribute("aria-expanded")).toBe("true");
    expect(
      document.getElementById(collapse.getAttribute("aria-controls")!),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: /Recolher pedido/ }),
    ).toHaveLength(1);
    expect(screen.getByText("Item preservado")).toBeTruthy();
    fireEvent.click(collapse);
    const returned = screen.getByRole("button", {
      name: "Expandir pedido #000024",
    });
    expect(meta.contains(returned)).toBe(false);
    expect(document.activeElement).toBe(returned);
    expect(changed.mock.calls).toEqual([[true], [false]]);
  },
);

it("DEC482 sem metadados mantém navegação original e não inventa data", () => {
  localStorage.setItem("alvorada_order_queue_view", "grid");
  const { container } = render(
    <OrderSummaryCard
      compact
      operational
      title="Pedido sem horário"
      heading="Cliente"
      orderItems={<p>Itens preservados</p>}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
  expect(screen.getByRole("button", { name: /Recolher pedido/ })).toBeTruthy();
  expect(container.querySelector("time")).toBeNull();
  expect(
    container.querySelector("[data-order-card-heading-expansion]"),
  ).toBeNull();
});

it("DEC482 comanda aberta diretamente conserva os itens sem criar um expansor", () => {
  render(
    <OrderSummaryCard
      operational
      accountOpen
      title="Comanda"
      protocol="24"
      heading={<OperationalOrderHeading name="Cliente" />}
      orderItems={<p>Itens da comanda</p>}
    />,
  );
  expect(screen.getByText("Itens da comanda")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: /Expandir pedido|Recolher pedido/ }),
  ).toBeNull();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.removeItem("alvorada_order_queue_view");
  localStorage.removeItem(tableQueueViewStorageKey);
  document.documentElement.classList.remove("dark");
});
const facts = {
  itemSummary: "2 × Pizza M",
  itemCount: 2,
  basketNumbers: [],
  phone: "(69) 99999-1000",
  payment: {
    method: "credit",
    collectionAt: "delivery" as const,
    cashChange: null,
    cashTenderCents: null,
    changeCents: null,
  },
};
describe("DEC472 — ficha limpa do Balcão", () => {
  it.each(["grid", "list"])(
    "DEC476 %s resume horário e reúne status e quantidade até expandir",
    (layout) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-10-28T14:00:00Z"));
      localStorage.setItem("alvorada_order_queue_view", layout);
      const { container } = render(
        <OrderSummaryCard
          compact
          operational
          counterSheet
          title="Pedido #000024"
          protocol="000024"
          itemCount={2}
          totalCents={12000}
          heading={
            <OperationalOrderHeading
              name="Consumidor final"
              timestamp="2026-10-27T14:50:00.000Z"
            />
          }
          actions={<button>Ações do pedido</button>}
          orderItems={<p>Itens configurados</p>}
        >
          Aberto
        </OrderSummaryCard>,
      );
      const time = container.querySelector("time")!;
      expect(time.textContent).toBe("10:50");
      expect(time.dateTime).toBe("2026-10-27T14:50:00.000Z");
      expect(time.title).toContain("27/10/2026");
      expect(
        container.querySelector("[data-order-card-status-line]")?.textContent,
      ).toContain("Aberto·02 itens");
      const summary = container.querySelector("[data-order-card-summary]")!;
      expect(summary.textContent).toMatch(/R\$.*120,00/);
      expect(summary.textContent).not.toContain("02 itens");
      expect(screen.queryByText("Itens configurados")).toBeNull();
      const expand = screen.getByRole("button", {
        name: "Expandir pedido #000024",
      });
      expect(summary.contains(expand)).toBe(true);
      expect(
        container
          .querySelector("[data-order-card-header]")
          ?.contains(screen.getByRole("button", { name: "Ações do pedido" })),
      ).toBe(true);
      fireEvent.click(expand);
      expect(time.getAttribute("aria-label")).toBe("27/10 · 10:50");
      expect(time.querySelector("[data-order-card-date]")?.textContent).toBe(
        "27/10",
      );
      expect(screen.getByText("Itens configurados")).toBeTruthy();
      expect(screen.queryByText("02 itens")).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Recolher pedido #000024" }),
      );
      expect(time.textContent).toBe("10:50");
    },
  );
  it("DEC476 mantém o ano factual ao expandir um pedido antigo", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-28T14:00:00Z"));
    render(
      <OrderSummaryCard
        operational
        counterSheet
        title="Pedido antigo"
        heading={
          <OperationalOrderHeading
            name="Cliente"
            timestamp="2025-10-27T14:50:00Z"
          />
        }
      />,
    );
    expect(screen.getByText("10:50")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Expandir pedido Pedido antigo" }),
    );
    expect(
      screen.getByLabelText("27/10/2025 · 10:50", { selector: "time" }),
    ).toBeTruthy();
    expect(screen.getByText("27/10/2025")).toBeTruthy();
  });
  it("DEC475 preserva número, horário factual e divisória no cabeçalho compacto", () => {
    const { container } = render(
      <OrderSummaryCard
        operational
        counterSheet
        revealDetails
        title="Pedido #000024"
        protocol="000024"
        heading={
          <OperationalOrderHeading
            name="Consumidor final"
            timestamp="2026-10-27T14:50:00.000Z"
          />
        }
      >
        Aberto
      </OrderSummaryCard>,
    );
    expect(screen.getAllByText("Consumidor final")).toHaveLength(1);
    expect(container.querySelector("[data-order-customer-name]")).toBeTruthy();
    expect(container.querySelector("time")?.dateTime).toBe(
      "2026-10-27T14:50:00.000Z",
    );
    expect(screen.getByText("Pedido 000024")).toBeTruthy();
  });
  it("DEC473 mantém uma superfície financeira pelo menu e remove o bloco permanente", () => {
    render(
      <OrderSummaryCard
        operational
        counterSheet
        revealDetails
        title="Pedido #24"
        protocol="24"
        facts={facts}
        paymentControl={<span>Superfície financeira única</span>}
        orderItems={<p>Pizza</p>}
      />,
    );
    expect(screen.getAllByText("Superfície financeira única")).toHaveLength(1);
    expect(screen.queryByText("Pagamento")).toBeNull();
    expect(screen.getByText("(69) 99999-1000")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #24" }),
    );
    expect(screen.getAllByText("Superfície financeira única")).toHaveLength(1);
  });
  it.each(["grid", "list"])(
    "%s revela os itens na primeira abertura e mantém total abaixo deles",
    (layout) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      render(
        <OrderSummaryCard
          operational
          counterSheet
          title="Pedido #000024"
          protocol="000024"
          totalCents={6000}
          heading={
            <OperationalOrderHeading
              name="Consumidor final"
              timestamp="2026-10-27T14:50:00Z"
            />
          }
          orderItems={
            <InlineOrderSection title="Pedido" summary="01 item">
              <p>Pizza G · Tradicional / Moda Alvorada</p>
            </InlineOrderSection>
          }
          sections={<p>Suporte contextual</p>}
        >
          <span>Consumo no local · Aberto</span>
        </OrderSummaryCard>,
      );
      expect(
        screen.queryByText("Pizza G · Tradicional / Moda Alvorada"),
      ).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Expandir pedido #000024" }),
      );
      const item = screen.getByText("Pizza G · Tradicional / Moda Alvorada");
      expect(screen.queryByRole("button", { name: /^Pedido/ })).toBeNull();
      expect(screen.getAllByText(/R\$.*60,00/)).toHaveLength(1);
      expect(
        item.compareDocumentPosition(screen.getByText("Total")) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(screen.getAllByText("Consumo no local · Aberto")).toHaveLength(1);
    },
  );
});
describe("DEC471 — rascunho com ação única", () => {
  it.each(["grid", "list"])(
    "%s retoma sem expandir ou montar ações secundárias",
    (layout) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      const resume = vi.fn(),
        read = vi.fn();
      function Private() {
        useEffect(() => {
          read();
        }, []);
        return <p>Detalhe privado</p>;
      }
      render(
        <OrderSummaryCard
          compact
          operational
          draft
          revealDetails
          title="Pedido #000025"
          protocol="000025"
          onResumeDraft={resume}
          itemCount={0}
          totalCents={0}
          actions={<button>Cancelar pedido</button>}
          tools={<button>Conversa</button>}
          footerAction={<button>Encaminhar</button>}
          orderItems={<Private />}
        />,
      );
      expect(
        screen.queryByRole("button", { name: /Expandir|Recolher/ }),
      ).toBeNull();
      expect(screen.getAllByRole("button")).toHaveLength(1);
      expect(read).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Retomar pedido #000025" }),
      );
      expect(resume).toHaveBeenCalledOnce();
      expect(screen.queryByText("Detalhe privado")).toBeNull();
    },
  );
});
describe("DEC470 — cabeçalho compacto e rascunho factual", () => {
  it.each(
    (["grid", "list"] as const).flatMap((layout) =>
      (["standard", "reception", "table"] as const).flatMap((presentation) =>
        [false, true].map((night) => [layout, presentation, night] as const),
      ),
    ),
  )(
    "%s / %s / noite=%s identifica o rascunho no preço e preserva metadados",
    (layout, presentation, night) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      localStorage.setItem(tableQueueViewStorageKey, layout);
      document.documentElement.classList.toggle("dark", night);
      render(
        <ReceptionQueuePresentation enabled={presentation === "reception"}>
          <TableQueuePresentation enabled={presentation === "table"}>
            <OrderSummaryCard
              compact
              operational
              draft
              title="Pedido #000025"
              protocol="000025"
              itemCount={0}
              totalCents={0}
              footerLabel="Rascunho"
              heading={
                <OperationalOrderHeading
                  name="Aister"
                  timestamp="2026-10-27T14:51:00Z"
                />
              }
            />
          </TableQueuePresentation>
        </ReceptionQueuePresentation>,
      );
      const article = screen.getByRole("article", { name: "Pedido #000025" });
      expect(article.getAttribute("data-order-card-draft")).toBe("true");
      expect(screen.getAllByText("Rascunho")).toHaveLength(1);
      expect(
        article
          .querySelector("[data-order-card-summary]")
          ?.contains(screen.getByText("Rascunho")),
      ).toBe(true);
      expect(screen.queryByText("0 itens")).toBeNull();
      const meta = article.querySelector("[data-order-card-meta]")!;
      expect(
        meta.querySelector("[data-order-feedback-number]")?.textContent,
      ).toContain("#000025");
      expect(meta.querySelector("time")?.getAttribute("datetime")).toBe(
        "2026-10-27T14:51:00.000Z",
      );
      expect(
        meta.querySelectorAll("[data-order-card-meta-divider]"),
      ).toHaveLength(1);
    },
  );
  it("valor zero não identifica um pedido com item gratuito como rascunho", () => {
    const { rerender } = render(
      <OrderSummaryCard
        compact
        operational
        draft
        title="Pedido"
        protocol="25"
        itemCount={0}
        totalCents={0}
      />,
    );
    expect(screen.getByText("Rascunho")).toBeTruthy();
    rerender(
      <OrderSummaryCard
        compact
        operational
        title="Pedido"
        protocol="25"
        itemCount={1}
        totalCents={0}
      />,
    );
    expect(screen.queryByText("Rascunho")).toBeNull();
    expect(screen.getByText("01 item")).toBeTruthy();
    expect(
      screen.getByRole("article").hasAttribute("data-order-card-draft"),
    ).toBe(false);
  });
  it.each([undefined, "data inválida"])(
    "não cria divisória sem horário factual: %s",
    (timestamp) => {
      const { container } = render(
        <OrderSummaryCard
          compact
          operational
          title="Pedido"
          protocol="25"
          heading={
            <OperationalOrderHeading name="Cliente" timestamp={timestamp} />
          }
        />,
      );
      expect(screen.getByText("Pedido 25")).toBeTruthy();
      expect(
        container.querySelector("[data-order-card-meta-divider]"),
      ).toBeNull();
      expect(container.querySelector("time")).toBeNull();
    },
  );
  it("sem protocolo mantém o horário sem divisória órfã", () => {
    const { container } = render(
      <OperationalOrderHeading
        name="Cliente"
        timestamp="2026-10-27T14:51:00Z"
      />,
    );
    expect(container.querySelector("time")).toBeTruthy();
    expect(
      container.querySelector("[data-order-card-meta-divider]"),
    ).toBeNull();
  });
});
describe("DEC452 conta aberta", () => {
  it.each([false, true])(
    "itens imediatos, total abaixo e suporte apenas contextual, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(
        <OrderSummaryCard
          operational
          accountOpen
          title="Conta de Bruno"
          protocol="000008"
          heading={<OperationalOrderHeading name="Bruno" />}
          totalCents={3300}
          facts={facts}
          orderItems={
            <InlineOrderSection title="Pedido">
              <button>Editar Coca-Cola</button>
            </InlineOrderSection>
          }
          sections={<p>Histórico extenso</p>}
          accountActions={<button>Adicionar itens</button>}
          accountHistory={<p>Auditoria original</p>}
        />,
      );
      const item = screen.getByRole("button", { name: "Editar Coca-Cola" });
      expect(
        screen.queryByRole("button", { name: /Expandir pedido/ }),
      ).toBeNull();
      expect(screen.queryByRole("button", { name: "Pedido" })).toBeNull();
      expect(screen.queryByText("Histórico extenso")).toBeNull();
      expect(screen.queryByText("Auditoria original")).toBeNull();
      expect(
        screen.getByText(facts.phone).closest("[data-order-card-header-phone]"),
      ).toBeTruthy();
      expect(
        item.compareDocumentPosition(screen.getByText("Total")) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        screen.getAllByRole("button", { name: "Adicionar itens" }),
      ).toHaveLength(1);
    },
  );
});
describe("DEC442 ficha canônica de Servidos", () => {
  it.each(
    (["list", "grid"] as const).flatMap((layout) =>
      [false, true].map((night) => [layout, night] as const),
    ),
  )(
    "%s noite=%s mantém total e detalhes sem caixa interna",
    (layout, night) => {
      localStorage.setItem(tableQueueViewStorageKey, layout);
      document.documentElement.classList.toggle("dark", night);
      render(
        <TableQueuePresentation enabled>
          <OrderSummaryCard
            compact
            operational
            title="Pedido #000007"
            protocol="000007"
            totalCents={3300}
            facts={facts}
            heading={
              <OperationalOrderHeading
                name="Mesa 12"
                timestamp="2026-10-22T20:39:00Z"
                protocolSuffix="Salão"
              />
            }
            tools={<button>Conversa do pedido</button>}
            actions={<button>Opções da conta</button>}
            orderItems={
              <InlineOrderSection title="Pedido">
                <p>1 × Coca-Cola 600 ml</p>
              </InlineOrderSection>
            }
          />
        </TableQueuePresentation>,
      );
      const article = screen.getByRole("article", { name: "Pedido #000007" });
      expect(article.hasAttribute("data-table-order-card")).toBe(true);
      const summary = article.querySelector("[data-order-card-summary]")!;
      expect(summary.className).not.toContain("bg-");
      expect(summary.textContent).toContain("R$");
      expect(
        article.querySelector("[data-order-card-protocol]")?.textContent,
      ).toBe("Pedido 000007 · Salão");
      expect(screen.queryByText("1 × Coca-Cola 600 ml")).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Conversa do pedido" }),
      ).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Expandir pedido #000007" }),
      );
      expect(screen.getByText("1 × Coca-Cola 600 ml")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Conversa do pedido" }),
      ).toBeTruthy();
      expect(screen.queryByRole("button", { name: /^Pedido #/ })).toBeNull();
      expect(screen.getAllByText(/33,00/)).toHaveLength(1);
    },
  );
});
describe("DEC412 — leitura orientada à próxima ação", () => {
  it.each(
    (["grid", "list"] as const).flatMap((layout) =>
      [false, true].flatMap((night) =>
        (["order", "payment"] as const).map(
          (priority) => [layout, night, priority] as const,
        ),
      ),
    ),
  )("prioriza %s, noite=%s, conteúdo=%s", (layout, night, priority) => {
    localStorage.setItem("alvorada_order_queue_view", layout);
    document.documentElement.classList.toggle("dark", night);
    render(
      <OrderSummaryCard
        compact
        operational
        protocol="412"
        title="Pedido #412"
        facts={facts}
        readingPriority={priority}
        orderItems={
          <InlineOrderSection title="Pedido" defaultOpen>
            <p>2 × Pizza M · sem cebola</p>
          </InlineOrderSection>
        }
        footerAction={<button>Próxima ação</button>}
        sections={
          <>
            <InlineOrderSection title="Entrega">{null}</InlineOrderSection>
            <InlineOrderSection title="Histórico do pedido">
              {null}
            </InlineOrderSection>
          </>
        }
      />,
    );
    const expand = screen.queryByRole("button", {
      name: "Expandir pedido #412",
    });
    if (expand) {
      expect(screen.queryByText("2 × Pizza M · sem cebola")).toBeNull();
      expect(screen.queryByRole("region", { name: "Pagamento" })).toBeNull();
      fireEvent.click(expand);
    }
    const items = screen.getByText("2 × Pizza M · sem cebola");
    const payment = screen.getByRole("region", { name: "Pagamento" });
    const contact = screen.getByText(facts.phone);
    const action = screen.getByRole("button", { name: "Próxima ação" });
    const first = priority === "order" ? items : payment;
    const supporting = priority === "order" ? payment : items;
    for (const [before, after] of [
      [first, action],
      [action, supporting],
      [supporting, screen.getByRole("button", { name: "Entrega" })],
      [
        screen.getByRole("button", { name: "Entrega" }),
        screen.getByRole("button", { name: "Histórico do pedido" }),
      ],
    ]) {
      expect(
        before.compareDocumentPosition(after) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(
      contact.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Próxima ação" }),
    ).toHaveLength(1);
  });

  it("preserva a operação em andamento e seu feedback ao expandir e recolher", async () => {
    localStorage.setItem("alvorada_order_queue_view", "grid");
    const mounted = vi.fn(),
      unmounted = vi.fn();
    let finish!: () => void;
    const request = new Promise<void>((resolve) => {
      finish = resolve;
    });
    function Receipt() {
      const [state, setState] = useState("Conferido e recebido");
      useEffect(() => {
        mounted();
        return () => {
          unmounted();
        };
      }, []);
      return (
        <button
          disabled={state === "Salvando..."}
          onClick={async () => {
            setState("Salvando...");
            await request;
            setState("Recebimento confirmado");
          }}
        >
          {state}
        </button>
      );
    }
    render(
      <OrderSummaryCard
        compact
        operational
        title="Pedido #412"
        protocol="412"
        footerAction={<Receipt />}
        orderItems={<p>Itens para conferir</p>}
      />,
    );
    const button = screen.getByRole("button", { name: "Conferido e recebido" });
    fireEvent.click(button);
    fireEvent.click(
      screen.getByRole("button", { name: "Expandir pedido #412" }),
    );
    expect(screen.getByRole("button", { name: "Salvando..." })).toBe(button);
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #412" }),
    );
    expect(screen.getByRole("button", { name: "Salvando..." })).toBe(button);
    await act(async () => {
      finish();
      await request;
    });
    expect(screen.getByRole("button", { name: "Recebimento confirmado" })).toBe(
      button,
    );
    expect(mounted).toHaveBeenCalledOnce();
    expect(unmounted).not.toHaveBeenCalled();
  });
});
describe("DEC-360 — resumo móvel compartilhado", () => {
  it.each(["grid", "list"])(
    "DEC380: identificação, ferramentas, resumo e CTA separados em %s",
    (layout) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      const click = vi.fn();
      const { container } = render(
        <OrderSummaryCard
          compact
          operational
          protocol="380"
          title="Pedido #380"
          heading={
            <OperationalOrderHeading
              name="Aister"
              timestamp={Date.parse("2026-10-05T01:50:00Z")}
            />
          }
          itemCount={1}
          totalCents={2700}
          tools={<button onClick={click}>Imprimir</button>}
          footerAction={<button onClick={click}>Concluir preparo</button>}
        />,
      );
      const time = container.querySelector("time")!,
        tools = container.querySelector("[data-order-card-tools]")!,
        summary = container.querySelector("[data-order-card-summary]")!;
      expect(
        time.compareDocumentPosition(tools) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(time.closest("article")?.contains(tools)).toBe(true);
      if (layout === "grid")
        expect(
          container.querySelector("[data-order-card-status-row]")?.textContent,
        ).toContain("01 item");
      else
        expect(
          container.querySelectorAll("[data-order-card-count]"),
        ).toHaveLength(0);
      const amount =
        layout === "grid"
          ? summary
          : container.querySelector("[data-order-card-total]")!;
      expect(amount.textContent?.replace(/\s/g, " ")).toContain("R$ 27,00");
      const primary = screen.getByRole("button", { name: "Concluir preparo" });
      if (summary) expect(summary.contains(primary)).toBe(false);
      expect(
        container.querySelector("[data-order-card-footer]")?.contains(primary),
      ).toBe(true);
      if (layout === "grid")
        fireEvent.click(
          screen.getByRole("button", { name: "Expandir pedido #380" }),
        );
      fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
      fireEvent.click(primary);
      expect(click).toHaveBeenCalledTimes(2);
      expect(container.querySelector("button button")).toBeNull();
      localStorage.removeItem("alvorada_order_queue_view");
    },
  );
  beforeEach(() => {
    viewport.mobile = true;
  });
  it.each([false, true])(
    "mostra quatro resumos com ações diretas, sem carregar detalhes, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      const read = vi.fn(),
        accept = vi.fn(),
        chat = vi.fn(),
        select = vi.fn();
      function Private() {
        useEffect(() => {
          read();
        }, []);
        return <p>Itens completos</p>;
      }
      const { container } = render(
        <>
          {[1, 2, 3, 4].map((number) => (
            <OrderSummaryCard
              key={number}
              compact
              operational
              protocol={`00000${number}`}
              title={`Pedido #00000${number}`}
              onSelect={select}
              facts={facts}
              heading={
                <OperationalOrderHeading
                  name={`Cliente ${number}`}
                  timestamp={Date.parse("2026-10-13T22:38:00Z")}
                />
              }
              totalCents={5300}
              tools={
                <>
                  <button type="button">Imprimir pedido</button>
                  <button type="button" onClick={chat}>
                    Conversar com cliente
                  </button>
                </>
              }
              actions={<button type="button">Cancelar pedido</button>}
              footerAction={
                <button type="button" onClick={accept}>
                  Aceitar
                </button>
              }
              orderItems={
                <InlineOrderSection title="Pedido" summary="2 itens">
                  <Private />
                </InlineOrderSection>
              }
            />
          ))}
        </>,
      );
      expect(
        container.querySelectorAll('[data-order-card-compact="true"]'),
      ).toHaveLength(4);
      expect(
        screen.getAllByRole("button", { name: /^Expandir pedido/ }),
      ).toHaveLength(4);
      expect(screen.getAllByText(/^Pedido 00000[1-4]$/)).toHaveLength(4);
      expect(screen.queryByText(facts.phone)).toBeNull();
      expect(screen.queryByText("Crédito · na entrega")).toBeNull();
      expect(read).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getAllByRole("button", { name: "Conversar com cliente" })[0],
      );
      fireEvent.click(screen.getAllByRole("button", { name: "Aceitar" })[0]);
      expect(chat).toHaveBeenCalledOnce();
      expect(accept).toHaveBeenCalledOnce();
      expect(select).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getAllByRole("button", { name: /^Expandir pedido/ })[0],
      );
      expect(screen.getByText(facts.phone)).toBeTruthy();
      expect(read).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", { name: "Pedido #000001 · 2 itens" }),
      );
      expect(read).toHaveBeenCalledOnce();
      fireEvent.click(
        screen.getByRole("button", { name: "Recolher pedido #000001" }),
      );
      expect(screen.queryByText("Itens completos")).toBeNull();
      expect(screen.queryByText(facts.phone)).toBeNull();
      expect(container.querySelector("button button, button a")).toBeNull();
    },
  );
  it("não esconde alerta ao recolher nem o duplica ao expandir", () => {
    render(
      <OrderSummaryCard
        compact
        operational
        title="Pedido"
        attention={<p role="alert">Revisão necessária</p>}
        facts={facts}
      />,
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Recolher pedido/ }));
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
  it("revela revisão externa e mantém a visão desktop com fatos visíveis", () => {
    const view = render(
      <OrderSummaryCard compact operational title="Pedido" facts={facts} />,
    );
    expect(screen.queryByRole("link")).toBeNull();
    view.rerender(
      <OrderSummaryCard
        compact
        operational
        title="Pedido"
        facts={facts}
        revealDetails
      />,
    );
    expect(screen.getByText(facts.phone)).toBeTruthy();
    viewport.mobile = false;
    view.rerender(
      <OrderSummaryCard compact operational title="Pedido" facts={facts} />,
    );
    expect(screen.getByText(facts.phone)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Expandir pedido|Recolher pedido/ }),
    ).toBeNull();
  });
});
describe("DEC-342 — dados permanentes e três partes independentes", () => {
  it("mantém identificação, telefone, pagamento, impressão e conversa sem expansão global", () => {
    const select = vi.fn(),
      print = vi.fn(),
      chat = vi.fn(),
      menu = vi.fn();
    const { container } = render(
      <OrderSummaryCard
        operational
        title="Pedido #342"
        heading="Ana · 13h21"
        facts={facts}
        totalCents={5300}
        onSelect={select}
        tools={
          <>
            <button onClick={print}>Imprimir ficha da cozinha</button>
            <button onClick={chat}>Conversar com Ana</button>
          </>
        }
        actions={<button onClick={menu}>Ações do pedido</button>}
      />,
    );
    expect(screen.getByText("Ana · 13h21")).toBeTruthy();
    expect(screen.getByText(facts.phone)).toBeTruthy();
    expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pedido #342" })).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: /^Expandir pedido|^Recolher pedido/,
      }),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Pagamento" })).toBeTruthy();
    fireEvent.click(screen.getByText("Ana · 13h21"));
    const printing = screen.getByRole("button", {
        name: "Imprimir ficha da cozinha",
      }),
      conversation = screen.getByRole("button", { name: "Conversar com Ana" });
    fireEvent.click(printing);
    fireEvent.click(conversation);
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expect(print).toHaveBeenCalledOnce();
    expect(chat).toHaveBeenCalledOnce();
    expect(menu).toHaveBeenCalledOnce();
    expect(select).not.toHaveBeenCalled();
    expect(
      printing.compareDocumentPosition(conversation) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(container.querySelector("button button, button a")).toBeNull();
  });
  it("monta cada parte privada só no clique e mantém fatos e aceite visíveis ao abrir várias partes", () => {
    const read = vi.fn(),
      accept = vi.fn();
    function Private({ part }: { part: string }) {
      useEffect(() => {
        read(part);
      }, [part]);
      return <p>Detalhe {part}</p>;
    }
    render(
      <OrderSummaryCard
        operational
        title="Pedido #342"
        heading="Ana · 13h21"
        facts={facts}
        totalCents={5300}
        footerAction={<button onClick={accept}>Aceitar</button>}
        orderItems={
          <InlineOrderSection title="Pedido" summary="2 itens">
            <Private part="pedido" />
          </InlineOrderSection>
        }
        sections={
          <>
            <InlineOrderSection title="Entrega">
              <Private part="entrega" />
            </InlineOrderSection>
            <InlineOrderSection title="Histórico do pedido">
              <Private part="histórico" />
            </InlineOrderSection>
          </>
        }
      />,
    );
    expect(read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 2 itens" }));
    fireEvent.click(screen.getByRole("button", { name: "Entrega" }));
    expect(read.mock.calls.map(([part]) => part)).toEqual([
      "pedido",
      "entrega",
    ]);
    expect(screen.getByText("Ana · 13h21")).toBeTruthy();
    expect(screen.getByText(facts.phone)).toBeTruthy();
    expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
    expect(screen.getByText(/53,00/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Aceitar" }));
    expect(accept).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 2 itens" }));
    expect(screen.queryByText("Detalhe pedido")).toBeNull();
    expect(screen.getByText("Detalhe entrega")).toBeTruthy();
  });
  it("não monta antigos detalhes ou jornadas globais nem uma segunda conversa", () => {
    const mounted = vi.fn();
    function Legacy() {
      useEffect(() => {
        mounted();
      }, []);
      return <p>Conteúdo antigo</p>;
    }
    render(
      <OrderSummaryCard
        expanded
        title="Pedido antigo"
        expandedContent={<Legacy />}
        progress={<Legacy />}
        expandedProgress={<Legacy />}
        contact={<Legacy />}
      />,
    );
    expect(mounted).not.toHaveBeenCalled();
    expect(screen.queryByText("Conteúdo antigo")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("oferece contexto factual aos controles lazy sem duplicar Pedido ou cliente", () => {
    function Child() {
      const itemsProvided = useOrderItemsProvided();
      const factsProvided = useOrderFactsProvided();
      return (
        <p>
          {itemsProvided && factsProvided
            ? "Fatos já fornecidos"
            : "Fatos locais"}
        </p>
      );
    }
    render(
      <OrderSummaryCard
        operational
        title="Pedido"
        facts={facts}
        orderItems={
          <InlineOrderSection title="Pedido" summary="2 itens">
            <Child />
          </InlineOrderSection>
        }
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pedido 2 itens" }));
    expect(screen.getByText("Fatos já fornecidos")).toBeTruthy();
  });
  it("não inventa zero sem total e conserva o CTA autorizado", () => {
    render(
      <OrderSummaryCard
        operational
        title="Pedido sem total"
        footerAction={<button>Conferir</button>}
      />,
    );
    expect(screen.getByRole("button", { name: "Conferir" })).toBeTruthy();
    expect(screen.queryByText(/0,00/)).toBeNull();
  });
  it("mantém o card público como botão único com identificação e valor", () => {
    const select = vi.fn();
    const { container } = render(
      <OrderSummaryCard
        title="Pedido #000001"
        totalCents={5300}
        onSelect={select}
      >
        <span>Cliente fictício</span>
      </OrderSummaryCard>,
    );
    expect(container.querySelector("article")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button").style.length).toBe(0);
    expect(screen.getByRole("button").textContent).toContain("53,00");
    fireEvent.click(screen.getByRole("button", { name: "Pedido #000001" }));
    expect(select).toHaveBeenCalledOnce();
  });
  it("preserva os tokens e linhas legíveis somente no card interno", () => {
    const { container } = render(
      <OrderSummaryCard operational title="Pedido" />,
    );
    const card = container.querySelector("article")!;
    expect(card.style.getPropertyValue("--catalog-reading-text")).toBe(
      "calc(17px * var(--catalog-text-scale,1))",
    );
    expect(card.style.getPropertyValue("--catalog-text-title")).toBe(
      "calc(20px * var(--catalog-text-scale,1))",
    );
    expect(card.style.getPropertyValue("--catalog-order-money")).toBe(
      "calc(24px * var(--catalog-text-scale,1))",
    );
    expect(card.classList.contains("border-[1.5px]")).toBe(true);
    expect(
      document.documentElement.style.getPropertyValue("--catalog-reading-text"),
    ).toBe("");
  });
});

describe("DEC372 — ação fundamental separada da expansão", () => {
  beforeEach(() => {
    viewport.mobile = true;
    localStorage.setItem("alvorada_order_queue_view", "grid");
  });
  afterEach(() => localStorage.removeItem("alvorada_order_queue_view"));
  it.each([false, true])(
    "mantém recebimento acessível ao abrir e recolher sem montar detalhes antes, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      const read = vi.fn(),
        receive = vi.fn();
      function Private() {
        useEffect(() => {
          read();
        }, []);
        return <p>Conteúdo para conferência</p>;
      }
      const { container } = render(
        <OrderSummaryCard
          compact
          operational
          title="Pedido #372"
          protocol="372"
          itemCount={2}
          totalCents={5300}
          footerActionFullWidth
          footerAction={
            <button type="button" onClick={receive}>
              Receber pedido
            </button>
          }
          sections={<Private />}
        />,
      );
      expect(read).not.toHaveBeenCalled();
      const receiveButton = screen.getByRole("button", {
        name: "Receber pedido",
      });
      const expand = screen.getByRole("button", {
        name: "Expandir pedido #372",
      });
      expect(
        receiveButton
          .closest("[data-order-card-primary-footer]")
          ?.contains(expand),
      ).toBe(false);
      fireEvent.click(receiveButton);
      expect(receive).toHaveBeenCalledOnce();
      expect(read).not.toHaveBeenCalled();
      fireEvent.click(expand);
      expect(read).toHaveBeenCalledOnce();
      expect(
        screen.getAllByRole("button", { name: "Receber pedido" }),
      ).toHaveLength(1);
      fireEvent.click(
        screen.getByRole("button", { name: "Recolher pedido #372" }),
      );
      expect(screen.queryByText("Conteúdo para conferência")).toBeNull();
      expect(
        screen.getByRole("button", { name: "Receber pedido" }),
      ).toBeTruthy();
      expect(container.querySelector("button button")).toBeNull();
    },
  );
});

describe("DEC-343 — identificação factual das filas internas", () => {
  it("usa o dia de Rondônia mesmo próximo da meia-noite UTC e inclui ano de pedidos antigos", () => {
    const now = Date.parse("2026-10-13T03:55:00Z"); // Still 12/10 in Rondônia.
    expect(
      formatOperationalOrderTime(Date.parse("2026-10-12T22:38:00Z"), now),
    ).toBe("18:38");
    expect(
      formatOperationalOrderTime(Date.parse("2026-10-11T22:38:00Z"), now),
    ).toBe("11/10 · 18:38");
    expect(
      formatOperationalOrderTime(Date.parse("2025-10-11T22:38:00Z"), now),
    ).toBe("11/10/2025 · 18:38");
    expect(formatOperationalOrderTime(Number.NaN, now)).toBe("");
  });
  it("atualiza a identificação ao virar o dia com um único timer para vários cards", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-13T03:59:59.950Z"));
    render(
      <>
        <OperationalOrderHeading
          name="Ana"
          timestamp={Date.parse("2026-10-12T22:38:00Z")}
        />
        <OperationalOrderHeading
          name="Bia"
          timestamp={Date.parse("2026-10-12T23:38:00Z")}
        />
      </>,
    );
    expect(screen.getByText("18:38")).toBeTruthy();
    expect(vi.getTimerCount()).toBe(1);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByText("12/10 · 18:38")).toBeTruthy();
    expect(screen.getByText("12/10 · 19:38")).toBeTruthy();
    expect(vi.getTimerCount()).toBe(1);
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("recupera a data ao retornar à aba depois de suspensão e preserva o nome completo", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-12T18:00:00Z"));
    const customer = "Ana Maria de Albuquerque";
    render(
      <OperationalOrderHeading
        name={customer}
        timestamp="2026-10-12T17:38:00Z"
      />,
    );
    expect(screen.getByText("13:38")).toBeTruthy();
    vi.setSystemTime(new Date("2026-10-13T18:00:00Z"));
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.getByText("12/10 · 13:38")).toBeTruthy();
    expect(screen.getByText(customer).className).not.toContain("truncate");
  });
  it("mostra o protocolo factual na linha Pedido sem inventar a quantidade de um recorte", () => {
    const { container } = render(
      <OrderSummaryCard
        operational
        title="Pedido #000004"
        protocol="#000004"
        heading="Ana"
        tools={
          <>
            <button>Imprimir ficha da cozinha</button>
            <button>Conversar</button>
          </>
        }
        orderItems={
          <InlineOrderSection title="Pedido">
            <p>Recorte autorizado</p>
          </InlineOrderSection>
        }
      />,
    );
    const items = screen.getByRole("button", { name: "Pedido #000004" });
    expect(items.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(/0 itens/)).toBeNull();
    expect(screen.queryByText("Recorte autorizado")).toBeNull();
    const printing = screen.getByRole("button", {
      name: "Imprimir ficha da cozinha",
    });
    const conversation = screen.getByRole("button", { name: "Conversar" });
    expect(
      printing.compareDocumentPosition(conversation) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      printing.closest("[data-order-card-tools]")?.className,
    ).not.toContain("border-y");
    expect(container.querySelector("button button")).toBeNull();
  });
});
