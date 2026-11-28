// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CatalogStaffNavigation } from "./CatalogStaffNavigation";
afterEach(cleanup);
it("retorno usa controle acessível da equipe", () => {
  const back = vi.fn();
  render(<CatalogStaffNavigation onBack={back} />);
  expect(screen.queryByText("Voltar ao sistema")).toBeNull();
  expect(screen.getByRole("navigation").className).toContain("absolute left-3");
  fireEvent.click(screen.getByRole("button", { name: "Voltar ao sistema" }));
  expect(back).toHaveBeenCalledOnce();
});
