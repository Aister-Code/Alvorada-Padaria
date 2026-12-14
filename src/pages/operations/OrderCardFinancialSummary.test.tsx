// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { OrderCardFinancialSummary } from "./OrderCardFinancialSummary";
afterEach(cleanup);
it("mantém Parcial com o valor ao lado e reserva a linha seguinte para o saldo", () => {
  const { container, rerender } = render(
    <OrderCardFinancialSummary
      summary={{ totalCents: 12000, receivedCents: 5000, balanceCents: 7000 }}
    >
      <strong>R$ 70,00</strong>
    </OrderCardFinancialSummary>,
  );
  expect(screen.queryByText("Total")).toBeNull();
  expect(screen.getByText("Parcial")).toBeTruthy();
  expect(
    screen
      .getByText("Parcial")
      .parentElement?.querySelector('svg[aria-hidden="true"]'),
  ).toBeTruthy();
  expect(screen.getByText("A pagar")).toBeTruthy();
  expect(screen.getByText("Parcial").parentElement?.textContent).toMatch(
    /Parcial.*50,00/,
  );
  expect(container.textContent).toMatch(/Parcial.*50,00.*A pagar.*70,00/);
  expect(container.textContent).not.toMatch(/−|Saldo pendente/);
  expect(screen.queryByText("Pago")).toBeNull();
  rerender(
    <OrderCardFinancialSummary
      summary={{ totalCents: 12000, receivedCents: 5000, balanceCents: 7000 }}
      expanded
    >
      <strong>R$ 70,00</strong>
    </OrderCardFinancialSummary>,
  );
  expect(container.textContent).toMatch(
    /Total.*120,00.*Parcial.*50,00.*Saldo a pagar.*70,00/,
  );
  expect(screen.getAllByText("Saldo a pagar")).toHaveLength(1);
  expect(screen.getByText(/120,00/).tagName).toBe("STRONG");
});
