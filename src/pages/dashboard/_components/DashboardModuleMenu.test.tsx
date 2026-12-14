// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DashboardModuleMenu } from "./DashboardModuleMenu";
afterEach(cleanup);
it("agrupa acessos autorizados, fecha antes de navegar e evita grupos vazios", () => {
  const close = vi.fn(),
    action = vi.fn();
  render(
    <DashboardModuleMenu
      onClose={close}
      groups={[
        {
          label: "Gestão",
          actions: [{ label: "Usuários e acessos", onClick: action }],
        },
        {
          label: "Clientes",
          actions: [{ label: "Novo cliente", onClick: action }],
        },
        { label: "Estoque", actions: [] },
      ]}
    />,
  );
  expect(screen.queryByRole("button", { name: "Estoque" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Clientes" }));
  expect(
    screen.queryByRole("button", { name: "Usuários e acessos" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Novo cliente" }));
  expect(action).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
  expect(close.mock.invocationCallOrder[0]).toBeLessThan(
    action.mock.invocationCallOrder[0],
  );
});
