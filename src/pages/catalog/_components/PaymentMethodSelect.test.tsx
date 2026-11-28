// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PaymentMethodSelect } from "./PaymentMethodSelect";
afterEach(cleanup);
it("DEC516 keeps the entire native select accessible with a strong decorative chevron", () => {
  const change = vi.fn();
  const shown = render(
    <label htmlFor="payment-method">
      Forma de pagamento
      <PaymentMethodSelect
        id="payment-method"
        value="pix"
        onChange={change}
        containerClassName="mt-2"
      >
        <option value="pix">Pix</option>
        <option value="cash">Dinheiro</option>
      </PaymentMethodSelect>
    </label>,
  );
  const field = screen.getByRole("combobox", { name: "Forma de pagamento" });
  expect(field.className).toContain("min-h-11");
  expect(field.className).toContain("appearance-none");
  expect(field.className).toContain("pr-14");
  const icon = shown.container.querySelector("svg")!;
  expect(icon.getAttribute("stroke-width")).toBe("2.5");
  expect(icon.getAttribute("aria-hidden")).toBe("true");
  expect(icon.parentElement?.className).toContain("pointer-events-none");
  expect(icon.parentElement?.className).toContain("right-1");
  fireEvent.change(field, { target: { value: "cash" } });
  expect(change).toHaveBeenCalledOnce();
});
it("DEC516 preserves disabled, scale-aware classes and the native focus target", () => {
  render(
    <PaymentMethodSelect
      aria-label="Forma recebida"
      disabled
      value="pix"
      onChange={() => {}}
    >
      <option value="pix">Pix</option>
    </PaymentMethodSelect>,
  );
  const field = screen.getByRole("combobox", {
    name: "Forma recebida",
  }) as HTMLSelectElement;
  expect(field.disabled).toBe(true);
  expect(field.className).toContain("var(--catalog-choice-label)");
  expect(field.parentElement?.querySelectorAll("button").length).toBe(0);
});
