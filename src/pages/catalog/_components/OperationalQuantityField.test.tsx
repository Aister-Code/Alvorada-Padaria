// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useState } from "react";
import {
  OperationalQuantityField,
  parseOperationalQuantity,
} from "./OperationalQuantityField";
afterEach(cleanup);
it("accepts large typed unit quantities, rejects fractions and selects 01 on focus", () => {
  const change = vi.fn();
  render(<OperationalQuantityField value="01" onChange={change} />);
  const field = screen.getByRole("textbox", {
    name: "Quantidade",
  }) as HTMLInputElement;
  fireEvent.focus(field);
  expect(field.selectionStart).toBe(0);
  expect(field.selectionEnd).toBe(2);
  fireEvent.change(field, { target: { value: "15" } });
  expect(change).toHaveBeenCalledWith("15");
  for (const value of ["", "0", "-1", "1.5", "1e2", "Infinity"])
    expect(Number.isNaN(parseOperationalQuantity(value))).toBe(true);
  expect(parseOperationalQuantity("01")).toBe(1);
  expect(parseOperationalQuantity("15")).toBe(15);
});
it("preserves kg precision and Brazilian decimal entry", () => {
  expect(parseOperationalQuantity("0,125", "kg")).toBe(0.125);
  expect(parseOperationalQuantity("0.001", "kg")).toBe(0.001);
  expect(Number.isNaN(parseOperationalQuantity("0.0001", "kg"))).toBe(true);
});

it.each([false, true])(
  "DEC454 formata ao sair sem alterar a digitação ou disparar gravação (noite=%s)",
  (night) => {
    const change = vi.fn();
    function Example() {
      const [value, setValue] = useState("1");
      return (
        <div className={night ? "dark" : ""}>
          <OperationalQuantityField
            value={value}
            onChange={(text) => {
              change(text);
              setValue(text);
            }}
          />
        </div>
      );
    }
    render(<Example />);
    const field = screen.getByRole("textbox", {
      name: "Quantidade",
    }) as HTMLInputElement;
    expect(field.value).toBe("01");
    fireEvent.focus(field);
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(2);
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: "8" } });
    expect(field.value).toBe("8");
    fireEvent.blur(field);
    expect(field.value).toBe("08");
    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenLastCalledWith("8");
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "15" } });
    fireEvent.blur(field);
    expect(field.value).toBe("15");
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.blur(field);
    expect(field.value).toBe("");
    expect(change).toHaveBeenCalledTimes(3);
  },
);

it("mantém zero de retirada, erros e formatos de peso sem normalização indevida", () => {
  const change = vi.fn();
  const view = render(<OperationalQuantityField value="0" onChange={change} />);
  let field = screen.getByRole("textbox", {
    name: "Quantidade",
  }) as HTMLInputElement;
  expect(field.value).toBe("0");
  expect(field.getAttribute("aria-invalid")).toBe("true");
  view.rerender(
    <OperationalQuantityField
      value="0"
      allowZero
      label="Quantidade"
      onChange={change}
    />,
  );
  expect(field.getAttribute("aria-invalid")).toBeNull();
  view.rerender(
    <OperationalQuantityField value="0,250" saleUnit="kg" onChange={change} />,
  );
  field = screen.getByRole("textbox", {
    name: "Quantidade",
  }) as HTMLInputElement;
  expect(field.value).toBe("0,250");
  fireEvent.focus(field);
  fireEvent.blur(field);
  expect(field.value).toBe("0,250");
  expect(change).not.toHaveBeenCalled();
  view.rerender(<OperationalQuantityField value="1,5" onChange={change} />);
  expect(field.value).toBe("1,5");
  expect(field.getAttribute("aria-invalid")).toBe("true");
});
