// @vitest-environment jsdom
import { Check, CreditCard, PackageCheck } from "lucide-react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OrderStepTimeline, type OrderStep } from "./OrderStepTimeline";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

const steps: OrderStep[] = [
  {
    key: "received",
    label: "Recebido",
    icon: Check,
    completed: true,
    startedAt: 1000,
    completedAt: 1000,
  },
  {
    key: "conference",
    label: "Conferência",
    icon: PackageCheck,
    completed: false,
    current: true,
    startedAt: 2000,
    completedAt: null,
  },
  {
    key: "payment",
    label: "Pagamento",
    icon: CreditCard,
    completed: false,
    startedAt: null,
    completedAt: null,
  },
];
const current = {
  label: "Em conferência",
  caption: "Conferir os itens antes de liberar",
  status: "current" as const,
};

describe("DEC-340 — jornada só no histórico interno", () => {
  it.each([false, true])(
    "preserva data completa no histórico e horário público original, noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const at = Date.UTC(2026, 9, 9, 17, 21);
      const recorded = [{ ...steps[0], startedAt: null, completedAt: at }];
      const view = render(
        <OrderStepTimeline
          steps={recorded}
          current={{ ...current, status: "completed" }}
          presentation="history"
        />,
      );
      const row = screen.getByRole("listitem", { name: "Recebido: Concluído" });
      const time = row.querySelector("time")!;
      expect(time.textContent).toBe(
        new Intl.DateTimeFormat("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(at),
      );
      expect(time.dateTime).toBe(new Date(at).toISOString());
      view.rerender(
        <OrderStepTimeline
          steps={recorded}
          current={{ ...current, status: "completed" }}
        />,
      );
      expect(
        screen
          .getByRole("listitem", { name: "Recebido: Concluído" })
          .querySelector("time")?.textContent,
      ).toBe(
        new Intl.DateTimeFormat("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(at),
      );
    },
  );
  it.each([false, true])(
    "limita previsão e preserva fatos fora de sequência, noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const later: OrderStep[] = [
        ...steps,
        {
          key: "courier",
          label: "Entregador",
          icon: CreditCard,
          completed: false,
          startedAt: null,
          completedAt: null,
        },
        {
          key: "numbered",
          label: "Cestinhas numeradas",
          icon: Check,
          completed: true,
          startedAt: null,
          completedAt: 3500,
          note: "Cestinha 42",
        },
        {
          key: "finalized",
          label: "Finalização",
          icon: Check,
          completed: false,
          startedAt: null,
          completedAt: null,
        },
      ];
      const { container } = render(
        <OrderStepTimeline
          steps={later}
          current={current}
          presentation="history"
        />,
      );
      const list = screen.getByRole("list", { name: "Etapas do pedido" });
      expect(
        within(list)
          .getAllByRole("listitem")
          .map((row) => row.getAttribute("aria-label")),
      ).toEqual([
        "Cestinhas numeradas: Concluído",
        "Conferência: Em andamento",
        "Recebido: Concluído",
        "Pagamento: A seguir",
      ]);
      expect(screen.queryByText("Entregador")).toBeNull();
      expect(screen.queryByText("Finalização")).toBeNull();
      expect(screen.getByText("Cestinha 42")).toBeTruthy();
      expect(
        within(list)
          .getByRole("listitem", { name: "Cestinhas numeradas: Concluído" })
          .querySelector("time")?.dateTime,
      ).toBe(new Date(3500).toISOString());
      expect(container.querySelector("summary,details,button,a")).toBeNull();
      expect(
        screen.queryByRole("list", { name: "Resumo das etapas do pedido" }),
      ).toBeNull();
      expect(container.textContent).not.toMatch(/Agora|AGORA|Próximo/);
    },
  );
  it.each(["cancelled", "attention", "completed"] as const)(
    "não acrescenta previsão ao estado %s",
    (status) => {
      const { container } = render(
        <OrderStepTimeline
          steps={steps}
          current={{ ...current, status }}
          presentation="history"
        />,
      );
      const list = screen.getByRole("list", { name: "Etapas do pedido" });
      expect(within(list).getAllByRole("listitem")).toHaveLength(2);
      expect(screen.queryByText("Pagamento")).toBeNull();
      expect(container.querySelector("summary,details")).toBeNull();
    },
  );
  it("suprime jornada sem remover o aviso existente de cancelamento ou revisão", () => {
    const view = render(
      <OrderStepTimeline steps={steps} current={current} showSteps={false} />,
    );
    expect(view.container.textContent).toBe("");
    view.rerender(
      <OrderStepTimeline
        steps={steps}
        current={{
          ...current,
          label: "Revisão necessária",
          status: "attention",
        }}
        showSteps={false}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Revisão necessária",
    );
    expect(screen.getByRole("alert").textContent).toContain(current.caption);
    expect(screen.queryByRole("list")).toBeNull();
    view.rerender(
      <OrderStepTimeline
        steps={steps}
        current={{ ...current, label: "Pedido cancelado", status: "cancelled" }}
        showSteps={false}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Pedido cancelado");
    expect(view.container.querySelector("summary,details,button")).toBeNull();
  });
});

