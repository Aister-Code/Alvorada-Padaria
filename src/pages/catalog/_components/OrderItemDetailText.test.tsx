// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { OrderItemDetailText } from "./OrderItemDetailText";
import { orderItemNotePresentation } from "./orderItemSectionPresentation";

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});

it.each([false, true])(
  "DEC496 mantém dados, rótulos e contexto ao separar gerais e metades; noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const presentation = orderItemNotePresentation([
      "Nota livre: Retiradas: conferir embalagem",
      {
        context: "1ª metade · Tradicional",
        label: "Retiradas:",
        text: "Sem cebola",
      },
      {
        context: "2ª metade · Frango",
        label: "Retiradas:",
        text: "Sem cebola",
      },
      { label: "Adicionais:", text: "02 un. Queijo" },
      { label: "Borda:", text: "Borda cadastrada" },
      { label: "Tamanho:", text: "Grande" },
      { label: "Observação:", text: "Separar as embalagens" },
    ]);
    const original = JSON.stringify(presentation);
    const { container } = render(
      <p>
        <OrderItemDetailText
          text={presentation.note}
          parts={presentation.noteParts}
        />
      </p>,
    );
    expect(container.textContent).toBe(
      [
        "Nota livre: Retiradas: conferir embalagem\nAdicionais: 02 un. Queijo\nBorda: Borda cadastrada\nTamanho: Grande\nObservação: Separar as embalagens",
        "1ª metade · Tradicional\nRetiradas: Sem cebola",
        "2ª metade · Frango\nRetiradas: Sem cebola",
      ].join("\n"),
    );
    expect(JSON.stringify(presentation)).toBe(original);
    expect(
      [...container.querySelectorAll("strong")].map((node) => node.textContent),
    ).toEqual([
      "Adicionais:",
      "Borda:",
      "Tamanho:",
      "Observação:",
      "Retiradas:",
      "Retiradas:",
    ]);
    expect(screen.getAllByText("Retiradas:", { exact: true })).toHaveLength(2);
    expect(container.querySelectorAll("p")).toHaveLength(1);
    expect(container.textContent?.match(/Sem cebola/g)).toHaveLength(2);
    for (const row of container.querySelectorAll(
      "[data-order-item-detail-row]",
    )) {
      expect(row.classList.contains("block")).toBe(true);
      expect(row.firstElementChild?.tagName).toBe("STRONG");
      expect(
        row.textContent?.startsWith(row.firstElementChild?.textContent ?? ""),
      ).toBe(true);
    }
    expect(container.querySelector("strong")?.textContent).not.toContain(
      "Nota livre",
    );
  },
);

it("nota atualizada invalida metadados antigos sem reintroduzir escolhas ou texto anterior", () => {
  const stale = orderItemNotePresentation([
    { label: "Retiradas:", text: "Sem cebola" },
  ]);
  const { container } = render(
    <p>
      <OrderItemDetailText
        text="Nova observação livre"
        parts={stale.noteParts}
      />
    </p>,
  );
  expect(container.textContent).toBe("Nova observação livre");
  expect(container.querySelector("strong")).toBeNull();
  expect(screen.queryByText(/Sem cebola/)).toBeNull();
});

it.each([
  ["1ª metade · Tradicional", "2ª metade · Frango"],
  ["Metade 1 · Tradicional", "Metade 2 · Frango"],
])(
  "DEC496 começa cada contexto na própria linha e mantém suas escolhas: %s / %s",
  (first, second) => {
    const presentation = orderItemNotePresentation([
      { context: second, label: "Retiradas:", text: "Sem cebola" },
      "Observação geral",
      { context: first, label: "Retiradas:", text: "Sem cebola" },
      { context: first, label: "Adicionais:", text: "02 un. Queijo" },
      { context: "Pizza inteira", label: "Adicionais:", text: "01 un. Molho" },
    ]);
    const original = presentation.note;
    Object.freeze(presentation.noteParts);
    const { container } = render(
      <p>
        <OrderItemDetailText
          text={presentation.note}
          parts={presentation.noteParts}
        />
      </p>,
    );
    const blocks = [
      ...container.querySelectorAll<HTMLElement>(
        "[data-order-item-detail-block]",
      ),
    ];
    expect(blocks.map((node) => node.textContent)).toEqual([
      "Observação geral\nPizza inteira\nAdicionais: 01 un. Molho",
      `${first}\nRetiradas: Sem cebola\nAdicionais: 02 un. Queijo`,
      `${second}\nRetiradas: Sem cebola`,
    ]);
    expect(blocks.every((node) => node.classList.contains("block"))).toBe(true);
    expect(blocks[1].querySelectorAll("[data-order-item-half]")).toHaveLength(
      1,
    );
    expect(blocks[2].querySelectorAll("[data-order-item-half]")).toHaveLength(
      1,
    );
    for (const label of container.querySelectorAll("[data-order-item-half]"))
      expect(label.classList.contains("whitespace-nowrap")).toBe(true);
    expect(presentation.note).toBe(original);
    expect(container.textContent?.match(/Sem cebola/g)).toHaveLength(2);
  },
);

it("DEC497 sem metades mantém os rótulos no início da linha e não interpreta a observação livre", () => {
  const presentation = orderItemNotePresentation([
    "Observação que menciona 1ª metade livremente",
    { label: "Adicionais:", text: "02 un. Queijo" },
    { context: "Molhos", label: "Retiradas:", text: "Sem pimenta" },
  ]);
  const { container } = render(
    <p>
      <OrderItemDetailText
        text={presentation.note}
        parts={presentation.noteParts}
      />
    </p>,
  );
  expect(container.textContent).toBe(
    "Observação que menciona 1ª metade livremente\nAdicionais: 02 un. Queijo\nMolhos\nRetiradas: Sem pimenta",
  );
  expect(container.querySelector("[data-order-item-detail-block]")).toBeNull();
  expect(container.querySelector("[data-order-item-half]")).toBeNull();
});

it("notas antigas e conteúdo semelhante a HTML permanecem texto literal sem interpretação", () => {
  const note = 'Retiradas: confirmar <img src="x" onerror="alert(1)">';
  const { container } = render(
    <p>
      <OrderItemDetailText text={note} />
    </p>,
  );
  expect(container.textContent).toBe(note);
  expect(container.querySelector("img,strong")).toBeNull();
});
