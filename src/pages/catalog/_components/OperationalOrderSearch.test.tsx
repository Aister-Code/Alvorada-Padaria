// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  OperationalOrderSearch,
  OperationalOrderSearchDisplay,
  OperationalOrderSearchToggle,
} from "./OperationalOrderSearch";
import { useState } from "react";
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

it.each(
  [false, true].flatMap((night) =>
    ["Ana", " "].map((text) => [night, text] as const),
  ),
)(
  "DEC489 um toque limpa e mantém foco; outro fecha somente vazio, noite=%s texto=%s",
  (night, initialValue) => {
    document.documentElement.classList.toggle("dark", night);
    const close = vi.fn();
    function Controlled() {
      const [value, change] = useState(initialValue),
        [open, setOpen] = useState(true);
      return open ? (
        <OperationalOrderSearch
          value={value}
          onChange={change}
          onClose={() => {
            close();
            setOpen(false);
          }}
          arrivalSlot={false}
        />
      ) : (
        <p>Pesquisa fechada</p>
      );
    }
    render(<Controlled />);
    const input = screen.getByRole("searchbox");
    input.focus();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    const clear = screen.getByRole("button", { name: "Limpar pesquisa" });
    fireEvent.pointerDown(clear);
    fireEvent.click(clear);
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByRole("searchbox")).toBe(input);
    expect((input as HTMLInputElement).value).toBe("");
    expect(document.activeElement).toBe(input);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
    expect(close).toHaveBeenCalledOnce();
    expect(screen.queryByRole("searchbox")).toBeNull();
  },
);
describe("consulta operacional acessível", () => {
  it.each([false, true])(
    "DEC534 o atalho do setor abre a busca canônica e fecha restaurando o foco, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      function Sector() {
        const [open, setOpen] = useState(false),
          [value, setValue] = useState("");
        return (
          <OperationalOrderSearchDisplay
            open={open}
            id="sector-search"
            onClose={() => setOpen(false)}
          >
            <OperationalOrderSearchToggle
              open={open}
              controls="sector-search"
              onToggle={() => setOpen(!open)}
            />
            <OperationalOrderSearch
              value={value}
              onChange={setValue}
              arrivalSlot={false}
            />
          </OperationalOrderSearchDisplay>
        );
      }
      render(<Sector />);
      expect(screen.queryByRole("searchbox")).toBeNull();
      const shortcut = screen.getByRole("button");
      fireEvent.click(shortcut);
      const input = screen.getByRole("searchbox") as HTMLInputElement;
      expect(input.id).toBe("sector-search");
      expect(document.activeElement).toBe(input);
      fireEvent.change(input, { target: { value: "pizza" } });
      fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
      expect(screen.getByRole("searchbox")).toBe(input);
      fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
      expect(screen.queryByRole("searchbox")).toBeNull();
      expect(document.activeElement).toBe(shortcut);
    },
  );
  it("mantém entrada controlada e limpa a consulta explicitamente", () => {
    const change = vi.fn();
    const result = render(
      <OperationalOrderSearch value="Ana" onChange={change} />,
    );
    const input = screen.getByRole("searchbox", {
      name: "Nome, celular ou pedido",
    });
    expect(input.getAttribute("placeholder")).toBe(
      "Nome, celular, pedido ou produto",
    );
    expect(input.getAttribute("aria-description")).toContain(
      "produtos e sabores",
    );
    fireEvent.change(input, { target: { value: "(69) 99999-1000" } });
    expect(change).toHaveBeenLastCalledWith("(69) 99999-1000");
    fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
    expect(change).toHaveBeenLastCalledWith("");
    result.rerender(<OperationalOrderSearch value="" onChange={change} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
