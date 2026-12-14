// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import {
  conferenceProgress,
  dispatchProgress,
  financeProgress,
  type ConferenceFacts,
  OrderConferenceHistory,
  ConferenceTimeline,
  DispatchTimeline,
  FinanceTimeline,
} from "./OperationalTimelines";
import { OrderStepTimeline } from "../catalog/_components/OrderStepTimeline";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
const read = vi.hoisted(() => ({ data: null as unknown, calls: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) => {
    read.calls(getFunctionName(reference), args);
    if (getFunctionName(reference) === "operations/orderPrints:history")
      return [];
    if (
      getFunctionName(reference) ===
      "operations/fulfillment:correctionTaskHistory"
    )
      return { page: [], isDone: true, continueCursor: "" };
    return read.data;
  },
}));
afterEach(cleanup);
const fact = {
  at: 1000,
  actor: {
    operatorId: "actor" as Id<"operators">,
    name: "Colaborador fictício",
    role: "separacao",
  },
};
const conference = {
  cancelled: false,
  changed: false,
  items: [
    {
      key: "one",
      name: "Produto fictício",
      quantity: 1,
      details: [],
      sector: "cozinha",
      prepared: true,
    },
  ],
  checkedKeys: ["one"],
  numbers: ["42"],
  basketIssue: "",
  sender: fact,
  owner: fact,
  released: fact,
  service: null,
  destination: "table",
  state: "released",
  impediment: "",
} as ConferenceFacts;
it("DEC385 distingue conferência de encaminhamento e preserva história anterior", () => {
  const checked = {
    ...conference,
    state: "pending" as const,
    released: null,
    confirmed: fact,
    separateConfirmation: true,
  };
  const pending = conferenceProgress(checked);
  expect(pending.current.label).toBe("Aguardando encaminhamento");
  expect(pending.steps.find((step) => step.key === "released")).toMatchObject({
    completed: true,
    completedAt: fact.at,
    note: fact.actor.name,
  });
  expect(
    pending.steps.find((step) => step.key === "destination_ready"),
  ).toMatchObject({ completed: false, completedAt: null });
  const forwarded = {
    ...fact,
    at: 2000,
    actor: { ...fact.actor, name: "Outro operador" },
  };
  const released = conferenceProgress({
    ...checked,
    state: "released",
    released: forwarded,
  });
  expect(
    released.steps.find((step) => step.key === "destination_ready"),
  ).toMatchObject({
    completed: true,
    completedAt: 2000,
    note: "Outro operador",
  });
  expect(
    conferenceProgress(conference).steps.some(
      (step) => step.key === "destination_ready",
    ),
  ).toBe(false);
});
const dispatch = {
  id: "dispatch" as Id<"orderDispatches">,
  state: "assigned" as const,
  version: 1,
  assignedTo: "actor" as Id<"operators">,
  assignedName: "Entregador fictício",
  assigned: fact,
  departed: null,
  delivered: null,
  issue: null,
};
type Finance = Parameters<typeof financeProgress>[0];
const finance = {
  record: null,
  totalCents: 1000,
  balanceCents: 1000,
  settlementRequired: false,
  cancelled: false,
} satisfies Finance;

