// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { OrderDeliveryPayment, OrderPreparationPayment } from "./OrderDeliveryPayment";
import { buildDeliveryPayment } from "@/convex/operations/orderDeliveryModel";
import { formatCheckoutMoney as money } from "./checkoutPayment";
import { writeFileSync } from "node:fs";
import path from "node:path";
afterEach(cleanup);

it.each(["credit", "debit"] as const)("DEC625 compacta %s na linha expandida sem alterar os valores recebidos", (method) => {
  const preference = { method, cashChange: null, cashTenderCents: null, changeCents: null };
  const payment = buildDeliveryPayment(2700, preference, null);
  const original = JSON.stringify(payment);
  const ui = render(<OrderPreparationPayment preference={preference} payment={payment} inline />);
  expect(screen.getByText(method === "credit" ? "Crédito" : "Débito")).toBeTruthy();
  expect(screen.getByText("Na entrega")).toBeTruthy();
  expect(ui.container.querySelector("[data-preparing-payment-inline]")).toBeTruthy();
  expect(JSON.stringify(payment)).toBe(original);
});

function snapshotPreparationPayment(name: string, container: HTMLElement) {
  if (process.env.RECEPTION250_SNAPSHOTS) {
    writeFileSync(path.join(process.env.RECEPTION250_SNAPSHOTS, `alvorada-payment624-${name}.html`), container.innerHTML);
  }
}

it.each(["pix", "credit", "debit", "cash"] as const)(
  "DEC624 mostra %s pendente e pago conforme o recebimento registrado",
  (method) => {
    const preference = {
      method, cashChange: method === "cash" ? "exact" as const : null,
      cashTenderCents: null, changeCents: null,
    };
    const labels = { pix: "Pix", credit: "Cartão de crédito", debit: "Cartão de débito", cash: "Dinheiro" };
    const ui = render(<OrderPreparationPayment
      preference={preference}
      payment={buildDeliveryPayment(2700, preference, null)}
    />);
    expect(screen.getByText(labels[method])).toBeTruthy();
    expect(screen.getByText(method === "pix" ? "Aguardando" : "Na entrega")).toBeTruthy();
    expect(screen.queryByText("Pago")).toBeNull();
    if (method === "cash") expect(screen.getByText("Sem troco")).toBeTruthy();
    snapshotPreparationPayment(method === "pix" ? "pix_pending" : method === "cash" ? "cash_exact" : `${method}_delivery`, ui.container);
    ui.rerender(<OrderPreparationPayment
      preference={preference}
      payment={buildDeliveryPayment(2700, preference, { receipt: { method, amountCents: 2700 } })}
    />);
    expect(screen.getByText("Pago").closest("[data-financial-tone]")?.getAttribute("data-financial-tone")).toBe("paid");
    expect(screen.queryByText("Na entrega")).toBeNull();
    expect(screen.queryByText("Sem troco")).toBeNull();
    snapshotPreparationPayment(`${method}_paid`, ui.container);
  },
);

it.each(["pending", "partial", "paid"] as const)(
  "DEC624 discrimina parcelas do pagamento dividido %s",
  (state) => {
    const preference = {
      method: "pix" as const, cashChange: "exact" as const, cashTenderCents: null, changeCents: 0,
      portions: [{ method: "pix" as const, amountCents: 1000 }, { method: "cash" as const, amountCents: 1700 }],
    };
    const record = state === "pending" ? null : {
      receipt: { method: "pix" as const, amountCents: 1000 },
      ...(state === "paid" ? { supplements: [{ method: "cash" as const, amountCents: 1700 }] } : {}),
    };
    const ui = render(<OrderPreparationPayment
      preference={preference}
      payment={buildDeliveryPayment(2700, preference, record)}
    />);
    expect(screen.getByText("Dividido")).toBeTruthy();
    expect(screen.getByText({ pending: "A receber", partial: "Parcial", paid: "Pago" }[state])).toBeTruthy();
    snapshotPreparationPayment(`split_${state}`, ui.container);
    const details = ui.container.querySelector("[data-preparing-payment-details]")!;
    if (state === "paid") {
      expect(details.textContent).toContain(`Pix · ${money(1000)} + Dinheiro · ${money(1700)}`);
      expect(details.textContent).not.toContain("a receber");
    } else {
      expect(details.textContent).toContain(`Pix · ${money(1000)} ${state === "partial" ? "recebido" : "a receber"}`);
      expect(details.textContent).toContain(`Dinheiro · ${money(1700)} ${state === "partial" ? "a receber" : "na entrega"}`);
      expect(screen.queryByText("Pago")).toBeNull();
    }
  },
);

it("DEC624 mostra o troco registrado e distingue Pix na entrega do Pix no balcão", () => {
  const cash = { method: "cash" as const, cashChange: "change" as const, cashTenderCents: 5000, changeCents: 2300 };
  const ui = render(<OrderPreparationPayment preference={cash} payment={buildDeliveryPayment(2700, cash, null)} />);
  expect(screen.getByText(/Troco para R\$\s50,00 · Devolver R\$\s23,00/)).toBeTruthy();
  snapshotPreparationPayment("cash_change", ui.container);
  const pix = { method: "pix" as const, cashChange: null, cashTenderCents: null, changeCents: null };
  ui.rerender(<OrderPreparationPayment preference={{ ...pix, collectionAt: "delivery" }} payment={buildDeliveryPayment(2700, pix, null)} />);
  expect(screen.getByText("Na entrega")).toBeTruthy();
  snapshotPreparationPayment("pix_delivery", ui.container);
  ui.rerender(<OrderPreparationPayment preference={{ ...pix, collectionAt: "counter" }} payment={buildDeliveryPayment(2700, pix, null)} />);
  expect(screen.getByText("Aguardando")).toBeTruthy();
});

