// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { ConvexError } from "convex/values";
import { getFunctionName } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import {
  OrderPreparationControl,
  OrderPreparationFeedbackBoundary,
} from "./OrderPreparationControl";
import { OperatorContext } from "@/auth/sessionCredential";
const state = vi.hoisted(() => ({
  data: null as null | Record<string, unknown>,
  read: vi.fn(),
  write: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    state.read(getFunctionName(ref), args);
    return state.data;
  },
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "a".repeat(64),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    node: null,
    show: (r: { kind: string; message: string }) => {
      if (r.kind === "success") state.success(r.message);
      if (r.kind === "error") state.error(r.message);
    },
  }),
}));
const props = {
  credential: "ficticio",
  unit: "matriz",
  order: { kind: "presencial" as const, pedidoId: "order" as Id<"pedidos"> },
};
beforeEach(() => {
  vi.clearAllMocks();
  state.data = {
    phase: "preparing",
    destination: "delivery",
    version: 2,
    signature: "b".repeat(64),
    complete: true,
    canPrepare: true,
    items: [],
    delegated: false,
    receiver: null,
  };
  state.write.mockResolvedValue({
    completion: {
      orderKey: "presencial:order",
      protocol: "000004",
      ready: true,
    },
  });
});
afterEach(cleanup);
describe("DEC366: ação no card", () => {
  it.each([false, true])(
    "confirma após o card sair da fila e descarta retorno de outra sessão (troca=%s)",
    async (troca) => {
      let resolve: (value: unknown) => void = () => {};
      state.write.mockImplementation(
        () =>
          new Promise((r) => {
            resolve = r;
          }),
      );
      function Queue({
        row,
        credential,
      }: {
        row: boolean;
        credential: string;
      }) {
        return (
          <OperatorContext.Provider
            value={{
              credential,
              ready: true,
              operator: null,
              login: () => {},
              logout: async () => {},
            }}
          >
            <OrderPreparationFeedbackBoundary>
              <div data-order-queue-layout="grid">
                {row && <OrderPreparationControl {...props} />}
              </div>
            </OrderPreparationFeedbackBoundary>
          </OperatorContext.Provider>
        );
      }
      const view = render(<Queue row credential="ficticio" />);
      fireEvent.click(
        screen.getByRole("button", { name: "Enviar para conferência" }),
      );
      view.rerender(
        <Queue row={false} credential={troca ? "outra-sessao" : "ficticio"} />,
      );
      resolve({});
      await waitFor(() => {
        if (troca) expect(state.success).not.toHaveBeenCalled();
        else
          expect(state.success).toHaveBeenCalledWith(
            "Seus itens foram concluídos",
          );
      });
    },
  );
  it.each([false, true])(
    "dia/noite preservam escopo, ação autorizada e sucesso (noite=%s)",
    async (night) => {
      render(
        <div className={night ? "dark" : undefined}>
          <OrderPreparationControl {...props} />
        </div>,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Enviar para conferência" }),
      );
      expect(state.write).toHaveBeenCalledExactlyOnceWith(
        "operations/paperPreparation:change",
        {
          ...props,
          action: "send",
          signature: "b".repeat(64),
          expectedVersion: 2,
          operationId: "a".repeat(64),
        },
      );
      await waitFor(() =>
        expect(state.success).toHaveBeenCalledWith("Pedido #000004 pronto"),
      );
    },
  );
  it("usa o estado confirmado após a escrita, mesmo quando a projeção anterior previa concluir o pedido", async () => {
    state.write.mockResolvedValue({
      completion: {
        orderKey: "presencial:order",
        protocol: "000004",
        ready: false,
      },
    });
    render(<OrderPreparationControl {...props} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Enviar para conferência" }),
    );
    await waitFor(() =>
      expect(state.success).toHaveBeenCalledWith("Seus itens foram concluídos"),
    );
    expect(state.success).not.toHaveBeenCalledWith("Pedido #000004 pronto");
  });
  it("oculta sem acesso e só permite encaminhar após a conferência", () => {
    state.data = null;
    const view = render(<OrderPreparationControl {...props} />);
    expect(screen.queryByRole("button")).toBeNull();
    state.data = {
      phase: "preparing",
      destination: "delivery",
      version: 2,
      signature: "b".repeat(64),
      complete: false,
      items: [],
      canPrepare: true,
    };
    view.rerender(<OrderPreparationControl {...props} />);
    expect(
      screen.getByRole("button", { name: "Enviar para conferência" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Iniciar preparo" }),
    ).toBeNull();
    state.data.complete = true;
    view.rerender(<OrderPreparationControl {...props} />);
    expect(
      screen.getByRole("button", { name: "Enviar para conferência" }),
    ).toBeEnabled();
  });
  it("bloqueia toque duplo e mostra erro de revisão sem confirmar sucesso", async () => {
    let reject: (reason: unknown) => void = () => {};
    state.write.mockImplementation(
      () =>
        new Promise((_, r) => {
          reject = r;
        }),
    );
    render(<OrderPreparationControl {...props} />);
    const b = screen.getByRole("button", { name: "Enviar para conferência" });
    fireEvent.click(b);
    fireEvent.click(b);
    expect(state.write).toHaveBeenCalledTimes(1);
    reject(new ConvexError("preparation_review_required"));
    await waitFor(() =>
      expect(state.error).toHaveBeenCalledWith(
        "Pedido atualizado. Revise os itens e tente novamente.",
      ),
    );
    expect(state.success).not.toHaveBeenCalled();
  });
});
