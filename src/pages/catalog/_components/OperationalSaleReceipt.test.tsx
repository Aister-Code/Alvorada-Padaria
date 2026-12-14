// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OperationalSaleReceipt } from "./OperationalSaleReceipt";
import { orderItemNotePresentation } from "./orderItemSectionPresentation";
afterEach(cleanup);
it("DEC496 separa as metades na leitura e envia a nota original intacta para editar", () => {
  const edit = vi.fn();
  const item = {
    key: "pizza",
    name: "Pizza G",
    quantity: 2,
    unitCents: 6000,
    totalCents: 12000,
    ...orderItemNotePresentation([
      "Teste de sistema",
      {
        context: "1ª metade · Tradicional",
        label: "Retiradas:",
        text: "Sem cebola, Sem orégano",
      },
      {
        context: "2ª metade · Moda Alvorada",
        label: "Retiradas:",
        text: "Sem cebola, Sem orégano",
      },
      { label: "Adicionais:", text: "02 un. Queijo" },
    ]),
  };
  const original = JSON.stringify(item);
  render(<OperationalSaleReceipt compact lines={[item]} onEdit={edit} />);
  const row = screen.getByRole("button", { name: "Editar Pizza G" });
  expect(
    [...row.querySelectorAll("[data-order-item-detail-block]")].map(
      (node) => node.textContent,
    ),
  ).toEqual([
    "Teste de sistema\nAdicionais: 02 un. Queijo",
    "1ª metade · Tradicional\nRetiradas: Sem cebola, Sem orégano",
    "2ª metade · Moda Alvorada\nRetiradas: Sem cebola, Sem orégano",
  ]);
  expect(row.textContent).toContain("02 un.");
  expect(row.textContent).toMatch(/120,00/);
  fireEvent.click(row);
  expect(edit).toHaveBeenCalledWith(item);
  expect(edit.mock.calls[0][0]).toBe(item);
  expect(JSON.stringify(item)).toBe(original);
});
it("DEC487 destaque não altera a nota recebida pela edição, quantidade ou subtotal", () => {
  const edit = vi.fn();
  const item = {
    key: "current",
    name: "Misto Quente",
    quantity: 2,
    unitCents: 900,
    totalCents: 1800,
    ...orderItemNotePresentation([
      "Observação livre",
      { label: "Retiradas:", text: "Sem orégano" },
    ]),
  };
  render(<OperationalSaleReceipt compact lines={[item]} onEdit={edit} />);
  const row = screen.getByRole("button", { name: "Editar Misto Quente" });
  expect(row.textContent).toContain("Observação livre\nRetiradas: Sem orégano");
  expect(row.textContent).toContain("02 un.");
  expect(row.textContent).toMatch(/18,00/);
  expect(screen.getByText("Retiradas:").tagName).toBe("STRONG");
  fireEvent.click(row);
  expect(edit).toHaveBeenCalledWith(item);
  expect(edit.mock.calls[0][0].note).toBe(
    "Observação livre · Retiradas: Sem orégano",
  );
});
const line = {
  key: "burger",
  name: "Alvorada Burguer",
  quantity: 2,
  unitCents: 2400,
  totalCents: 4800,
  note: "Sem alface",
};

it.each([false, true])(
  "DEC484 retira somente a última divisória quando seguida de Adicionar itens: %s",
  (hideLastDivider) => {
    render(
      <OperationalSaleReceipt
        lines={[line, { ...line, key: "other", name: "Outro item" }]}
        hideLastDivider={hideLastDivider}
      />,
    );
    const first = screen.getByRole("button", {
        name: "Editar Alvorada Burguer",
      }),
      last = screen.getByRole("button", { name: "Editar Outro item" });
    expect(first.classList.contains("border-b")).toBe(true);
    expect(last.classList.contains("border-b")).toBe(!hideLastDivider);
    expect(first.hasAttribute("data-sale-receipt-last")).toBe(false);
    expect(last.getAttribute("data-sale-receipt-last")).toBe("true");
  },
);
describe("DEC452 itens compactos da conta", () => {
  it("mostra quantidade uma vez, observação e subtotal; tocar mantém a identidade da linha", () => {
    const edit = vi.fn();
    render(<OperationalSaleReceipt compact lines={[line]} onEdit={edit} />);
    expect(screen.getByText("02 un.")).toBeTruthy();
    expect(screen.getByText("Sem alface")).toBeTruthy();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByText(/24,00/)).toBeNull();
    expect(screen.getByText(/48,00/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Alvorada Burguer" }),
    );
    expect(edit).toHaveBeenCalledWith(line);
  });
  it("linha somente de leitura não abre edição", () => {
    const edit = vi.fn();
    render(
      <OperationalSaleReceipt
        compact
        lines={[{ ...line, readOnly: true }]}
        onEdit={edit}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Alvorada Burguer" }),
    );
    expect(edit).not.toHaveBeenCalled();
  });
  it("DEC463 mantém quantidade e subtotal no cupom sem repetir unitário", () => {
    render(<OperationalSaleReceipt lines={[line]} />);
    expect(screen.getByRole("heading", { name: "Cupom" })).toBeTruthy();
    expect(screen.queryByText(/24,00/)).toBeNull();
    expect(screen.getByText("02 un.")).toBeTruthy();
    expect(screen.getByText(/48,00/)).toBeTruthy();
  });
  it("DEC463 aplica o mesmo resumo à mesa e mantém subtotal por peso", () => {
    render(
      <OperationalSaleReceipt
        title="Itens da mesa"
        lines={[
          {
            ...line,
            quantity: 0.25,
            saleUnit: "kg",
            unitCents: 2000,
            totalCents: 500,
          },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Itens da mesa" })).toBeTruthy();
    expect(screen.getByText(/5,00/)).toBeTruthy();
    expect(screen.queryByText(/20,00|\/kg/)).toBeNull();
  });
});
