// @vitest-environment jsdom
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { DispatchReceiptControl } from "./DispatchReceiptControl";
import { dispatchProgress } from "./OperationalTimelines";
const transport = vi.hoisted(() => ({ write: vi.fn(), nonce: 0 }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => String(++transport.nonce).padStart(64, "0"),
}));
vi.mock("../catalog/page", () => ({
  CatalogReadingSurface: ({
    children,
  }: {
    children: import("react").ReactNode;
  }) => <div>{children}</div>,
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button onClick={onClose}>Fechar</button>
  ),
}));
const fact = {
  actor: { operatorId: "courier", name: "Entregador", role: "delivery" },
  at: 10,
};
const scope = {
    credential: "a".repeat(64),
    unit: "matriz",
    mode: "delivery" as const,
  },
  order = { kind: "presencial" as const, pedidoId: "order" as never };
const data = {
  number: "#001",
  customer: "Cliente",
  dispatch: { version: 1 },
  handoff: {
    fingerprint: "f".repeat(64),
    checked: null,
    confirmed: null,
    refused: null,
  },
  refusalReview: {
    version: 4,
    fingerprint: "b".repeat(64),
    items: [
      {
        key: "item",
        name: "Pão",
        label: "Separação dos itens",
        sector: "atendimento",
        recipientOptions: [
          {
            id: "worker",
            name: "Separador",
            role: "atendente",
            target: "atendimento",
            station: "separacao",
            label: "Separação dos itens",
            originalId: "worker",
            originalName: "Separador",
            requiresReturn: true,
          },
        ],
        targets: [
          {
            value: "atendimento",
            label: "Separação dos itens",
            requiresStation: false,
          },
          { value: "separacao", label: "Conferência", requiresStation: false },
        ],
      },
    ],
  },
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.write.mockResolvedValue(fact);
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
describe("DEC414: conferido não significa recebido", () => {
  it("DEC643 mostra um quadrado e envia um único comando de conferência e recebimento", async () => {
    render(<DispatchReceiptControl scope={scope} order={order} data={data as never}
      checklist singleStep checklistLabel="Recebi e conferi o pedido" />);
    expect(screen.queryByRole("button", { name: "Confirmar conferência" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Recebi e conferi o pedido" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write).toHaveBeenCalledWith("operations/dispatch:checkAndConfirmReceipt",
      expect.objectContaining({ order, expectedVersion: 1, expectedFingerprint: data.handoff.fingerprint }));
  });
  it("timeline da recusa permanece em correção sem indicar recebimento ou saída como próxima ação", () => {
    const progress = dispatchProgress({
      dispatch: {
        state: "assigned",
        assigned: fact,
        departed: null,
        delivered: null,
        issue: null,
      },
      cancelled: false,
      handoff: {
        fingerprint: "f".repeat(64),
        confirmed: null,
        checked: null,
        refused: { fact, correctionId: "pending" },
        numbers: [],
      },
    } as never);
    expect(progress.current.label).toBe("A corrigir");
    expect(progress.steps.some((step) => step.current)).toBe(false);
  });
  it.each([false, true])(
    "separa comandos e só libera decisões após confirmar, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      let finish!: () => void;
      transport.write.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = () => resolve(fact);
          }),
      );
      render(
        <DispatchReceiptControl
          scope={scope}
          order={order}
          data={data as never}
        />,
      );
      expect(
        screen.queryByRole("button", { name: "Confirmar recebimento" }),
      ).toBeNull();
      const check = screen.getByRole("button", {
        name: "Confirmar conferência",
      });
      fireEvent.click(check);
      fireEvent.click(check);
      expect(transport.write).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("button", { name: "Não recebido" })).toBeNull();
      await act(async () => finish());
      expect(
        screen.getByRole("button", { name: "Confirmar recebimento" }),
      ).toBeTruthy();
      expect(screen.getByRole("button", { name: "Não recebido" })).toBeTruthy();
      expect(transport.write.mock.calls[0][0]).toBe(
        "operations/dispatch:checkReceipt",
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar recebimento" }),
      );
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
      expect(transport.write.mock.calls[1][0]).toBe(
        "operations/dispatch:confirmReceipt",
      );
    },
  );
  it.each([false, true])(
    "recusa exige motivo e setor e conserva rascunho em erro, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      transport.write.mockRejectedValueOnce(new Error("offline"));
      render(
        <DispatchReceiptControl
          scope={scope}
          order={order}
          data={
            { ...data, handoff: { ...data.handoff, checked: fact } } as never
          }
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: "Não recebido" }));
      expect(transport.write).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Enviar" }).hasAttribute("disabled"),
      ).toBe(true);
      fireEvent.change(screen.getByLabelText("Problema"), {
        target: { value: "Faltou o pão" },
      });
      expect(screen.getByText("Separador · Separação dos itens")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Enviar" }).hasAttribute("disabled"),
      ).toBe(false);
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      await screen.findByText("Não foi possível salvar. Tente novamente.");
      expect(
        (screen.getByLabelText("Problema") as HTMLTextAreaElement).value,
      ).toBe("Faltou o pão");
      transport.write.mockResolvedValueOnce({ version: 2 });
      fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(transport.write.mock.calls[1][1]).toEqual(
        transport.write.mock.calls[0][1],
      );
      expect(transport.write.mock.calls[0]).toEqual([
        "operations/dispatch:refuseReceipt",
        expect.objectContaining({
          mode: "delivery",
          itemKey: "item",
          target: "atendimento",
          requiresReturn: true,
          note: "Faltou o pão",
          conferenceVersion: 4,
          reviewFingerprint: "b".repeat(64),
        }),
      ]);
    },
  );
  it("refusa confirmada não oferece desfazer nem recebimento", () => {
    render(
      <DispatchReceiptControl
        scope={scope}
        order={order}
        data={
          {
            ...data,
            handoff: {
              ...data.handoff,
              refused: { fact, correctionId: "correction" },
            },
          } as never
        }
      />,
    );
    expect(screen.getByRole("status").textContent).toContain("A corrigir");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
