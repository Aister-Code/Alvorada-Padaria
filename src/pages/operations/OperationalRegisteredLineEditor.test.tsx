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
import { OperationalRegisteredLineEditor } from "./OperationalRegisteredLineEditor";
const state = vi.hoisted(() => ({
  fingerprint: "v1",
  write: vi.fn(),
  reveal: vi.fn(),
}));
vi.mock("../catalog/_components/OrderSummaryCard", () => ({
  useOrderCardControls: () => ({ revealPrimaryAction: state.reveal }),
}));
vi.mock("convex/react", () => ({
  useQuery: () => ({
    fingerprint: state.fingerprint,
    cancelled: false,
    canSaveDirect: true,
    canRemoveItems: true,
    canCancelDirect: true,
    items: [
      { key: "milk", quantity: 1, unitCents: 400, note: "" },
      { key: "burger", quantity: 1, unitCents: 1500, note: "Sem alface" },
    ],
  }),
}));
vi.mock("../clientes/clientRequests", () => ({
  clientRequestId: () => "e".repeat(64),
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
}));
const line = {
  key: "milk",
  name: "Leite",
  quantity: 1,
  unitCents: 400,
  totalCents: 400,
};
const props = {
  scope: { credential: "a".repeat(64), unit: "matriz" },
  pedidoId: "order" as never,
  line,
  onClose: vi.fn(),
};
beforeEach(() => {
  state.fingerprint = "v1";
  state.write.mockReset().mockResolvedValue({ state: "approved" });
  props.onClose.mockReset();
  state.reveal.mockClear();
});
afterEach(cleanup);
it("sent lines use existing operational change with all other lines preserved", async () => {
  render(<OperationalRegisteredLineEditor {...props} />);
  fireEvent.change(screen.getByRole("textbox", { name: "Quantidade" }), {
    target: { value: "15" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(state.write).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(state.reveal).toHaveBeenCalledOnce());
  expect(state.write.mock.calls[0][0]).toBe("operations/changes:save");
  expect(state.write.mock.calls[0][1]).toMatchObject({
    expectedFingerprint: "v1",
    operationId: "e".repeat(64),
    input: {
      lines: [
        { key: "milk", quantity: 15, unitCents: 400 },
        { key: "burger", quantity: 1, unitCents: 1500, note: "Sem alface" },
      ],
    },
  });
  await waitFor(() => expect(props.onClose).toHaveBeenCalledOnce());
});
it("blocks concurrent changes before submit, preserving typed quantity", async () => {
  const view = render(<OperationalRegisteredLineEditor {...props} />);
  fireEvent.change(screen.getByRole("textbox", { name: "Quantidade" }), {
    target: { value: "8" },
  });
  state.fingerprint = "v2";
  view.rerender(<OperationalRegisteredLineEditor {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await screen.findByRole("alert");
  expect(state.write).not.toHaveBeenCalled();
  expect(
    (screen.getByRole("textbox", { name: "Quantidade" }) as HTMLInputElement)
      .value,
  ).toBe("8");
});
