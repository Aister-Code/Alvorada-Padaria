// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OrderFinancialBreakdown } from "./OrderFinancialBreakdown";
const charges = {
  subtotalCents: 12000,
  deliveryCents: 300,
  discountCents: 0,
  totalCents: 12300,
  delivery: true,
  deliveryKnown: true,
  consistent: true,
};
afterEach(cleanup);
it.each([false, true])(
  "DEC543 taxa permanece explicita sem motinha, compact=%s",
  (compact) => {
    const { container } = render(
      <OrderFinancialBreakdown charges={charges} compact={compact} />,
    );
    expect(container.textContent).toContain("Entrega");
    expect(container.textContent).toContain("3,00");
    expect(container.querySelector("svg")).toBeNull();
    if (!compact) expect(container.textContent).toContain("120,00");
  },
);
describe("DEC541 discriminação da entrega", () => {
  it("mostra itens e entrega uma vez sem repetir total ou saldo", () => {
    render(<OrderFinancialBreakdown charges={charges} />);
    expect(screen.getByText("Subtotal")).toBeTruthy();
    expect(screen.getByText("Entrega")).toBeTruthy();
    expect(screen.getAllByText(/3,00/)).toHaveLength(1);
    expect(screen.queryByText("Total")).toBeNull();
    expect(screen.queryByText(/Saldo/)).toBeNull();
  });
  it("não apresenta taxa não cotada como entrega grátis", () => {
    render(
      <OrderFinancialBreakdown
        charges={{ ...charges, deliveryKnown: false, deliveryCents: 0 }}
        compact
      />,
    );
    expect(screen.getByText("Entrega a confirmar")).toBeTruthy();
    expect(screen.queryByText(/0,00/)).toBeNull();
  });
  it("retirada e consumo não recebem informação de entrega", () => {
    const { container } = render(
      <OrderFinancialBreakdown
        charges={{ ...charges, delivery: false, deliveryCents: 0 }}
      />,
    );
    expect(container.textContent).toBe("");
  });
});
