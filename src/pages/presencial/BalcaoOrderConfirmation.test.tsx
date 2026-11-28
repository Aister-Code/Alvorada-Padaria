// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BalcaoOrderConfirmation } from "./BalcaoOrderConfirmation";
const bridge = vi.hoisted(() => ({
  detail: undefined as unknown,
  props: undefined as unknown,
  read: vi.fn(),
  write: vi.fn(),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ query: bridge.read, mutation: bridge.write }),
  clientRequestId: () => "5".repeat(64),
}));
vi.mock("convex/react", () => ({ useQuery: () => bridge.detail }));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({
    operator: { operatorId: "test", role: "gerente", units: ["matriz"] },
  }),
}));
vi.mock("../catalog/_components/OperationalCatalogLayer", () => ({
  OperationalCatalogLayer: ({ children }: { children: () => unknown }) =>
    children(),
}));
vi.mock("../venda/page", () => ({
  default: (props: {
    reviewOnOpen: boolean;
    initialOrder: { pedidoId: string };
    onOrderClosed: () => void;
  }) => {
    bridge.props = props;
    return <button onClick={props.onOrderClosed}>Revisão nativa</button>;
  },
}));
afterEach(cleanup);
const scope = { credential: "test", unit: "matriz" };
it("DEC527 envia o Delivery nativo sem abrir a conferência final antes do preparo", async () => {
  bridge.detail = {
    pedido: {
      status: "aberto",
      numero: "000024",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
    },
    itens: [{ _id: "item" }],
  };
  bridge.read.mockResolvedValue({ hash: "review-527" });
  bridge.write.mockResolvedValue({});
  render(<BalcaoOrderConfirmation scope={scope} pedidoId={"same" as never} />);
  fireEvent.click(screen.getByRole("button", { name: "Enviar para preparo" }));
  await waitFor(() => expect(bridge.write).toHaveBeenCalledTimes(1));
  expect(bridge.write.mock.calls[0][1]).toMatchObject({
    ...scope,
    pedidoId: "same",
    expectedReviewHash: "review-527",
    requestId: "5".repeat(64),
  });
  expect(screen.queryByText("Revisão nativa")).toBeNull();
});
it("DEC472 abre revisão nativa do mesmo pedido e fecha quando o fluxo confirma", () => {
  bridge.detail = {
    pedido: {
      status: "aberto",
      numero: "000024",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
    },
    itens: [{ _id: "item" }],
  };
  render(<BalcaoOrderConfirmation scope={scope} pedidoId={"same" as never} />);
  expect(screen.queryByText("Revisão nativa")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
  expect(bridge.props).toMatchObject({
    reviewOnOpen: true,
    initialOrder: { pedidoId: "same", numero: "000024" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Revisão nativa" }));
  expect(screen.queryByText("Revisão nativa")).toBeNull();
});
it.each(["pago", "cancelado", "em_producao"])(
  "DEC472 não oferece confirmação em %s",
  (status) => {
    bridge.detail = { pedido: { status }, itens: [{ _id: "item" }] };
    render(
      <BalcaoOrderConfirmation scope={scope} pedidoId={"same" as never} />,
    );
    expect(
      screen.queryByRole("button", { name: "Confirmar pedido" }),
    ).toBeNull();
  },
);
it("DEC472 não confirma vazio ou itens já enviados", () => {
  bridge.detail = {
    pedido: { status: "aberto" },
    itens: [{ presencialSentAt: 1 }],
  };
  const view = render(
    <BalcaoOrderConfirmation scope={scope} pedidoId={"same" as never} />,
  );
  expect(screen.queryByRole("button")).toBeNull();
  bridge.detail = { pedido: { status: "aberto" }, itens: [] };
  view.rerender(
    <BalcaoOrderConfirmation scope={scope} pedidoId={"same" as never} />,
  );
  expect(screen.queryByRole("button")).toBeNull();
});
