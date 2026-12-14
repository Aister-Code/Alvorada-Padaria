import { describe, expect, it } from "vitest";
import { serviceStageFor } from "./serviceJourney";
import { isConferenceRecipient } from "./fulfillmentContracts";
const facts = {
  catalog: true,
  cancelled: false,
  accepted: true,
  ready: false,
  released: false,
  delivery: true,
  table: false,
  physicalComplete: false,
  finalized: false,
};
it("DEC362 direciona a pendência somente ao conferidor designado e à gerência", () => {
  const assigned = {
    designated: { operatorId: "one", name: "Maria", role: "separacao" },
  } as never;
  const person = (id: string, role = "separacao") =>
    ({ _id: id, role }) as never;
  expect(isConferenceRecipient(assigned, person("one"))).toBe(true);
  expect(isConferenceRecipient(assigned, person("two"))).toBe(false);
  expect(isConferenceRecipient(assigned, person("manager", "gerente"))).toBe(
    true,
  );
  expect(isConferenceRecipient({} as never, person("two"))).toBe(false);
});
describe("DEC-CATALOGO-362 — etapas factuais por canal", () => {
  it("DEC468 distingue rascunho vazio de pedido aberto sem alterar etapas concluídas", () => {
    const draft = { ...facts, catalog: false, accepted: false, draft: true };
    expect(serviceStageFor(draft)).toBe("draft");
    expect(serviceStageFor({ ...draft, draft: false })).toBe("open");
    expect(serviceStageFor({ ...draft, cancelled: true })).toBe("cancelled");
    expect(serviceStageFor({ ...draft, accepted: true })).toBe("preparing");
    expect(serviceStageFor({ ...draft, catalog: true })).toBe("received");
  });
  it("separa pronto para conferir de liberado para entrega", () => {
    expect(serviceStageFor({ ...facts, ready: true })).toBe("ready");
    expect(serviceStageFor({ ...facts, ready: true, released: true })).toBe(
      "delivery",
    );
  });
  it("recebido não se torna aceito por consultar a fila", () =>
    expect(serviceStageFor({ ...facts, accepted: false })).toBe("received"));
  it("aceito segue em preparo sem fila vazia intermediária", () =>
    expect(serviceStageFor(facts)).toBe("preparing"));
  it("balcão distingue entrega física de conclusão financeira", () => {
    const counter = {
      ...facts,
      catalog: false,
      delivery: false,
      ready: true,
      released: true,
      physicalComplete: true,
    };
    expect(serviceStageFor(counter)).toBe("delivered");
    expect(serviceStageFor({ ...counter, finalized: true })).toBe("completed");
  });
  it("mesa servida continua em atendimento até encerramento", () => {
    const table = {
      ...facts,
      catalog: false,
      delivery: false,
      table: true,
      ready: true,
      released: true,
      physicalComplete: true,
    };
    expect(serviceStageFor(table)).toBe("served");
    expect(serviceStageFor({ ...table, finalized: true })).toBe("completed");
    expect(
      serviceStageFor({ ...table, ready: false, physicalComplete: false }),
    ).toBe("preparing");
  });
  it("entrega física permanece em Entrega enquanto houver pendências", () => {
    expect(
      serviceStageFor({
        ...facts,
        ready: true,
        released: true,
        physicalComplete: true,
      }),
    ).toBe("delivery");
    expect(
      serviceStageFor({
        ...facts,
        ready: true,
        released: true,
        physicalComplete: true,
        finalized: true,
      }),
    ).toBe("completed");
  });
  it("um pagamento sem entrega física não conclui o pedido", () =>
    expect(serviceStageFor({ ...facts, ready: true, finalized: true })).toBe(
      "ready",
    ));
  it("cancelamento permanece independente das filas concluídas", () =>
    expect(
      serviceStageFor({
        ...facts,
        cancelled: true,
        finalized: true,
        physicalComplete: true,
      }),
    ).toBe("cancelled"));
});
