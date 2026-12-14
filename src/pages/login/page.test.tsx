// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import LoginPage from "./page";
const mocks = vi.hoisted(() => ({ login: vi.fn(), reset: vi.fn() }));
vi.mock("motion/react", async (importOriginal) => {
  const original = await importOriginal<typeof import("motion/react")>();
  return {
    ...original,
    // State assertions should not retain exiting nodes under the fake clock.
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
  };
});
vi.mock("convex/react", () => ({
  useMutation: () => mocks.login,
  useQuery: () => ({
    _id: "id",
    name: "Teste",
    role: "gerente",
    units: ["matriz"],
  }),
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));
vi.mock("@/components/ui/operator-id-field.tsx", () => ({
  default: ({
    value,
    onValueChange,
  }: {
    value: string;
    onValueChange: (value: string) => void;
  }) => (
    <input
      aria-label="Usuário"
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
    />
  ),
}));
beforeEach(() => {
  mocks.login.mockReset();
  mocks.reset.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
function fill() {
  fireEvent.change(screen.getByLabelText("Usuário"), {
    target: { value: "010" },
  });
  fireEvent.change(screen.getByPlaceholderText("••••"), {
    target: { value: "4826" },
  });
}
describe("DEC-CATALOGO-239: login existente conectado à sessão", () => {
  it("DEC388: envia todos os oito dígitos sem truncar ou entrar antes da resposta", async () => {
    const accepted = vi.fn();
    mocks.login.mockResolvedValue({ success: true, session: {} });
    render(<LoginPage onOperatorLogin={accepted} />);
    fill();
    const pin = screen.getByPlaceholderText("••••") as HTMLInputElement;
    fireEvent.change(pin, { target: { value: "12345678" } });
    expect(pin.value).toBe("12345678");
    expect(pin.maxLength).toBe(8);
    expect(mocks.login).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() =>
      expect(mocks.login).toHaveBeenCalledWith(
        expect.objectContaining({ pinHash: "pin_12345678" }),
      ),
    );
    await waitFor(() => expect(accepted).toHaveBeenCalledOnce());
  });
  it("gera nova credencial e entrega somente vínculo após resposta do servidor", async () => {
    const accepted = vi.fn();
    mocks.login.mockResolvedValue({
      success: true,
      session: { expiresAt: Date.now() + 1000 },
    });
    render(<LoginPage onOperatorLogin={accepted} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() => expect(accepted).toHaveBeenCalledOnce());
    const args = mocks.login.mock.calls[0][0];
    expect(args).toEqual({
      operatorId: "010",
      pinHash: "pin_4826",
      credential: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
    expect(accepted).toHaveBeenCalledWith(args.credential);
    expect(
      (screen.getByPlaceholderText("••••") as HTMLInputElement).value,
    ).toBe("");
  });
  it("login recusado usa mensagem existente e não restaura operador", async () => {
    const accepted = vi.fn();
    mocks.login.mockResolvedValue({ success: false });
    render(<LoginPage onOperatorLogin={accepted} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await screen.findByText("Usuário ou senha incorretos.");
    expect(accepted).not.toHaveBeenCalled();
  });
  it("falha de conexão conserva a UI de erro existente", async () => {
    const accepted = vi.fn();
    mocks.login.mockRejectedValue(Error("offline"));
    render(<LoginPage onOperatorLogin={accepted} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await screen.findByText("Erro ao conectar. Tente novamente.");
    expect(accepted).not.toHaveBeenCalled();
  });
  it("abrir login não cria operadores automaticamente", () => {
    render(<LoginPage onOperatorLogin={vi.fn()} />);
    expect(mocks.login).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-286: aviso e pausa no login", () => {
  const paused = (retryAfterMs = 300_000) => ({
    success: false,
    reason: "rate_limited",
    retryAfterMs,
  });
  const timer = () =>
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "Date",
        "performance",
      ],
    });
  async function submit() {
    await act(async () => {
      fireEvent.submit(
        screen.getByRole("button", { name: "Entrar" }).closest("form")!,
      );
    });
  }

  it("mostra copy aprovada, limpa PIN e impede envio durante pausa mesmo por Enter", async () => {
    timer();
    const accepted = vi.fn();
    mocks.login.mockResolvedValue(paused());
    render(<LoginPage onOperatorLogin={accepted} />);
    fill();
    await submit();
    expect(
      screen.getByText("Muitas tentativas. Tente novamente em 05:00."),
    ).toBeTruthy();
    expect(
      (screen.getByPlaceholderText("••••") as HTMLInputElement).value,
    ).toBe("");
    fireEvent.change(screen.getByPlaceholderText("••••"), {
      target: { value: "4826" },
    });
    expect(
      (screen.getByRole("button", { name: "Entrar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    await submit();
    expect(mocks.login).toHaveBeenCalledOnce();
    expect(accepted).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Esqueci a senha" }),
    ).toBeTruthy();
  });

  it("tempo diminui pelo prazo relativo do servidor; termina sem efetuar login automático", async () => {
    timer();
    const accepted = vi.fn();
    mocks.login
      .mockResolvedValueOnce(paused(61_000))
      .mockResolvedValueOnce({ success: true, session: { expiresAt: 1000 } });
    vi.setSystemTime(new Date("2040-01-01"));
    render(<LoginPage onOperatorLogin={accepted} />);
    fill();
    await submit();
    expect(
      screen.getByText("Muitas tentativas. Tente novamente em 01:01."),
    ).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("••••"), {
      target: { value: "4826" },
    });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(
      screen.getByText("Muitas tentativas. Tente novamente em 01:00."),
    ).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(screen.queryByText(/Muitas tentativas/)).toBeNull();
    expect(mocks.login).toHaveBeenCalledOnce();
    expect(accepted).not.toHaveBeenCalled();
    expect(
      (screen.getByRole("button", { name: "Entrar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    await submit();
    expect(accepted).toHaveBeenCalledOnce();
    expect(mocks.login.mock.calls[1][0].credential).not.toBe(
      mocks.login.mock.calls[0][0].credential,
    );
  });

  it("outra conta não recebe aviso anterior e voltar ao ID conserva o prazo", async () => {
    timer();
    mocks.login.mockResolvedValue(paused());
    render(<LoginPage onOperatorLogin={vi.fn()} />);
    fill();
    await submit();
    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "011" },
    });
    expect(screen.queryByText(/Muitas tentativas/)).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("••••"), {
      target: { value: "4826" },
    });
    expect(
      (screen.getByRole("button", { name: "Entrar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    await act(() => vi.advanceTimersByTimeAsync(1000));
    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "010" },
    });
    expect(
      screen.getByText("Muitas tentativas. Tente novamente em 04:59."),
    ).toBeTruthy();
    expect(mocks.login).toHaveBeenCalledOnce();
  });

  it("duplo envio em andamento não cria segunda tentativa", async () => {
    let resolve!: (result: { success: boolean }) => void;
    mocks.login.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    render(<LoginPage onOperatorLogin={vi.fn()} />);
    fill();
    await submit();
    const form = screen
      .getByRole("button", { name: "Entrando..." })
      .closest("form")!;
    fireEvent.submit(form);
    expect(mocks.login).toHaveBeenCalledOnce();
    await act(async () => resolve({ success: false }));
    expect(screen.getByText("Usuário ou senha incorretos.")).toBeTruthy();
  });

  it("sucesso atrasado após trocar ID não autentica a conta anterior", async () => {
    let resolve!: (result: { success: boolean; session: object }) => void;
    const accepted = vi.fn();
    mocks.login.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    render(<LoginPage onOperatorLogin={accepted} />);
    fill();
    await submit();
    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "011" },
    });
    await act(async () => resolve({ success: true, session: {} }));
    expect(accepted).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Usuário") as HTMLInputElement).value).toBe(
      "011",
    );
    expect(
      (screen.getByPlaceholderText("••••") as HTMLInputElement).value,
    ).toBe("");
  });

  it("pausa atrasada fica vinculada ao ID submetido, sem contaminar novo usuário", async () => {
    timer();
    let resolve!: (result: ReturnType<typeof paused>) => void;
    mocks.login.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    render(<LoginPage onOperatorLogin={vi.fn()} />);
    fill();
    await submit();
    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "011" },
    });
    await act(async () => resolve(paused()));
    expect(screen.queryByText(/Muitas tentativas/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "010" },
    });
    expect(
      screen.getByText("Muitas tentativas. Tente novamente em 05:00."),
    ).toBeTruthy();
  });

  it("desmontagem descarta resposta de login e contagem regressiva", async () => {
    let resolve!: (result: { success: boolean; session: object }) => void;
    const accepted = vi.fn();
    mocks.login.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const { unmount } = render(<LoginPage onOperatorLogin={accepted} />);
    fill();
    await submit();
    unmount();
    await act(async () => resolve({ success: true, session: {} }));
    expect(accepted).not.toHaveBeenCalled();
  });
});
