// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PreparationActionButton } from "./PreparationActionButton";

afterEach(cleanup);
describe("DEC373: ações sequenciais de preparo", () => {
  it.each([false, true])(
    "preserva ações, alvo do feedback e bloqueio durante gravação, noite=%s",
    (night) => {
      const clicked = vi.fn();
      const view = render(
        <div className={night ? "dark" : undefined}>
          <PreparationActionButton
            phase="start"
            onClick={(event) => clicked(event.currentTarget)}
          >
            Iniciar preparo
          </PreparationActionButton>
          <PreparationActionButton phase="complete" disabled>
            Preparo concluído
          </PreparationActionButton>
        </div>,
      );
      const start = screen.getByRole("button", { name: "Iniciar preparo" }),
        finish = screen.getByRole("button", { name: "Preparo concluído" });
      fireEvent.click(start.querySelector("svg")!);
      expect(clicked).toHaveBeenCalledExactlyOnceWith(start);
      fireEvent.click(finish);
      expect(clicked).toHaveBeenCalledTimes(1);
      expect(
        start.querySelector("svg")?.classList.contains("lucide-play"),
      ).toBe(true);
      expect(
        finish.querySelector("svg")?.classList.contains("lucide-circle-check"),
      ).toBe(true);
      view.rerender(
        <PreparationActionButton phase="complete" aria-busy disabled>
          Salvando...
        </PreparationActionButton>,
      );
      expect(
        screen
          .getByRole("button", { name: "Salvando..." })
          .getAttribute("aria-busy"),
      ).toBe("true");
    },
  );
});