it.each([false, true])(
  "DEC358 entrega acompanha saldo e mantém retorno/acerto nos próprios setores, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const progress = dispatchProgress({
      dispatch: {
        ...dispatch,
        state: "delivered",
        departed: fact,
        delivered: fact,
      },
      cancelled: false,
      handoff: {
        fingerprint: "f".repeat(64),
        confirmed: fact,
        numbers: ["42"],
      },
      paymentProgress: {
        balanceCents: 500,
        confirmed: false,
        receivedAt: 1000,
        settlementRequired: true,
        presentedAt: null,
        checkedAt: null,
      },
      basketProgress: {
        issued: fact,
        returned: null,
        received: null,
        issue: null,
      },
    });
    expect(progress.steps.find((s) => s.key === "confirmed")?.completed).toBe(
      true,
    );
    expect(progress.steps.find((s) => s.key === "payment")?.completed).toBe(
      false,
    );
    expect(
      progress.steps.find((s) => s.key === "basket_return"),
    ).toBeUndefined();
    expect(
      progress.steps.find((s) => s.key === "basket_received"),
    ).toBeUndefined();
    expect(progress.steps.find((s) => s.key === "settlement")?.completed).toBe(
      false,
    );
    expect(progress.steps.length).toBeLessThanOrEqual(9);
    const cash = financeProgress({ ...finance, settlementRequired: true });
    expect(cash.steps.find((s) => s.key === "checked")?.completed).toBe(false);
    render(
      <OrderStepTimeline
        {...progress}
        title="Entrega"
        presentation="compact"
        compactSummary="icons"
      />,
    );
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(
      document.querySelectorAll('[data-progress-state="completed"]').length,
    ).toBeGreaterThan(0);
    document.documentElement.classList.remove("dark");
  },
);
describe("DEC-340 — leitura histórica autorizada e avisos preservados", () => {
  it("só consulta conferência ao abrir histórico, com a mesma unidade e referência, sem ações", () => {
    read.calls.mockClear();
    read.data = conference;
    const args = {
      credential: "f".repeat(64),
      unit: "filial-1",
      order: {
        kind: "presencial" as const,
        pedidoId: "own-order" as Id<"pedidos">,
      },
    };
    const { container } = render(
      <InlineOrderSection title="Histórico do pedido">
        <OrderConferenceHistory {...args} physical />
      </InlineOrderSection>,
    );
    expect(read.calls).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico do pedido" }),
    );
    expect(read.calls).toHaveBeenCalledWith(
      "operations/fulfillment:detail",
      args,
    );
    expect(
      screen.getByRole("list", { name: "Histórico do pedido" }),
    ).toBeTruthy();
    expect(
      screen
        .getAllByRole("button")
        .map(
          (button) => button.getAttribute("aria-label") ?? button.textContent,
        ),
    ).toEqual(["Histórico do pedido", "Pesquisar histórico"]);
    expect(container.querySelector("summary,details,input")).toBeNull();
  });
  it("wrappers suprimem jornadas normais mas conservam o alerta real de revisão", () => {
    const view = render(
      <>
        <ConferenceTimeline data={conference} showSteps={false} />
        <DispatchTimeline
          data={{ dispatch, cancelled: false }}
          showSteps={false}
        />
        <FinanceTimeline data={finance} showSteps={false} />
      </>,
    );
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    view.rerender(
      <ConferenceTimeline
        data={{ ...conference, changed: true }}
        showSteps={false}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Conferência precisa ser refeita",
    );
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("DEC-321 — acompanhamento de cada setor", () => {
  it("conferência refeita invalida conclusões antigas sem exibir cancelamento", () => {
    const flow = conferenceProgress({ ...conference, changed: true });
    expect(flow.current.status).toBe("attention");
    expect(flow.steps.filter((s) => s.completed).map((s) => s.key)).toEqual([
      "forwarded",
    ]);
    render(<OrderStepTimeline {...flow} />);
    expect(screen.getByText("REVISAR")).toBeTruthy();
    expect(screen.queryByText("CANCELADO")).toBeNull();
    expect(document.querySelector('[aria-current="step"]')).toBeNull();
  });
  it("mesas e balcão distinguem serviço de preparo, conferência e liberação", () => {
    const table = conferenceProgress(conference, true);
    expect(table.steps.at(-1)?.label).toBe("Servido na mesa");
    expect(table.steps.at(-1)?.completed).toBe(false);
    const counter = conferenceProgress(
      { ...conference, destination: "counter", service: fact },
      true,
    );
    expect(counter.steps.at(-1)?.label).toBe("Retirado no balcão");
    expect(counter.current.status).toBe("completed");
  });
  it("DEC371 arquivo de cestinhas não cria etapa futura ou horário fictício", () => {
    const flow = conferenceProgress({
      ...conference,
      numbers: [],
      basketIssue: "Antiga pendência",
      released: null,
    });
    expect(flow.steps.find((s) => s.key === "numbered")).toBeUndefined();
    expect(flow.steps.find((s) => s.key === "released")?.completed).toBe(false);
  });
  it("designação do entregador não significa saída; saída e entrega são fatos separados", () => {
    const waiting = dispatchProgress({ dispatch, cancelled: false });
    expect(waiting.current.label).toBe("Aguardando saída");
    expect(waiting.steps[1].current).toBe(true);
    expect(waiting.steps[1].startedAt).toBeNull();
    const route = dispatchProgress({
      dispatch: {
        ...dispatch,
        state: "en_route",
        departed: { ...fact, at: 2000 },
      },
      cancelled: false,
    });
    expect(route.current.label).toBe("Entrega em andamento");
    expect(route.steps[2].completed).toBe(false);
    const delivered = dispatchProgress({
      dispatch: {
        ...dispatch,
        state: "delivered",
        departed: fact,
        delivered: { ...fact, at: 3000 },
      },
      cancelled: false,
    });
    expect(delivered.current.status).toBe("completed");
  });
  it("pagamento parcial, recebimento, conferência e finalização não são equivalentes", () => {
    const record = {
      receipt: { method: "pix", amountCents: 500, fact },
      state: "pending",
    } as NonNullable<Finance["record"]>;
    const partial = financeProgress({ ...finance, record, balanceCents: 500 });
    expect(partial.steps[1].completed).toBe(false);
    expect(partial.steps[2].completed).toBe(false);
    const paid = financeProgress({
      ...finance,
      record: { ...record, receipt: { ...record.receipt!, amountCents: 1000 } },
      balanceCents: 0,
    });
    expect(paid.steps[1].completed).toBe(true);
    expect(paid.steps[2].completed).toBe(false);
    expect(paid.steps[3].completed).toBe(false);
    const checked = financeProgress({
      ...finance,
      balanceCents: 0,
      record: {
        ...record,
        receipt: { ...record.receipt!, amountCents: 1000 },
        saleId: "sale" as Id<"orderFinancialSales">,
        state: "settled",
        checked: { cashCents: 0, differenceCents: 0, fact },
      },
    });
    expect(checked.steps[2].completed).toBe(true);
    expect(checked.steps[3].completed).toBe(false);
  });
  it.each([false, true])(
    "cancelamento retém fatos e não sugere próxima ação, modo noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      render(
        <OrderStepTimeline
          {...dispatchProgress({ dispatch, cancelled: true })}
        />,
      );
      expect(screen.getByText("CANCELADO")).toBeTruthy();
      expect(document.querySelector('[aria-current="step"]')).toBeNull();
      expect(
        screen.getByRole("listitem", {
          name: "Entregador designado: Concluído",
        }),
      ).toBeTruthy();
      document.documentElement.classList.remove("dark");
    },
  );
});

describe("DEC-333 — acompanhamento operacional compacto", () => {
  it("aguardando saída distingue designação e saída no resumo e na expansão", () => {
    const { container } = render(
      <OrderStepTimeline
        {...dispatchProgress({ dispatch, cancelled: false })}
        title="Entrega"
        presentation="compact"
      />,
    );
    expect(screen.getAllByText("Aguardando saída").length).toBeGreaterThan(0);
    expect(screen.getByText("Próximo · Entrega ao cliente")).toBeTruthy();
    const details = container.querySelector("details")!;
    expect(details.open).toBe(false);
    fireEvent.click(screen.getByText("Próximo · Entrega ao cliente"));
    expect(details.open).toBe(false);
    fireEvent.click(container.querySelector("summary")!);
    expect(details.open).toBe(true);
    expect(
      within(screen.getByRole("list", { name: "Etapas do pedido" })).getByRole(
        "listitem",
        { name: "Saída para entrega: Agora" },
      ),
    ).toBeTruthy();
  });
  it("mostra revisão e impedimento mesmo com a sequência recolhida", () => {
    const progress = conferenceProgress({ ...conference, changed: true });
    const { container } = render(
      <OrderStepTimeline {...progress} presentation="compact" />,
    );
    expect(container.querySelector("details")?.open).toBe(false);
    expect(screen.getByRole("alert").textContent).toContain(
      "Confira a situação antes de continuar",
    );
    expect(container.querySelector('[aria-current="step"]')).toBeNull();
  });
});
