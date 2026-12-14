import { it, expect } from "vitest";
import qrcode from "qrcode-generator";
import {
  dineInKey,
  dineInError,
  preparationTimingPresentation,
  serviceLabels,
  serviceSummaryPresentation,
} from "./dineInPresentation";
it("usa QR local com codificação UTF-8 e mantém as ações legíveis", () => {
  const key = dineInKey();
  expect(key).toMatch(/^[a-f0-9]{64}$/);
  const qr = qrcode(0, "M");
  qr.addData(`https://padaria.local:5173/catalogo?local=${key}`);
  qr.make();
  expect(qr.getModuleCount()).toBeGreaterThan(20);
  expect(qr.createSvgTag({ scalable: true })).toContain("viewBox");
  expect(serviceLabels.ready).toBe("Pronto para servir");
  expect(dineInError({ data: "dine_in_closed" })).toContain("encerrado");
});

it("DEC625 conta o tempo desde pronto sem reaproveitar o prazo do preparo", () => {
  const data = {
    pending: 1, ready: 1, served: 0, newRequests: 0, warningMinutes: 3, serverNow: 600_000,
    timers: [
      { key: "preparo", stage: "preparing" as const, quantity: 1, startedAt: 60_000, dueAt: 120_000 },
      { key: "pronto", stage: "ready" as const, quantity: 1, startedAt: 600_000, dueAt: 660_000 },
    ],
  };
  expect(preparationTimingPresentation(data, 960_000, "ready")).toEqual({ tone: "neutral", elapsed: "6 min", status: "pronto" });
  expect(preparationTimingPresentation({ ...data, timers: [data.timers[0]] }, 960_000, "ready")).toBeNull();
});

it("DEC620 mostra tempo e semáforo de preparo com os prazos configurados", () => {
  const minute = 60_000;
  const start = 10 * minute;
  const data = {
    pending: 2,
    ready: 0,
    served: 0,
    newRequests: 1,
    warningMinutes: 3,
    serverNow: start,
    timers: [
      { key: "preparo", stage: "preparing" as const, quantity: 1, startedAt: start, dueAt: start + 15 * minute },
      { key: "outra etapa", stage: "requested" as const, quantity: 1, startedAt: start, dueAt: start + minute },
    ],
  };
  expect(preparationTimingPresentation(data, start + 8 * minute)).toEqual({
    tone: "green", elapsed: "8 min", status: "No prazo",
  });
  expect(preparationTimingPresentation(data, start + 12 * minute)).toEqual({
    tone: "amber", elapsed: "12 min", status: "Prazo próximo",
  });
  expect(preparationTimingPresentation(data, start + 18 * minute)).toEqual({
    tone: "red", elapsed: "18 min", status: "3 min de atraso",
  });
  expect(preparationTimingPresentation({
    ...data, timers: [{ ...data.timers[0], dueAt: null }],
  }, start + 18 * minute)).toEqual({
    tone: "neutral", elapsed: "18 min", status: "Prazo não configurado",
  });
  expect(preparationTimingPresentation({ ...data, timers: [data.timers[1]] }, start)).toBeNull();
});
it("DEC526 diferencia solicitação sem previsão de atraso confirmado e quitação não interfere", () => {
  const data = {
    pending: 2,
    ready: 0,
    served: 0,
    newRequests: 1,
    warningMinutes: 2,
    serverNow: 1000,
    timers: [
      {
        key: "a",
        stage: "requested" as const,
        quantity: 2,
        startedAt: 1000,
        dueAt: null,
      },
    ],
  };
  expect(serviceSummaryPresentation(data, 99999999)).toMatchObject({
    tone: "amber",
    title: "Nova solicitação",
    value: "A confirmar",
  });
  expect(
    serviceSummaryPresentation({ ...data, newRequests: 0 }, 99999999),
  ).toMatchObject({ tone: "neutral", value: "Sem previsão" });
  const served = {
    ...data,
    newRequests: 0,
    pending: 0,
    served: 2,
    timers: [{ ...data.timers[0], stage: "served" as const, quantity: 0 }],
  };
  expect(serviceSummaryPresentation(served, 99999999)).toMatchObject({
    tone: "green",
    value: "Entregue",
  });
});
