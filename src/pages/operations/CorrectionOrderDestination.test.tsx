// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CorrectionOrderDestination } from "./CorrectionOrderDestination";
const state = vi.hoisted(() => ({ data: undefined as unknown, read: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (_ref: unknown, args: unknown) => {
    state.read(args);
    return state.data;
  },
}));
vi.mock("./OrderSearchDestination", () => ({
  OrderSearchDestination: ({
    entry,
    scope,
  }: {
    entry: { target: { stage: string }; name: string };
    scope: { context: string };
  }) => (
    <p>
      {entry.name} · {scope.context} · {entry.target.stage}
    </p>
  ),
}));
afterEach(() => {
  cleanup();
  state.data = undefined;
  vi.clearAllMocks();
});
it.each(["catalog", "balcao", "mesa", "encomendas"])(
  "DEC532 retorno %s usa fila factual e pedido exato",
  (context) => {
    state.data = {
      scope: {
        credential: "scope",
        unit: "matriz",
        context,
        mode: "atendimento",
      },
      entry: { name: "Ana", target: { stage: "preparing" } },
    };
    render(
      <CorrectionOrderDestination
        credential="scope"
        unit="matriz"
        order={{ kind: "presencial", pedidoId: "532" as never }}
        onBack={vi.fn()}
      />,
    );
    expect(screen.getByText(`Ana · ${context} · preparing`)).toBeTruthy();
    expect(state.read).toHaveBeenCalledWith({
      credential: "scope",
      unit: "matriz",
      order: { kind: "presencial", pedidoId: "532" },
    });
  },
);
it("DEC532 espera consulta, devolve automaticamente à origem sem conceder acesso e não repete retorno", async () => {
  const back = vi.fn();
  const order = { kind: "presencial" as const, pedidoId: "532" as never };
  const view = render(
    <CorrectionOrderDestination
      credential="scope"
      unit="matriz"
      order={order}
      onBack={back}
    />,
  );
  expect(back).not.toHaveBeenCalled();
  state.data = null;
  view.rerender(
    <CorrectionOrderDestination
      credential="scope"
      unit="matriz"
      order={order}
      onBack={back}
    />,
  );
  await waitFor(() => expect(back).toHaveBeenCalledTimes(1));
  view.rerender(
    <CorrectionOrderDestination
      credential="scope"
      unit="matriz"
      order={order}
      onBack={back}
    />,
  );
  expect(back).toHaveBeenCalledTimes(1);
});
