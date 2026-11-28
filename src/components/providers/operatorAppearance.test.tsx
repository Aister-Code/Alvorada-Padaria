// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  OperatorAppearanceProvider,
  useOperatorAppearance,
  writeOperatorPreferences,
} from "./operatorAppearance";
const state = vi.hoisted(() => ({ id: "001" }));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({ operator: { operatorId: state.id } }),
}));
function Probe() {
  const appearance = useOperatorAppearance();
  return (
    <>
      {appearance ? (
        <button onClick={() => appearance.setScale("large")}>
          {appearance.scale}
        </button>
      ) : (
        <p>Catálogo público</p>
      )}
    </>
  );
}
function Example({ path = "/" }: { path?: string }) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <OperatorAppearanceProvider>
        <Probe />
      </OperatorAppearanceProvider>
    </MemoryRouter>
  );
}
beforeEach(() => {
  localStorage.clear();
  state.id = "001";
});
afterEach(cleanup);
it("DEC383: escala acompanha usuário e conserva as demais preferências", () => {
  writeOperatorPreferences("001", {
    favoriteModules: ["pdv"],
    waitSla: { enabled: true },
    interfaceScale: "small",
  });
  const view = render(<Example />);
  fireEvent.click(screen.getByRole("button", { name: "small" }));
  expect(screen.getByRole("button", { name: "large" })).toBeTruthy();
  expect(
    JSON.parse(localStorage.getItem("alvorada_operator_preferences_001")!),
  ).toEqual({
    favoriteModules: ["pdv"],
    waitSla: { enabled: true },
    interfaceScale: "large",
  });
  state.id = "002";
  view.rerender(<Example />);
  expect(screen.getByRole("button", { name: "normal" })).toBeTruthy();
  state.id = "001";
  view.rerender(<Example />);
  expect(screen.getByRole("button", { name: "large" })).toBeTruthy();
});
it("DEC383: catálogo mantém sua configuração pública separada", () => {
  writeOperatorPreferences("001", { interfaceScale: "large" });
  render(<Example path="/cardapio" />);
  expect(screen.getByText("Catálogo público")).toBeTruthy();
});
