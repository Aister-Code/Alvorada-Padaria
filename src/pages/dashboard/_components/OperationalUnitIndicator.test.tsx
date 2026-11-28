// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OperationalUnitIndicator } from "./OperationalUnitIndicator";
afterEach(cleanup);
describe("Indicador da unidade", () => {
  it.each([
    ["matriz", "Matriz"],
    ["alvorada-01", "Matriz"],
    ["filial-1", "Filial"],
    ["alvorada-02", "Filial"],
    ["unidade-teste", "Unidade Teste"],
  ])("preserva a identificação de %s", (unit, label) => {
    render(<OperationalUnitIndicator unit={unit} />);
    expect(
      screen
        .getByRole("img", { name: `Unidade: ${label}` })
        .getAttribute("title"),
    ).toBe(label);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(label)).toBeNull();
  });
});
