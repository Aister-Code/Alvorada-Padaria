// @vitest-environment jsdom
import { useState } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach, describe, it, expect } from "vitest";
import { OperationalReasonField } from "./OperationalReasonField";
function Example() {
  const [value, setValue] = useState("");
  return (
    <>
      <OperationalReasonField
        label="Problema"
        multiline
        quickReasons="separacao"
        value={value}
        onChange={setValue}
      >
        <button>Mídia</button>
      </OperationalReasonField>
      <output aria-label="Motivo registrado">{value}</output>
    </>
  );
}
afterEach(cleanup);
describe("DEC421: motivo rápido e mensagem única", () => {
  it.each([false, true])(
    "seleção produz texto legível, conserva mensagem e remoção não a apaga; noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(<Example />);
      const message = screen.getByRole("textbox", { name: "Problema" });
      fireEvent.change(message, { target: { value: "Lacre rompido" } });
      fireEvent.click(
        screen.getByRole("checkbox", { name: "Embalagem danificada" }),
      );
      expect(screen.getByLabelText("Motivo registrado").textContent).toBe(
        "Embalagem danificada\nLacre rompido",
      );
      expect((message as HTMLTextAreaElement).value).toBe("Lacre rompido");
      fireEvent.click(
        screen.getByRole("checkbox", { name: "Embalagem danificada" }),
      );
      expect(screen.getByLabelText("Motivo registrado").textContent).toBe(
        "Lacre rompido",
      );
      expect(
        message
          .closest("[data-reason-message]")
          ?.contains(screen.getByRole("button", { name: "Mídia" })),
      ).toBe(true);
    },
  );
  it("Outro sozinho não se torna motivo válido e permite escrever no mesmo campo", () => {
    render(<Example />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Outro" }));
    expect(screen.getByLabelText("Motivo registrado").textContent).toBe("");
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
  });
});
