import { describe, expect, it } from "vitest";
import {
  normalizeSearchText,
  rankNameMatch,
  nameSearchPhase,
  rankNameOrLiteralMatch,
  nameSearchGroups,
} from "./textSearch";
describe("busca tolerante de nomes", () => {
  it("ignora acentos, caixa e espaços sem modificar a origem", () => {
    expect(normalizeSearchText("  PÃO   FRANCÊS ")).toBe("pao frances");
    expect(rankNameMatch("João da Silva", "JOAO")).toBe(0);
    expect(rankNameMatch("Pão francês", "pao frances")).toBe(0);
  });
  it.each([
    ["João Silva", "joaoo"],
    ["João Silva", "juao"],
    ["Pão francês", "pao francez"],
    ["Pão francês", "pao frnaces"],
    ["Coxinha", "cocinha"],
    ["Fernanda Lima", "ferannda"],
  ])("sugere %s para %s", (name, query) => {
    expect(rankNameMatch(name, query)).not.toBeNull();
  });
  it("prioriza correspondência direta e mantém nomes diferentes como opções", () => {
    expect(rankNameMatch("Josee", "josee")).toBeLessThan(
      rankNameMatch("José", "josee")!,
    );
    expect(rankNameMatch("Maria Souza", "maria")).not.toBeNull();
    expect(rankNameMatch("Maria Lima", "maria")).not.toBeNull();
    expect(rankNameMatch("Coxinha", "leite")).toBeNull();
  });
  it("não aproxima números ou palavras curtas nem repete uma mesma palavra para dois termos", () => {
    expect(rankNameMatch("4001", "4002")).toBeNull();
    expect(rankNameMatch("69999990000", "69999990001")).toBeNull();
    expect(rankNameMatch("Coca-Cola 600 ml", "coca 660")).toBeNull();
    expect(rankNameMatch("Ana", "ann")).toBeNull();
    expect(rankNameMatch("Maria Souza", "maria maria")).toBeNull();
  });
});

describe("DEC493: confiança proporcional e grafias imperfeitas", () => {
  it.each(["waster", "WASTER", "waster "])(
    "DEC494 confirma o caso informado pelo operador: %s",
    (query) => {
      expect(nameSearchPhase(rankNameMatch("Aister", query)!)).toBe("similar");
    },
  );
  it.each(["ast", "wast", "str", "aer"])(
    "DEC494 sugere formações parciais %s na faixa fraca",
    (query) => {
      const rank = rankNameMatch("Aister", query);
      expect(rank).not.toBeNull();
      expect(nameSearchPhase(rank!)).toBe("other");
    },
  );
  it("DEC494 preserva a preferência por palavra inteira e não aproxima tokens numéricos", () => {
    expect(rankNameMatch("Aster", "ast")).toBeLessThan(
      rankNameMatch("Aister", "ast")!,
    );
    expect(rankNameMatch("X1234", "x124")).toBeNull();
    expect(rankNameMatch("Aister", "ws")).toBeNull();
  });
  it.each([
    ["Aister", "ater", "similar"],
    ["Aister", "water", "other"],
    ["Walter", "water", "similar"],
    ["Aiter", "water", "similar"],
    ["Áister Silva", "silva ater", "similar"],
    ["Tradicional", "tradicinal", "similar"],
    ["Misto Quente", "misot quente", "similar"],
  ] as const)("%s para %s pertence à faixa %s", (name, query, phase) => {
    const rank = rankNameMatch(name, query);
    expect(rank).not.toBeNull();
    expect(nameSearchPhase(rank!)).toBe(phase);
  });
  it("exatos precedem erros e o nome mais próximo precede a aproximação fraca", () => {
    const rows = ["Aister", "Aiter", "Walter", "Water"];
    expect(
      nameSearchGroups(rows, (name) => rankNameMatch(name, "water")),
    ).toEqual([
      { phase: "direct", rows: ["Water"] },
      { phase: "similar", rows: ["Walter", "Aiter"] },
      { phase: "other", rows: ["Aister"] },
    ]);
    expect(rankNameMatch("Aister", "ater")).toBeLessThan(100);
  });
  it.each([
    ["Ana", "ann"],
    ["Rita", "mala"],
    ["Coxinha", "water"],
    ["X123", "x124"],
    ["Coca-Cola 600 ml", "coca 660"],
  ])(
    "não transforma %s em %s por proximidade fraca ou numérica",
    (name, query) => {
      expect(rankNameMatch(name, query)).toBeNull();
    },
  );
  it("descrições permanecem literais e o campo de nome recebe tolerância", () => {
    expect(rankNameOrLiteralMatch("Coxinha", "frango", "Frango desfiado")).toBe(
      1,
    );
    expect(
      rankNameOrLiteralMatch("Coxinha", "franog", "Frango desfiado"),
    ).toBeNull();
    expect(
      rankNameOrLiteralMatch("Misto Quente", "misot", "Pão e queijo"),
    ).not.toBeNull();
    expect(
      rankNameOrLiteralMatch("Coca-Cola 600 ml", "660", "Coca-Cola 600 ml"),
    ).toBeNull();
  });
});
