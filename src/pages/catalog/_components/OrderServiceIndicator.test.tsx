// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { ServiceDot } from "./OrderServiceIndicator";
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
