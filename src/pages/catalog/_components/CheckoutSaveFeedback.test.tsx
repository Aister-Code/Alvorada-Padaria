// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CatalogOperationFeedback,
  CatalogSuccessConfirmation,
} from "./CheckoutSaveFeedback";

beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation((media: string) => ({
    media,
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("catalog success feedback", () => {
  it("centers confirmation in the visible viewport above the keyboard without blocking controls", () => {
    vi.stubGlobal("innerHeight", 844);
    render(
      <CatalogSuccessConfirmation
        message="Dados salvos!"
        viewportMetrics={{ height: 500, keyboardInset: 320 }}
      />,
    );
    const confirmation = screen.getByRole("status");
    expect(confirmation.textContent).toBe("Dados salvos!");
    expect(confirmation.getAttribute("aria-live")).toBe("polite");
    expect(confirmation.querySelector("svg")).not.toBeNull();
    expect(confirmation.parentElement?.style.top).toBe("274px");
    expect(confirmation.parentElement?.className).toContain(
      "pointer-events-none",
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(confirmation.className).toContain("bg-emerald-50");
    expect(confirmation.className).toContain("dark:bg-emerald-950");
  });
});

describe("DEC-347 — semântica do feedback compartilhado", () => {
  it("apresenta o resultado confirmado depois de erro e retentativa rápidos com a animação real", async () => {
    const metrics = { height: 500, keyboardInset: 320 };
    const { rerender } = render(
      <CatalogOperationFeedback
        kind="error"
        message="Falha de conexão"
        viewportMetrics={metrics}
      />,
    );
    rerender(
      <CatalogOperationFeedback
        kind="loading"
        message="Salvando..."
        viewportMetrics={metrics}
      />,
    );
    rerender(
      <CatalogOperationFeedback
        kind="success"
        message="Alterações confirmadas"
        viewportMetrics={metrics}
      />,
    );
    const result = await screen.findByRole("status");
    expect(result.textContent).toBe("Alterações confirmadas");
    expect(result.getAttribute("role")).toBe("status");
    expect(result.className).toContain("bg-emerald-50");
    expect(screen.queryByText("Falha de conexão")).toBeNull();
    expect(screen.queryByText("Salvando...")).toBeNull();
  });

  it.each([
    ["error", "alert", "assertive", "bg-red-50", "dark:bg-red-950"],
    ["success", "status", "polite", "bg-emerald-50", "dark:bg-emerald-950"],
    ["info", "status", "polite", "bg-amber-50", "dark:bg-amber-950"],
    ["loading", "status", "polite", "bg-[#fffdfa]", "dark:bg-[#171712]"],
  ] as const)(
    "distingue %s por mensagem, ícone, cor e anúncio acessível",
    (kind, role, live, day, night) => {
      render(
        <CatalogOperationFeedback
          kind={kind}
          message="Resultado factual"
          viewportMetrics={{ height: 0, keyboardInset: 0 }}
        />,
      );
      const notice = screen.getByRole(role);
      expect(notice.textContent).toBe("Resultado factual");
      expect(notice.getAttribute("aria-live")).toBe(live);
      expect(notice.getAttribute("aria-atomic")).toBe("true");
      expect(notice.className).toContain(day);
      expect(notice.className).toContain(night);
      expect(notice.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
        "true",
      );
      expect(notice.parentElement?.className).toContain("pointer-events-none");
      expect(notice.parentElement?.style.top).toBe("50%");
      expect(screen.queryByRole("button")).toBeNull();
      if (kind === "loading")
        expect(
          notice
            .querySelector("svg")
            ?.classList.contains("motion-reduce:animate-none"),
        ).toBe(true);
    },
  );
});

describe("DEC-352 — X somente no erro persistente", () => {
  it("reutiliza o X acessível com alvo de toque, sem bloquear o restante da tela", () => {
    const onDismiss = vi.fn();
    render(
      <CatalogOperationFeedback
        kind="error"
        message="Informe o motivo."
        viewportMetrics={{ height: 0, keyboardInset: 0 }}
        onDismiss={onDismiss}
      />,
    );
    const close = screen.getByRole("button", { name: "Fechar aviso" });
    expect(close.className).toMatch(/(?:h-11 w-11|size-11)/);
    expect(close.parentElement?.parentElement?.className).toContain(
      "pointer-events-auto",
    );
    fireEvent.click(close);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toBe("Informe o motivo.");
  });

  it.each(["success", "info", "loading"] as const)(
    "conserva %s sem botão de cancelamento ou fechamento",
    (kind) => {
      render(
        <CatalogOperationFeedback
          kind={kind}
          message="Operação"
          viewportMetrics={{ height: 0, keyboardInset: 0 }}
          onDismiss={vi.fn()}
        />,
      );
      expect(screen.queryByRole("button")).toBeNull();
    },
  );
});
