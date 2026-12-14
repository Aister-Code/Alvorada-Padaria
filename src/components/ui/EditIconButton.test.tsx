// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EditIconButton } from "./EditIconButton";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

it.each([false, true])(
  "DEC542 editor simples preserva toque, foco e bloqueio, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const edit = vi.fn();
    const ui = render(
      <EditIconButton
        label="Alterar entregador"
        appearance="plain"
        onClick={edit}
      />,
    );
    const button = screen.getByRole("button", { name: "Alterar entregador" });
    expect(button.className).toContain("size-11");
    expect(button.className).toContain("focus-visible:ring");
    expect(button.className).not.toContain("bg-[#e8eddf]");
    fireEvent.click(button);
    expect(edit).toHaveBeenCalledOnce();
    ui.rerender(
      <EditIconButton
        label="Alterar entregador"
        appearance="plain"
        disabled
        onClick={edit}
      />,
    );
    fireEvent.click(button);
    expect(edit).toHaveBeenCalledOnce();
  },
);

it.each([false, true])(
  "edição é acessível e não envia o formulário, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const edit = vi.fn(),
      submit = vi.fn();
    const view = render(
      <form onSubmit={submit}>
        <EditIconButton label="Editar cliente Exemplo" onClick={edit} />
        <button type="submit">Confirmar cadastro</button>
      </form>,
    );
    const button = screen.getByRole("button", {
      name: "Editar cliente Exemplo",
    });
    fireEvent.click(button);
    expect(edit).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
    expect(button.textContent).toBe("");
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(
      screen.getByRole("button", { name: "Confirmar cadastro" }).textContent,
    ).toBe("Confirmar cadastro");
    view.rerender(
      <EditIconButton label="Editar cliente Exemplo" disabled onClick={edit} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Editar cliente Exemplo" }),
    );
    expect(edit).toHaveBeenCalledTimes(1);
  },
);
