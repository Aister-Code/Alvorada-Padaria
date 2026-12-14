// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { ConvexError } from "convex/values";
import {
  OrderItemRemovalDialog,
  removalRequesterReason,
} from "./OrderItemRemovalDialog";

const feedback = vi.hoisted(() => ({ show: vi.fn() }));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: feedback.show, node: null }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    title,
    children,
    footer,
  }: {
    title: string;
    children: ReactNode;
    footer: ReactNode;
  }) => (
    <div role="dialog" aria-label={title}>
      {children}
      {footer}
    </div>
  ),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const line = { name: "Pizza G", quantity: 2, saleUnit: "unidade" as const };

describe("DEC499 solicitante da exclusão", () => {
  it.each([false, true])(
    "seleção única obrigatória sem justificativa, último=%s",
    async (lastItem) => {
      const confirm = vi.fn().mockResolvedValue(undefined);
      render(
        <OrderItemRemovalDialog
          line={line}
          lastItem={lastItem}
          onClose={vi.fn()}
          onConfirm={confirm}
        />,
      );
      const button = screen.getByRole("button", {
        name: lastItem ? "Confirmar cancelamento" : "Confirmar exclusão",
      });
      expect((button as HTMLButtonElement).disabled).toBe(true);
      expect(
        screen.getByRole("dialog", {
          name: lastItem ? "Cancelar este pedido?" : "Excluir este item?",
        }),
      ).toBeTruthy();
      fireEvent.click(button);
      expect(confirm).not.toHaveBeenCalled();
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(
        screen.getByRole("group", { name: "Solicitado por:" }),
      ).toBeTruthy();
      const customer = screen.getByRole("button", { name: "Cliente" });
      const establishment = screen.getByRole("button", {
        name: "Estabelecimento",
      });
      fireEvent.click(customer);
      expect(customer.getAttribute("aria-pressed")).toBe("true");
      fireEvent.click(establishment);
      expect(customer.getAttribute("aria-pressed")).toBe("false");
      expect(establishment.getAttribute("aria-pressed")).toBe("true");
      fireEvent.click(button);
      await waitFor(() =>
        expect(confirm).toHaveBeenCalledExactlyOnceWith("establishment"),
      );
      expect(
        Boolean(screen.queryByText("Este é o último item do pedido.")),
      ).toBe(lastItem);
    },
  );
  it("DEC500 solicita quando exige autorização, sem exibir confirmação direta", async () => {
    const confirm = vi.fn().mockResolvedValue(undefined);
    render(
      <OrderItemRemovalDialog
        line={line}
        lastItem
        canCancelDirect={false}
        onClose={vi.fn()}
        onConfirm={confirm}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Confirmar cancelamento" }),
    ).toBeNull();
    const button = screen.getByRole("button", {
      name: "Solicitar cancelamento",
    });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(button);
    await waitFor(() =>
      expect(confirm).toHaveBeenCalledExactlyOnceWith("customer"),
    );
  });
  it("cancelar retorna sem confirmar", () => {
    const close = vi.fn(),
      confirm = vi.fn();
    render(
      <OrderItemRemovalDialog
        line={line}
        lastItem={false}
        onClose={close}
        onConfirm={confirm}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(close).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
  });
  it("erro mantém escolha e permite tentar novamente sem duplicar o clique", async () => {
    let reject!: (error: unknown) => void;
    const confirm = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_, no) => {
            reject = no;
          }),
      )
      .mockResolvedValue(undefined);
    render(
      <OrderItemRemovalDialog
        line={line}
        lastItem={false}
        onClose={vi.fn()}
        onConfirm={confirm}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    const button = screen.getByRole("button", { name: "Confirmar exclusão" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(confirm).toHaveBeenCalledOnce();
    expect(
      (
        screen.getByRole("button", {
          name: "Estabelecimento",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await act(async () => reject(new ConvexError("change_conflict")));
    expect(feedback.show).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "error" }),
    );
    expect(
      screen
        .getByRole("button", { name: "Cliente" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(button);
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2));
    expect(confirm.mock.calls).toEqual([["customer"], ["customer"]]);
  });
  it("bloqueio externo conserva a confirmação sem executar", () => {
    const confirm = vi.fn();
    render(
      <OrderItemRemovalDialog
        disabled
        line={line}
        lastItem={false}
        onClose={vi.fn()}
        onConfirm={confirm}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    expect(confirm).not.toHaveBeenCalled();
  });
  it("DEC502 remoção que exige aprovação informa Solicitar exclusão", () => {
    const confirm = vi.fn();
    render(
      <OrderItemRemovalDialog
        line={line}
        lastItem={false}
        canRemoveDirect={false}
        onClose={vi.fn()}
        onConfirm={confirm}
      />,
    );
    const action = screen.getByRole("button", { name: "Solicitar exclusão" });
    expect(action.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(action);
    expect(confirm).toHaveBeenCalledWith("customer");
  });
  it("histórico registra uma ou ambas as origens sem duplicar", () => {
    expect(removalRequesterReason([])).toBe("");
    expect(removalRequesterReason(["customer", "customer"])).toBe(
      "Solicitado por: Cliente",
    );
    expect(removalRequesterReason(["establishment"])).toBe(
      "Solicitado por: Estabelecimento",
    );
    expect(
      removalRequesterReason(["establishment", "customer", "establishment"]),
    ).toBe("Solicitado por: Cliente e Estabelecimento");
  });
});
