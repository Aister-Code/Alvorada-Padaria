// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CashSectorSales } from "./CashSectorSales";

const reads = vi.hoisted(() => vi.fn());
vi.mock("../../operations/courierPeriodApi", () => ({
  useCourierMinute: () => Date.parse("2026-12-02T12:00:00-04:00") / 60_000,
}));
vi.mock("convex/react", () => ({ useQueries: reads }));
afterEach(cleanup);

it("DEC-ERP-714 atualiza as vendas com período, unidade e setor", () => {
  reads.mockImplementation(queries => Object.fromEntries(Object.keys(queries).map(unit => [unit, {
    count: 1, limited: false, totals: [
      { sector: "padaria", cents: unit === "matriz" ? 1500 : 700, count: 1 },
      { sector: "lanchonete", cents: 300, count: 1 },
    ],
  }])));
  render(<CashSectorSales scope={{ credential: "session", unit: "matriz" }} units={["matriz", "filial-1"]} />);
  const metrics = screen.getByRole("article");
  expect(within(metrics).getByText(/18,00/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Unidade"), { target: { value: "filial-1" } });
  fireEvent.change(screen.getByLabelText("Setor"), { target: { value: "padaria" } });
  fireEvent.change(screen.getByLabelText("Período"), { target: { value: "week" } });
  expect(within(metrics).getAllByText(/7,00/)).toHaveLength(2);
  expect(within(metrics).queryByText("Lanchonete")).toBeNull();
  expect(reads.mock.lastCall?.[0]["filial-1"].args).toEqual({
    credential: "session", unit: "filial-1", from: "2026-11-26", through: "2026-12-02",
  });
  fireEvent.change(screen.getByLabelText("Unidade"), { target: { value: "all" } });
  expect(within(metrics).getAllByText(/22,00/)).toHaveLength(2);
});