it.each(["dinheiro", "cartao_credito", "cartao_debito"])(
  "DEC624 identifica a forma legada %s",
  (method) => {
    const preference = { method, cashChange: null, cashTenderCents: null, changeCents: null };
    const names = { dinheiro: "Dinheiro", cartao_credito: "Cartão de crédito", cartao_debito: "Cartão de débito" };
    render(<OrderPreparationPayment preference={preference} />);
    expect(screen.getByText(names[method as keyof typeof names])).toBeTruthy();
    expect(screen.queryByText("Pago")).toBeNull();
  },
);

it("DEC624 usa o recebimento real, mostra conferência para pendências e suporta forma a definir", () => {
  const preference = { method: "pix" as const, cashChange: null, cashTenderCents: null, changeCents: null };
  const receipt = { receipt: { method: "cash" as const, amountCents: 2700 } };
  const ui = render(<OrderPreparationPayment preference={preference} payment={buildDeliveryPayment(2700, preference, receipt)} />);
  expect(screen.getByText("Dinheiro")).toBeTruthy();
  expect(screen.getByText("Pago")).toBeTruthy();
  ui.rerender(<OrderPreparationPayment preference={preference} payment={buildDeliveryPayment(2700, preference, { ...receipt, issue: {} })} />);
  expect(screen.getByText("Conferir").closest("[data-financial-tone]")?.getAttribute("data-financial-tone")).toBe("warning");
  expect(screen.getByText("Recebimento precisa de revisão")).toBeTruthy();
  snapshotPreparationPayment("attention", ui.container);
  expect(screen.queryByText("Pago")).toBeNull();
  ui.rerender(<OrderPreparationPayment />);
  expect(screen.getByText("Pagamento a definir")).toBeTruthy();
  expect(ui.container.querySelector("[data-financial-tone]")).toBeNull();
  snapshotPreparationPayment("undefined", ui.container);
});
it("DEC530 separa métodos no cabeçalho e valores de troco no financeiro", () => {
  const payment = buildDeliveryPayment(
    12000,
    { method: "cash", cashChange: "change", cashTenderCents: 10000 },
    { receipt: { method: "pix", amountCents: 5000 } },
  );
  const ui = render(
    <>
      <section aria-label="Cabeçalho">
        <OrderDeliveryPayment payment={payment} placement="methods" />
      </section>
      <section aria-label="Financeiro">
        <OrderDeliveryPayment payment={payment} placement="change" />
      </section>
    </>,
  );
  const header = screen.getByRole("region", { name: "Cabeçalho" }),
    footer = screen.getByRole("region", { name: "Financeiro" });
  expect(header.textContent).toMatch(/RecebidoPix.*Na entregaDinheiro/);
  expect(header.textContent).not.toMatch(/\d/);
  expect(footer.textContent).toMatch(/100,00.*30,00/);
  expect(footer.textContent).not.toMatch(/Pix|Recebido|Na entrega/);
  ui.rerender(
    <OrderDeliveryPayment
      payment={{ ...payment, tenderCents: null, changeCents: null }}
      placement="change"
    />,
  );
  expect(ui.container.textContent).toBe("");
});
it.each([false, true])(
  "DEC529 distingue recebido e cobrança sem repetir totais, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    render(
      <OrderDeliveryPayment
        payment={buildDeliveryPayment(
          12000,
          { method: "cash", cashChange: "change", cashTenderCents: 10000 },
          { receipt: { method: "pix", amountCents: 5000 } },
        )}
      />,
    );
    expect(screen.getByText("Recebido").parentElement?.textContent).toBe(
      "RecebidoPix",
    );
    expect(screen.getByText("Na entrega").parentElement?.textContent).toContain(
      "Dinheiro · A receber",
    );
    expect(screen.getByText(/Troco para/).textContent).toMatch(/100,00.*30,00/);
    expect(screen.queryByText(/120,00|70,00|50,00/)).toBeNull();
    document.documentElement.classList.remove("dark");
  },
);
it("DEC529 quitação não mostra cobrança futura e problema não declara recebimento", () => {
  const ui = render(
    <OrderDeliveryPayment
      payment={buildDeliveryPayment(5000, null, {
        receipt: { method: "pix", amountCents: 5000 },
      })}
    />,
  );
  expect(screen.queryByText("Na entrega")).toBeNull();
  ui.rerender(
    <OrderDeliveryPayment
      payment={buildDeliveryPayment(5000, null, {
        receipt: { method: "pix", amountCents: 5000 },
        issue: {},
      })}
    />,
  );
  expect(screen.getByText("Conferir pagamento")).toBeTruthy();
  expect(screen.queryByText("Recebido")).toBeNull();
});
