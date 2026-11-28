// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import { DineInGuestProvider, DineInGuestBanner } from "./DineInGuest";
const transport526 = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport526.read(getFunctionName(ref), args),
}));
vi.mock("../../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport526.write }),
}));
vi.mock("../../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        {children}
      </section>
    ) : null,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  history.replaceState(null, "", "/");
  localStorage.clear();
});
it("DEC526 QR comunica só o consumo retornado e usa a mensagem sem previsão", () => {
  history.replaceState(null, "", `/?local=${"a".repeat(64)}`);
  const summary = {
    serverNow: 1000,
    pending: 2,
    ready: 0,
    served: 0,
    newRequests: 0,
    warningMinutes: null,
    timers: [
      {
        key: "mine",
        stage: "requested",
        quantity: 2,
        startedAt: 1000,
        dueAt: null,
      },
    ],
  };
  transport526.read.mockImplementation((name: string) =>
    name === "operations/dineIn:clock"
      ? 1000
      : name === "operations/dineIn:guestRead"
        ? {
            label: "Mesa 7 · Salão",
            name: "Consumo 01",
            orderNumber: "#000018",
            closed: false,
            summary,
            requests: [],
            items: [
              {
                key: "mine",
                name: "Pizza M – Tradicional / Moda Alvorada",
                quantity: 2,
                saleUnit: "unidade",
                stage: "requested",
                startedAt: 1000,
                dueAt: null,
                servedQuantity: 0,
                details: ["Sem cebola"],
              },
            ],
          }
        : undefined,
  );
  render(
    <DineInGuestProvider>
      <DineInGuestBanner />
    </DineInGuestProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Meus pedidos" }));
  expect(screen.getByText("Sem previsão")).toBeTruthy();
  expect(screen.getByText("02 un.")).toBeTruthy();
  expect(screen.getByText("Sem cebola")).toBeTruthy();
  expect(screen.queryByText(/8485/)).toBeNull();
  expect(
    transport526.read.mock.calls.every(([name]) =>
      ["operations/dineIn:clock", "operations/dineIn:guestRead"].includes(name),
    ),
  ).toBe(true);
  expect(transport526.write).not.toHaveBeenCalled();
});
