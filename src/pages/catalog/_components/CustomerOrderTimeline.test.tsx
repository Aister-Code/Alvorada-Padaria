// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  CustomerOrderTimeline,
  type CustomerProgress,
} from "./CustomerOrderTimeline";

afterEach(cleanup);
const t = new Date("2026-10-09T19:00:00-04:00").getTime();
const progress = (): CustomerProgress => ({
  stage: "separating",
  cancelledAt: null,
  steps: [
    { kind: "submitted", startedAt: null, completedAt: t },
    { kind: "accepted", startedAt: null, completedAt: t + 1000 },
    { kind: "preparing", startedAt: t + 2000, completedAt: t + 3000 },
    { kind: "separating", startedAt: t + 3000, completedAt: null },
    { kind: "ready", startedAt: null, completedAt: null },
    { kind: "en_route", startedAt: null, completedAt: null },
    { kind: "delivered", startedAt: null, completedAt: null },
  ],
});
describe("DEC-340: forwarding interno conserva o padrão público", () => {
  it("repassa history sem chevron adicional e conserva os sete passos ao voltar ao padrão", () => {
    const view = render(
      <CustomerOrderTimeline progress={progress()} presentation="history" />,
    );
    expect(
      within(screen.getByRole("list")).getAllByRole("listitem"),
    ).toHaveLength(5);
    expect(screen.queryByText("A caminho")).toBeNull();
    expect(view.container.querySelector("summary,details")).toBeNull();
    view.rerender(<CustomerOrderTimeline progress={progress()} />);
    expect(
      within(screen.getByRole("list")).getAllByRole("listitem"),
    ).toHaveLength(7);
    expect(screen.getByText("AGORA")).toBeTruthy();
  });
  it("repassa supressão de passos sem silenciar cancelamento", () => {
    render(
      <CustomerOrderTimeline
        progress={{ ...progress(), stage: "cancelled", cancelledAt: t + 5000 }}
        showSteps={false}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Pedido cancelado");
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("DEC-320: etapas públicas persistentes", () => {
  it("mostra todos os passos, apenas fatos concluídos em laranja e etapa atual distinta", () => {
    render(<CustomerOrderTimeline progress={progress()} />);
    const rows = within(
      screen.getByRole("list", { name: "Etapas do pedido" }),
    ).getAllByRole("listitem");
    expect(rows).toHaveLength(7);
    expect(
      rows.filter((row) => row.dataset.progressState === "completed"),
    ).toHaveLength(3);
    expect(rows[3].getAttribute("aria-current")).toBe("step");
    expect(rows[3].dataset.progressState).toBe("current");
    expect(rows[6].dataset.progressState).toBe("pending");
    expect(rows[6].querySelector("time")).toBeNull();
    expect(rows[0].querySelector("time")?.dateTime).toBe(
      new Date(t).toISOString(),
    );
  });
  it("etapa posterior sem confirmação anterior não fabrica conclusão nem horário", () => {
    const state = progress();
    state.stage = "en_route";
    state.steps[1].completedAt = null;
    state.steps[5].startedAt = t + 6000;
    const view = render(<CustomerOrderTimeline progress={state} />);
    const rows = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(rows[1].dataset.progressState).toBe("pending");
    expect(rows[1].querySelector("time")).toBeNull();
    state.stage = "delivered";
    state.steps[5].completedAt = state.steps[6].completedAt = t + 9000;
    view.rerender(<CustomerOrderTimeline progress={state} />);
    expect(screen.getByText("CONCLUÍDO")).toBeTruthy();
    expect(rows[6].dataset.progressState).toBe("completed");
  });
  it("cancelamento interrompe o fluxo sem concluir os passos restantes", () => {
    const state = progress();
    state.stage = "cancelled";
    state.cancelledAt = t + 7000;
    render(<CustomerOrderTimeline progress={state} />);
    expect(screen.getByText("Pedido cancelado")).toBeTruthy();
    expect(
      screen.getByRole("list").querySelector('[aria-current="step"]'),
    ).toBeNull();
    expect(
      within(screen.getByRole("list")).getAllByRole("listitem", {
        name: /Não realizado$/,
      }),
    ).toHaveLength(4);
  });
  it("retirada termina em Retirado sem etapas de entregador", () => {
    const state = progress();
    state.stage = "picked_up";
    state.steps = state.steps.slice(0, 4).concat([
      { kind: "pickup_ready", startedAt: null, completedAt: t + 4000 },
      { kind: "picked_up", startedAt: null, completedAt: t + 5000 },
    ]);
    render(<CustomerOrderTimeline progress={state} />);
    expect(
      screen.getByRole("listitem", { name: "Retirado: Concluído" }),
    ).toBeTruthy();
    expect(screen.queryByText("A caminho")).toBeNull();
    expect(screen.queryByText("Entregue")).toBeNull();
  });
});
