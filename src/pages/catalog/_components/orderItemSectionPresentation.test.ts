import { describe, expect, it } from "vitest";
import {
  orderItemSectionHeading,
  orderItemSectionLines,
  orderItemSectionParts,
  orderItemNotePresentation,
} from "./orderItemSectionPresentation";

it("DEC487 metadados de rótulo preservam a nota editável e a deduplicação literal anterior", () => {
  const section = Object.freeze({
    label: "1ª metade · Tradicional",
    removals: Object.freeze(["Sem cebola"]),
    additions: Object.freeze(["02 Queijo"]),
  });
  const before = JSON.stringify(section);
  const original = [
    "Nota livre: Retiradas: conferir",
    ...orderItemSectionLines(section),
  ];
  const result = orderItemNotePresentation([
    original[0],
    original[0],
    null,
    undefined,
    "",
    ...orderItemSectionParts(section),
  ]);
  expect(result.note).toBe(original.join(" · "));
  expect(result.noteParts[0]).toEqual({ text: original[0] });
  expect(result.noteParts.slice(1)).toEqual([
    { context: section.label, label: "Retiradas:", text: "Sem cebola" },
    { context: section.label, label: "Adicionais:", text: "02 Queijo" },
  ]);
  expect(JSON.stringify(section)).toBe(before);
});

describe("DEC486 títulos únicos e contexto preservado", () => {
  it.each(["Retiradas", " retiradas: ", "RETIRADAS"])(
    "não repete %s",
    (label) => {
      const section = {
        label,
        removals: ["Sem presunto", "Sem orégano"],
        additions: [],
      };
      expect(orderItemSectionHeading(section)).toBeNull();
      expect(orderItemSectionLines(section)).toEqual([
        "Retiradas: Sem presunto, Sem orégano",
      ]);
    },
  );
  it.each(["Adicionais", " adicionais: ", "ADICIONAIS"])(
    "não repete %s",
    (label) => {
      const section = {
        label,
        removals: [],
        additions: ["02 Bacon", "Catupiry"],
      };
      expect(orderItemSectionHeading(section)).toBeNull();
      expect(orderItemSectionLines(section)).toEqual([
        "Adicionais: 02 Bacon, Catupiry",
      ]);
    },
  );
  it("mantém escolhas iguais em metades diferentes e na pizza inteira", () => {
    const sections = [
      "1ª metade · Tradicional",
      "2ª metade · Moda Alvorada",
      "Pizza inteira",
    ].map((label) => ({
      label,
      removals: ["Sem cebola"],
      additions: ["Catupiry"],
    }));
    expect(sections.flatMap(orderItemSectionLines)).toEqual(
      sections.flatMap((section) => [
        `${section.label} · Retiradas: Sem cebola`,
        `${section.label} · Adicionais: Catupiry`,
      ]),
    );
    expect(sections.map(orderItemSectionHeading)).toEqual(
      sections.map((x) => x.label),
    );
  });
  it("não modifica grupos, quantidades ou notas de origem", () => {
    const section = Object.freeze({
      label: "Molhos",
      removals: Object.freeze([]),
      additions: Object.freeze(["02 Maionese"]),
    });
    expect(orderItemSectionLines(section)).toEqual([
      "Molhos · Adicionais: 02 Maionese",
    ]);
    expect(section.additions).toEqual(["02 Maionese"]);
  });
  it("não cria conteúdo em seção sem escolhas", () => {
    expect(
      orderItemSectionLines({
        label: "Retiradas",
        removals: [],
        additions: [],
      }),
    ).toEqual([]);
  });
});
