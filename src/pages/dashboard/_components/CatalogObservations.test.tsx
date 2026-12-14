// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { CatalogObservations } from "./CatalogObservations";
const state = vi.hoisted(() => ({
  role: "gerente",
  units: ["matriz"],
  query: vi.fn(),
}));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({
    credential: "test",
    operator: { role: state.role, units: state.units },
  }),
}));
vi.mock("convex/react", () => ({
  useQuery: state.query,
  useMutation: () => vi.fn(),
}));
const lastArgs = () =>
  state.query.mock.calls
    .filter(([ref]) => getFunctionName(ref).endsWith("observations"))
    .at(-1)![1];
beforeEach(() => {
  vi.clearAllMocks();
  state.role = "gerente";
  state.units = ["matriz"];
  HTMLElement.prototype.scrollIntoView = vi.fn();
  state.query.mockImplementation((ref, args) => {
    if (args === "skip") return undefined;
    if (!getFunctionName(ref).endsWith("observations")) return [];
    return {
      page: [
        {
          productId: "test",
          productKey: "misto",
          name: "Misto Quente",
          active: true,
          notes: ["Disponibilidade da Matriz pendente de conferência."],
          issues: [
            {
              origin: "disponibilidade",
              date: "2026-10-08",
              collaboratorId: "10",
              collaborator: "Gerente Teste",
              note: "Disponibilidade da Matriz pendente de conferência.",
            },
          ],
        },
      ],
      collaborators: [{ id: "10", name: "Gerente Teste" }],
      total: 25,
      isDone: false,
      continueCursor: "issues:20",
    };
  });
});
afterEach(cleanup);
describe("DEC-CATALOGO-296: observações gerenciais", () => {
  it("organiza por origem, data e colaborador, sem liberação artificial", () => {
    render(<CatalogObservations open />);
    expect(screen.getByText("Misto Quente")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Disponibilidade" }),
    ).toBeTruthy();
    expect(screen.getByText("08/10/2026 · Gerente Teste")).toBeTruthy();
    expect(
      screen.getByText("Disponibilidade da Matriz pendente de conferência."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Liberar" })).toBeNull();
    expect(lastArgs()).toMatchObject({
      unit: "matriz",
      filters: {},
      paginationOpts: { numItems: 20, cursor: null },
    });
  });
  it("pagina, filtra todo o conjunto e reinicia a página ao ajustar/limpar filtros", () => {
    render(<CatalogObservations open />);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(lastArgs().paginationOpts.cursor).toBe("issues:20");
    fireEvent.change(screen.getByLabelText("Data inicial"), {
      target: { value: "2026-10-07" },
    });
    expect(lastArgs()).toMatchObject({
      filters: { from: "2026-10-07" },
      paginationOpts: { cursor: null },
    });
    fireEvent.keyDown(
      screen.getByRole("combobox", { name: "Origem da pendência" }),
      { key: "Enter" },
    );
    fireEvent.click(screen.getByRole("option", { name: "Volumes" }));
    expect(lastArgs().filters.origin).toBe("volumes");
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Colaborador" }), {
      key: "Enter",
    });
    fireEvent.click(screen.getByRole("option", { name: "Gerente Teste" }));
    expect(lastArgs().filters.collaborator).toBe("10");
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(lastArgs()).toMatchObject({
      filters: {},
      paginationOpts: { cursor: null },
    });
  });
  it("recusa período invertido e não consulta as pendências", () => {
    render(<CatalogObservations open />);
    fireEvent.change(screen.getByLabelText("Data inicial"), {
      target: { value: "2026-10-09" },
    });
    fireEvent.change(screen.getByLabelText("Data final"), {
      target: { value: "2026-10-08" },
    });
    expect(screen.getByRole("alert").textContent).toContain("data final");
    expect(lastArgs()).toBe("skip");
  });
  it.each([
    ["atendente", ["matriz"]],
    ["gerente", ["filial-1"]],
  ])("não consulta sem perfil/unidade autorizados", (role, units) => {
    state.role = role as string;
    state.units = units as string[];
    render(<CatalogObservations open />);
    expect(screen.queryByLabelText("Observações do cardápio")).toBeNull();
    expect(state.query.mock.calls.every(([, args]) => args === "skip")).toBe(
      true,
    );
  });
  it("não consulta o painel fechado", () => {
    render(<CatalogObservations open={false} />);
    expect(state.query.mock.calls.every(([, args]) => args === "skip")).toBe(
      true,
    );
  });
});
