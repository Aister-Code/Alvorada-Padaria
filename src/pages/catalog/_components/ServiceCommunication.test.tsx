// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  ServicePriorityCard,
  ServiceItemProgress,
  ServiceStageCounts,
  ServiceElapsedHistory,
  OrderCardStatus,
} from "./ServiceCommunication";
import type { ServiceSummary } from "@/convex/operations/dineInContracts";
afterEach(cleanup);
const summary: ServiceSummary = {
  serverNow: 1000,
  newRequests: 0,
  pending: 2,
  ready: 0,
  served: 0,
  warningMinutes: 2,
  timers: [
    {
      key: "pizza",
      quantity: 2,
      stage: "preparing",
      startedAt: 1000,
      dueAt: 61000,
    },
  ],
};
it("DEC626 reúne estado e contador factual, sem inventar progresso durante carregamento", () => {
  const ui = render(<OrderCardStatus compact tone="warning" counter={{ checked: 0, total: 1 }}>A conferir</OrderCardStatus>);
  expect(screen.getByRole("status").textContent).toBe("A conferir0 de 1");
  expect(ui.container.querySelector("svg")).toBeNull();
  ui.rerender(<OrderCardStatus compact tone="success" counter={{ checked: 1, total: 1 }}>Conferido</OrderCardStatus>);
  expect(screen.getByRole("status").textContent).toBe("Conferido1 de 1");
  ui.rerender(<OrderCardStatus compact tone="warning" counter={{ checked: null, total: null }}>A conferir</OrderCardStatus>);
  expect(screen.getByRole("status").textContent).toBe("A conferir—");
});
it("destaca o tempo factual e mantém nome, quantidade e etapa em blocos distintos", () => {
  const ui = render(
    <>
      <ServicePriorityCard summary={summary} now={181000} />
      <ServiceItemProgress
        name="Pizza M – Tradicional / Moda Alvorada"
        quantity={2}
        timer={summary.timers[0]}
        now={181000}
      />
    </>,
  );
  expect(
    screen.getByText("2 min").closest("[data-service-priority-value]"),
  ).toBeTruthy();
  expect(screen.getByText("02 un.")).toBeTruthy();
  expect(
    screen.getByRole("heading", {
      name: "Pizza M – Tradicional / Moda Alvorada",
    }),
  ).toBeTruthy();
  expect(
    ui.container.querySelector("[data-service-item-stage]")?.textContent,
  ).toBe("Em preparo");
  expect(ui.container.querySelector("[data-service-item-time]")).toBeNull();
});
it("sem prazo mostra previsão indisponível e reserva duração extensa para o histórico", () => {
  const data = { ...summary, timers: [{ ...summary.timers[0], dueAt: null }] };
  const ui = render(
    <>
      <ServicePriorityCard summary={data} now={509101000} />
      <ServiceElapsedHistory at={1000} now={509101000} />
    </>,
  );
  expect(screen.getByText("Sem previsão")).toBeTruthy();
  expect(
    ui.container.querySelector("[data-service-priority]")?.textContent,
  ).not.toMatch(/8485|atraso/);
  expect(screen.getByText("Inclusão registrada há 5 d 21 h")).toBeTruthy();
});
it("mostra apenas etapas com quantidade, preservando entrega parcial e peso", () => {
  const data = {
    ...summary,
    ready: 1,
    served: 1,
    timers: [{ ...summary.timers[0], stage: "ready" as const, quantity: 1 }],
  };
  render(
    <>
      <ServiceStageCounts summary={data} />
      <ServiceItemProgress
        name="Pão por kg"
        quantity={0.25}
        saleUnit="kg"
        timer={data.timers[0]}
        now={1000}
      />
    </>,
  );
  expect(screen.getByLabelText("Resumo por etapa").textContent).toContain(
    "1 pronto",
  );
  expect(screen.getByLabelText("Resumo por etapa").textContent).not.toContain(
    "a confirmar",
  );
  expect(screen.getByText("0,250 kg")).toBeTruthy();
});
