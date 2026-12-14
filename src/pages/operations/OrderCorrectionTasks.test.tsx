// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { CorrectionTaskCard } from "./OrderCorrectionTasks";
import { CorrectionCompletionContext } from "./CorrectionOrderDestination";
const transport = vi.hoisted(() => ({ write: vi.fn(), nonce: 0 }));
vi.mock("convex/react", () => ({ useQuery: () => undefined }));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => String(++transport.nonce).padStart(64, "0"),
}));
vi.mock("@/pages/catalog/page", () => ({
  CatalogReadingSurface: ({
    children,
  }: {
    children: import("react").ReactNode;
  }) => <div>{children}</div>,
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button aria-label="Fechar" onClick={onClose}>
      Fechar
    </button>
  ),
}));
const order = { kind: "presencial" as const, pedidoId: "order532" };
const initial = {
  _id: "task532",
  order,
  number: "#000532",
  customer: "Ana",
  version: 1,
  fingerprint: "f".repeat(64),
  state: "pending",
  itemKey: "pizza",
  itemName: "Pizza G",
  quantity: 2,
  details: ["1ª metade · Tradicional", "Retiradas: Sem cebola"],
  reason: "Conferir a retirada de cebola",
  attachmentIds: [],
  destination: "sender",
  station: "pizzas",
  canCorrect: true,
  canAuthorize: false,
  canReceive: false,
  canDeliver: false,
  reported: { actor: { name: "Ruth" } },
  recipient: { name: "Jailson" },
};
beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.write.mockResolvedValue({ version: 2 });
});
afterEach(cleanup);
it.each([false, true])(
  "DEC532 correção por item exige checklist, grava uma vez e retorna ao pedido, noite=%s",
  async (night) => {
    const completed = vi.fn();
    render(
      <div className={night ? "dark" : undefined}>
        <CorrectionCompletionContext.Provider value={completed}>
          <CorrectionTaskCard
            scope={{ credential: "scope", unit: "matriz" }}
            row={initial as never}
          />
        </CorrectionCompletionContext.Provider>
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Conferir itens" }));
    const finish = screen.getByRole("button", { name: "Finalizar correção" });
    expect(finish.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(finish);
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Conferir Pizza G" }));
    fireEvent.click(finish);
    fireEvent.click(finish);
    await waitFor(() => expect(completed).toHaveBeenCalledWith(order));
    expect(transport.write).toHaveBeenCalledTimes(1);
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/fulfillment:correctionTaskChange",
      expect.objectContaining({
        action: "correct",
        id: "task532",
        expectedVersion: 1,
        expectedFingerprint: initial.fingerprint,
      }),
    ]);
  },
);
it("DEC532 alteração ou perda de permissão invalida os checks e não grava", () => {
  const view = render(
    <CorrectionTaskCard
      scope={{ credential: "scope", unit: "matriz" }}
      row={initial as never}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Conferir itens" }));
  fireEvent.click(screen.getByRole("checkbox"));
  view.rerender(
    <CorrectionTaskCard
      scope={{ credential: "scope", unit: "matriz" }}
      row={{ ...initial, version: 2, canCorrect: false } as never}
    />,
  );
  const finish = screen.getByRole("button", { name: "Finalizar correção" });
  expect(finish.hasAttribute("disabled")).toBe(true);
  fireEvent.click(finish);
  expect(transport.write).not.toHaveBeenCalled();
});
