// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DeliveryRefundControl } from "./DeliveryRefundControl";
import type { DeliveryRefundDetails } from "./deliveryRefundReferences";
const state = vi.hoisted(() => ({ write: vi.fn(), feedback: vi.fn() }));
vi.mock("convex/react", () => ({ useQuery: () => undefined }));
vi.mock("./OrderChanges", () => ({ OrderChangeEditor: () => null }));
vi.mock("../clientes/clientRequests", () => ({
  clientRequestId: () => "f".repeat(64),
  useClientRequests: () => ({ mutation: state.write }),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: state.feedback }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    footer,
    title,
  }: {
    children: React.ReactNode;
    footer: React.ReactNode;
    title: string;
  }) => (
    <div role="dialog" aria-label={title}>
      {children}
      {footer}
    </div>
  ),
}));
const data = {
  amountCents: 300,
  recordId: "record",
  version: 2,
  deliveryOnly: true,
  canRefund: true,
  canUseProducts: true,
  originalMethod: "cash",
  cards: [],
} as unknown as DeliveryRefundDetails;
const scope = {
    credential: "c".repeat(64),
    unit: "matriz",
    mode: "caixa" as const,
  },
  order = { kind: "presencial" as const, pedidoId: "pedido" as never };
beforeEach(() => {
  vi.clearAllMocks();
  state.write.mockResolvedValue({ version: 3 });
});
afterEach(cleanup);
it("DEC541 só registra após confirmar devolução e guarda versão e referência", async () => {
  const close = vi.fn();
  render(
    <DeliveryRefundControl
      scope={scope}
      order={order}
      data={data}
      onClose={close}
    />,
  );
  const confirm = screen.getByRole("button", {
    name: "Confirmar devolução realizada",
  });
  expect(confirm.hasAttribute("disabled")).toBe(true);
  fireEvent.change(screen.getByLabelText("Referência da devolução"), {
    target: { value: "Saída 541" },
  });
  expect(state.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(confirm);
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(state.write.mock.calls[0][1]).toMatchObject({
    action: "refund",
    expectedVersion: 2,
    payment: {
      amountCents: 300,
      method: "cash",
      reference: "Saída 541",
      confirmedExternalRefund: true,
      deliveryRefund: true,
    },
  });
});
it("DEC541 usar em produtos não cria devolução nem recebimento", () => {
  const goods = vi.fn();
  render(
    <DeliveryRefundControl
      scope={scope}
      order={order}
      data={data}
      onClose={() => {}}
      onUseProducts={goods}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Usar em produtos" }));
  expect(goods).toHaveBeenCalledWith({
    recordId: "record",
    version: 2,
    amountCents: 300,
  });
  expect(state.write).not.toHaveBeenCalled();
});
