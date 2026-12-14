import type {
  ServiceSummary,
  ServiceLimits,
  ServicePhase,
} from "./dineInContracts";
export type ServiceColor = "neutral" | "green" | "amber" | "red";
export function serviceColor(
  summary: ServiceSummary,
  now: number,
): ServiceColor {
  const active = summary.timers.filter((t) => t.stage !== "served");
  if (active.some((t) => t.dueAt !== null && now > t.dueAt)) return "red";
  if (summary.newRequests > 0) return "amber";
  if (
    active.some(
      (t) =>
        t.dueAt !== null &&
        summary.warningMinutes !== null &&
        t.dueAt - now <= summary.warningMinutes * 60000,
    )
  )
    return "amber";
  if (!active.length) return "green";
  return active.some((t) => t.dueAt === null) ? "neutral" : "green";
}
export function serviceDueAt(
  stage: ServicePhase,
  at: number,
  limits: ServiceLimits,
  categoryMinutes?: number | null,
) {
  const minutes =
    stage === "requested"
      ? limits.confirmationMinutes
      : stage === "preparing"
        ? (categoryMinutes ?? limits.preparationMinutes)
        : stage === "ready"
          ? limits.deliveryMinutes
          : null;
  return minutes === null ? null : at + minutes * 60000;
}
export function validServiceLimits(limits: ServiceLimits) {
  return Object.values(limits).every(
    (v) => v === null || (Number.isSafeInteger(v) && v > 0 && v <= 1440),
  );
}
export function serviceTimeText(
  timer: { stage: ServicePhase; startedAt: number; dueAt: number | null },
  now: number,
) {
  return serviceTimerPresentation(timer, now).text;
}

/** Presentation only: the configured deadline and stage facts remain untouched. */
export function formatServiceDuration(minutes: number) {
  const value = Math.max(0, Math.floor(Number.isFinite(minutes) ? minutes : 0));
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60),
    remainder = value % 60;
  if (hours < 24) return `${hours} h${remainder ? ` ${remainder} min` : ""}`;
  return `${Math.floor(hours / 24)} d${hours % 24 ? ` ${hours % 24} h` : ""}`;
}

export function serviceTimerPresentation(
  timer: { stage: ServicePhase; startedAt: number; dueAt: number | null },
  now: number,
) {
  if (timer.stage === "served")
    return {
      kind: "served" as const,
      value: "Entregue",
      text: "Entrega registrada",
    };
  if (!Number.isFinite(timer.startedAt) || timer.startedAt <= 0)
    return {
      kind: "unrecorded" as const,
      value: "Sem previsão",
      text: "Horário não registrado",
    };
  if (timer.dueAt === null || !Number.isFinite(timer.dueAt))
    return {
      kind: "unconfigured" as const,
      value: "Sem previsão",
      text: "Prazo não configurado",
    };
  const late = now > timer.dueAt;
  const value = formatServiceDuration(
    Math.ceil(Math.abs(timer.dueAt - now) / 60000),
  );
  return late
    ? { kind: "late" as const, value, text: `${value} de atraso` }
    : { kind: "remaining" as const, value, text: `Restam ${value}` };
}

export function priorityServiceTimer(summary: ServiceSummary, now: number) {
  const active = summary.timers.filter(
    (t) => t.stage !== "served" && t.quantity > 0,
  );
  const timed = active
    .filter(
      (t) => t.startedAt > 0 && t.dueAt !== null && Number.isFinite(t.dueAt),
    )
    .sort((a, b) => a.dueAt! - b.dueAt!);
  const late = timed.find((t) => now > t.dueAt!);
  if (late) return late;
  if (summary.newRequests > 0) {
    const request = active
      .filter((t) => t.stage === "requested")
      .sort((a, b) => a.startedAt - b.startedAt)[0];
    if (request) return request;
  }
  return (
    timed[0] ??
    active[0] ??
    summary.timers.find((t) => t.stage === "served") ??
    null
  );
}
