import { expect, it } from "vitest";
import type { CentralNotification } from "@/convex/administration/contracts";
import {
  authorizationQueue,
  routineInformation,
  summarizeAttention,
  groupCorrectionPresentation,
} from "./administrativeAttention";
const correction: CentralNotification = {
  key: "correction:1:a",
  fingerprint: "1",
  title: "Correção",
  source: "correction",
  kind: "task",
  sender: "Ana",
  area: "pedidos",
  date: "2026-10-21T12:00:00Z",
  acknowledged: false,
  order: { kind: "presencial", pedidoId: "p1" as never },
  correctionReason: "Teste",
  status: "correction_working",
};
it("DEC422 resume copy igual no mesmo pedido sem modificar os fatos ou fundir autorizações distintas", () => {
  const second = {
    ...correction,
    key: "correction:1:b",
    correctionReason: " Teste  ",
  };
  const different = {
    ...correction,
    key: "correction:1:c",
    correctionReason: "Item faltando",
  };
  const waiting = {
    ...correction,
    key: "correction:1:d",
    requiresAuthorization: true,
    status: "correction_waiting",
  };
  const other = {
    ...correction,
    key: "correction:2",
    order: { kind: "catalog" as const, requestId: "p1" as never },
  };
  const input = [correction, second, different, waiting, other],
    copy = structuredClone(input);
  expect(summarizeAttention(input)).toEqual([
    correction,
    different,
    waiting,
    other,
  ]);
  expect(input).toEqual(copy);
});
it("não elimina assuntos apenas por terem motivo igual sem vínculo factual", () => {
  expect(
    summarizeAttention([
      { ...correction, order: undefined },
      { ...correction, key: "other", order: undefined },
    ]),
  ).toHaveLength(2);
});
it("DEC424 motivos iguais em setores diferentes permanecem identificáveis, sem duplicar o mesmo setor", () => {
  const kitchen = { ...correction, responsibleSectorLabel: "Cozinha" };
  const packing = {
    ...correction,
    key: "correction:1:b",
    responsibleSectorLabel: "Separação/embalo",
  };
  expect(
    summarizeAttention([
      kitchen,
      packing,
      { ...packing, key: "correction:1:c" },
    ]),
  ).toEqual([kitchen, packing]);
});
it("solicitações factuais ficam na fila por data, informação rotineira fica no histórico", () => {
  const first = { ...correction, key: "request1", requiresAuthorization: true };
  const later = { ...first, key: "request2", date: "2026-10-21T14:00:00Z" };
  expect(authorizationQueue([later, correction, first])).toEqual([
    first,
    later,
  ]);
  expect(routineInformation({ ...correction, kind: "notice" })).toBe(true);
  expect(
    routineInformation({
      ...correction,
      kind: "result",
      conferenceDifference: true,
    }),
  ).toBe(false);
});

it("DEC435 agrupa motivo e ação iguais entre setores e conserva cada registro original", () => {
  const first = {
    ...correction,
    responsibleSectorLabel: "Cozinha",
    responsibleName: "Ana",
  };
  const second = {
    ...correction,
    key: "correction:1:packing",
    correctionReason: "  TESTE  ",
    responsibleSectorLabel: "Separação/embalo",
    responsibleName: "Rafael",
  };
  const input = [first, second],
    before = structuredClone(input);
  const rows = groupCorrectionPresentation(input);
  expect(rows).toHaveLength(1);
  expect(rows[0].entry).toBe(first);
  expect(rows[0].members).toEqual(input);
  expect(input).toEqual(before);
});
it("DEC435 não agrupa autorizações, estados, origens, motivos ou pedidos diferentes", () => {
  const waiting = {
    ...correction,
    key: "waiting",
    status: "correction_waiting",
    requiresAuthorization: true,
  };
  const waitingWithoutDecision = {
    ...waiting,
    key: "waiting-no-decision",
    requiresAuthorization: false,
  };
  const otherOrder = {
    ...correction,
    key: "other-order",
    order: { kind: "presencial" as const, pedidoId: "p2" as never },
  };
  const otherOrigin = {
    ...correction,
    key: "other-origin",
    order: { kind: "catalog" as const, requestId: "p1" as never },
  };
  const anotherReason = {
    ...correction,
    key: "another-reason",
    correctionReason: "Item faltando",
  };
  const unlinked = { ...correction, key: "unlinked", order: undefined };
  const input = [
    correction,
    waiting,
    waitingWithoutDecision,
    otherOrder,
    otherOrigin,
    anotherReason,
    unlinked,
    { ...unlinked, key: "unlinked2" },
  ];
  expect(groupCorrectionPresentation(input)).toHaveLength(input.length);
});
it("DEC435 não apresenta o espelho automático como outra tarefa e preserva ocorrências repetidas para acompanhamento", () => {
  const mirror = {
    ...correction,
    key: "fulfillment:1",
    source: "fulfillment" as const,
    status: "correction_pending",
  };
  const input = [
    correction,
    { ...correction, key: "correction:1:copy" },
    mirror,
  ];
  const before = structuredClone(input);
  const rows = groupCorrectionPresentation(input);
  expect(rows).toHaveLength(1);
  expect(rows[0].members).toHaveLength(2);
  expect(input).toEqual(before);
});
