import { describe, expect, it } from "vitest";
import {
  estimateFromFacts,
  cartEstimate,
  validateEstimatePeriods,
  type EstimatePeriod,
} from "./deliveryEstimatesModel";

const night: EstimatePeriod = {
  id: "night",
  startMinute: 1020,
  endMinute: 120,
  preparationMinutes: 20,
  conferenceMinutes: 5,
  travelMinMinutes: 5,
  travelMaxMinutes: 20,
};
const at = (time: string) => Date.parse(`2026-11-06T${time}:00-04:00`);
describe("DEC-CATALOGO-556: janela de entrega", () => {
  it("atualiza a estimativa com fatos reais e só acrescenta etapas restantes", () => {
    const facts = {
      receivedAt: at("19:40"),
      startedAt: null,
      readyAt: null,
      releasedAt: null,
      departedAt: null,
      finished: false,
    };
    expect(estimateFromFacts([night], facts)).toMatchObject({
      earliestAt: at("20:10"),
      latestAt: at("20:25"),
    });
    expect(
      estimateFromFacts([night], { ...facts, readyAt: at("19:50") }),
    ).toMatchObject({ earliestAt: at("20:00"), latestAt: at("20:15") });
    expect(
      estimateFromFacts([night], {
        ...facts,
        readyAt: at("19:50"),
        conferenceStartedAt: at("20:00"),
      }),
    ).toMatchObject({ earliestAt: at("20:10"), latestAt: at("20:25") });
    expect(
      estimateFromFacts([night], {
        ...facts,
        readyAt: at("19:50"),
        releasedAt: at("19:56"),
      }),
    ).toMatchObject({ earliestAt: at("20:01"), latestAt: at("20:16") });
    expect(
      estimateFromFacts([night], { ...facts, departedAt: at("20:15") }),
    ).toMatchObject({ earliestAt: at("20:20"), latestAt: at("20:35") });
    expect(estimateFromFacts([night], { ...facts, finished: true })).toBeNull();
    expect(estimateFromFacts([], facts)).toBeNull();
  });
  it("aceita turno que cruza meia-noite e rejeita horários sobrepostos", () => {
    const day = {
      ...night,
      id: "day" as const,
      startMinute: 480,
      endMinute: 1020,
    };
    expect(() => validateEstimatePeriods([night, day])).not.toThrow();
    expect(() =>
      validateEstimatePeriods([night, { ...day, startMinute: 100 }]),
    ).toThrow("delivery_estimate_overlap");
    expect(() =>
      validateEstimatePeriods([{ ...night, travelMaxMinutes: 4 }]),
    ).toThrow("delivery_estimate_invalid");
    expect(
      estimateFromFacts([night, day], {
        receivedAt: at("01:30"),
        startedAt: null,
        readyAt: null,
        releasedAt: null,
        departedAt: null,
        finished: false,
      })?.period,
    ).toBe("night");
  });
});

describe("DEC-CATALOGO-710 — prazos por etapa", () => {
  it("soma o aceite antes da confirmação e deixa de contá-lo após o aceite", () => {
    const period = { ...night, confirmationMinutes: 4 };
    const facts = {
      receivedAt: at("19:40"), startedAt: null, readyAt: null,
      releasedAt: null, departedAt: null, finished: false,
    };
    expect(estimateFromFacts([period], facts, 10)).toMatchObject({
      earliestAt: at("20:04"), latestAt: at("20:19"),
    });
    expect(estimateFromFacts([period], { ...facts, confirmedAt: at("19:42") }, 10)).toMatchObject({
      earliestAt: at("20:02"), latestAt: at("20:17"),
    });
    expect(estimateFromFacts([period], { ...facts, departedAt: at("19:50") }, 10)).toMatchObject({
      earliestAt: at("19:55"), latestAt: at("20:10"),
    });
  });
  it("adiciona o mesmo acréscimo aos dois extremos da faixa e limita a fila a 120 minutos", () => {
    expect(cartEstimate({ ...night, confirmationMinutes: 4 }, 10, 3, 2))
      .toEqual({ minMinutes: 30, maxMinutes: 45, extraMinutes: 6 });
    expect(cartEstimate(night, 10, 100, 2).extraMinutes).toBe(120);
  });
});
