// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OrderFulfillmentControl } from "./OrderFulfillmentControl";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
const state = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : state.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "f".repeat(64),
}));
vi.mock("../catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar painel" onClick={onClose}>
      ×
    </button>
  ),
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.write.mockResolvedValue({ state: "approved" });
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

it.each([false, true])(
  "lápis de entrega é independente da seta e respeita a autorização, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    state.read.mockReturnValue({
      canChangeFulfillment: true,
      fulfillmentOptions: {
        current: "delivery",
        addressId: "home",
        addresses: [
          {
            id: "home",
            logradouro: "Rua fictícia",
            numero: "10",
            bairro: "Centro",
          },
        ],
        eligible: true,
      },
    });
    const view = render(
      <InlineOrderSection
        title="Entrega"
        actions={
          <OrderFulfillmentControl
            scope={{
              credential: "c".repeat(64),
              unit: "matriz",
              mode: "atendimento",
            }}
            order={{ kind: "catalog", requestId: "fixture" as never }}
          />
        }
      >
        <p>Destino cadastrado</p>
      </InlineOrderSection>,
    );
    const details = screen.getByRole("button", { name: "Entrega" });
    const edit = screen.getByRole("button", { name: "Alterar entrega" });
    expect(edit.textContent).toBe("");
    expect(
      edit.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(edit);
    expect(
      screen.getByRole("dialog", { name: "Alterar entrega" }),
    ).toBeTruthy();
    expect(details.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    expect(state.write).not.toHaveBeenCalled();
    state.read.mockReturnValue({ canChangeFulfillment: false });
    view.rerender(
      <InlineOrderSection
        title="Entrega"
        actions={
          <OrderFulfillmentControl
            scope={{
              credential: "c".repeat(64),
              unit: "matriz",
              mode: "atendimento",
            }}
            order={{ kind: "catalog", requestId: "fixture" as never }}
          />
        }
      >
        <p>Destino cadastrado</p>
      </InlineOrderSection>,
    );
    expect(
      screen.queryByRole("button", { name: "Alterar entrega" }),
    ).toBeNull();
    expect(state.write).not.toHaveBeenCalled();
  },
);
it.each([
  [false, false],
  [true, false],
  [false, true],
  [true, true],
])(
  "DEC357 entrega usa endereço/taxa e distingue autorização, noite=%s depoisSaida=%s",
  async (night, late) => {
    document.documentElement.classList.toggle("dark", night);
    const input = {
      lines: [{ key: "item", quantity: 1, unitCents: 2700, note: "" }],
      additions: [],
      additionPrices: [],
      fulfillment: { fulfillment: "pickup" as const, addressId: "home" },
    };
    state.read.mockImplementation((name: string) =>
      name === "operations/changes:detail"
        ? {
            canChangeFulfillment: true,
            fulfillmentOptions: {
              current: "delivery",
              addressId: "home",
              addresses: [
                {
                  id: "home",
                  logradouro: "Rua fictícia",
                  numero: "10",
                  bairro: "Centro",
                },
              ],
              eligible: true,
            },
          }
        : name === "operations/changes:fulfillmentPreview"
          ? {
              available: true,
              input,
              fingerprint: "v1",
              totalCents: 2700,
              deliveryCents: 0,
              canSaveDirect: !late,
            }
          : undefined,
    );
    render(
      <OrderFulfillmentControl
        scope={{
          credential: "c".repeat(64),
          unit: "matriz",
          mode: "atendimento",
        }}
        order={{ kind: "catalog", requestId: "fixture" as never }}
      />,
    );
    expect(state.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Alterar entrega" }));
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.getByText("Rua fictícia, 10 · Centro")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Retirada no balcão" }),
    );
    expect(screen.getByText(/Taxa de entrega/).textContent).toMatch(/0,00/);
    const button = screen.getByRole("button", {
      name: late ? "Solicitar alteração" : "Salvar entrega",
    });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(state.write).toHaveBeenCalledTimes(1));
    expect(state.write.mock.calls[0][1]).toMatchObject({
      input,
      expectedFingerprint: "v1",
      unit: "matriz",
    });
  },
);
it("DEC357 acerto pendente fica no formulário e impede salvar", () => {
  state.read.mockImplementation((name: string) =>
    name === "operations/changes:detail"
      ? {
          canChangeFulfillment: true,
          fulfillmentOptions: {
            current: "delivery",
            addressId: "home",
            addresses: [],
            eligible: true,
          },
        }
      : { available: false, error: "change_courier_settlement_required" },
  );
  render(
    <OrderFulfillmentControl
      scope={{
        credential: "c".repeat(64),
        unit: "matriz",
        mode: "atendimento",
      }}
      order={{ kind: "catalog", requestId: "fixture" as never }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Alterar entrega" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Retirada no balcão" }));
  expect(screen.getByRole("alert").textContent).toContain(
    "acerto do entregador",
  );
  expect(
    (
      screen.getByRole("button", {
        name: "Solicitar alteração",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(state.write).not.toHaveBeenCalled();
});

it.each([0, 1, 2])(
  "DEC358 mostra cadastro/endereço/seletor para %s endereços",
  (count) => {
    const addresses = Array.from({ length: count }, (_, i) => ({
      id: String(i),
      logradouro: "Rua fictícia",
      numero: String(i + 1),
      bairro: "Centro",
    }));
    state.read.mockReturnValue({
      canChangeFulfillment: true,
      fulfillmentOptions: {
        current: "delivery",
        addressId: addresses[0]?.id ?? null,
        addresses,
        eligible: true,
        contextVersion: 1,
      },
    });
    render(
      <OrderFulfillmentControl
        scope={{
          credential: "c".repeat(64),
          unit: "matriz",
          mode: "atendimento",
        }}
        order={{ kind: "catalog", requestId: "fixture" as never }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Alterar entrega" }));
    expect(!!screen.queryByRole("combobox")).toBe(count > 1);
    if (count === 0)
      expect(
        screen.getByRole("button", { name: "Salvar endereço" }),
      ).toBeTruthy();
    else
      expect(
        screen.getByRole("button", { name: "Cadastrar novo endereço" }),
      ).toBeTruthy();
    expect(state.write).not.toHaveBeenCalled();
  },
);
