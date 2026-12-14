import type {
  ServicePhase,
  ServiceSummary,
} from "@/convex/operations/dineInContracts";
import {
  formatServiceDuration,
  serviceColor,
  priorityServiceTimer,
  serviceTimerPresentation,
} from "@/convex/operations/dineInTiming";
export const serviceLabels: Record<ServicePhase, string> = {
  requested: "A confirmar",
  preparing: "Em preparo",
  ready: "Pronto para servir",
  served: "Entregue",
};
export const serviceTones = {
  green: "bg-emerald-600 dark:bg-emerald-400",
  amber: "bg-amber-500 dark:bg-amber-400",
  red: "bg-red-600 dark:bg-red-400",
  neutral: "bg-slate-400 dark:bg-slate-500",
};
export const serviceSurfaceTones = {
  green:
    "border-emerald-600/50 bg-emerald-50 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-400/60 dark:bg-emerald-950/70 dark:text-emerald-200 dark:hover:bg-emerald-950/70",
  amber:
    "border-amber-600/50 bg-amber-50 text-amber-900 hover:bg-amber-50 dark:border-amber-400/60 dark:bg-amber-950/70 dark:text-amber-200 dark:hover:bg-amber-950/70",
  red: "border-red-600/50 bg-red-50 text-red-800 hover:bg-red-50 dark:border-red-400/60 dark:bg-red-950/70 dark:text-red-200 dark:hover:bg-red-950/70",
  neutral:
    "border-slate-500/50 bg-slate-100 text-slate-700 hover:bg-slate-100 dark:border-slate-400/60 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-800",
};
/** Border and pulse remain inside the existing menu hit area. */
export function serviceMenuControlClassName(
  tone: keyof typeof serviceSurfaceTones,
) {
  return `relative isolate box-border size-11 min-h-11 min-w-11 shrink-0 overflow-hidden rounded-xl border-[1.5px] shadow-none ${serviceSurfaceTones[tone]}`;
}
export function serviceSummaryPresentation(
  summary: ServiceSummary,
  now: number,
) {
  const timer = priorityServiceTimer(summary, now),
    tone = serviceColor(summary, now);
  const timing = timer ? serviceTimerPresentation(timer, now) : null;
  const stage = timer ? serviceLabels[timer.stage] : "Andamento";
  const newRequest =
    summary.newRequests > 0 &&
    timer?.stage === "requested" &&
    timing?.kind !== "late";
  const stagePurpose: Partial<Record<ServicePhase, string>> = {
    requested: "para confirmar a solicitação",
    preparing: "para concluir o preparo",
    ready: "para entregar os itens",
  };
  if (!timer || !timing)
    return {
      tone,
      timer,
      title: "Andamento",
      value: "Sem itens em andamento",
      suffix: "",
      text: "Sem itens em andamento",
      stage,
      kind: "empty" as const,
    };
  if (newRequest && ["unconfigured", "unrecorded"].includes(timing.kind))
    return {
      tone,
      timer,
      title: "Nova solicitação",
      value: "A confirmar",
      suffix: timing.text,
      text: "Nova solicitação · A confirmar",
      stage,
      kind: "request" as const,
    };
  const title =
    timing.kind === "late"
      ? {
          requested: "Confirmação em atraso",
          preparing: "Preparo em atraso",
          ready: "Entrega em atraso",
          served: "Entregue",
        }[timer.stage]
      : timing.kind === "remaining"
        ? newRequest
          ? "Nova solicitação"
          : tone === "amber"
            ? "Prazo próximo"
            : "Dentro do prazo"
        : timing.kind === "served"
          ? "Atendimento"
          : timing.text;
  return {
    tone,
    timer,
    title,
    value: timing.value,
    suffix:
      timing.kind === "late"
        ? "de atraso"
        : timing.kind === "remaining"
          ? (stagePurpose[timer.stage] ?? "")
          : "",
    text: timing.text,
    stage,
    kind: timing.kind,
  };
}

export function preparationTimingPresentation(summary: ServiceSummary, now: number, stage: "preparing" | "ready" = "preparing") {
  const preparation = {
    ...summary,
    newRequests: 0,
    timers: summary.timers.filter((timer) => timer.stage === stage && timer.quantity > 0),
  };
  const timer = priorityServiceTimer(preparation, now);
  if (!timer) return null;
  const timing = serviceTimerPresentation(timer, now);
  const tone = serviceColor(preparation, now);
  const elapsed = Number.isFinite(timer.startedAt) && timer.startedAt > 0
    ? formatServiceDuration((now - timer.startedAt) / 60_000)
    : null;
  if (stage === "ready") return { tone: "neutral" as const, elapsed, status: "pronto" };
  const status = timing.kind === "remaining"
    ? tone === "amber" ? "Prazo próximo" : "No prazo"
    : timing.text;
  return { tone, elapsed, status };
}
export const dineInField =
  "min-h-11 w-full rounded-[10px] border border-border bg-background px-3 py-2 text-foreground";
export function dineInError(reason: unknown) {
  const code =
    typeof reason === "object" && reason && "data" in reason
      ? String(reason.data)
      : "";
  return code === "bag_review_required"
    ? "O cardápio mudou. Revise os itens e envie novamente."
    : code.includes("conflict")
      ? "Este atendimento foi atualizado. Revise antes de continuar."
      : code === "dine_in_closed"
        ? "Este atendimento foi encerrado. Solicite um novo QR ao atendente."
        : code.includes("forbidden") || code.includes("unauthenticated")
          ? "Acesso não autorizado. Confira a sessão e as permissões."
          : "Não foi possível confirmar a operação. Tente novamente.";
}
export function dineInKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
