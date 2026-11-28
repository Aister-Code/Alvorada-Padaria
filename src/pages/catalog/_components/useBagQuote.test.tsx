// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  BagInput,
  BagProjection,
  BagQuote,
} from "@/convex/catalog/bagContracts";
import type { CatalogCustomerSnapshot } from "@/convex/catalog/customerContextContracts";
import { customerContextCredentialStorageKey } from "./customerContextCredential";
import { useBagQuote } from "./useBagQuote";

const state = vi.hoisted(() => ({
  preview: undefined as BagProjection | null | undefined,
  mutation: vi.fn(),
}));
vi.mock("convex/react", () => ({ useQuery: () => state.preview }));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    mutation = state.mutation;
  },
}));
const credential = "a".repeat(64);
const snapshot: CatalogCustomerSnapshot = {
  contextId: "test" as CatalogCustomerSnapshot["contextId"],
  unit: "matriz",
  version: 1,
  contact: { name: "Teste", phone: "69999990000" },
  addresses: [],
  selectedAddressId: null,
  ruralCustomer: false,
};
const access = { credential, snapshot };
const items: BagInput[] = [
  {
    itemKey: "one",
    productKey: "product",
    quantity: 1,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "",
    expectedUnitCents: 900,
    pizza: null,
  },
];
const projection = (hash = "v1"): BagProjection => ({
  contractVersion: "catalog-checkout-bag-v2",
  unit: "matriz",
  contextVersion: 1,
  items: [],
  issues: [],
  subtotalCents: 900,
  conditionsHash: hash,
  priceChanged: false,
});
beforeEach(() => {
  vi.clearAllMocks();
  state.preview = undefined;
  window.localStorage.clear();
  window.localStorage.setItem(
    customerContextCredentialStorageKey,
    JSON.stringify({ version: 1, credential }),
  );
  state.mutation.mockImplementation(
    async (
      _ref,
      args: { confirm: boolean; expectedConditionsHash: string | null },
    ) => {
      const current = state.preview ?? projection();
      return {
        ...current,
        quoteId: "test",
        issuedAt: 10,
        confirmedAt:
          args.confirm && args.expectedConditionsHash === current.conditionsHash
            ? 10
            : null,
      } as BagQuote;
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("DEC-CATALOGO-242: recibo e reconferência da sacola", () => {
  it("não confirma condições que ainda não foram exibidas", async () => {
    const { result } = renderHook(() => useBagQuote(access, items, true));
    await act(async () => {
      await result.current.create(snapshot, true);
    });
    expect(result.current.confirmed).toBe(false);
    expect(result.current.reviewRequired).toBe(true);
    await act(async () => {
      await result.current.create(snapshot, true);
    });
    expect(result.current.confirmed).toBe(true);
  });
  it("compara a confirmação ao recibo anterior, mesmo se a consulta reativa já mudou", async () => {
    const { result, rerender } = renderHook(() =>
      useBagQuote(access, items, true),
    );
    await act(async () => {
      await result.current.create(snapshot, false);
    });
    state.preview = projection("v2");
    rerender();
    expect(result.current.reviewRequired).toBe(true);
    await act(async () => {
      await result.current.create(snapshot, true);
    });
    expect(state.mutation.mock.calls.at(-1)![1].expectedConditionsHash).toBe(
      "v1",
    );
    expect(result.current.confirmed).toBe(false);
    await act(async () => {
      await result.current.create(snapshot, true);
    });
    expect(result.current.confirmed).toBe(true);
  });
  it("repete a mesma operação após falha e mantém as escolhas", async () => {
    const { result } = renderHook(() => useBagQuote(access, items, true));
    state.mutation.mockRejectedValueOnce(new Error("Resposta perdida"));
    await act(async () => {
      await expect(result.current.create(snapshot, false)).rejects.toThrow(
        "Resposta perdida",
      );
    });
    const previous = state.mutation.mock.calls[0][1];
    await act(async () => {
      await result.current.create(snapshot, false);
    });
    expect(state.mutation.mock.calls[1][1]).toEqual(previous);
    expect(items[0].quantity).toBe(1);
    expect(result.current.busy).toBe(false);
  });
  it("descarta confirmação ao alterar quantidade ou personalização", async () => {
    const { result, rerender } = renderHook(
      ({ inputs }) => useBagQuote(access, inputs, true),
      { initialProps: { inputs: items } },
    );
    await act(async () => {
      await result.current.create(snapshot, false);
    });
    await act(async () => {
      await result.current.create(snapshot, true);
    });
    expect(result.current.confirmed).toBe(true);
    rerender({ inputs: [{ ...items[0], quantity: 2, note: "Sem sal" }] });
    expect(result.current.quote).toBeNull();
    expect(result.current.confirmed).toBe(false);
    expect(result.current.reviewRequired).toBe(true);
  });
  it("isola troca de credencial, revogação e atualização de contexto", async () => {
    const { result, rerender } = renderHook(
      ({ owner }) => useBagQuote(owner, items, true),
      { initialProps: { owner: access } },
    );
    await act(async () => {
      await result.current.create(snapshot, false);
    });
    rerender({ owner: { ...access, credential: "b".repeat(64) } });
    expect(result.current.quote).toBeNull();
    state.preview = null;
    rerender({ owner: access });
    expect(result.current.conflict).toBe(true);
    state.preview = { ...projection(), contextVersion: 2 };
    rerender({ owner: access });
    expect(result.current.conflict).toBe(true);
  });
  it("não usa resposta tardia depois de sair", async () => {
    let finish!: (value: BagQuote) => void;
    state.mutation.mockImplementationOnce(
      () =>
        new Promise<BagQuote>((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = renderHook(() => useBagQuote(access, items, true));
    let pending!: Promise<BagQuote>;
    act(() => {
      pending = result.current.create(snapshot, false);
    });
    window.localStorage.removeItem(customerContextCredentialStorageKey);
    await act(async () => {
      finish({
        ...projection(),
        quoteId: "test" as BagQuote["quoteId"],
        issuedAt: 10,
        confirmedAt: null,
      });
      await expect(pending).rejects.toThrow("customer_context_unavailable");
    });
    expect(result.current.quote).toBeNull();
  });
});
