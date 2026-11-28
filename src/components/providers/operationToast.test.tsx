// @vitest-environment jsdom
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { toast as sonnerToast } from "sonner";
import {
  CatalogOperationFeedbackProvider,
  useCatalogOperationFeedback,
} from "./catalogOperationFeedback";
import { toast } from "./operationToast";

vi.mock("motion/react", async (original) => ({
  ...(await original<typeof import("motion/react")>()),
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
}));
beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  });
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
function host(children: ReactNode = null) {
  return render(
    <CatalogOperationFeedbackProvider>
      {children}
    </CatalogOperationFeedbackProvider>,
  );
}

it.each(["success", "info", "warning"] as const)(
  "centraliza %s e encerra em três segundos",
  (kind) => {
    const legacy = vi.spyOn(sonnerToast, kind);
    host();
    act(() => {
      toast[kind]("Resultado confirmado.");
    });
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Resultado confirmado.");
    expect(status.className).toContain(
      kind === "success" ? "bg-emerald-50" : "bg-amber-50",
    );
    expect(status.parentElement?.style.top).toBe(`${window.innerHeight / 2}px`);
    expect(legacy).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(screen.getAllByRole("status")).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByRole("status")).toBeNull();
  },
);

it("mantém erro até fechar e conserva a descrição textual", () => {
  host();
  act(() => {
    toast.error("Não foi possível salvar.", {
      description: "Confira a conexão e tente novamente.",
    });
  });
  act(() => {
    vi.advanceTimersByTime(10000);
  });
  expect(screen.getByRole("alert").textContent).toContain(
    "Confira a conexão e tente novamente.",
  );
  expect(screen.getByRole("alert").className).toContain("bg-red-50");
  fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("mantém salvamento aberto, substitui pelo resultado e não aceita dismiss de uma operação antiga", () => {
  host();
  let old!: string | number;
  act(() => {
    old = toast.loading("Salvando...");
  });
  act(() => {
    vi.advanceTimersByTime(10000);
  });
  expect(screen.getByRole("status").textContent).toBe("Salvando...");
  expect(screen.queryByRole("button", { name: "Fechar aviso" })).toBeNull();
  act(() => {
    toast.success("Dados salvos.");
    toast.dismiss(old);
  });
  expect(screen.getAllByRole("status")).toHaveLength(1);
  expect(screen.getByRole("status").textContent).toBe("Dados salvos.");
});

function NativeResult() {
  const feedback = useCatalogOperationFeedback();
  return (
    <button
      onClick={() =>
        feedback.show({ kind: "success", message: "Item adicionado." })
      }
    >
      Incluir
    </button>
  );
}
it("compartilha uma apresentação com os fluxos já canônicos sem apagar o resultado de outro dono", () => {
  host(<NativeResult />);
  let old!: string | number;
  act(() => {
    old = toast.loading("Salvando...");
  });
  fireEvent.click(screen.getByRole("button", { name: "Incluir" }));
  act(() => {
    toast.dismiss(old);
  });
  expect(screen.getAllByRole("status")).toHaveLength(1);
  expect(screen.getByRole("status").textContent).toBe("Item adicionado.");
});

function ClosingSource() {
  const [open, setOpen] = useState(true);
  return open ? (
    <div
      className="dark"
      style={{ "--catalog-text-scale": "1.25" } as CSSProperties}
    >
      <button
        onClick={() => {
          toast.success("Dados salvos.");
          setOpen(false);
        }}
      >
        Salvar
      </button>
    </div>
  ) : (
    <p>Ficha fechada</p>
  );
}
it("captura tema e escala antes de fechar a ficha e mantém a confirmação", () => {
  host(<ClosingSource />);
  const button = screen.getByRole("button", { name: "Salvar" });
  button.focus();
  fireEvent.click(button);
  expect(screen.getByText("Ficha fechada")).toBeTruthy();
  const feedbackHost = screen
    .getByRole("status")
    .closest<HTMLElement>("[data-catalog-operation-feedback-host]")!;
  expect(feedbackHost.className).toBe("dark");
  expect(feedbackHost.style.getPropertyValue("--catalog-text-scale")).toBe(
    "1.25",
  );
});

it("preserva mensagens com ações no mecanismo interativo original", () => {
  const legacy = vi.spyOn(sonnerToast, "error").mockReturnValue("interactive");
  const action = { label: "Editar", onClick: vi.fn() };
  host();
  act(() => {
    expect(toast.error("Revise seus dados.", { action })).toBe("interactive");
  });
  expect(legacy).toHaveBeenCalledWith("Revise seus dados.", { action });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("mantém o fallback em consumidores isolados e desconecta o provider desmontado", () => {
  const legacy = vi.spyOn(sonnerToast, "success").mockReturnValue(17);
  const view = host();
  view.unmount();
  expect(toast.success("Dados salvos.")).toBe(17);
  expect(legacy).toHaveBeenCalledOnce();
  expect(legacy).toHaveBeenCalledWith("Dados salvos.");
});
