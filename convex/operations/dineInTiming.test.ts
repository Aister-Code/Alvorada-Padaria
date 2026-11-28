import { describe, it, expect } from "vitest";
import { emptyServiceLimits, type ServiceSummary } from "./dineInContracts";
import {
  serviceColor,
  serviceDueAt,
  serviceTimeText,
  validServiceLimits,
  formatServiceDuration,
  serviceTimerPresentation,
  priorityServiceTimer,
} from "./dineInTiming";
const summary = (dueAt: number | null, newRequests = 0): ServiceSummary => ({
  pending: 1,
  ready: 0,
  served: 0,
  newRequests,
  warningMinutes: 2,
  serverNow: 1000,
  timers: [
    { key: "a", stage: "preparing", quantity: 1, startedAt: 1000, dueAt },
  ],
});
describe("DEC525 prazos reais", () => {
  it("não inventa um prazo e separa desconhecido de dentro do tempo", () => {
    expect(serviceDueAt("preparing", 1000, emptyServiceLimits)).toBeNull();
    expect(serviceColor(summary(null), 60000)).toBe("neutral");
    expect(serviceTimeText(summary(null).timers[0], 61000)).toContain(
      "Prazo não configurado",
    );
  });
  it("passa de verde a atenção e atraso sem reiniciar ao consultar", () => {
    const s = summary(301000);
    expect(serviceColor(s, 1000)).toBe("green");
    expect(serviceColor(s, 241000)).toBe("amber");
    expect(serviceColor(s, 361000)).toBe("red");
    expect(serviceTimeText(s.timers[0], 361000)).toBe("1 min de atraso");
    expect(s.timers[0].startedAt).toBe(1000);
  });
  it("novas solicitações sinalizam atenção e entregues deixam de atrasar", () => {
    expect(serviceColor(summary(null, 1), 900000)).toBe("amber");
    const s = summary(2000);
    s.timers[0].stage = "served";
    expect(serviceColor(s, 900000)).toBe("green");
  });
  it("aceita categoria e recusa minutos fictícios ou inválidos", () => {
    expect(
      serviceDueAt(
        "preparing",
        1000,
        { ...emptyServiceLimits, preparationMinutes: 10 },
        5,
      ),
    ).toBe(301000);
    expect(
      validServiceLimits({ ...emptyServiceLimits, deliveryMinutes: 0 }),
    ).toBe(false);
    expect(validServiceLimits(emptyServiceLimits)).toBe(true);
    expect(
      serviceTimeText({ stage: "ready", startedAt: 0, dueAt: null }, 10000),
    ).toBe("Horário não registrado");
  });
});

describe("DEC526 comunicação temporal", () => {
  it("não comunica idade de pedido antigo como atraso sem prazo", () => {
    const timer = { stage: "requested" as const, startedAt: 1000, dueAt: null };
    expect(serviceTimerPresentation(timer, 1000 + 8485 * 60000)).toEqual({
      kind: "unconfigured",
      value: "Sem previsão",
      text: "Prazo não configurado",
    });
    expect(formatServiceDuration(8485)).toBe("5 d 21 h");
    expect(formatServiceDuration(75)).toBe("1 h 15 min");
  });
  it("prioriza o maior atraso antes de nova solicitação e prazo futuro", () => {
    const data = summary(121000, 1);
    data.timers.push({
      key: "older",
      stage: "ready",
      startedAt: 1000,
      dueAt: 61000,
      quantity: 1,
    });
    data.timers.push({
      key: "request",
      stage: "requested",
      startedAt: 1000,
      dueAt: 900000,
      quantity: 1,
    });
    expect(priorityServiceTimer(data, 181000)?.key).toBe("older");
    expect(serviceTimeText(data.timers[1], 181000)).toBe("2 min de atraso");
    expect(data.timers[0].dueAt).toBe(121000);
  });
  it("apresenta prazo restante em unidades legíveis e conserva entrega registrada", () => {
    expect(
      serviceTimeText(
        { stage: "preparing", startedAt: 1000, dueAt: 4501000 },
        1000,
      ),
    ).toBe("Restam 1 h 15 min");
    expect(
      serviceTimeText(
        { stage: "served", startedAt: 1000, dueAt: 2000 },
        999999999,
      ),
    ).toBe("Entrega registrada");
  });
});
