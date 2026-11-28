// @vitest-environment jsdom
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConferenceResponsibility } from "./ConferenceResponsibility";
const transport = vi.hoisted(() => ({
  data: {
    manager: true,
    version: 0,
    operatorId: null,
    name: null,
    candidates: [{ id: "checker", name: "Maria" }],
  } as unknown,
  write: vi.fn(),
}));
vi.mock("convex/react", () => ({ useQuery: () => transport.data }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write }),
  clientRequestId: () => "a".repeat(64),
}));
const scope = { credential: "x".repeat(64), unit: "matriz" };
beforeEach(() => {
  transport.data = {
    manager: true,
    version: 0,
    operatorId: null,
    name: null,
    candidates: [{ id: "checker", name: "Maria" }],
  };
  transport.write.mockReset().mockResolvedValue({ version: 1 });
});
afterEach(cleanup);
describe("DEC-CATALOGO-362 — designação visível em Prontos", () => {
  it.each([false, true])(
    "DEC370 confirma em verde somente após salvar, sem repetir gravação, noite=%s",
    async (night) => {
      let resolve!: (value: unknown) => void;
      transport.write.mockImplementation(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      );
      render(
        <div className={night ? "dark" : undefined}>
          <ConferenceResponsibility scope={scope} />
        </div>,
      );
      fireEvent.click(
        screen.getByRole("button", { name: /responsável padrão/ }),
      );
      fireEvent.change(screen.getByRole("combobox"), {
        target: { value: "checker" },
      });
      const save = screen.getByRole("button", { name: "Salvar responsável" });
      fireEvent.click(save);
      fireEvent.click(save);
      expect(screen.queryByText("Responsável padrão salvo.")).toBeNull();
      expect(transport.write).toHaveBeenCalledTimes(1);
      await act(async () => resolve({ version: 1 }));
      const status = screen.getByRole("status");
      expect(status.textContent).toBe("Responsável padrão salvo.");
      expect(status.className).toContain("bg-emerald-50");
      expect(status.className).toContain("dark:bg-emerald-950");
      expect(
        status
          .closest("[data-catalog-operation-feedback-host]")
          ?.classList.contains("dark"),
      ).toBe(night);
    },
  );
  it("DEC370 não confirma sucesso em falha e mantém o responsável selecionado para tentar novamente", async () => {
    transport.write.mockRejectedValueOnce(new Error("offline"));
    render(<ConferenceResponsibility scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: /responsável padrão/ }));
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "checker" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar responsável" }));
    await screen.findByRole("alert");
    expect(screen.queryByText("Responsável padrão salvo.")).toBeNull();
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(
      "checker",
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar responsável" }));
    await screen.findByText("Responsável padrão salvo.");
    expect(transport.write.mock.calls[1][1]).toEqual(
      transport.write.mock.calls[0][1],
    );
  });
  it("salva o responsável padrão apenas pela ação explícita", async () => {
    render(<ConferenceResponsibility scope={scope} />);
    fireEvent.click(screen.getByRole("button", { name: /responsável padrão/ }));
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "checker" },
    });
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar responsável" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      ...scope,
      operatorId: "checker",
      expectedVersion: 0,
    });
  });
  it("substitui por pedido sem regravar o padrão do setor", async () => {
    const order = { kind: "catalog" as const, requestId: "request" as never };
    render(
      <ConferenceResponsibility scope={scope} order={order} version={3} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Responsável pela conferência" }),
    );
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "checker" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar responsável" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      ...scope,
      order,
      action: "assign",
      assigneeId: "checker",
      expectedVersion: 3,
    });
    await screen.findByText("Responsável do pedido salvo.");
  });
  it("colaborador vê quem foi designado e não recebe o seletor de gerente", () => {
    transport.data = { manager: false };
    render(
      <ConferenceResponsibility
        scope={scope}
        order={{ kind: "catalog", requestId: "request" as never }}
        designated={{ operatorId: "checker" as never, name: "Maria" }}
        version={1}
      />,
    );
    expect(screen.getByText("Conferência · Maria")).toBeTruthy();
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});
