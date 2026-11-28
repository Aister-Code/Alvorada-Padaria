// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { OrderAuthorizationReview } from "./OrderAuthorizationReview";
const state = vi.hoisted(() => ({
  data: undefined as unknown,
  read: vi.fn(),
  record: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (_ref: unknown, args: unknown) => {
    state.read(args);
    return state.data;
  },
}));
vi.mock("./OrderChanges", () => ({
  OrderChangeHistoryRecord: (props: unknown) => {
    state.record(props);
    return <p>Decisão canônica por versão</p>;
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("abre o fato solicitado no controle canônico, com a permissão atual do servidor", () => {
  const change = { _id: "change422", state: "pending", version: 3 };
  state.data = { canAuthorize: true, changes: [change] };
  const order = { kind: "presencial" as const, pedidoId: "order422" as never };
  render(
    <OrderAuthorizationReview
      credential="session"
      unit="matriz"
      order={order}
      changeId="change422"
    />,
  );
  expect(screen.getByText("Decisão canônica por versão")).toBeTruthy();
  expect(state.read).toHaveBeenCalledWith({
    credential: "session",
    unit: "matriz",
    mode: "atendimento",
    order,
  });
  expect(state.record).toHaveBeenCalledWith(
    expect.objectContaining({ change, canAuthorize: true }),
  );
});
it("pedido ou unidade indisponível não oferece uma aprovação genérica", () => {
  state.data = { canAuthorize: false, changes: [] };
  render(
    <OrderAuthorizationReview
      credential="session"
      unit="matriz"
      order={{ kind: "presencial", pedidoId: "order422" as never }}
      changeId="absent"
    />,
  );
  expect(screen.getByRole("status").textContent).toContain("indisponível");
  expect(state.record).not.toHaveBeenCalled();
});
