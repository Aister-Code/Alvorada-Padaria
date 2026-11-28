// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://10.1.1.106:5173/"}
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { BagInput, BagQuote } from "@/convex/catalog/bagContracts";
import type { CatalogCustomerSnapshot } from "@/convex/catalog/customerContextContracts";
import type { DeliveryQuote } from "@/convex/catalog/deliveryContracts";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import { useClientRequests } from "./clientRequests";
import { useBagQuote } from "../catalog/_components/useBagQuote";
import { useDeliveryQuote } from "../catalog/_components/useDeliveryQuote";
import { useCheckoutSubmission } from "../catalog/_components/useCheckoutSubmission";
import { customerContextCredentialStorageKey } from "../catalog/_components/customerContextCredential";
import type { SubmissionInput } from "../catalog/_components/checkoutSubmission";
import CatalogDeliverySettings from "../dashboard/_components/CatalogDeliverySettings";

const transport = vi.hoisted(() => ({
  clients: vi.fn(),
  query: vi.fn(),
  mutation: vi.fn(),
}));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    constructor(private readonly url: string) {
      transport.clients(url);
    }
    query = (...args: unknown[]) => transport.query(this.url, ...args);
    mutation = (...args: unknown[]) => transport.mutation(this.url, ...args);
  },
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "catalog/delivery:getRates"
        ? { version: 1, urbanCents: 300, ruralCents: 500 }
        : undefined,
}));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({
    credential: "a".repeat(64),
    operator: { role: "gerente", units: ["matriz"] },
  }),
  newOperatorCredential: () => "b".repeat(64),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const credential = "a".repeat(64);
