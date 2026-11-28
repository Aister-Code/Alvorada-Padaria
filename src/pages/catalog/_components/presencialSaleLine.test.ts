import { expect, it } from "vitest";
import type { Id } from "@/convex/_generated/dataModel";
import {
  presencialSaleLine,
  type PresencialSaleItem,
} from "./presencialSaleLine";

const current: PresencialSaleItem = {
  id: "current" as Id<"itensPedido">,
  nome: "Misto Quente",
  quantidade: 1,
  preco: 9,
  subtotal: 9,
  status: "aguardando",
  observacao: "Ovo no lugar do presunto",
  adicionais: undefined,
  snapshot: undefined,
  configuration: undefined,
};
it("DEC486 conserva valor registrado, quantidade, identidade e observação", () => {
  const source = Object.freeze({
    ...current,
    preco: 8.5,
    subtotal: 17,
    quantidade: 2,
  });
  expect(presencialSaleLine(source)).toMatchObject({
    key: "current",
    name: "Misto Quente",
    quantity: 2,
    unitCents: 850,
    totalCents: 1700,
    note: source.observacao,
    readOnly: false,
  });
  expect(source.subtotal).toBe(17);
});
it("mantém a versão cancelada consultável sem permitir edição", () => {
  const previous = {
    ...current,
    id: "previous" as Id<"itensPedido">,
    status: "cancelado" as const,
  };
  expect(presencialSaleLine(previous)).toMatchObject({
    key: "previous",
    totalCents: 900,
    readOnly: true,
    note: current.observacao,
  });
  expect(presencialSaleLine(current, { readOnly: true }).readOnly).toBe(true);
});
it("não une itens do mesmo produto com identidades e personalizações distintas", () => {
  const other = {
    ...current,
    id: "other" as Id<"itensPedido">,
    observacao: "Sem orégano",
    quantidade: 2,
    subtotal: 18,
  };
  const lines = [current, other].map((item) => presencialSaleLine(item));
  expect(lines.map((line) => [line.key, line.quantity, line.note])).toEqual([
    ["current", 1, current.observacao],
    ["other", 2, "Sem orégano"],
  ]);
});
