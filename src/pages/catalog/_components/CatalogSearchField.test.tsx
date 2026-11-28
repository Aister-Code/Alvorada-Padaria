// @vitest-environment jsdom
import { createRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogSearchField } from "./CatalogSearchField";

afterEach(cleanup);

describe("DEC-345 — busca canônica pública e operacional", () => {
  it("preserva contexto, referência e fechamento da busca pública", () => {
    const ref = createRef<HTMLInputElement>();
    const close = vi.fn(),
      change = vi.fn(),
      activate = vi.fn();
    const field = (value: string) => (
      <CatalogSearchField
        value={value}
        onValueChange={change}
        inputRef={ref}
        onActivate={activate}
        onClose={close}
      />
    );
    const { rerender } = render(field("Calabresa"));
    const input = screen.getByRole("textbox", {
      name: "Buscar produto ou sabor",
    });
    expect(ref.current).toBe(input);
    expect(input.getAttribute("placeholder")).toBe(
      "Buscar produto ou sabor...",
    );
    expect((input as HTMLInputElement).value).toBe("Calabresa");
    expect(input.parentElement?.className).toContain("max-w-[352px]");
    expect(input.parentElement?.querySelectorAll("svg")).toHaveLength(2);
    fireEvent.pointerDown(input);
    fireEvent.click(input);
    expect(activate).toHaveBeenCalledTimes(2);
    fireEvent.change(input, { target: { value: "Frango" } });
    expect(change).toHaveBeenCalledExactlyOnceWith("Frango");
    rerender(field("Frango"));
    input.focus();
    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Limpar pesquisa" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
    expect(close).not.toHaveBeenCalled();
    expect(change).toHaveBeenLastCalledWith("");
    expect(document.activeElement).toBe(input);
    rerender(field(""));
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
    expect(close).toHaveBeenCalledOnce();
    expect(change).toHaveBeenCalledTimes(2);
  });

  it("oferece a largura interna mantendo lupa e sem criar outra ação de fechamento", () => {
    const change = vi.fn();
    render(
      <CatalogSearchField
        value=""
        onValueChange={change}
        ariaLabel="Buscar produto"
        placeholder="Buscar produto..."
        fullWidth
      />,
    );
    const input = screen.getByRole("textbox", { name: "Buscar produto" });
    expect(input.getAttribute("placeholder")).toBe("Buscar produto...");
    expect(input.parentElement?.className).toContain("max-w-none");
    expect(input.parentElement?.className).not.toContain("max-w-[352px]");
    expect(input.parentElement?.querySelectorAll("svg")).toHaveLength(1);
    expect(screen.queryByRole("button")).toBeNull();
    expect(change).not.toHaveBeenCalled();
  });

  it("destaca o toque e retorna ao estado neutro sem perder o termo", () => {
    const props = { value: "Pizza", onValueChange: vi.fn() };
    const { rerender } = render(<CatalogSearchField {...props} highlighted />);
    let input = screen.getByRole("textbox", {
      name: "Buscar produto ou sabor",
    });
    expect(input.className).toContain("border-[#f04a2a]");
    expect(input.className).toContain("dark:border-[#f04a2a]");
    expect(input.className).toContain("dark:bg-card");
    rerender(<CatalogSearchField {...props} />);
    input = screen.getByRole("textbox", { name: "Buscar produto ou sabor" });
    expect(input.className).toContain("border-[#e1e2de]");
    expect(input.className).not.toContain("border-[#f04a2a]");
    expect((input as HTMLInputElement).value).toBe("Pizza");
    expect(props.onValueChange).not.toHaveBeenCalled();
  });

  it("preserva o bloqueio do campo quando o consumidor o solicita", () => {
    const change = vi.fn(),
      close = vi.fn();
    render(
      <CatalogSearchField
        value="Pizza"
        onValueChange={change}
        onClose={close}
        disabled
      />,
    );
    const input = screen.getByRole("textbox", {
      name: "Buscar produto ou sabor",
    });
    expect((input as HTMLInputElement).disabled).toBe(true);
    const clear = screen.getByRole("button", { name: "Limpar pesquisa" });
    expect((clear as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(clear);
    expect(change).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it("limpa a pesquisa fixa sem criar fechamento e conserva o callback ref", () => {
    const cleanupRef = vi.fn(),
      ref = vi.fn(() => cleanupRef),
      change = vi.fn();
    const { rerender, unmount } = render(
      <CatalogSearchField
        inputRef={ref}
        value="Pizza"
        onValueChange={change}
      />,
    );
    const input = screen.getByRole("textbox");
    expect(ref).toHaveBeenCalledWith(input);
    fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
    expect(change).toHaveBeenCalledWith("");
    expect(document.activeElement).toBe(input);
    rerender(
      <CatalogSearchField inputRef={ref} value="" onValueChange={change} />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    unmount();
    expect(cleanupRef).toHaveBeenCalledOnce();
  });
});
