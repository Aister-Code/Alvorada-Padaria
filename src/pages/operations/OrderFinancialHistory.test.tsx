// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import {
  AuthorizedOrderFinancialHistory,
  financialHistoryReceipt,
  OrderFinancialHistory,
} from "./OrderFinancialHistory";
import { ChronologicalHistory, HistoryRecord } from "./OperationalHistory";
import { PaymentCashVisitContext } from "./paymentCashVisit";
const transport = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined
      : getFunctionName(ref) === "clients/receivables:orderHistory" ? []
      : transport.read(getFunctionName(ref), args),
}));
const scope = {
  credential: "f".repeat(64),
  unit: "matriz",
  mode: "atendimento" as const,
};
const order = { kind: "presencial" as const, pedidoId: "order" as never };
const receipt = { amountCents: 5000, method: "cash" };
const supplement = { amountCents: 3000, method: "pix" };
function event(id: string, at: number, action: string, after: object | string) {
  return {
    _id: id,
    at,
    action,
    after: typeof after === "string" ? after : JSON.stringify(after),
    version: at,
    actor: { name: "Ruth" },
  };
}
beforeEach(() => {
  transport.read.mockReset();
  transport.read.mockReturnValue({
    page: [],
    isDone: true,
    continueCursor: "",
  });
});
afterEach(cleanup);
it("DEC528 custódia guarda valores dos eventos sem transformar troco em receita", () => {
  expect(
    financialHistoryReceipt(
      "fund_delivered",
      JSON.stringify({ fund: { amountCents: 3000 } }),
    ),
  ).toEqual({ amountCents: 3000 });
  expect(
    financialHistoryReceipt(
      "fund_received",
      JSON.stringify({ fundReceived: { amountCents: 3000 } }),
    ),
  ).toEqual({ amountCents: 3000 });
});
it("DEC516 keeps refund and additional-fund amounts in their immutable history events", () => {
  expect(
    financialHistoryReceipt(
      "refund",
      JSON.stringify({ refunds: [{ amountCents: 1200, method: "pix" }] }),
    ),
  ).toEqual({ amountCents: 1200, method: "Pix" });
  expect(
    financialHistoryReceipt(
      "fund",
      JSON.stringify({
        fund: { amountCents: 500 },
        additionalFunds: [{ amountCents: 300 }],
      }),
    ),
  ).toEqual({ amountCents: 300 });
});
it("DEC516 locates the linked receipt beyond the first history cursor without fabricating another event", () => {
  transport.read.mockImplementation((_name, args) =>
    args.paginationOpts.cursor === null
      ? {
          page: [event("issue", 40, "report_issue", {})],
          isDone: false,
          continueCursor: "older",
        }
      : {
          page: [event("receipt", 10, "receive", { receipt })],
          isDone: true,
          continueCursor: "",
        },
  );
  render(
    <PaymentCashVisitContext.Provider
      value={{
        unit: "matriz",
        order,
        view: "check",
        receipt: { at: 10, amountCents: 5000, method: "cash" },
      }}
    >
      <ChronologicalHistory>
        <OrderFinancialHistory scope={scope} order={order} />
      </ChronologicalHistory>
    </PaymentCashVisitContext.Provider>,
  );
  expect(transport.read).toHaveBeenCalledWith(
    "operations/finance:events",
    expect.objectContaining({
      paginationOpts: { numItems: 20, cursor: "older" },
    }),
  );
  expect(screen.getAllByText(/Pagamento recebido/)).toHaveLength(1);
  expect(
    screen.getByText(/Pagamento recebido/).textContent?.replace(/\s/g, " "),
  ).toContain("R$ 50,00");
});
function access(
  children: ReactNode,
  role: string,
  unit = "matriz",
  credential = scope.credential,
) {
  return (
    <OperatorContext.Provider
      value={{
        ready: true,
        credential,
        operator: { operatorId: "operator", name: "Ruth", role, units: [unit] },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      {children}
    </OperatorContext.Provider>
  );
}
describe("DEC510 immutable payment events", () => {
  it("shows each partial and supplement once with its actual amount, method, actor and date", () => {
    transport.read.mockReturnValue({
      page: [
        event("first", 10, "receive", { receipt }),
        event("second", 30, "receive_supplement", {
          receipt,
          supplements: [supplement],
        }),
      ],
      isDone: true,
    });
    render(
      <ChronologicalHistory>
        <OrderFinancialHistory scope={scope} order={order} />
        <HistoryRecord eventKey="edit" at={20}>
          Pedido alterado
        </HistoryRecord>
      </ChronologicalHistory>,
    );
    const rows = screen.getAllByRole("listitem");
    expect(
      rows.map((row) =>
        row
          .querySelector("[data-history-content]")
          ?.textContent?.replace(/\s/g, " "),
      ),
    ).toEqual([
      expect.stringContaining("Pagamento complementar recebido · R$ 30,00"),
      "Pedido alterado",
      expect.stringContaining("Pagamento recebido · R$ 50,00"),
    ]);
    expect(rows[0].textContent).toContain("Pix");
    expect(rows[2].textContent).toContain("Dinheiro");
    expect(
      rows.filter((row) =>
        row.querySelector("summary")?.textContent?.includes("Ruth"),
      ),
    ).toHaveLength(2);
    expect(rows[0].querySelector("time")?.dateTime).toBe(
      new Date(30).toISOString(),
    );
    expect(transport.read).toHaveBeenCalledWith("operations/finance:events", {
      ...scope,
      order,
      paginationOpts: { numItems: 20, cursor: null },
    });
  });
  it("adds older pages below and preserves an explicit authorized courier scope", () => {
    transport.read.mockImplementation((_ref, args) =>
      args.paginationOpts.cursor
        ? { page: [event("first", 1, "receive", { receipt })], isDone: true }
        : {
            page: [
              event("last", 3, "receive_supplement", {
                supplements: [supplement],
              }),
            ],
            isDone: false,
            continueCursor: "older",
          },
    );
    render(
      <ChronologicalHistory>
        <OrderFinancialHistory
          scope={{ ...scope, mode: "delivery" }}
          order={order}
        />
      </ChronologicalHistory>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(
      screen
        .getAllByRole("listitem")
        .map((row) => row.textContent?.replace(/\s/g, " ")),
    ).toEqual([
      expect.stringContaining("R$ 30,00"),
      expect.stringContaining("R$ 50,00"),
    ]);
    expect(transport.read).toHaveBeenCalledWith(
      "operations/finance:events",
      expect.objectContaining({
        mode: "delivery",
        paginationOpts: { numItems: 20, cursor: "older" },
      }),
    );
  });
  it("does not fabricate an amount for legacy malformed events or infer a historical balance", () => {
    expect(
      financialHistoryReceipt(
        "receive_supplement",
        JSON.stringify({ receipt, supplements: [receipt, supplement] }),
      ),
    ).toEqual({ amountCents: 3000, method: "Pix" });
    expect(
      financialHistoryReceipt("correct_receipt", JSON.stringify({ receipt })),
    ).toEqual({ amountCents: 5000, method: "Dinheiro" });
    for (const snapshot of [
      "bad",
      "null",
      "{}",
      '{"receipt":{"amountCents":-10}}',
    ])
      expect(financialHistoryReceipt("receive", snapshot)).toBeNull();
    expect(
      financialHistoryReceipt("check", JSON.stringify({ receipt })),
    ).toBeNull();
    transport.read.mockReturnValue({
      page: [event("legacy", 1, "receive", "bad")],
      isDone: true,
    });
    render(<OrderFinancialHistory scope={scope} order={order} />);
    expect(screen.getByText("Pagamento recebido")).toBeTruthy();
    expect(screen.queryByText(/R\$|Saldo/)).toBeNull();
  });
  it.each(["cozinha", "embalo", "separacao", "delivery"])(
    "does not add automatic financial reads to %s",
    (role) => {
      render(
        access(
          <AuthorizedOrderFinancialHistory scope={scope} order={order} />,
          role,
        ),
      );
      expect(transport.read).not.toHaveBeenCalled();
    },
  );
  it.each([
    ["caixa", "caixa"],
    ["gerente", "caixa"],
    ["atendente", "atendimento"],
  ])("retains authorized scope for %s", (role, mode) => {
    render(
      access(
        <AuthorizedOrderFinancialHistory scope={scope} order={order} />,
        role,
      ),
    );
    expect(transport.read).toHaveBeenCalledWith(
      "operations/finance:events",
      expect.objectContaining({
        credential: scope.credential,
        unit: "matriz",
        mode,
      }),
    );
  });
  it("rejects automatic reads for another credential or unit", () => {
    const view = render(
      access(
        <AuthorizedOrderFinancialHistory scope={scope} order={order} />,
        "caixa",
        "other",
      ),
    );
    expect(transport.read).not.toHaveBeenCalled();
    view.rerender(
      access(
        <AuthorizedOrderFinancialHistory scope={scope} order={order} />,
        "gerente",
        "matriz",
        "other",
      ),
    );
    expect(transport.read).not.toHaveBeenCalled();
  });
});
