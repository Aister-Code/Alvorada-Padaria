// @vitest-environment jsdom
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import type { ComponentProps } from "react";
import type { Id } from "@/convex/_generated/dataModel";
import { ItemPaymentSelector } from "./ItemPaymentSelector";
const mock = vi.hoisted(() => ({
  mutation: vi.fn(),
  context: {
    number: "525",
    version: 0,
    fingerprint: "original",
    lines: [
      {
        key: "coffee",
        name: "Café",
        quantity: 1,
        totalCents: 1000,
        paidQuantity: 0,
      },
    ],
    creditCents: 0,
    balanceCents: 3000,
    totalCents: 3000,
    needsReview: false,
    blocked: false,
    cancelled: false,
    finalized: false,
  },
}));
vi.mock("convex/react", () => ({ useQuery: () => mock.context }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: mock.mutation }),
}));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({ operator: { role: "gerente" } }),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    node: null,
    show: vi.fn(),
    clear: vi.fn(),
  }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mock.context = {
    ...mock.context,
    version: 0,
    fingerprint: "original",
    lines: [
      {
        key: "coffee",
        name: "Café",
        quantity: 1,
        totalCents: 1000,
        paidQuantity: 0,
      },
    ],
  };
});
it("DEC525 repete a operação original mesmo após atualização reativa e erro de rede", async () => {
  let reject: (reason: Error) => void = () => {};
  mock.mutation.mockImplementationOnce(
    () =>
      new Promise((_resolve, no) => {
        reject = no;
      }),
  );
  const onRecorded = vi.fn(),
    onBusyChange = vi.fn();
  const order = { kind: "presencial", pedidoId: "pedido" as Id<"pedidos"> } as const;
  const props: ComponentProps<typeof ItemPaymentSelector> = {
    scope: { credential: "a".repeat(64), unit: "matriz", mode: "atendimento" },
    order,
    data: {
      order,
      number: "525",
      customer: "Cliente",
      totalCents: 3000,
      baseTotalCents: 3000,
      balanceCents: 3000,
      preference: "pix",
      receivingPolicy: { methods: ["pix"], split: false },
      paymentPlan: undefined,
      actualStartAt: undefined,
      service: undefined,
      ready: true,
      conferenceRequired: false,
      cancelled: false,
      delivery: false,
      table: false,
      comanda: null,
      credit: null,
      record: null,
      splitProgress: null,
      charges: null,
      refundStatus: null,
      expectedCashCents: 0,
      settlementRequired: false,
      assignedName: null,
      physicalConfirmed: false,
      dispatchState: null,
      returnRequired: false,
      storeReturn: null,
      deliveryFollowUp: null,
      basketPending: false,
      completion: { completed: false, at: null },
      dispatchIssue: null,
      deliveryPix: null,
      requiresLinkedTerminal: false,
      equipment: { configured: false, rows: [] },
      historyPrelude: null,
      noticeToken: { key: "pdv:pedido", revision: "a".repeat(64) },
    },
    onRecorded,
    onBusyChange,
  };
  const view = render(<ItemPaymentSelector {...props} />);
  fireEvent.click(screen.getByRole("checkbox", { name: /Café/ }));
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  await waitFor(() => expect(mock.mutation).toHaveBeenCalledTimes(1));
  const original = mock.mutation.mock.calls[0][1];
  mock.context = {
    ...mock.context,
    version: 1,
    fingerprint: "updated",
    lines: [
      {
        key: "coffee",
        name: "Café",
        quantity: 1,
        totalCents: 1000,
        paidQuantity: 1,
      },
    ],
  };
  view.rerender(<ItemPaymentSelector {...props} blocked />);
  reject(new Error("offline"));
  await screen.findByRole("button", { name: "Tentar novamente" });
  mock.mutation.mockResolvedValueOnce({ version: 1 });
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  await waitFor(() => expect(onRecorded).toHaveBeenCalledWith(1));
  expect(mock.mutation.mock.calls[1][1]).toEqual(original);
  expect(original.expectedVersion).toBe(0);
  expect(original.choices).toEqual([{ key: "coffee", quantity: 1 }]);
  expect(original.payments).toEqual([{ method: "pix", amountCents: 1000 }]);
});