describe("DEC-334 — etapas informativas e chevron exclusivo", () => {
  it.each([false, true])(
    "DEC-337 retira Agora e Próximo só da apresentação interna, noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const { container } = render(
        <OrderStepTimeline
          steps={steps}
          current={current}
          presentation="compact"
          compactSummary="icons"
        />,
      );
      expect(
        screen.getByRole("list", { name: "Resumo das etapas do pedido" }),
      ).toBeTruthy();
      expect(container.textContent).not.toMatch(/Agora|AGORA|Próximo/);
      fireEvent.click(container.querySelector("summary")!);
      expect(container.querySelector("details")!.open).toBe(true);
      expect(
        screen.getByRole("list", { name: "Etapas do pedido" }),
      ).toBeTruthy();
      expect(container.textContent).not.toMatch(/Agora|AGORA|Próximo/);
      expect(screen.queryByRole("button")).toBeNull();
    },
  );
  it("DEC-337 conserva alerta de impedimento na sequência resumida", () => {
    render(
      <OrderStepTimeline
        steps={steps}
        current={{
          ...current,
          status: "attention",
          label: "Revisão necessária",
        }}
        presentation="compact"
        compactSummary="icons"
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Revisão necessária");
    expect(alert.textContent).toContain("Conferir os itens antes de liberar");
  });
  it.each([false, true])(
    "somente o chevron expande os fatos, modo noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const { container } = render(
        <OrderStepTimeline
          steps={steps}
          current={current}
          title="Etapas do pedido"
          presentation="compact"
        />,
      );
      const strip = screen.getByRole("list", {
        name: "Resumo das etapas do pedido",
      });
      const details = container.querySelector("details")!;
      const chevron = container.querySelector("summary")!;
      expect(chevron.contains(strip)).toBe(false);
      expect(chevron.className).toContain("h-11 w-11");
      expect(
        document.getElementById(chevron.getAttribute("aria-controls")!),
      ).toBeTruthy();
      for (const indicator of within(strip).getAllByRole("listitem")) {
        expect(indicator.querySelector("button, a, summary")).toBeNull();
        expect(indicator.hasAttribute("tabindex")).toBe(false);
        fireEvent.click(indicator);
        expect(details.open).toBe(false);
      }
      fireEvent.click(screen.getByText("Próximo · Pagamento"));
      expect(details.open).toBe(false);
      expect(
        within(strip)
          .getByRole("listitem", { name: "Recebido: Concluído" })
          .getAttribute("data-progress-state"),
      ).toBe("completed");
      expect(
        within(strip)
          .getByRole("listitem", { name: "Conferência: Agora" })
          .getAttribute("aria-current"),
      ).toBe("step");
      expect(
        within(strip)
          .getByRole("listitem", { name: "Pagamento: A seguir" })
          .getAttribute("data-progress-state"),
      ).toBe("pending");
      chevron.focus();
      expect(document.activeElement).toBe(chevron);
      fireEvent.click(chevron);
      expect(details.open).toBe(true);
      expect(
        screen.getByRole("list", { name: "Etapas do pedido" }),
      ).toBeTruthy();
      fireEvent.click(chevron);
      expect(details.open).toBe(false);
      // The primitive exposes no operation or navigation callback.
      expect(screen.queryByRole("button")).toBeNull();
    },
  );
  it("o padrão público completo continua exibindo todos os fatos sem novo controle", () => {
    const { container } = render(
      <OrderStepTimeline steps={steps} current={current} />,
    );
    expect(container.querySelector("details, summary")).toBeNull();
    expect(screen.getByRole("list", { name: "Etapas do pedido" })).toBeTruthy();
    expect(screen.getByText("Conferir os itens antes de liberar")).toBeTruthy();
  });
});
