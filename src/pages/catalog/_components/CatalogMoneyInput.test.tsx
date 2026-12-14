// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { CatalogMoneyInput } from "./CatalogMoneyInput";

afterEach(cleanup);
function Field({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <CatalogMoneyInput
      aria-label="Valor"
      value={value}
      onValueChange={setValue}
    />
  );
}
it("digita centavos sem separadores, apaga e substitui a seleção", async () => {
  const user = userEvent.setup();
  render(<Field />);
  const input = screen.getByRole("textbox", {
    name: "Valor",
  }) as HTMLInputElement;
  expect(input.inputMode).toBe("numeric");
  await user.type(input, "1");
  expect(input.value).toBe("0,01");
  await user.type(input, "000");
  expect(input.value).toBe("10,00");
  await user.keyboard("{Backspace}");
  expect(input.value).toBe("1,00");
  await user.clear(input);
  expect(input.value).toBe("");
  await user.type(input, "123456");
  expect(input.value).toBe("1234,56");
  input.select();
  await user.keyboard("500");
  expect(input.value).toBe("5,00");
});
it.each([
  ["R$ 1.234,56", "1234,56"],
  ["1,2", "1,20"],
  ["1.000", "1000,00"],
  ["10.50", "10,50"],
  ["1000", "10,00"],
])("cola %s como %s", async (text, expected) => {
  const user = userEvent.setup();
  render(<Field initial="27.00" />);
  const input = screen.getByRole("textbox") as HTMLInputElement;
  await user.click(input);
  input.select();
  await user.paste(text);
  expect(input.value).toBe(expected);
});
it("não converte colagem negativa, inválida ou insegura em outro valor", async () => {
  const user = userEvent.setup();
  render(<Field initial="10.00" />);
  const input = screen.getByRole("textbox") as HTMLInputElement;
  await user.click(input);
  for (const text of [
    "-10,00",
    "1.00,50",
    "R$abc",
    "9999999999999999999999999",
  ]) {
    input.select();
    await user.paste(text);
    expect(input.value).toBe("10,00");
  }
});
it("apagar junto da vírgula preserva a edição de centavos", async () => {
  const user = userEvent.setup();
  render(<Field initial="10,00" />);
  const input = screen.getByRole("textbox") as HTMLInputElement;
  await user.click(input);
  input.setSelectionRange(3, 3);
  await user.keyboard("{Backspace}");
  expect(input.value).toBe("1,00");
});
it("restante somente leitura conserva o valor e não dispara alteração", async () => {
  const change = vi.fn();
  const user = userEvent.setup();
  render(
    <CatalogMoneyInput
      aria-label="Restante"
      value="17.00"
      readOnly
      onValueChange={change}
    />,
  );
  const input = screen.getByRole("textbox") as HTMLInputElement;
  expect(input.value).toBe("17,00");
  await user.type(input, "99");
  fireEvent.paste(input, { clipboardData: { getData: () => "1,00" } });
  expect(input.value).toBe("17,00");
  expect(change).not.toHaveBeenCalled();
});
