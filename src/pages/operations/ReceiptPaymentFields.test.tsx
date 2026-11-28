// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { ReceiptPaymentFields } from "./ReceiptPaymentFields";
type Props = ComponentProps<typeof ReceiptPaymentFields>;
const data = { preference: "pix", delivery: false } as Props["data"];
afterEach(cleanup);
it("DEC628 exige escolher o destino Pix e envia a conta e a versão, sem presumir Sicoob", () => {
  const register = vi.fn();
  const bankData = { ...data, pixAccounts: [
    { id: "bank-sicoob", code: "006", name: "Sicoob", version: 1 },
    { id: "bank-bb", code: "009", name: "Banco do Brasil — Conta Pix", version: 2 },
  ] } as Props["data"];
  render(<ReceiptPaymentFields data={bankData} availableCents={1200} targetCents={1200} busy={false} onRegister={register} />);
  expect((screen.getByLabelText("Conta que recebeu o Pix") as HTMLSelectElement).value).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("Selecione a conta");
  fireEvent.change(screen.getByLabelText("Conta que recebeu o Pix"), { target: { value: "bank-bb" } });
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([{ method: "pix", amountCents: 1200, accountId: "bank-bb", accountVersion: 2 }]);
});
it("DEC525 recebe os itens escolhidos e deixa o troco como gorjeta separada", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={{ ...data, preference: "cash" }}
      availableCents={5000}
      targetCents={2000}
      busy={false}
      onRegister={register}
    />,
  );
  expect(
    (screen.getByLabelText("Valor a receber (R$)") as HTMLInputElement).value,
  ).toBe("20,00");
  fireEvent.click(screen.getByRole("checkbox", { name: "Sem troco" }));
  fireEvent.change(screen.getByLabelText("Dinheiro recebido"), {
    target: { value: "3000" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "Deixar troco" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Gorjeta" }));
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([
    {
      method: "cash",
      amountCents: 2000,
      tenderCents: 3000,
      changeCents: 0,
      tipCents: 1000,
      changeDestination: "tip",
    },
  ]);
});
it("DEC525 abate o troco no saldo sem classificá-lo como gorjeta", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={{ ...data, preference: "cash" }}
      availableCents={5000}
      targetCents={2000}
      busy={false}
      onRegister={register}
    />,
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "Sem troco" }));
  fireEvent.change(screen.getByLabelText("Dinheiro recebido"), {
    target: { value: "3000" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "Deixar troco" }));
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([
    {
      method: "cash",
      amountCents: 3000,
      tenderCents: 3000,
      changeCents: 0,
      changeDestination: "balance",
    },
  ]);
});
it("DEC518 fills only the outstanding balance, restores the previous entry and never submits by checking", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={data}
      availableCents={5000}
      busy={false}
      onRegister={register}
    />,
  );
  const amount = screen.getByLabelText(
    "Valor a receber (R$)",
  ) as HTMLInputElement;
  const total = screen.getByRole("checkbox", { name: "Saldo total" });
  expect(amount.value).toBe("");
  expect(total.getAttribute("aria-checked")).toBe("false");
  fireEvent.change(amount, { target: { value: "2000" } });
  fireEvent.click(total);
  expect(amount.value).toBe("50,00");
  expect(register).not.toHaveBeenCalled();
  fireEvent.click(total);
  expect(amount.value).toBe("20,00");
  fireEvent.click(total);
  fireEvent.change(amount, { target: { value: "3000" } });
  expect(total.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([{ method: "pix", amountCents: 3000 }]);
});
it("DEC518 recomputes the remainder after explicit forms and live balance updates without losing their values", () => {
  const register = vi.fn();
  const view = render(
    <ReceiptPaymentFields
      data={data}
      availableCents={10000}
      busy={false}
      onRegister={register}
    />,
  );
  fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
    target: { value: "2000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Adicionar forma" }));
  const amounts = screen.getAllByLabelText(
    "Valor a receber (R$)",
  ) as HTMLInputElement[];
  fireEvent.change(amounts[1], { target: { value: "500" } });
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Saldo total na forma 2" }),
  );
  expect(amounts.map((a) => a.value)).toEqual(["20,00", "80,00"]);
  fireEvent.change(amounts[0], { target: { value: "3000" } });
  expect(amounts[1].value).toBe("70,00");
  view.rerender(
    <ReceiptPaymentFields
      data={data}
      availableCents={12000}
      busy={false}
      onRegister={register}
    />,
  );
  expect(amounts[1].value).toBe("90,00");
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([
    { method: "pix", amountCents: 3000 },
    { method: "pix", amountCents: 9000 },
  ]);
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Saldo total na forma 2" }),
  );
  expect(amounts[1].value).toBe("5,00");
});
it("DEC518 uses exact cash coherently and retains the participant; busy prevents the shortcut", () => {
  const register = vi.fn();
  const cash = { ...data, preference: "cash" } as Props["data"];
  const view = render(
    <ReceiptPaymentFields
      data={cash}
      availableCents={5000}
      participantId="person"
      busy={false}
      onRegister={register}
    />,
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "Saldo total" }));
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([
    {
      method: "cash",
      amountCents: 5000,
      tenderCents: 5000,
      changeCents: 0,
      participantId: "person",
    },
  ]);
  view.rerender(
    <ReceiptPaymentFields
      data={cash}
      availableCents={5000}
      busy
      onRegister={register}
    />,
  );
  expect(
    (screen.getByRole("checkbox", { name: "Saldo total" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledOnce();
});
it("DEC518 never accepts an excess or skips required equipment after using total", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={
        {
          ...data,
          preference: "credit",
          equipment: { configured: true, rows: [] },
        } as Props["data"]
      }
      availableCents={5000}
      busy={false}
      onRegister={register}
    />,
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "Saldo total" }));
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(screen.getByRole("alert").textContent).toContain("maquineta");
  expect(register).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("combobox", { name: "Forma recebida" }), {
    target: { value: "pix" },
  });
  fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
    target: { value: "6000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(screen.getByRole("alert").textContent).toContain("ultrapassar");
  expect(register).not.toHaveBeenCalled();
});
it.each(["credit", "pix"] as const)(
  "DEC517 uses the canonical device chevron and preserves equipment identity/version for %s",
  (preference) => {
    const register = vi.fn();
    render(
      <ReceiptPaymentFields
        data={
          {
            ...data,
            preference,
            equipment: {
              configured: true,
              rows: [
                {
                  id: "device",
                  name: "Balcão",
                  brand: "Cielo",
                  terminalNumber: "T1",
                  version: 3,
                },
              ],
            },
          } as Props["data"]
        }
        availableCents={5000}
        busy={false}
        onRegister={register}
      />,
    );
    const device = screen.getByRole("combobox", {
      name: preference === "pix" ? "Maquineta (opcional)" : "Maquineta",
    });
    expect(device.className).toContain("appearance-none");
    expect(
      device.parentElement?.querySelector("svg")?.getAttribute("stroke-width"),
    ).toBe("2.5");
    fireEvent.change(device, { target: { value: "device" } });
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "5000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    expect(register).toHaveBeenCalledWith([
      {
        method: preference,
        amountCents: 5000,
        equipmentId: "device",
        equipmentVersion: 3,
        terminal: "Cielo",
      },
    ]);
  },
);
it("DEC517 retains the legacy device options and payload with the same touch control", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={{ ...data, preference: "debit" }}
      availableCents={5000}
      busy={false}
      onRegister={register}
    />,
  );
  const device = screen.getByRole("combobox", { name: "Maquineta" });
  expect(
    within(device)
      .getAllByRole("option")
      .map((o) => o.textContent),
  ).toEqual(["Sipag", "Cielo"]);
  expect(
    device.parentElement?.querySelector("svg")?.getAttribute("stroke-width"),
  ).toBe("2.5");
  fireEvent.change(device, { target: { value: "Cielo" } });
  fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
    target: { value: "5000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([
    { method: "debit", amountCents: 5000, terminal: "Cielo" },
  ]);
});
it("DEC508 abre com valor realmente vazio, orienta a forma e não abre teclado", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={data}
      availableCents={12000}
      busy={false}
      onRegister={register}
    />,
  );
  const input = screen.getByLabelText(
    "Valor a receber (R$)",
  ) as HTMLInputElement;
  const method = screen.getByRole("combobox", { name: "Forma recebida" });
  expect(input.value).toBe("");
  expect(input.placeholder).toBe("");
  expect(method.getAttribute("data-order-search-arrival")).toBe("true");
  expect(document.activeElement).not.toBe(input);
  expect(document.activeElement).not.toBe(method);
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).not.toHaveBeenCalled();
});
it("inicia uma forma, aceita parcial e adiciona outra vazia sem completar o saldo", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={data}
      availableCents={15700}
      busy={false}
      onRegister={register}
    />,
  );
  expect(screen.getAllByLabelText("Valor a receber (R$)")).toHaveLength(1);
  fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
    target: { value: "5000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([{ method: "pix", amountCents: 5000 }]);
  fireEvent.click(screen.getByRole("button", { name: "Adicionar forma" }));
  const values = screen.getAllByLabelText(
    "Valor a receber (R$)",
  ) as HTMLInputElement[];
  expect(values.map((input) => input.value)).toEqual(["50,00", ""]);
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("alert").textContent).toContain("maior que zero");
});
it("registra múltiplas formas explícitas e bloqueia excesso de saldo", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={data}
      availableCents={15700}
      busy={false}
      onRegister={register}
    />,
  );
  fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
    target: { value: "5000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Adicionar forma" }));
  fireEvent.change(screen.getAllByLabelText("Valor a receber (R$)")[1], {
    target: { value: "10800" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).not.toHaveBeenCalled();
  fireEvent.change(screen.getAllByLabelText("Valor a receber (R$)")[1], {
    target: { value: "10700" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([
    { method: "pix", amountCents: 5000 },
    { method: "pix", amountCents: 10700 },
  ]);
});
it("guia o próximo valor vazio com o pulso canônico sem foco ou teclado", () => {
  render(
    <ReceiptPaymentFields
      data={data}
      availableCents={10700}
      busy={false}
      guided
      onRegister={vi.fn()}
    />,
  );
  const input = screen.getByLabelText(
    "Valor a receber (R$)",
  ) as HTMLInputElement;
  expect(input.value).toBe("");
  expect(input.parentElement?.dataset.orderSearchArrival).toBe("true");
  expect(document.activeElement).not.toBe(input);
});
it("confere dinheiro, troco e o limite da pessoa sem somar um restante implícito", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={{ ...data, preference: "cash" }}
      participantId="p1"
      availableCents={5000}
      busy={false}
      onRegister={register}
    />,
  );
  fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
    target: { value: "3000" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "Sem troco" }));
  fireEvent.change(screen.getByLabelText("Dinheiro recebido"), {
    target: { value: "5000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Troco devolvido"), {
    target: { value: "2000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([
    {
      method: "cash",
      amountCents: 3000,
      tenderCents: 5000,
      changeCents: 2000,
      participantId: "p1",
    },
  ]);
  expect(
    within(
      screen.getByRole("combobox", { name: "Forma recebida" }),
    ).getAllByRole("option"),
  ).toHaveLength(4);
});
it("DEC507 dinheiro exato usa a escolha quadrada e não exige digitar o mesmo valor duas vezes", () => {
  const register = vi.fn();
  render(
    <ReceiptPaymentFields
      data={{ ...data, preference: "cash" }}
      availableCents={12000}
      busy={false}
      onRegister={register}
    />,
  );
  fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
    target: { value: "5000" },
  });
  expect(
    screen
      .getByRole("checkbox", { name: "Sem troco" })
      .getAttribute("aria-checked"),
  ).toBe("true");
  expect(screen.queryByLabelText("Dinheiro recebido")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Registrar pagamento" }));
  expect(register).toHaveBeenCalledWith([
    { method: "cash", amountCents: 5000, tenderCents: 5000, changeCents: 0 },
  ]);
});
