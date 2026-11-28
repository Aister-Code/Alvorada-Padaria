// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdministrativeNotice } from "./AdministrativeNotice";
const state = vi.hoisted(() => ({
  count: 2 as number | undefined,
  path: "/",
  role: "atendente",
  credential: "test",
  units: ["matriz"],
  failure: false,
}));
vi.mock("react-router-dom", () => ({
  useLocation: () => ({ pathname: state.path }),
}));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({
    credential: state.credential,
    operator: { units: state.units, role: state.role },
  }),
}));
vi.mock("convex/react", () => ({
  useQuery: () => {
    if (state.failure) throw new Error("private_summary_failed");
    return state.count === undefined
      ? undefined
      : { count: state.count, first: { title: "Orientação" } };
  },
}));
afterEach(() => {
  cleanup();
  state.count = 2;
  state.path = "/";
  state.role = "atendente";
  state.credential = "test";
  state.units = ["matriz"];
  state.failure = false;
});
describe("Aviso interno", () => {
  it("DEC-339: falha preserva o pedido e retenta a consulta sem apresentar zero", () => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      state.failure = true;
      render(
        <>
          <input aria-label="Pedido aberto" defaultValue="Preservado" />
          <AdministrativeNotice onOpen={vi.fn()} />
        </>,
      );
      expect(
        screen.getByText("Não foi possível consultar os novos avisos."),
      ).toBeTruthy();
      expect(screen.queryByText(/0 assuntos/)).toBeNull();
      state.failure = false;
      state.count = 3;
      fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
      expect(screen.getByText("3 assuntos aguardam sua atenção")).toBeTruthy();
      expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe(
        "Preservado",
      );
    } finally {
      diagnostic.mockRestore();
    }
  });
  it("DEC-339: loading não é zero e mudar sessão/unidade limpa o erro anterior", () => {
    const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      state.count = undefined;
      const view = render(<AdministrativeNotice onOpen={vi.fn()} />);
      expect(screen.queryByRole("complementary")).toBeNull();
      expect(screen.queryByText(/0 assuntos/)).toBeNull();
      state.failure = true;
      view.rerender(<AdministrativeNotice onOpen={vi.fn()} />);
      expect(
        screen.getByRole("button", { name: "Tentar novamente" }),
      ).toBeTruthy();
      state.failure = false;
      state.credential = "other-session";
      state.units = ["filial"];
      state.count = 4;
      view.rerender(<AdministrativeNotice onOpen={vi.fn()} />);
      expect(screen.getByText("4 assuntos aguardam sua atenção")).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Tentar novamente" }),
      ).toBeNull();
    } finally {
      diagnostic.mockRestore();
    }
  });
  it("não exibe mensagens operacionais na sessão do provedor", () => {
    state.role = "superadmin";
    render(<AdministrativeNotice onOpen={vi.fn()} />);
    expect(screen.queryByRole("complementary")).toBeNull();
  });
  it("mostra o contador e abre central sem confirmar ciência automaticamente", () => {
    const open = vi.fn();
    render(<AdministrativeNotice onOpen={open} />);
    expect(screen.getByText("2 assuntos aguardam sua atenção")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    expect(open).toHaveBeenCalledOnce();
  });
  it("preserva rotas públicas e não exibe aviso vazio ou sobre a central", () => {
    const { rerender } = render(
      <AdministrativeNotice onOpen={vi.fn()} hidden />,
    );
    expect(screen.queryByRole("complementary")).toBeNull();
    state.path = "/cardapio";
    rerender(<AdministrativeNotice onOpen={vi.fn()} />);
    expect(screen.queryByRole("complementary")).toBeNull();
    state.path = "/";
    state.count = 0;
    rerender(<AdministrativeNotice onOpen={vi.fn()} />);
    expect(screen.queryByRole("complementary")).toBeNull();
  });
});
