// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { CancellationSettings } from "./CancellationSettings";
const state = vi.hoisted(() => ({
  canConfigure: true,
  version: 0,
  write: vi.fn(),
  feedback: vi.fn(),
  read: vi.fn(),
  nonce: 0,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    state.read(getFunctionName(ref), args);
    return {
      canConfigure: state.canConfigure,
      version: state.version,
      primaryRole: "gerente",
      people: [
        { id: "manager", name: "Gerente autorizado", role: "gerente" },
        { id: "owner", name: "Proprietária autorizada", role: "proprietaria" },
      ],
      routing: null,
    };
  },
}));
vi.mock("../clientes/clientRequests", () => ({
  clientRequestId: () => String(++state.nonce).padStart(64, "0"),
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ show: state.feedback }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    footer,
    title,
    busy,
  }: {
    children: ReactNode;
    footer: ReactNode;
    title: string;
    busy: boolean;
  }) => (
    <section role="dialog" aria-label={title} aria-busy={busy}>
      {children}
      {footer}
    </section>
  ),
}));
vi.mock("../dashboard/_components/ManagerIssuePrimitives", () => ({
  ManagerFilterSelect: ({
    label,
    value,
    onChange,
    children,
  }: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    children: ReactNode;
  }) => (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  ),
  SelectItem: ({ value, children }: { value: string; children: ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));
beforeEach(() => {
  vi.clearAllMocks();
  state.canConfigure = true;
  state.version = 0;
  state.nonce = 0;
  state.write.mockResolvedValue({ version: 1 });
});
afterEach(cleanup);
describe("DEC351 configuração do responsável", () => {
  it.each([false, true])(
    "salva proprietária e substituto autorizados com versão, noite=%s",
    async (dark) => {
      const close = vi.fn();
      render(
        <div className={dark ? "dark" : ""}>
          <CancellationSettings credential="session" onClose={close} />
        </div>,
      );
      fireEvent.change(screen.getByLabelText("Perfil padrão"), {
        target: { value: "proprietario" },
      });
      fireEvent.change(screen.getByLabelText("Responsável padrão"), {
        target: { value: "owner" },
      });
      fireEvent.change(screen.getByLabelText("Substituto autorizado"), {
        target: { value: "manager" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar configuração" }),
      );
      await waitFor(() => expect(close).toHaveBeenCalledOnce());
      expect(state.write).toHaveBeenCalledWith(
        "operations/cancellations:saveSettings",
        expect.objectContaining({
          credential: "session",
          unit: "matriz",
          primaryRole: "proprietario",
          primaryId: "owner",
          substituteId: "manager",
          expectedVersion: 0,
        }),
      );
      expect(state.feedback).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "success" }),
      );
    },
  );
  it("conserva escolha e nonce na resposta perdida; conflito exige revisão explícita", async () => {
    state.write.mockRejectedValueOnce(new Error("Failed to fetch"));
    const close = vi.fn(),
      rendered = render(
        <CancellationSettings credential="session" onClose={close} />,
      );
    fireEvent.change(screen.getByLabelText("Responsável padrão"), {
      target: { value: "manager" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração" }),
    );
    await waitFor(() =>
      expect(state.feedback).toHaveBeenCalledWith(
        expect.objectContaining({ kind: "error" }),
      ),
    );
    state.version = 1;
    rendered.rerender(
      <CancellationSettings credential="session" onClose={close} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração" }),
    );
    await waitFor(() => expect(state.write).toHaveBeenCalledTimes(2));
    expect(state.write.mock.calls[1][1].operationId).toBe(
      state.write.mock.calls[0][1].operationId,
    );
    expect(state.write.mock.calls[1][1].primaryId).toBe("manager");
  });
  it("não oferece configuração a pessoa sem autorização", () => {
    state.canConfigure = false;
    render(<CancellationSettings credential="session" onClose={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toContain("Acesso gerencial");
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração" }),
    );
    expect(state.write).not.toHaveBeenCalled();
  });
  it("erro de versão não fecha janela nem perde responsável", async () => {
    state.write.mockRejectedValue(
      new ConvexError("cancellation_settings_conflict"),
    );
    const close = vi.fn();
    render(<CancellationSettings credential="session" onClose={close} />);
    fireEvent.change(screen.getByLabelText("Responsável padrão"), {
      target: { value: "manager" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar configuração" }),
    );
    await waitFor(() =>
      expect(state.feedback).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "error",
          message: expect.stringContaining("Revise"),
        }),
      ),
    );
    expect(close).not.toHaveBeenCalled();
    expect(
      (screen.getByLabelText("Responsável padrão") as HTMLSelectElement).value,
    ).toBe("manager");
  });
});
