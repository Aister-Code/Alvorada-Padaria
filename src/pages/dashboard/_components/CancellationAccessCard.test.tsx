// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { CSSProperties } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CancellationAccessCard } from "./CancellationAccessCard";

afterEach(cleanup);

describe("DEC350: acesso compartilhado aos cancelamentos", () => {
  it.each(
    [false, true].flatMap((night) =>
      ["0.94", "1", "1.08"].map((scale) => [night, scale] as const),
    ),
  )(
    "usa linha aberta e fonte canônica sem cortar contagem (noite=%s, escala=%s)",
    (night, scale) => {
      const open = vi.fn();
      render(
        <div
          className={night ? "dark" : undefined}
          style={{ "--catalog-text-scale": scale } as CSSProperties}
        >
          <CancellationAccessCard pendingCount={1234} onOpen={open} />
        </div>,
      );
      const action = screen.getByRole("button", {
        name: "Abrir cancelamentos",
      });
      expect(action.textContent).toContain("Cancelamentos");
      expect(action.textContent).toContain("1234");
      expect(action.parentElement?.className).not.toMatch(/border|bg-|rounded/);
      expect(action.className).not.toMatch(/truncate|line-clamp/);
      expect(action.className).toContain("min-h-[62px]");
      expect(action.className).toContain("var(--catalog-reading-text)");
      expect(action.closest(".dark") !== null).toBe(night);
      expect(screen.getAllByRole("button")).toHaveLength(1);
      fireEvent.click(action);
      expect(open).toHaveBeenCalledOnce();
      expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
      expect(document.querySelector("button button")).toBeNull();
    },
  );

  it.each([0, 1, null, undefined])(
    "preserva zero factual e carregamento independente (contagem=%s)",
    (pendingCount) => {
      render(
        <CancellationAccessCard pendingCount={pendingCount} onOpen={vi.fn()} />,
      );
      const action = screen.getByRole("button", {
        name: "Abrir cancelamentos",
      });
      expect(action.textContent).toContain(
        pendingCount == null ? "—" : String(pendingCount),
      );
      const description = document.getElementById(
        action.getAttribute("aria-describedby")!,
      )!;
      expect(description.textContent).toBe(
        pendingCount == null
          ? "Contagem carregando."
          : `${pendingCount} ${pendingCount === 1 ? "solicitação pendente" : "solicitações pendentes"}.`,
      );
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByRole("status")).toBeNull();
    },
  );
});
