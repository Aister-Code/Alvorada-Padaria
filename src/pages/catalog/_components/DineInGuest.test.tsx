// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import { DineInGuestProvider, DineInGuestBanner, DineInGuestCheckout } from "./DineInGuest";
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
    footer,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    footer?: ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        {children}
        {footer}
      </section>
    ) : null,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  history.replaceState(null, "", "/");
  localStorage.clear();
});

it("DEC-ERP-717 confirma o preparo na tela após resposta do QR e envia telefone só com consentimento", async () => {
  history.replaceState(null, "", `/?local=${"a".repeat(64)}`);
  const product = { _id: "misto" as never, name: "Misto", price: 12 };
  transport526.read.mockImplementation((name: string) => {
    if (name.endsWith(":publicLocation")) return { label: "Mesa 7", automatic: true, whatsappAvailable: true };
    if (name.endsWith(":guestPreview")) return { conditionsHash: "current", issues: [], subtotalCents: 1200,
      items: [{ ...product, itemKey: "misto", unitCents: 1200, totalCents: 1200, quantity: 1, complements: [] }] };
    return { label: "Mesa 7", automatic: true, items: [], requests: [] };
  });
  transport526.write.mockResolvedValue({ preparing: true });
  render(<DineInGuestProvider><DineInGuestCheckout open items={[{ product, quantity: 1 }]}
    onClose={vi.fn()} onSent={vi.fn()} onEdit={vi.fn()} onRemove={vi.fn()} /></DineInGuestProvider>);
  expect(screen.queryByRole("textbox", { name: "Celular (DDD)" })).toBeNull();
  fireEvent.click(screen.getByRole("checkbox", { name: /avis(o|os) de preparo/ }));
  fireEvent.change(screen.getByLabelText("Celular (DDD)"), { target: { value: "92999990101" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar à cozinha" }));
  expect(await screen.findByText("A cozinha recebeu seu pedido e já está preparando.")).toBeTruthy();
  expect(transport526.write.mock.calls[0][1]).toMatchObject({ whatsappOptInPhone: "(92) 99999-0101" });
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
