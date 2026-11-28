// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OrderQueueProgress, queueProgress } from "./OrderQueueProgress";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

describe("DEC-340 — projeção de fila sem jornada duplicada", () => {
  it("mantém só o aviso na superfície do card e passos limitados dentro do histórico", () => {
    const view = render(
      <OrderQueueProgress
        compact
        showSteps={false}
        stage="preparing"
        workState="preparing"
      />,
    );
    expect(screen.queryByRole("list")).toBeNull();
    view.rerender(
      <OrderQueueProgress compact showSteps={false} stage="changed" />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Pedido precisa de revisão",
    );
    expect(screen.queryByRole("list")).toBeNull();
    view.rerender(
      <OrderQueueProgress
        stage="preparing"
        workState="preparing"
        presentation="history"
      />,
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.getAttribute("aria-label"))).toEqual([
      "Pedido recebido: Concluído",
      "Pedido aceito: Concluído",
      "Preparo: Em andamento",
      "Separação e conferência: A seguir",
    ]);
    expect(view.container.querySelector("summary,details")).toBeNull();
    expect(screen.queryByText("Saída para entrega")).toBeNull();
  });
});

describe("DEC-333 — resumo factual da fila", () => {
  it("preserva setores paralelos e não confunde separação de itens com conferência", () => {
    const progress = queueProgress({
      workState: "preparing",
      sectors: [
        {
          sector: "cozinha",
          state: "in_progress",
          completedItems: 0,
          totalItems: 1,
        },
        {
          sector: "atendimento",
          state: "complete",
          completedItems: 1,
          totalItems: 1,
        },
      ],
    });
    expect(
      progress.steps.find((step) => step.key === "preparing")?.completed,
    ).toBe(false);
    expect(
      progress.steps.find((step) => step.key === "separating")?.completed,
    ).toBe(false);
    expect(progress.steps.find((step) => step.key === "ready")?.completed).toBe(
      false,
    );
    expect(progress.current.label).toBe("Preparo em andamento");
  });
  it("preparo concluído não confirma liberação, saída, entrega nem pagamento", () => {
    const progress = queueProgress({ stage: "preparing", workState: "ready" });
    expect(
      progress.steps.filter((step) => step.completed).map((step) => step.key),
    ).toEqual(["received", "accepted", "preparing"]);
    expect(progress.current.label).toBe("Preparo concluído");
    expect(progress.nextLabel).toBe("Conferência e liberação");
  });
  it("uma confirmação de entrega isolada não reconstrói fatos intermediários", () => {
    const progress = queueProgress({
      context: "delivery",
      currentLabel: "Entrega concluída",
      completedKeys: ["delivered"],
    });
    expect(
      progress.steps.filter((step) => step.completed).map((step) => step.key),
    ).toEqual(["delivered"]);
    expect(
      progress.steps.find((step) => step.key === "received")?.completed,
    ).toBe(false);
  });
  it("pagamento e finalização são fatos explícitos, não consequências do texto de status", () => {
    const progress = queueProgress({
      context: "finance",
      currentLabel: "Pago",
      currentKey: "checked",
      completedKeys: ["pending", "received"],
    });
    expect(
      progress.steps.filter((step) => step.completed).map((step) => step.key),
    ).toEqual(["pending", "received"]);
    expect(
      progress.steps.find((step) => step.key === "checked")?.completed,
    ).toBe(false);
    expect(
      progress.steps.find((step) => step.key === "finalized")?.completed,
    ).toBe(false);
  });
  it("cancelamento preserva fatos explícitos e remove o destino ativo", () => {
    const progress = queueProgress({
      context: "basket",
      stage: "cancelled",
      currentKey: "returned",
      completedKeys: ["issued"],
    });
    expect(progress.current.status).toBe("cancelled");
    expect(progress.steps.some((step) => step.current)).toBe(false);
    expect(
      progress.steps.filter((step) => step.completed).map((step) => step.key),
    ).toEqual([]);
  });
  it.each([false, true])(
    "resumo de recebidos conserva apenas ícones informativos em modo noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const { container } = render(
        <OrderQueueProgress stage="received" compact />,
      );
      expect(
        screen.getByRole("list", { name: "Resumo das etapas do pedido" }),
      ).toBeTruthy();
      expect(screen.queryByRole("button")).toBeNull();
      expect(container.textContent).not.toMatch(
        /Agora|Próximo|Pedido recebido/,
      );
      expect(container.querySelector("details")).toBeNull();
    },
  );
  it.each([false, true])(
    "expande dentro do card sem botão de transição em modo noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const { container } = render(
        <OrderQueueProgress workState="accepted" stage="accepted" />,
      );
      const details = container.querySelector("details")!;
      expect(details.open).toBe(false);
      expect(screen.queryByRole("button")).toBeNull();
      expect(container.textContent).not.toMatch(/Agora|Próximo/);
      fireEvent.click(
        screen.getByRole("list", { name: "Resumo das etapas do pedido" }),
      );
      expect(details.open).toBe(false);
      fireEvent.click(container.querySelector("summary")!);
      expect(details.open).toBe(true);
      expect(
        screen.getByRole("list", { name: "Etapas do pedido" }),
      ).toBeTruthy();
      fireEvent.click(container.querySelector("summary")!);
      expect(details.open).toBe(false);
    },
  );
});
