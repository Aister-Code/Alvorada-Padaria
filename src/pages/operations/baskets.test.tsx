// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { BasketControl, BasketHistory } from "./BasketControl";
import { BasketQueue } from "./BasketQueue";
const read = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    read(getFunctionName(ref), args),
}));
const scope = { credential: "a".repeat(64), unit: "matriz" },
  order = { kind: "catalog" as const, requestId: "request" as never };
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("DEC371 retirada operacional de cestinhas", () => {
  it.each([false, true])(
    "não mostra controle ou fila nem consulta ao abrir, noite=%s",
    (night) => {
      render(
        <div className={night ? "dark" : undefined}>
          <BasketControl scope={scope} order={order} />
          <BasketQueue scope={scope} />
        </div>,
      );
      expect(screen.queryByRole("button")).toBeNull();
      expect(read).not.toHaveBeenCalled();
    },
  );
  it("sem arquivo antigo não insere seção ou exige recebimento", () => {
    read.mockReturnValue({ basket: null, retired: true });
    render(<BasketHistory scope={scope} order={order} />);
    expect(screen.queryByText(/cestinha/i)).toBeNull();
    expect(read).toHaveBeenCalledOnce();
  });
  it("mostra somente fatos antigos com autor e data, sem botões de movimentação", () => {
    read.mockImplementation((name) =>
      name.endsWith(":status")
        ? { basket: { numbers: ["12"] }, retired: true }
        : {
            page: [
              {
                id: "old",
                action: "issue",
                actor: "Embalador anterior",
                at: 1000,
                note: "Histórico preservado",
              },
            ],
            isDone: true,
            continueCursor: "",
          },
    );
    render(<BasketHistory scope={scope} order={order} />);
    expect(screen.getByText("Registros anteriores de cestinhas")).toBeTruthy();
    expect(screen.getByText("Histórico preservado")).toBeTruthy();
    expect(screen.getByText(/Embalador anterior/)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(read).toHaveBeenCalledWith(
      "operations/baskets:events",
      expect.objectContaining({ ...scope, order }),
    );
  });
});
