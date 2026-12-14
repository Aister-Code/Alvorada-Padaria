// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OrderConferenceChecklist } from "./OrderConferenceChecklist";
afterEach(cleanup);

it("DEC539 e DEC629 mostram a personalização da ficha antes da composição original", () => {
  const change = vi.fn();
  render(
    <OrderConferenceChecklist
      items={[
        {
          key: "burguer",
          name: "Alvorada Burguer",
          quantity: 1,
          details: ["Tamanho", "Texto antigo"],
          recipe: {
            size: null,
            sizeLabel: "Tamanho",
            border: null,
            note: "Separar as embalagens",
            compositions: [
              { label: null, description: "Pão, alface e cheddar" },
            ],
            sections: [
              {
                label: "Retiradas",
                description: null,
                additions: [],
                removals: ["Sem alface", "Sem cheddar"],
              },
              {
                label: "Adicionais",
                description: null,
                additions: ["02 un. Bacon"],
                removals: [],
              },
              {
                label: "Ponto da carne",
                description: null,
                additions: ["Bem passado"],
                removals: [],
              },
            ],
          },
        },
      ]}
      checked={[]}
      onChange={change}
      affectedKeys={["burguer"]}
    />,
  );

  const checkbox = screen.getByRole("checkbox", {
    name: "Conferir Alvorada Burguer",
  });
  const removals = screen.getByText("Retiradas:");
  expect(removals.tagName).toBe("STRONG");
  expect(removals.parentElement?.textContent).toBe(
    "Retiradas: Sem alface, Sem cheddar",
  );
  expect(checkbox.textContent).toContain("Adicionais: 02 un. Bacon");
  expect(checkbox.textContent).toContain("Ponto da carne");
  expect(checkbox.textContent).toContain("Bem passado");
  expect(checkbox.textContent).toContain("Observação: Separar as embalagens");
  expect(checkbox.textContent).not.toMatch(
    /Tamanho|Texto antigo|Pão, alface e cheddar/,
  );

  const composition = screen.getByText("Composição original");
  expect(composition.closest("details")?.open).toBe(false);
  fireEvent.click(composition);
  expect(composition.closest("details")?.open).toBe(true);
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(removals);
  expect(change).toHaveBeenCalledWith(["burguer"]);
});

it("DEC539 personalizações participam do alvo de conferência sem misturar itens", () => {
  const change = vi.fn();
  const items = [
    {
      key: "pizza",
      name: "Pizza G",
      quantity: 2,
      details: [
        "1ª metade · Tradicional",
        "Retiradas: Sem cebola",
        "Adicionais: Queijo",
        "Observação: Bem assada",
      ],
    },
    { key: "bebida", name: "Bebida", quantity: 1, details: [] },
  ];
  const original = JSON.stringify(items);
  render(
    <OrderConferenceChecklist
      items={items}
      checked={["bebida"]}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByText("Sem cebola"));
  expect(change).toHaveBeenCalledWith(["bebida", "pizza"]);
  expect(JSON.stringify(items)).toBe(original);
  expect(screen.getAllByRole("checkbox")).toHaveLength(2);
});
it("DEC538 a linha do item permite conferir e desfazer sem perder personalizações", () => {
  const change = vi.fn();
  const items = [
    {
      key: "pizza",
      name: "Pizza G",
      quantity: 2,
      details: ["Retiradas: Sem cebola"],
    },
  ];
  const view = render(
    <OrderConferenceChecklist items={items} checked={[]} onChange={change} />,
  );
  fireEvent.click(screen.getByText("02 un."));
  expect(change).toHaveBeenLastCalledWith(["pizza"]);
  view.rerender(
    <OrderConferenceChecklist
      items={items}
      checked={["pizza"]}
      onChange={change}
    />,
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "Conferir Pizza G" }));
  expect(change).toHaveBeenLastCalledWith([]);
  expect(screen.getByText("Sem cebola")).toBeTruthy();
});
it.each([false, true])(
  "DEC532 checklist quadrado preserva quantidade, metades e personalização, noite=%s",
  (night) => {
    const change = vi.fn();
    const items = [
      {
        key: "pizza",
        name: "Pizza G",
        quantity: 2,
        details: [
          "1ª metade · Tradicional",
          "Retiradas: Sem cebola",
          "2ª metade · Moda Alvorada",
          "Adicionais: Queijo",
          "Observação: Bem assada",
        ],
      },
    ];
    const view = render(
      <div className={night ? "dark" : undefined}>
        <OrderConferenceChecklist
          items={items}
          checked={[]}
          onChange={change}
          affectedKeys={["pizza"]}
        />
      </div>,
    );
    const square = screen.getByRole("checkbox", { name: "Conferir Pizza G" });
    expect(square.getAttribute("aria-checked")).toBe("false");
    expect(square.textContent).toContain("02 un.");
    expect(screen.getByText("Retiradas:").tagName).toBe("STRONG");
    expect(
      view.container.querySelectorAll("[data-order-item-half]"),
    ).toHaveLength(2);
    fireEvent.click(square);
    expect(change).toHaveBeenCalledWith(["pizza"]);
    view.rerender(
      <OrderConferenceChecklist
        items={items}
        checked={["pizza"]}
        onChange={change}
        disabled
      />,
    );
    fireEvent.click(screen.getByRole("checkbox"));
    expect(change).toHaveBeenCalledTimes(1);
  },
);
