// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { CheckoutPaymentStep } from "./CheckoutPaymentStep";
import {
  checkoutPaymentInput,
  type CheckoutPaymentDraft,
} from "./checkoutPayment";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
function Editor({
  changed,
  collectionAt = "delivery",
}: {
  changed: (draft: CheckoutPaymentDraft) => void;
  collectionAt?: "delivery" | "counter" | "table";
}) {
  const [draft, setDraft] = useState<CheckoutPaymentDraft>({
    method: "pix",
    cashChange: null,
    cashAmount: "",
  });
  return (
    <CheckoutPaymentStep
      draft={draft}
      fulfillment={collectionAt === "delivery" ? "delivery" : "pickup"}
      collectionAt={collectionAt}
      minimumCents={2700}
      totalCents={2700}
      onChange={(value) => {
        setDraft(value);
        changed(value);
      }}
    />
  );
}
it.each([false, true])(
  "divide com máscara, acrescenta e remove formas até voltar a uma, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    const changed = vi.fn(),
      user = userEvent.setup();
    render(<Editor changed={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "Dividir pagamento" }));
    expect(screen.queryByText("Usar uma forma")).toBeNull();
    expect(
      screen.queryByText("Distribua o total entre as formas de pagamento."),
    ).toBeNull();
    const first = screen.getByLabelText("Valor (R$)") as HTMLInputElement;
    await user.type(first, "1000");
    expect(first.value).toBe("10,00");
    expect(
      (screen.getByLabelText("Restante (R$)") as HTMLInputElement).value,
    ).toBe("17,00");
    fireEvent.click(screen.getByRole("button", { name: "Adicionar forma" }));
    const second = screen.getAllByLabelText("Valor (R$)")[1];
    await user.clear(second);
    await user.type(second, "500");
    expect(
      (screen.getByLabelText("Restante (R$)") as HTMLInputElement).value,
    ).toBe("12,00");
    expect(checkoutPaymentInput(changed.mock.calls.at(-1)![0])).toMatchObject({
      portions: [
        { method: "pix", amountCents: 1000 },
        { method: "credit", amountCents: 500 },
        { method: "pix", amountCents: 1200 },
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: "Remover forma 1" }));
    expect(
      (screen.getByLabelText("Restante (R$)") as HTMLInputElement).value,
    ).toBe("22,00");
    fireEvent.click(screen.getByRole("button", { name: "Remover forma 1" }));
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(
      screen
        .getByRole("checkbox", { name: "Pix" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(changed.mock.calls.at(-1)![0].portions).toBeUndefined();
  },
);
it.each([false, true])(
  "exibe somente inconsistência curta sem permitir saldo negativo, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    render(<Editor changed={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Dividir pagamento" }));
    fireEvent.change(screen.getByLabelText("Valor (R$)"), {
      target: { value: "3000" },
    });
    expect(screen.getByRole("alert").textContent?.replace(/\s/g, " ")).toBe(
      "R$ 3,00 acima do total.",
    );
    const remaining = screen.getByLabelText(
      "Restante (R$)",
    ) as HTMLInputElement;
    expect(remaining.value).toBe("0,00");
    expect(remaining.readOnly).toBe(true);
    expect(remaining.getAttribute("aria-invalid")).toBe("true");
  },
);
it.each([
  ["delivery", "Na entrega"],
  ["counter", "No balcão"],
  ["table", "Na mesa"],
] as const)(
  "preserva contexto necessário no checkout %s",
  (collectionAt, label) => {
    render(<Editor changed={vi.fn()} collectionAt={collectionAt} />);
    expect(screen.getByText(label)).toBeTruthy();
  },
);
it("troco usa a mesma máscara e respeita apenas a parcela em dinheiro", async () => {
  const changed = vi.fn(),
    user = userEvent.setup();
  render(<Editor changed={changed} />);
  fireEvent.click(screen.getByRole("button", { name: "Dividir pagamento" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Forma 1" }), {
    target: { value: "cash" },
  });
  fireEvent.change(screen.getByLabelText("Valor (R$)"), {
    target: { value: "1000" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "Troco para" }));
  await user.type(screen.getByLabelText("Valor para troco"), "2000");
  expect(checkoutPaymentInput(changed.mock.calls.at(-1)![0])).toMatchObject({
    cashTenderCents: 2000,
    portions: [
      { method: "cash", amountCents: 1000 },
      { method: "credit", amountCents: 1700 },
    ],
  });
});
