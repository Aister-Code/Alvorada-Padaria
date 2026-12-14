// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { OperationalActionsMenu } from "./OperationalActionsMenu";
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/pages/catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button onClick={onClose} aria-label="Fechar painel" />
  ),
}));
vi.mock("./OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: ReactNode }) =>
    children,
}));
afterEach(cleanup);
it.each(["horizontal", "vertical"] as const)(
  "DEC435 conserva o menu canônico em orientação %s",
  (orientation) => {
    const action = vi.fn();
    render(
      <OperationalActionsMenu
        title="Opções"
        orientation={orientation}
        closeOnAction
      >
        <button onClick={action}>Acompanhamento</button>
      </OperationalActionsMenu>,
    );
    const trigger = screen.getByRole("button", { name: "Opções" });
    const circles = [...trigger.querySelectorAll("circle")];
    const x = new Set(circles.map((c) => c.getAttribute("cx"))),
      y = new Set(circles.map((c) => c.getAttribute("cy")));
    expect([x.size, y.size]).toEqual(
      orientation === "vertical" ? [1, 3] : [3, 1],
    );
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "Opções" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Acompanhamento" }));
    expect(action).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog", { name: "Opções" })).toBeNull();
  },
);
it("DEC435 mantém horizontal quando o consumidor não pede outra orientação", () => {
  render(
    <OperationalActionsMenu title="Menu anterior">
      <span>Consulta</span>
    </OperationalActionsMenu>,
  );
  const circles = [
    ...screen
      .getByRole("button", { name: "Menu anterior" })
      .querySelectorAll("circle"),
  ];
  expect(new Set(circles.map((c) => c.getAttribute("cy"))).size).toBe(1);
});
