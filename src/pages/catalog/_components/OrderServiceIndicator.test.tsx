// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup, within } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { OrderTimingSummary, ServiceDot } from "./OrderServiceIndicator";
import type { ServiceSummary } from "@/convex/operations/dineInContracts";
vi.mock("convex/react", () => ({ useQuery: () => 12345 }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it("DEC525 mantém o relógio compartilhado ao mudar de ficha, sem reiniciar o prazo", () => {
  let now = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const summary: ServiceSummary = {
    serverNow: 0,
    pending: 1,
    ready: 0,
    served: 0,
    newRequests: 0,
    warningMinutes: 1,
    timers: [
      {
        key: "a",
        stage: "preparing",
        startedAt: 12345,
        dueAt: 72345,
        quantity: 1,
      },
    ],
  };
  const first = render(<ServiceDot summary={summary} onClick={() => {}} />);
  expect(screen.getByRole("button").getAttribute("aria-label")).not.toContain(
    "atraso",
  );
  first.unmount();
  now = 122000;
  render(<ServiceDot summary={summary} onClick={() => {}} />);
  expect(screen.getByRole("button").getAttribute("aria-label")).toContain(
    "atraso",
  );
});

it("DEC-ERP-720 preserva a entrada e previsão no botão integrado e respeita a indisponibilidade", () => {
  const onOpen = vi.fn();
  const submittedAt = Date.UTC(2026, 11, 2, 9, 58);
  const estimate = { earliestAt: submittedAt + 1_800_000, latestAt: submittedAt + 2_400_000 };
  const summary = <OrderTimingSummary submittedAt={submittedAt} elapsed="4 min" estimate={estimate} onOpen={onOpen} />;
  const { rerender } = render(summary);
  const button = () => screen.getByRole("button", { name: /^Ver andamento do pedido.*Entrada 05:58 · há 4 min/ });
  expect(button().getAttribute("aria-haspopup")).toBe("dialog");
  expect(within(button()).getByText("Previsão de entrega · 06:28 às 06:38")).toBeTruthy();
  expect(button().querySelector(".lucide-chevron-right")).toBeTruthy();
  fireEvent.click(button());
  expect(onOpen).toHaveBeenCalledOnce();
  rerender(<OrderTimingSummary submittedAt={submittedAt} elapsed="4 min" onOpen={onOpen} disabled />);
  expect(button()).toHaveProperty("disabled", true);
  fireEvent.click(button());
  expect(onOpen).toHaveBeenCalledOnce();
  rerender(<OrderTimingSummary submittedAt={submittedAt} elapsed="4 min" />);
  expect(screen.getByText("Entrada 05:58 · há 4 min")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});
