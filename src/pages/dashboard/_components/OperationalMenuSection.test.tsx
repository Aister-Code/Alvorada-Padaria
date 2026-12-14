// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  OperationalMenuGroup,
  OperationalMenuSection,
} from "./OperationalMenuSection";
afterEach(cleanup);
it("recolhe listas sem executar ações e conserva o estado acessível do chevron", () => {
  const action = vi.fn();
  render(
    <OperationalMenuSection title="Geral">
      <OperationalMenuGroup title="Urgente" summary={12}>
        <button onClick={action}>Conferir ocorrência</button>
      </OperationalMenuGroup>
    </OperationalMenuSection>,
  );
  expect(
    screen.queryByRole("button", { name: "Conferir ocorrência" }),
  ).toBeNull();
  const group = screen.getByRole("button", { name: "Urgente" });
  expect(group.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(group);
  expect(action).not.toHaveBeenCalled();
  expect(group.getAttribute("aria-expanded")).toBe("true");
  expect(group.getAttribute("aria-controls")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Conferir ocorrência" }));
  expect(action).toHaveBeenCalledOnce();
  fireEvent.click(group);
  expect(
    screen.queryByRole("button", { name: "Conferir ocorrência" }),
  ).toBeNull();
});
