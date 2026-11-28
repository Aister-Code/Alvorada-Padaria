// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CheckoutReviewTotals } from "./CheckoutReviewSummary";
afterEach(cleanup);
const payment = { method: "credit" as const, cashChange: null, cashAmount: "" };
describe("DEC-342 — totais canônicos preservados", () => {
  it("mantém o default público com subtotal, entrega e total", () => {
    render(
      <CheckoutReviewTotals
        totals={{ subtotalCents: 5000, freightCents: 300, totalCents: 5300 }}
        payment={payment}
      />,
    );
    expect(screen.getByText("Subtotal")).toBeTruthy();
    expect(screen.getByText("Entrega")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getByText(/53,00/)).toBeTruthy();
  });
  it("entrega interna não repete Total nem inventa frete zero se falta confirmação", () => {
    render(
      <CheckoutReviewTotals
        totals={{ subtotalCents: 5000, freightCents: null, totalCents: null }}
        payment={payment}
        showTotal={false}
        showPaymentDetails={false}
      />,
    );
    expect(screen.getByText("Subtotal")).toBeTruthy();
    expect(screen.getByText("Entrega")).toBeTruthy();
    expect(screen.getByText("A confirmar")).toBeTruthy();
    expect(screen.queryByText("Total")).toBeNull();
    expect(screen.queryByText(/^R\$\s*0,00$/)).toBeNull();
  });
});
