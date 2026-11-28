// @vitest-environment jsdom
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import userEvent from "@testing-library/user-event";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CatalogOperationFeedbackProvider,
  useCatalogOperationFeedback,
} from "./catalogOperationFeedback";

vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  // Ownership and expiration are tested independently from the exit animation.
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));

type Feedback = ReturnType<typeof useCatalogOperationFeedback>;
function Probe({ capture }: { capture: (feedback: Feedback) => void }) {
  const feedback = useCatalogOperationFeedback();
  useEffect(() => capture(feedback), [capture, feedback]);
  return <>{feedback.node}</>;
}
function Provider({ children }: { children: ReactNode }) {
  return (
    <CatalogOperationFeedbackProvider>
      {children}
    </CatalogOperationFeedbackProvider>
  );
}
beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("visualViewport", undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("DEC-347 — resultado durável com um dono por operação", () => {
  it.each(["success", "info"] as const)(
    "preserva %s por três segundos depois de fechar a ficha",
    (kind) => {
      vi.useFakeTimers();
      let feedback!: Feedback;
      const capture = (value: Feedback) => {
        feedback = value;
      };
      const { rerender } = render(
        <Provider>
          <Probe capture={capture} />
        </Provider>,
      );
      act(() => {
        feedback.show({ kind, message: "Resultado confirmado" });
      });
      expect(screen.getByRole("status").className).toContain(
        kind === "success" ? "bg-emerald-50" : "bg-amber-50",
      );
      rerender(<Provider>{null}</Provider>);
      expect(screen.getByRole("status").textContent).toBe(
        "Resultado confirmado",
      );
      act(() => {
        vi.advanceTimersByTime(2999);
      });
      expect(screen.getByRole("status")).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByRole("status")).toBeNull();
    },
  );

  it.each(["error", "loading"] as const)(
    "conserva %s durante a operação e limpa quando sua ficha é fechada",
    (kind) => {
      vi.useFakeTimers();
      let feedback!: Feedback;
      const capture = (value: Feedback) => {
        feedback = value;
      };
      const { rerender } = render(
        <Provider>
          <Probe capture={capture} />
        </Provider>,
      );
      act(() => {
        feedback.show({ kind, message: "Operação em aberto" });
      });
      act(() => {
        vi.advanceTimersByTime(10000);
      });
      expect(
        screen.getByRole(kind === "error" ? "alert" : "status"),
      ).toBeTruthy();
      rerender(<Provider>{null}</Provider>);
      expect(screen.queryByText("Operação em aberto")).toBeNull();
    },
  );

  it("clear do loading antigo não apaga erro novo ou resultado confirmado", () => {
    let feedback!: Feedback;
    render(
      <Provider>
        <Probe
          capture={(value) => {
            feedback = value;
          }}
        />
      </Provider>,
    );
    let loading!: number;
    act(() => {
      loading = feedback.show({ kind: "loading", message: "Salvando..." });
    });
    act(() => {
      feedback.show({ kind: "error", message: "Falha de conexão" });
    });
    act(() => {
      feedback.clear(loading);
    });
    expect(screen.getByRole("alert").textContent).toBe("Falha de conexão");
    act(() => {
      feedback.show({ kind: "success", message: "Alterações salvas" });
    });
    act(() => {
      feedback.clear(loading);
    });
    expect(screen.getByRole("status").textContent).toBe("Alterações salvas");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("uma resposta tardia da ficha desmontada não publica nem apaga o resultado de outra operação", async () => {
    let resolve!: () => void;
    const response = new Promise<void>((done) => {
      resolve = done;
    });
    let lateToken!: number, current!: Feedback;
    function Editor() {
      const feedback = useCatalogOperationFeedback();
      return (
        <>
          <button
            onClick={async () => {
              const token = feedback.show({
                kind: "loading",
                message: "Salvando ficha anterior",
              });
              await response;
              lateToken = feedback.show({
                kind: "success",
                message: "Resposta tardia",
              });
              feedback.clear(token);
            }}
          >
            Salvar ficha anterior
          </button>
          {feedback.node}
        </>
      );
    }
    const capture = (value: Feedback) => {
      current = value;
    };
    const { rerender } = render(
      <Provider>
        <Editor />
        <Probe capture={capture} />
      </Provider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Salvar ficha anterior" }),
    );
    rerender(
      <Provider>
        <Probe capture={capture} />
      </Provider>,
    );
    expect(screen.queryByText("Salvando ficha anterior")).toBeNull();
    act(() => {
      current.show({ kind: "success", message: "Operação atual confirmada" });
    });
    await act(async () => {
      resolve();
      await response;
    });
    expect(lateToken).toBe(0);
    expect(screen.queryByText("Resposta tardia")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(
      "Operação atual confirmada",
    );
  });

  it("fechar outra operação e limpar seu token não elimina o aviso vigente", () => {
    let first!: Feedback, second!: Feedback;
    const captureFirst = (value: Feedback) => {
      first = value;
    };
    const captureSecond = (value: Feedback) => {
      second = value;
    };
    const { rerender } = render(
      <Provider>
        <>
          <Probe key="first" capture={captureFirst} />
          <Probe key="second" capture={captureSecond} />
        </>
      </Provider>,
    );
    let old!: number;
    act(() => {
      old = first.show({ kind: "loading", message: "Operação um" });
    });
    act(() => {
      second.show({ kind: "error", message: "Operação dois" });
    });
    act(() => {
      first.clear(old);
    });
    const liveOwner = second.show;
    rerender(
      <Provider>
        <>
          <Probe key="second" capture={captureSecond} />
        </>
      </Provider>,
    );
    expect(second.show).toBe(liveOwner);
    expect(screen.getByRole("alert").textContent).toBe("Operação dois");
    expect(
      document.querySelectorAll("[data-catalog-operation-feedback-host]"),
    ).toHaveLength(1);
  });

  it("um timer anterior não encerra a confirmação posterior", () => {
    vi.useFakeTimers();
    let feedback!: Feedback;
    render(
      <Provider>
        <Probe
          capture={(value) => {
            feedback = value;
          }}
        />
      </Provider>,
    );
    act(() => {
      feedback.show({ kind: "success", message: "Primeiro resultado" });
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => {
      feedback.show({ kind: "info", message: "Aguarda autorização" });
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("status").textContent).toBe("Aguarda autorização");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("transfere tema e fonte do loading da ficha ao resultado do parent", () => {
    let child!: Feedback, parent!: Feedback;
    const childCapture = (value: Feedback) => {
      child = value;
    };
    const parentCapture = (value: Feedback) => {
      parent = value;
    };
    const { rerender } = render(
      <Provider>
        <Probe capture={childCapture} />
        <Probe capture={parentCapture} />
        <div
          className="dark"
          style={{ "--catalog-text-scale": "1.18" } as CSSProperties}
        >
          <button>Salvar</button>
        </div>
      </Provider>,
    );
    const source = screen.getByRole("button", { name: "Salvar" });
    // JSDOM does not implement inheritance of custom properties.
    source.style.setProperty("--catalog-text-scale", "1.18");
    act(() => {
      child.show({ kind: "loading", message: "Salvando...", source });
    });
    rerender(
      <Provider>
        <Probe capture={childCapture} />
        <Probe capture={parentCapture} />
      </Provider>,
    );
    act(() => {
      parent.show({ kind: "success", message: "Salvo" });
    });
    const host = document.querySelector<HTMLElement>(
      "[data-catalog-operation-feedback-host]",
    )!;
    expect(host.classList.contains("dark")).toBe(true);
    expect(host.style.getPropertyValue("--catalog-text-scale")).toBe("1.18");
    expect(screen.getByRole("status").className).toContain(
      "dark:bg-emerald-950",
    );
  });

  it("acompanha o centro do viewport visível quando o teclado muda", () => {
    vi.stubGlobal("innerHeight", 844);
    const visual = Object.assign(new EventTarget(), {
      height: 500,
      offsetTop: 24,
    });
    vi.stubGlobal("visualViewport", visual);
    let feedback!: Feedback;
    render(
      <Provider>
        <Probe
          capture={(value) => {
            feedback = value;
          }}
        />
      </Provider>,
    );
    act(() => {
      feedback.show({ kind: "error", message: "Confira os dados" });
    });
    expect(screen.getByRole("alert").parentElement?.style.top).toBe("274px");
    act(() => {
      visual.height = 600;
      visual.offsetTop = 10;
      visual.dispatchEvent(new Event("resize"));
    });
    expect(screen.getByRole("alert").parentElement?.style.top).toBe("310px");
  });

  it("o fallback isolado usa o mesmo alerta sem exigir outro provider", () => {
    let feedback!: Feedback;
    render(
      <Probe
        capture={(value) => {
          feedback = value;
        }}
      />,
    );
    act(() => {
      feedback.show({ kind: "error", message: "Não foi possível salvar" });
    });
    const error = screen.getByRole("alert");
    expect(error.className).toContain("bg-red-50");
    expect(error.parentElement?.className).toContain("pointer-events-none");
    fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
    expect(screen.queryByRole("alert")).toBeNull();
    act(() => {
      feedback.show({ kind: "error", message: "Confira o motivo" });
    });
    expect(screen.getByRole("alert").textContent).toBe("Confira o motivo");
  });

  it("permanece anunciado com Dialog modal e fecha apenas o aviso pelo teclado", async () => {
    function Form() {
      const [open, setOpen] = useState(false);
      const feedback = useCatalogOperationFeedback();
      return (
        <>
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger>Abrir ficha</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay />
              <Dialog.Content aria-describedby={undefined}>
                <Dialog.Title>Editar produto</Dialog.Title>
                <input aria-label="Observação" />
                <button
                  onClick={(event) =>
                    feedback.show({
                      kind: "error",
                      message: "Revise os dados",
                      source: event.currentTarget,
                    })
                  }
                >
                  Mostrar erro
                </button>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          {feedback.node}
        </>
      );
    }
    render(
      <Provider>
        <Form />
      </Provider>,
    );
    const host = document.querySelector<HTMLElement>(
      "[data-catalog-operation-feedback-host]",
    )!;
    expect(host.getAttribute("aria-live")).toBe("polite");
    fireEvent.click(screen.getByRole("button", { name: "Abrir ficha" }));
    const input = screen.getByRole("textbox", { name: "Observação" });
    act(() => {
      input.focus();
    });
    fireEvent.change(input, { target: { value: "Sem cebola" } });
    fireEvent.click(screen.getByRole("button", { name: "Mostrar erro" }));
    expect(host.closest('[aria-hidden="true"]')).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("Revise os dados");
    expect(document.activeElement).toBe(input);
    expect((input as HTMLInputElement).value).toBe("Sem cebola");
    const close = screen.getByRole("button", { name: "Fechar aviso" });
    expect(close.closest('[role="dialog"]')).toBe(
      screen.getByRole("dialog", { name: "Editar produto" }),
    );
    const user = userEvent.setup();
    await user.tab();
    await user.tab();
    expect(document.activeElement).toBe(close);
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Editar produto" })).toBeTruthy();
    expect((input as HTMLInputElement).value).toBe("Sem cebola");
  });
});

describe("DEC-352 — dispensa apenas o erro atual", () => {
  it.each([false, true])(
    "fecha erro sem desmontar dono e conserva escala e tema, noite=%s",
    (dark) => {
      let feedback!: Feedback;
      render(
        <Provider>
          <Probe
            capture={(value) => {
              feedback = value;
            }}
          />
          <div className={dark ? "dark" : undefined}>
            <button>Confirmar cancelamento</button>
          </div>
        </Provider>,
      );
      const source = screen.getByRole("button", {
        name: "Confirmar cancelamento",
      });
      source.style.setProperty("--catalog-text-scale", "1.18");
      act(() => {
        feedback.show({ kind: "error", message: "Informe o motivo.", source });
      });
      const host = document.querySelector<HTMLElement>(
        "[data-catalog-operation-feedback-host]",
      )!;
      expect(host.classList.contains("dark")).toBe(dark);
      expect(host.style.getPropertyValue("--catalog-text-scale")).toBe("1.18");
      const close = screen.getByRole("button", { name: "Fechar aviso" });
      fireEvent.pointerDown(close, { pointerType: "touch" });
      fireEvent.click(close);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(source.isConnected).toBe(true);
      act(() => {
        feedback.show({ kind: "loading", message: "Salvando...", source });
      });
      expect(screen.queryByRole("button", { name: "Fechar aviso" })).toBeNull();
      act(() => {
        feedback.show({ kind: "success", message: "Pedido cancelado." });
      });
      expect(screen.getByRole("status").textContent).toBe("Pedido cancelado.");
    },
  );

  it("toque no X de erro modal não fecha a ficha nem dispara ação de confirmação", async () => {
    const confirm = vi.fn();
    function Editor() {
      const feedback = useCatalogOperationFeedback();
      const [open, setOpen] = useState(true);
      return (
        <>
          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Portal>
              <Dialog.Overlay />
              <Dialog.Content aria-describedby={undefined}>
                <Dialog.Title>Confirmar cancelamento</Dialog.Title>
                <input aria-label="Motivo" defaultValue="ab" />
                <button
                  onClick={(event) => {
                    confirm();
                    feedback.show({
                      kind: "error",
                      message: "Informe o motivo.",
                      source: event.currentTarget,
                    });
                  }}
                >
                  Confirmar
                </button>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          {feedback.node}
        </>
      );
    }
    render(
      <Provider>
        <Editor />
      </Provider>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(confirm).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Fechar aviso" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getByRole("dialog", { name: "Confirmar cancelamento" }),
    ).toBeTruthy();
    expect(
      (screen.getByRole("textbox", { name: "Motivo" }) as HTMLInputElement)
        .value,
    ).toBe("ab");
    expect(confirm).toHaveBeenCalledTimes(1);
  });
});

describe("DEC524 — impressão oferecida após o recebimento", () => {
  it("permite imprimir depois de voltar à ficha sem registrar outro pagamento", async () => {
    let feedback!: Feedback;
    const run = vi.fn().mockResolvedValue({
      kind: "success",
      message: "Enviado para impressão no caixa.",
    });
    const capture = (value: Feedback) => {
      feedback = value;
    };
    const view = render(
      <Provider>
        <Dialog.Root open>
          <Dialog.Portal>
            <Dialog.Content aria-describedby={undefined}>
              <Dialog.Title>Registrar pagamento</Dialog.Title>
              <Probe capture={capture} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </Provider>,
    );
    const dialog = screen.getByRole("dialog", { name: "Registrar pagamento" });
    act(() => {
      feedback.show({
        kind: "success",
        message: "Recebimento registrado.",
        source: dialog,
        action: { label: "Imprimir recibo", dismissible: true, run },
      });
    });
    expect(screen.getByRole("button", { name: "Fechar aviso" }).closest('[role="dialog"]')).toBe(dialog);
    view.rerender(
      <Provider>
        <p>Ficha de origem</p>
      </Provider>,
    );
    const button = screen.getByRole("button", { name: "Imprimir recibo" });
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByText("Enviado para impressão no caixa.");
    expect(run).toHaveBeenCalledOnce();
    expect(screen.getByText("Ficha de origem")).toBeTruthy();
  });
  it("mantém o atalho por oito segundos e preserva a duração comum dos demais avisos", () => {
    vi.useFakeTimers();
    let feedback!: Feedback;
    render(
      <Provider>
        <Probe
          capture={(value) => {
            feedback = value;
          }}
        />
      </Provider>,
    );
    act(() => {
      feedback.show({
        kind: "success",
        message: "Recebimento registrado.",
        action: {
          label: "Imprimir recibo",
          dismissible: true,
          run: async () => ({ kind: "success", message: "Enviado." }),
        },
      });
    });
    act(() => vi.advanceTimersByTime(3000));
    expect(
      screen.getByRole("button", { name: "Imprimir recibo" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fechar aviso" })).toBeTruthy();
    act(() => vi.advanceTimersByTime(5000));
    expect(
      screen.queryByRole("button", { name: "Imprimir recibo" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Fechar aviso" })).toBeNull();
  });

  it("DEC570 fecha apenas a confirmação, sem imprimir nem fechar a ficha", async () => {
    let feedback!: Feedback;
    const run = vi.fn();
    render(
      <Provider>
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Content aria-describedby={undefined}>
              <Dialog.Title>Registrar pagamento</Dialog.Title>
              <Probe capture={(value) => { feedback = value; }} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </Provider>,
    );
    const dialog = screen.getByRole("dialog", { name: "Registrar pagamento" });
    act(() => {
      feedback.show({
        kind: "success",
        message: "Pagamento dos itens registrado.",
        source: dialog,
        action: { label: "Imprimir recibo", dismissible: true, run },
      });
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Fechar aviso" }));
    expect(screen.queryByText("Pagamento dos itens registrado.")).toBeNull();
    expect(screen.getByRole("dialog", { name: "Registrar pagamento" })).toBe(dialog);
    expect(run).not.toHaveBeenCalled();
  });
});
