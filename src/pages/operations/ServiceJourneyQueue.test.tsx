// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ComponentProps } from "react";
import type { DispatchRow, DispatchRows } from "./DispatchPanel";
import {
  ServiceJourneyQueue,
  PdvInitialJourneyQueue,
} from "./ServiceJourneyQueue";
import { OrderQueueTransitionBoundary } from "./OrderQueueTransition";

const state = vi.hoisted(() => ({
  pages: {} as Record<
    string,
    { page: unknown[]; isDone: boolean; continueCursor: string }
  >,
  detail: null as unknown,
  read: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (
    ref: Parameters<typeof getFunctionName>[0],
    args:
      "skip" | { origin?: string; paginationOpts?: { cursor: string | null } },
  ) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(ref);
    state.read(name, args);
    return name === "operations/dispatch:journey"
      ? (state.pages[
          `${args.origin}:${args.paginationOpts?.cursor ?? "first"}`
        ] ?? { page: [], isDone: true, continueCursor: "" })
      : state.detail;
  },
}));
vi.mock("./CourierPeriodsControl", () => ({
  CourierPeriodsControl: () => null,
}));
vi.mock("../catalog/_components/OperationalOrderSearch", () => ({
  OperationalOrderSearch: () => null,
}));
vi.mock("../dashboard/_lib/useOperationalQueueNotices", () => ({
  useQueueRowsViewed: () => {},
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: vi.fn(), node: null }),
}));
vi.mock("./DispatchPanel", async () => {
  const { retainedQueueRows } = await import("./retainedQueueRows");
  const { useOrderQueueCard } = await import("./OrderQueueTransition");
  const { orderSearchOrderKey } = await import("./OrderSearchContext");
  function Card({ row, select }: { row: DispatchRow; select: () => void }) {
    const placement = useOrderQueueCard(
      orderSearchOrderKey(row.order),
      row.cardSummary?.journeyStage,
    );
    if (placement.departed) return null;
    return (
      <button onClick={select}>
        {row.customer} · {row.cardSummary?.totalCents} ·{" "}
        {row.cardSummary?.conference?.kind}
      </button>
    );
  }
  return {
    DispatchRows: ({
      rows,
      selected,
      source,
      detail,
      onSelect,
    }: ComponentProps<typeof DispatchRows>) => {
      const visible = retainedQueueRows(
        rows,
        (row) => JSON.stringify(row.order),
        selected
          ? {
              key: JSON.stringify(selected.row.order),
              row: selected.row,
              position: selected.position,
              ownsPage: source === selected.source,
              current: detail
                ? { ...selected.row, ...detail, order: selected.row.order }
                : undefined,
            }
          : null,
      );
      return (
        <>
          {visible.map((row, index) => (
            <Card
              key={JSON.stringify(row.order)}
              row={row}
              select={() => onSelect(row, source, index)}
            />
          ))}
        </>
      );
    },
  };
});
const props = {
  scope: {
    credential: "credential",
    unit: "matriz",
    mode: "atendimento" as const,
  },
  noticeScope: {
    credential: "credential",
    unit: "matriz",
    context: "delivery" as const,
  },
};
function order(
  customer = "Aister",
  kind: "catalog" | "presencial" = "catalog",
): DispatchRow {
  return {
    order:
      kind === "catalog"
        ? { kind, requestId: "order" }
        : { kind, pedidoId: "order" },
    customer,
    cardSummary: {
      journeyStage: "ready",
      totalCents: 2700,
      conference: { kind: "pending" },
    },
  } as DispatchRow;
}
function Example({ initial = false }: { initial?: boolean }) {
  return (
    <OrderQueueTransitionBoundary
      credential="credential"
      unit="matriz"
      stage={initial ? "preparing" : "ready"}
      queues={[
        { value: "ready", count: 2, available: true },
        { value: "delivery", count: 1, available: true },
      ]}
      onNavigate={() => {}}
    >
      {initial ? (
        <PdvInitialJourneyQueue
          scope={props.scope}
          stage="preparing"
          search=""
          found
        />
      ) : (
        <ServiceJourneyQueue {...props} stage="ready" />
      )}
    </OrderQueueTransitionBoundary>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  state.pages = {};
  state.detail = null;
});
afterEach(cleanup);

it.each(["catalog:first", "catalog:next", "pdv:first"])(
  "DEC540 uses current detail for a retained order on %s, including pagination and PDV continuation",
  (page) => {
    const current = order(
      "Aister",
      page.startsWith("pdv") ? "presencial" : "catalog",
    );
    state.pages["catalog:first"] = {
      page: page === "catalog:first" ? [current] : [],
      isDone: page !== "catalog:next",
      continueCursor: "next",
    };
    if (page !== "catalog:first")
      state.pages[page] = { page: [current], isDone: true, continueCursor: "" };
    const view = render(<Example />);
    if (page === "catalog:next")
      fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Aister · 2700 · pending" }),
    );
    // Query subscriptions may settle separately: the old queue no longer owns the row,
    // but its selected snapshot must never overwrite the current delivery facts.
    state.pages[page].page = [];
    state.detail = {
      ...current,
      cardSummary: {
        ...current.cardSummary,
        journeyStage: "delivery",
        conference: { kind: "handoff", actor: { name: "Ruth" }, at: 123 },
      },
    };
    view.rerender(<Example />);
    expect(
      screen.queryByRole("button", { name: /Aister/ }),
    ).not.toBeInTheDocument();
    expect(state.read).toHaveBeenCalledWith(
      "operations/dispatch:detail",
      expect.objectContaining({ order: current.order }),
    );
  },
);

it("refreshes retained totals and conference facts while preserving the consultation position", () => {
  const current = order();
  state.pages["catalog:first"] = {
    page: [current],
    isDone: true,
    continueCursor: "",
  };
  const view = render(<Example />);
  fireEvent.click(screen.getByRole("button", { name: /Aister/ }));
  state.detail = {
    ...current,
    cardSummary: {
      ...current.cardSummary,
      totalCents: 3100,
      conference: { kind: "handoff" },
    },
  };
  view.rerender(<Example />);
  expect(
    screen.getByRole("button", { name: "Aister · 3100 · handoff" }),
  ).toBeInTheDocument();
  expect(screen.queryByText("Aister · 2700 · pending")).not.toBeInTheDocument();
});

it("also removes an initial PDV preparation retained selection when live facts place it in ready", () => {
  const current = order("Ana", "presencial");
  current.cardSummary!.journeyStage = "preparing";
  state.pages["pdv:first"] = {
    page: [current],
    isDone: true,
    continueCursor: "",
  };
  const view = render(<Example initial />);
  fireEvent.click(screen.getByRole("button", { name: /Ana/ }));
  state.pages["pdv:first"].page = [];
  state.detail = {
    ...current,
    cardSummary: { ...current.cardSummary, journeyStage: "ready" },
  };
  view.rerender(<Example initial />);
  expect(screen.queryByRole("button", { name: /Ana/ })).not.toBeInTheDocument();
});