const snapshot: CatalogCustomerSnapshot = {
  contextId: "context-fixture" as CatalogCustomerSnapshot["contextId"],
  unit: "matriz",
  version: 1,
  contact: { name: "Cliente fictício", phone: "69999990000" },
  addresses: [],
  selectedAddressId: null,
  ruralCustomer: false,
};
const access = { credential, snapshot };
const items: BagInput[] = [
  {
    itemKey: "item-fixture",
    productKey: "product-fixture",
    quantity: 1,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Observação fictícia",
    expectedUnitCents: 900,
    pizza: null,
  },
];
const bag: BagQuote = {
  contractVersion: "catalog-checkout-bag-v2",
  unit: "matriz",
  contextVersion: 1,
  items: [],
  issues: [],
  subtotalCents: 900,
  conditionsHash: "conditions-fixture",
  priceChanged: false,
  quoteId: "bag-fixture" as BagQuote["quoteId"],
  issuedAt: 10,
  confirmedAt: null,
};
const delivery: DeliveryQuote = {
  unit: "matriz",
  contextVersion: 1,
  ratesVersion: 1,
  fulfillment: "pickup",
  destination: null,
  rule: "pickup",
  ruleSource: "pickup",
  amountCents: 0,
  quoteId: "delivery-fixture" as DeliveryQuote["quoteId"],
  issuedAt: 10,
  confirmedAt: null,
};
const submission: SubmissionInput = {
  expectedContextVersion: 1,
  bagQuoteId: bag.quoteId,
  deliveryQuoteId: delivery.quoteId,
  expectedTotalCents: 900,
  payment: { method: "credit", cashChange: null, cashTenderCents: null },
};
const receipt = {
  requestId: "request-fixture",
  protocol: "#000001",
} as CatalogRequestReceipt;
const proxy = "http://10.1.1.106:5173/__convex";

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubEnv("VITE_CONVEX_URL", "http://127.0.0.1:3210");
  vi.stubEnv("DEV", true);
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
  transport.query.mockResolvedValue(null);
  transport.mutation.mockImplementation(
    async (
      _url: string,
      ref: Parameters<typeof getFunctionName>[0],
      args: Record<string, unknown>,
    ) => {
      switch (getFunctionName(ref)) {
        case "catalog/bag:quote":
          return bag;
        case "catalog/delivery:quote":
          return delivery;
        case "catalog/requests:submit":
          return receipt;
        case "catalog/delivery:saveRates":
          return {
            version: 2,
            urbanCents: args.urbanCents,
            ruralCents: args.ruralCents,
          };
        default:
          throw new Error("Unexpected fixture mutation");
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  window.localStorage.clear();
});
function customerCredential() {
  window.localStorage.setItem(
    customerContextCredentialStorageKey,
    JSON.stringify({ version: 1, credential }),
  );
}
function mountRates() {
  render(<CatalogDeliverySettings />);
  fireEvent.change(screen.getByLabelText("Entrega urbana"), {
    target: { value: "4,00" },
  });
  fireEvent.change(screen.getByLabelText("Motivo"), {
    target: { value: "Reajuste fictício aprovado" },
  });
}

describe("DEC-CATALOGO-347: mesmo destino HTTP para consultas e gravações mobile", () => {
  it.each<[string, boolean, string]>([
    ["http://127.0.0.1:3210", true, proxy],
    ["http://localhost:3210", true, proxy],
    ["http://[::1]:3210", true, proxy],
    ["https://example.convex.cloud", true, "https://example.convex.cloud"],
    ["https://example.convex.cloud", false, "https://example.convex.cloud"],
    ["http://127.0.0.1:3210", false, "http://127.0.0.1:3210"],
  ])(
    "os cinco clientes conservam o destino correto: URL=%s DEV=%s",
    async (configured, development, expected) => {
      vi.stubEnv("VITE_CONVEX_URL", configured);
      vi.stubEnv("DEV", development);
      await act(async () => {
        renderHook(() => {
          useClientRequests();
          useBagQuote(null, null, false);
          useDeliveryQuote(null, null, null, false);
          return useCheckoutSubmission();
        });
      });
      expect(transport.clients.mock.calls.map(([url]) => url)).toEqual([
        expected,
        expected,
        expected,
        expected,
      ]);
      expect(transport.mutation).not.toHaveBeenCalled();
      expect(transport.query).not.toHaveBeenCalled();
      mountRates();
      fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
      await waitFor(() => expect(transport.mutation).toHaveBeenCalledOnce());
      expect(transport.clients).toHaveBeenCalledTimes(5);
      expect(transport.clients.mock.calls[4][0]).toBe(expected);
      expect(transport.mutation.mock.calls[0][0]).toBe(expected);
      expect(transport.mutation.mock.calls[0][2]).toMatchObject({
        credential,
        unit: "matriz",
        expectedVersion: 1,
        urbanCents: 400,
        ruralCents: 500,
        reason: "Reajuste fictício aprovado",
      });
    },
  );

  it("cotação da sacola preserva escolhas e nonce após resposta perdida no mesmo proxy", async () => {
    customerCredential();
    const { result } = renderHook(() => useBagQuote(access, items, true));
    transport.mutation.mockRejectedValueOnce(new Error("Resposta perdida"));
    await act(async () => {
      await expect(result.current.create(snapshot, false)).rejects.toThrow(
        "Resposta perdida",
      );
    });
    const first = transport.mutation.mock.calls[0];
    await act(async () => {
      await result.current.create(snapshot, false);
    });
    expect(transport.mutation.mock.calls[1]).toEqual(first);
    expect(first[0]).toBe(proxy);
    expect(first[2]).toMatchObject({ credential, items, confirm: false });
    expect(first[2].requestId).toMatch(/^[a-f0-9]{64}$/);
    expect(result.current.quote).toEqual(bag);
    expect(items[0].note).toBe("Observação fictícia");
  });

  it("cotação de entrega mantém intenção e nonce na retentativa pelo proxy", async () => {
    customerCredential();
    const { result } = renderHook(() =>
      useDeliveryQuote(access, "pickup", null, true),
    );
    transport.mutation.mockRejectedValueOnce(new Error("Resposta perdida"));
    await act(async () => {
      await expect(
        result.current.create(snapshot, "pickup", null, false),
      ).rejects.toThrow("Resposta perdida");
    });
    const first = transport.mutation.mock.calls[0];
    await act(async () => {
      await result.current.create(snapshot, "pickup", null, false);
    });
    expect(transport.mutation.mock.calls[1]).toEqual(first);
    expect(first[0]).toBe(proxy);
    expect(first[2]).toMatchObject({
      credential,
      fulfillment: "pickup",
      addressId: null,
      expectedContextVersion: 1,
    });
    expect(first[2].requestId).toMatch(/^[a-f0-9]{64}$/);
    expect(result.current.quote).toEqual(delivery);
  });

  it("envio recupera pelo mesmo proxy o recibo da intenção original sem nova gravação", async () => {
    customerCredential();
    const { result } = renderHook(() => useCheckoutSubmission());
    await act(async () => {
      await Promise.resolve();
    });
    transport.mutation.mockRejectedValueOnce(new Error("Resposta perdida"));
    await act(async () => {
      await expect(result.current.submit(submission)).rejects.toThrow(
        "Resposta perdida",
      );
    });
    const first = transport.mutation.mock.calls[0];
    expect(result.current.failed).toBe(true);
    expect(result.current.pending).toBe(true);
    transport.query.mockResolvedValueOnce(receipt);
    await act(async () => {
      await result.current.submit({ ...submission, expectedTotalCents: 1200 });
    });
    expect(transport.mutation).toHaveBeenCalledOnce();
    expect(first[0]).toBe(proxy);
    expect(first[2]).toMatchObject({ ...submission, credential });
    expect(transport.query.mock.calls[0][0]).toBe(proxy);
    expect(getFunctionName(transport.query.mock.calls[0][1])).toBe(
      "catalog/requests:recover",
    );
    expect(transport.query.mock.calls[0][2]).toEqual({
      credential,
      operationId: first[2].operationId,
    });
    expect(result.current.receipt).toEqual(receipt);
    expect(result.current.pending).toBe(false);
  });

  it("salvar taxas conserva rascunho, versão e nonce na retentativa mobile", async () => {
    transport.mutation.mockRejectedValueOnce(new Error("Resposta perdida"));
    mountRates();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    );
    expect(
      (screen.getByLabelText("Entrega urbana") as HTMLInputElement).value,
    ).toBe("4,00");
    const first = transport.mutation.mock.calls[0];
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.mutation).toHaveBeenCalledTimes(2));
    expect(transport.mutation.mock.calls[1]).toEqual(first);
    expect(transport.clients.mock.calls).toEqual([[proxy], [proxy]]);
    expect(first[2]).toMatchObject({ credential, expectedVersion: 1 });
  });
});
