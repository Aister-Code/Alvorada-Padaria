// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import CatalogDeliverySettings from "./CatalogDeliverySettings";
import { toast } from "sonner";

const state = vi.hoisted(() => ({
  role: "gerente",
  units: ["matriz"],
  rates: { version: 1, urbanCents: 300, ruralCents: 500 },
  mutation: vi.fn(),
  history: { page: [] as unknown[], isDone: true, continueCursor: "" },
}));
vi.mock("@/auth/sessionCredential", () => ({
  useOperatorAccess: () => ({
    credential: "a".repeat(64),
    operator: { role: state.role, units: state.units },
  }),
  newOperatorCredential: () =>
    crypto.randomUUID().replaceAll("-", "").padStart(64, "0"),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "catalog/delivery:getRates"
        ? state.rates
        : state.history,
}));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    mutation = state.mutation;
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
beforeEach(() => {
  vi.clearAllMocks();
  state.role = "gerente";
  state.units = ["matriz"];
  state.rates = { version: 1, urbanCents: 300, ruralCents: 500 };
  state.history = { page: [], isDone: true, continueCursor: "" };
  state.mutation.mockImplementation(async (_ref, args) => ({
    version: 2,
    urbanCents: args.urbanCents,
    ruralCents: args.ruralCents,
  }));
});
afterEach(cleanup);
function fill() {
  fireEvent.change(screen.getByLabelText("Entrega urbana"), {
    target: { value: "4,00" },
  });
  fireEvent.change(screen.getByLabelText("Motivo"), {
    target: { value: "Reajuste aprovado" },
  });
}
describe("DEC-CATALOGO-241: ajustes de entrega", () => {
  it.each([
    ["caixa", ["matriz"]],
    ["gerente", ["filial-1"]],
  ])("oculta configuração para %s %s", (role, units) => {
    state.role = role;
    state.units = units;
    render(<CatalogDeliverySettings />);
    expect(screen.queryByLabelText("Entrega urbana")).toBeNull();
  });
  it("mantém padrões e salva centavos com sessão versão motivo e feedback", async () => {
    render(<CatalogDeliverySettings />);
    expect(
      (screen.getByLabelText("Entrega urbana") as HTMLInputElement).value,
    ).toBe("3,00");
    expect(
      (screen.getByLabelText("Entrega rural") as HTMLInputElement).value,
    ).toBe("5,00");
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Entrega atualizada."),
    );
    expect(state.mutation.mock.calls[0][1]).toMatchObject({
      credential: "a".repeat(64),
      unit: "matriz",
      expectedVersion: 1,
      urbanCents: 400,
      ruralCents: 500,
      reason: "Reajuste aprovado",
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("preserva edição na falha e reaproveita operação para recuperar resposta perdida", async () => {
    state.mutation.mockRejectedValueOnce(new Error("network"));
    render(<CatalogDeliverySettings />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível salvar. Tente novamente.",
      ),
    );
    expect(
      (screen.getByLabelText("Entrega urbana") as HTMLInputElement).value,
    ).toBe("4,00");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(state.mutation.mock.calls[1][1].requestId).toBe(
      state.mutation.mock.calls[0][1].requestId,
    );
  });
  it("recupera resposta perdida mesmo quando a consulta já mostra a versão salva", async () => {
    state.mutation.mockImplementationOnce(async () => {
      state.rates = { version: 2, urbanCents: 400, ruralCents: 500 };
      throw new Error("response lost after commit");
    });
    render(<CatalogDeliverySettings />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Não foi possível salvar. Tente novamente.",
      ),
    );
    const button = screen.getByRole("button", {
      name: "Salvar",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Entrega atualizada."),
    );
    expect(state.mutation.mock.calls[1][1]).toEqual(
      state.mutation.mock.calls[0][1],
    );
  });
  it("não sobrescreve ajuste concorrente nem descarta rascunho sem Editar", async () => {
    const view = render(<CatalogDeliverySettings />);
    fill();
    state.rates = { version: 2, urbanCents: 450, ruralCents: 650 };
    view.rerender(<CatalogDeliverySettings />);
    expect(screen.getByRole("alert").textContent).toContain(
      "Configuração atualizada. Revise os valores.",
    );
    expect(
      (screen.getByLabelText("Entrega urbana") as HTMLInputElement).value,
    ).toBe("4,00");
    expect(
      (screen.getByRole("button", { name: "Salvar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(
      screen.getByRole("button", { name: "Editar taxas de entrega" }),
    );
    expect(
      (screen.getByLabelText("Entrega urbana") as HTMLInputElement).value,
    ).toBe("4,50");
    expect(state.mutation).not.toHaveBeenCalled();
  });
  it("erro de conflito mantém edição e histórico mostra autor motivo valores", async () => {
    state.mutation.mockRejectedValueOnce(
      new ConvexError("delivery_settings_conflict"),
    );
    state.history.page = [
      {
        actorId: "10",
        actorName: "Gerente",
        timestamp: Date.now(),
        reason: "Reajuste",
        before: { version: 1, urbanCents: 300, ruralCents: 500 },
        after: { version: 2, urbanCents: 400, ruralCents: 600 },
      },
    ];
    render(<CatalogDeliverySettings />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Configuração atualizada. Revise os valores.",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(screen.getByText("Reajuste")).toBeTruthy();
    expect(screen.getByText(/Entrega urbana:.*3,00.*4,00/)).toBeTruthy();
    expect(screen.getByText(/Gerente ·/)).toBeTruthy();
  });
});
