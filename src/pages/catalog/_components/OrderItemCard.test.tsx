// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrderItemCard } from "./OrderItemCard";
import { OrderSummaryCard } from "./OrderSummaryCard";
import { ReceptionQueuePresentation } from "./OrderQueueLayout";

afterEach(cleanup);
const item = {
  name: "Produto fictício",
  quantity: 2,
  unitCents: 2700,
  note: "Embalar separadamente",
  composition: [{ description: "Pão, queijo e cebola" }],
};

it.each(
  ["regular", "reception"].flatMap((mode) =>
    [false, true].flatMap((night) =>
      ["Retiradas", "Adicionais"].map((label) => [mode, night, label] as const),
    ),
  ),
)("DEC486 %s mostra título único; noite=%s grupo=%s", (mode, night, label) => {
  document.documentElement.classList.toggle("dark", night);
  const card = (
    <OrderItemCard
      {...item}
      sections={[
        {
          label,
          removals: label === "Retiradas" ? ["Sem cebola"] : [],
          additions: label === "Adicionais" ? ["02 Bacon"] : [],
        },
      ]}
    />
  );
  render(
    mode === "reception" ? (
      <ReceptionQueuePresentation enabled>
        <OrderSummaryCard
          operational
          revealDetails
          title="Pedido de teste"
          orderItems={card}
        />
      </ReceptionQueuePresentation>
    ) : (
      card
    ),
  );
  expect(screen.getAllByText(new RegExp(`^${label}:?$`))).toHaveLength(1);
  expect(screen.queryByRole("heading", { name: label })).toBeNull();
  expect(screen.getByText(item.note, { exact: false })).toBeTruthy();
  expect(
    screen.getByText(label === "Retiradas" ? "Sem cebola" : "02 Bacon", {
      exact: false,
    }),
  ).toBeTruthy();
  document.documentElement.classList.remove("dark");
});

it("DEC483 abre a edição pelo item sem incluir exclusão ou retorno na leitura", () => {
  const edit = vi.fn();
  render(<OrderItemCard {...item} sections={[]} onEdit={edit} />);
  expect(
    screen.queryByRole("button", { name: /Excluir|Retornar preparo/ }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: `Editar ${item.name}` }));
  expect(edit).toHaveBeenCalledOnce();
  expect(document.querySelector("button button")).toBeNull();
});

describe("DEC-348 — indicação única de retiradas", () => {
  it("DEC463 prioriza o subtotal registrado sem recalcular pelo catálogo ou duplicar unitário", () => {
    render(<OrderItemCard {...item} totalCents={5100} sections={[]} />);
    expect(screen.getByText("02 un.")).toBeTruthy();
    expect(screen.getByLabelText("Subtotal do item").textContent).toMatch(
      /51,00/,
    );
    expect(screen.queryByText(/27,00|54,00/)).toBeNull();
    expect(screen.getByText(item.note, { exact: false })).toBeTruthy();
  });
  it("DEC463 mantém subtotal zero visível e não revela o unitário", () => {
    render(
      <OrderItemCard
        {...item}
        quantity={0.25}
        saleUnit="kg"
        totalCents={0}
        sections={[]}
      />,
    );
    expect(screen.getByLabelText("Subtotal do item").textContent).toMatch(
      /0,00/,
    );
    expect(screen.queryByText(/27,00/)).toBeNull();
  });
  it("mostra retiradas uma vez, conservando ingredientes, adicionais, observação e preço", () => {
    render(
      <OrderItemCard
        {...item}
        sections={[
          {
            label: "Retiradas",
            removals: ["Sem cebola", "Sem orégano"],
            additions: ["2x Bacon"],
          },
        ]}
      />,
    );
    expect(screen.getAllByText(/^Retiradas:?$/)).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Retiradas" })).toBeNull();
    expect(
      screen.getByText("Sem cebola, Sem orégano", { exact: false }),
    ).toBeTruthy();
    expect(screen.getByText("2x Bacon", { exact: false })).toBeTruthy();
    expect(screen.getByText(item.note, { exact: false })).toBeTruthy();
    expect(screen.getByText(item.composition[0].description)).toBeTruthy();
    expect(screen.getByText(/R\$\s*27,00/)).toBeTruthy();
  });

  it("conserva a identificação e as escolhas distintas de cada metade e da pizza inteira", () => {
    render(
      <OrderItemCard
        {...item}
        sections={[
          {
            label: "1ª metade · Calabresa",
            removals: ["Sem cebola"],
            additions: [],
          },
          {
            label: "2ª metade · Frango",
            removals: ["Sem milho"],
            additions: ["Catupiry"],
          },
          { label: "Pizza inteira", removals: ["Sem orégano"], additions: [] },
        ]}
      />,
    );
    for (const [label, removal] of [
      ["1ª metade · Calabresa", "Sem cebola"],
      ["2ª metade · Frango", "Sem milho"],
      ["Pizza inteira", "Sem orégano"],
    ]) {
      const section = screen.getByRole("heading", {
        name: label,
      }).parentElement!;
      expect(within(section).getByText(removal, { exact: false })).toBeTruthy();
      expect(within(section).getAllByText(/^Retiradas:?$/)).toHaveLength(1);
    }
  });
});
