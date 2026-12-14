// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogFooterHelp } from "./CatalogFooterHelp";
import { CatalogActionBar } from "./CatalogActionBar";
afterEach(cleanup);
describe("DEC-467: divisória da Ajuda no padrão aprovado do print", () => {
  it.each([
    ["dock", "w-[92px]"],
    ["dockIcon", "w-[calc(78px*var(--catalog-text-scale,1)_-_1px)]"],
  ] as const)(
    "preserva geometria/copy de %s e entrega seu disparador",
    (placement, width) => {
      const open = vi.fn();
      render(
        <CatalogActionBar
          helpControl={
            <CatalogFooterHelp placement={placement} onOpen={open} />
          }
        >
          <button>Incluir</button>
        </CatalogActionBar>,
      );
      const trigger = screen.getByRole("button", { name: "Abrir ajuda" });
      expect(trigger.className).toContain(width);
      expect(trigger.getAttribute("data-catalog-help-trigger")).toBe(placement);
      expect(trigger.textContent).toBe("Ajuda");
      expect(trigger.className).toContain("self-stretch");
      if (placement === "dockIcon") {
        expect(trigger.className).toContain("flex-row");
      }
      expect(trigger.closest("[data-catalog-integrated-action]")).toBeTruthy();
      fireEvent.click(trigger);
      expect(open).toHaveBeenCalledWith(trigger);
    },
  );
});
