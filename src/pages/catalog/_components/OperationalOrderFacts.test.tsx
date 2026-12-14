// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  OperationalOrderAddress,
  OperationalOrderFacts,
  operationalWhatsAppHref,
} from "./OperationalOrderFacts";
import { OrderSummaryCard, OperationalOrderHeading } from "./OrderSummaryCard";
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
afterEach(cleanup);
it.each([
  ["(69) 99999-1000", "https://wa.me/5569999991000"],
  ["55 69 99999-1000", "https://wa.me/5569999991000"],
  ["+55 (69) 99999-1000", "https://wa.me/5569999991000"],
  ["", null],
  ["123", null],
  ["javascript:12345678900", null],
])(
  "DEC537 WhatsApp usa somente o celular cadastrado: %s",
  (phone, expected) => {
    expect(operationalWhatsAppHref(phone)).toBe(expected);
  },
);
it("DEC537 endereço e WhatsApp ficam acessíveis na ficha Delivery recolhida", () => {
  localStorage.setItem("alvorada_order_queue_view", "grid");
  const ui = render(
    <OrderSummaryCard
      operational
      compact
      queueLayout="grid"
      title="Pedido #537"
      protocol="537"
      itemCount={1}
      totalCents={900}
      heading={<OperationalOrderHeading name="Ana" timestamp={Date.now()} />}
      facts={{
        itemSummary: "Misto",
        basketNumbers: [],
        phone: "(69) 99999-1000",
        deliveryAddress: {
          logradouro: "Rua Teste",
          numero: "12",
          bairro: "Centro",
        },
      }}
      orderItems={<p>Item da Ana</p>}
    />,
  );
  const link = screen.getByRole("link", { name: "Abrir WhatsApp do cliente" });
  expect(link.getAttribute("href")).toBe("https://wa.me/5569999991000");
  expect(link.getAttribute("href")).not.toContain("text=");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toContain("noopener");
  expect(
    ui.container.querySelector("[data-order-card-header-address]")?.textContent,
  ).toContain("Rua Teste, 12 · Centro");
  expect(screen.queryByText("Item da Ana")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
  expect(
    screen
      .getByRole("link", { name: `Abrir WhatsApp do cliente: (69) 99999-1000` })
      .getAttribute("href"),
  ).toBe("https://wa.me/5569999991000");
  fireEvent.click(screen.getByRole("button", { name: /Recolher pedido/ }));
  expect(
    screen.getAllByRole("link", { name: "Abrir WhatsApp do cliente" }),
  ).toHaveLength(1);
  localStorage.removeItem("alvorada_order_queue_view");
});
it.each([
  "Alvorada do Oeste",
  "ALVORADA D'OESTE",
  " alvorada do oeste ",
  undefined,
])("DEC529 omite cidade local ou ausente: %s", (cidade) => {
  const ui = render(
    <OperationalOrderAddress
      address={{
        logradouro: "Rua de teste",
        numero: "12",
        bairro: "Centro",
        cidade,
        uf: "RO",
      }}
    />,
  );
  expect(screen.getByText("Rua de teste, 12")).toBeTruthy();
  expect(ui.container.querySelector("[data-order-card-other-city]")).toBeNull();
});
it("DEC529 destaca outra cidade explicitamente registrada e preserva referência", () => {
  const ui = render(
    <OperationalOrderAddress
      address={{
        logradouro: "Rua de teste",
        numero: "12",
        bairro: "Centro",
        cidade: "Ji-Paraná",
        uf: "RO",
        referencia: "Portão azul",
      }}
    />,
  );
  expect(
    ui.container.querySelector("[data-order-card-other-city]")?.textContent,
  ).toBe("Outra cidade · Ji-Paraná / RO");
  expect(screen.getByText("Referência: Portão azul")).toBeTruthy();
});
it("DEC509 não repete o saldo comunicado na ficha, mantendo método e consulta", () => {
  render(
    <OperationalOrderFacts
      financialSummaryProvided
      facts={{
        payment: {
          method: "pix",
          cashChange: null,
          cashTenderCents: null,
          changeCents: null,
          receivedCents: 5000,
          balanceCents: 7000,
        },
      }}
      paymentControl={<button>Receber pagamento</button>}
    />,
  );
  expect(screen.getByText("Pix")).toBeTruthy();
  expect(screen.queryByText(/Recebido ·|Falta/)).toBeNull();
  expect(
    screen.getByRole("button", { name: "Receber pagamento" }),
  ).toBeTruthy();
});
it("DEC472 compacto mantém pagamento factual e consulta contextual sem declarar recebimento", () => {
  render(
    <OperationalOrderFacts
      compact
      facts={{
        payment: {
          method: "pix",
          cashChange: null,
          cashTenderCents: null,
          changeCents: null,
        },
      }}
    />,
  );
  expect(screen.getByText("Pix")).toBeTruthy();
  expect(screen.queryByText(/Recebido|Pago/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Pagamento" }));
  expect(
    screen
      .getByRole("button", { name: "Pagamento" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
});
it("DEC412: permite pagamento antes do contato preservando valores e controle", () => {
  const onOpen = vi.fn();
  render(
    <OperationalOrderFacts
      paymentFirst
      facts={{
        phone: "69999991000",
        payment: {
          method: "pix",
          cashChange: null,
          cashTenderCents: null,
          changeCents: null,
          receivedCents: 1000,
          balanceCents: 2000,
        },
      }}
      onPaymentOpenChange={onOpen}
    />,
  );
  const payment = screen.getByRole("region", { name: "Pagamento" });
  const contact = screen.getByRole("link", { name: "69999991000" });
  expect(
    payment.compareDocumentPosition(contact) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByText(/Recebido ·.*10,00.*Falta.*20,00/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Pagamento" }));
  expect(onOpen).toHaveBeenCalledWith(true);
});
const payment = {
  method: "cash",
  cashChange: null,
  cashTenderCents: null,
  changeCents: null,
};
describe("DEC-342 — fatos permanentes comprovados", () => {
  it("mostra telefone inteiro e método/local comprovado sem exigir abertura", () => {
    render(
      <OperationalOrderFacts
        facts={{
          phone: "(69) 99999-1000",
          payment: { ...payment, method: "credit", collectionAt: "delivery" },
        }}
      />,
    );
    expect(
      screen
        .getByRole("link", { name: "(69) 99999-1000" })
        .getAttribute("href"),
    ).toBe("tel:69999991000");
    expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Pagamento" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(screen.queryByText(/Pago|Recebido|Sem troco/)).toBeNull();
  });
  it("apresenta todos os valores de troco registrados sem marcar pagamento como recebido", () => {
    render(
      <OperationalOrderFacts
        facts={{
          payment: {
            ...payment,
            cashChange: "change",
            cashTenderCents: 10000,
            changeCents: 4700,
            collectionAt: "counter",
          },
        }}
      />,
    );
    expect(screen.getByText("Dinheiro · no balcão")).toBeTruthy();
    expect(screen.getByText(/Troco para.*100,00/)).toBeTruthy();
    expect(screen.getByText(/Troco ·.*47,00/)).toBeTruthy();
    expect(screen.queryByText("Sem troco")).toBeNull();
    expect(screen.queryByText(/Pago|Recebido/)).toBeNull();
  });
  it("omite contexto e troco desconhecidos e conserva forma legada", () => {
    render(
      <OperationalOrderFacts
        facts={{ payment: { ...payment, method: "voucher legado" } }}
      />,
    );
    expect(screen.getByText("voucher legado")).toBeTruthy();
    expect(
      screen.queryByText(/na mesa|na entrega|no balcão|Sem troco|Troco|Pago/),
    ).toBeNull();
  });
  it("só apresenta Sem troco quando o snapshot contém essa escolha", () => {
    const view = render(<OperationalOrderFacts facts={{ payment }} />);
    expect(screen.queryByText("Sem troco")).toBeNull();
    view.rerender(
      <OperationalOrderFacts
        facts={{ payment: { ...payment, cashChange: "exact" } }}
      />,
    );
    expect(screen.getByText("Sem troco")).toBeTruthy();
    expect(screen.queryByText(/Troco para/)).toBeNull();
  });
  it("não inventa método/telefone em projeção ausente", () => {
    const { container } = render(<OperationalOrderFacts />);
    expect(container.innerHTML).toBe("");
  });
  it("mostra apenas endereço cadastrado, sem repetir nome ou telefone", () => {
    render(
      <OperationalOrderAddress
        address={{
          logradouro: "Rua Um",
          numero: "10",
          bairro: "Centro",
          complemento: "Casa azul",
          referencia: "Perto da escola",
        }}
      />,
    );
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(screen.getByText("Centro")).toBeTruthy();
    expect(screen.getByText("Complemento: Casa azul")).toBeTruthy();
    expect(screen.getByText("Referência: Perto da escola")).toBeTruthy();
    expect(screen.queryByText("Seus dados")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("DEC412 — fatos de apoio sem bordas extras", () => {
  it("conserva contato e pagamento nos dois temas sem recriar divisórias de seção", () => {
    const { container } = render(
      <OrderSummaryCard
        title="Pedido de Ana"
        operational
        heading={<OperationalOrderHeading name="Ana" />}
        facts={{
          itemSummary: "",
          basketNumbers: [],
          phone: "+55 (69) 99999-1000",
          payment: { ...payment, method: "credit", collectionAt: "delivery" },
        }}
      />,
    );
    const phone = screen.getByText("+55 (69) 99999-1000");
    const line = phone.closest("[data-order-card-header-phone]")!;
    const header = container.querySelector("[data-order-card-header]")!;
    const method = screen.getByRole("region", { name: "Pagamento" });
    expect(header.contains(line)).toBe(true);
    expect(
      line.compareDocumentPosition(method) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /Abrir WhatsApp do cliente/ })
        .getAttribute("href"),
    ).toBe("https://wa.me/5569999991000");
    expect(container.querySelector("a[href^='tel:']")).toBeNull();
    expect(method.textContent).toBe("Crédito · na entrega");
    expect(screen.getByRole("button", { name: "Pagamento" })).toBeTruthy();
    expect(container.querySelector("time")).toBeNull();
  });

  it("sem telefone, mostra somente o bloco de pagamento e seus valores completos", () => {
    render(
      <OperationalOrderFacts
        facts={{
          payment: {
            ...payment,
            cashChange: "change",
            cashTenderCents: 10000,
            changeCents: 4700,
          },
        }}
      />,
    );
    const method = screen.getByRole("region", { name: "Pagamento" });
    expect(method.parentElement?.children).toHaveLength(1);
    expect(
      method.querySelector("section")?.classList.contains("border-t"),
    ).toBe(false);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/Troco para.*100,00/)).toBeTruthy();
    expect(screen.getByText(/Troco ·.*47,00/)).toBeTruthy();
    expect(screen.queryByText(/Pago|Recebido/)).toBeNull();
  });

  it("sem pagamento, conserva o contato sem criar uma seção vazia", () => {
    const view = render(
      <OperationalOrderFacts facts={{ phone: "69999991000" }} />,
    );
    const contact = screen.getByRole("link", { name: "69999991000" });
    expect(contact.parentElement?.children).toHaveLength(1);
    expect(contact.classList.contains("border-t")).toBe(true);
    expect(screen.queryByRole("region", { name: "Pagamento" })).toBeNull();
    view.rerender(<OperationalOrderFacts facts={{}} />);
    expect(view.container.innerHTML).toBe("");
    view.rerender(<OperationalOrderFacts />);
    expect(view.container.innerHTML).toBe("");
  });
});
