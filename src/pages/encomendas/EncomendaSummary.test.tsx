// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { EncomendaSummary } from "./EncomendaSummary";
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(ref) === "encomendas/orders:summary"
      ? {
          today: 2,
          tomorrow: 1,
          upcoming: 3,
          orders: [],
          counts: {
            confirm: 1,
            scheduled: 2,
            preparing: 1,
            ready: 2,
            completed: 0,
          },
          limited: false,
        }
      : undefined,
}));
const conversations = vi.hoisted(() => ({ render: vi.fn() }));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));
vi.mock("../catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: (props: { label: string }) => {
    conversations.render(props);
    return <button aria-label={`Conversas de ${props.label}`} />;
  },
}));
afterEach(cleanup);
beforeEach(() => conversations.render.mockClear());
it.each(["grid", "list"] as const)(
  "integra o card por prazo e a fila escolhida em %s",
  (view) => {
    const onOpen = vi.fn(),
      onToggle = vi.fn(),
      props = {
        credential: "fixture",
        unit: "matriz",
        view,
        expanded: false,
        onToggle,
        onOpen,
      };
    const display = render(<EncomendaSummary {...props} />);
    expect(
      screen
        .getByRole("region", { name: "Encomendas" })
        .getAttribute("data-manager-sector"),
    ).toBe("preorders");
    expect(screen.queryByText("Hoje")).toBeNull();
    expect(screen.queryByText("Amanhã")).toBeNull();
    expect(
      document.querySelector("[data-manager-sector-total]")?.textContent,
    ).toBe("6");
    fireEvent.click(
      screen.getByRole("button", { name: "Conversas de Encomendas" }),
    );
    expect(onToggle).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
    expect(conversations.render.mock.calls[0][0]).toMatchObject({
      credential: "fixture",
      unit: "matriz",
      selection: { kind: "encomendas", period: "all" },
    });
    expect(document.querySelector("button button")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Expandir Encomendas" }),
    );
    expect(onToggle).toHaveBeenCalledOnce();
    display.rerender(<EncomendaSummary {...props} expanded />);
    fireEvent.click(screen.getByRole("button", { name: /^Agendadas/ }));
    expect(onOpen).toHaveBeenCalledWith("scheduled");
  },
);

it("DEC535 filas diretas de Encomendas mantêm todos os destinos e conversas por etapa", () => {
  const onOpen = vi.fn();
  render(
    <EncomendaSummary
      credential="fixture"
      unit="matriz"
      expanded
      view="list"
      onToggle={vi.fn()}
      onOpen={onOpen}
      presentation="rows"
    />,
  );
  for (const [label, stage] of [
    ["A confirmar", "confirm"],
    ["Agendadas", "scheduled"],
    ["Em preparo", "preparing"],
    ["Prontas", "ready"],
    ["Concluídas", "completed"],
  ]) {
    fireEvent.click(
      screen.getByRole("button", { name: `Encomendas · ${label}` }),
    );
    expect(onOpen).toHaveBeenLastCalledWith(stage);
  }
  expect(
    screen.queryByRole("button", { name: "Expandir Encomendas" }),
  ).toBeNull();
  expect(
    conversations.render.mock.calls
      .map(([props]) => props)
      .find((props) => props.label === "Encomendas · Agendadas"),
  ).toMatchObject({
    selection: { kind: "encomendas", period: "all", stage: "scheduled" },
    counter: { count: 0 },
    credential: "fixture",
    unit: "matriz",
  });
  expect(document.querySelector("button button")).toBeNull();
});
