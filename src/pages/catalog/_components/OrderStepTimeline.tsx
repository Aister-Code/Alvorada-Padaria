import { ChevronDown, Clock3, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import {
  HistoryGroup,
  HistoryRecord,
} from "../../operations/OperationalHistory";
import { newestHistoryFirst } from "../../operations/OperationalHistory";
import {
  CatalogChoiceMarker,
  catalogProductDescriptionToneClassName,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "./CatalogChoicePrimitives";
export type OrderStep = {
  key: string;
  label: string;
  icon: LucideIcon;
  completed: boolean;
  current?: boolean;
  startedAt: number | null;
  completedAt: number | null;
  note?: string;
};
export type OrderStepHeader = {
  label: string;
  caption: string;
  status: "current" | "completed" | "cancelled" | "attention";
};
export type TimelinePresentation = "full" | "compact" | "history";

/** DEC-333: the compact strip is a reading aid, never a stage-change control. */
export function OrderStepStrip({
  steps,
  interrupted = false,
}: {
  steps: OrderStep[];
  interrupted?: boolean;
}) {
  return (
    <ol
      aria-label="Resumo das etapas do pedido"
      className="flex min-w-0 items-center"
    >
      {steps.map((step, index) => {
        const active = !interrupted && step.current === true;
        const Icon = step.icon;
        return (
          <li
            key={step.key}
            aria-label={`${step.label}: ${step.completed ? "Concluído" : active ? "Agora" : "A seguir"}`}
            aria-current={active ? "step" : undefined}
            data-progress-state={
              step.completed ? "completed" : active ? "current" : "pending"
            }
            className={`flex min-w-0 items-center ${index < steps.length - 1 ? "flex-1" : "shrink-0"}`}
          >
            <span
              aria-hidden="true"
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border ${step.completed ? "border-[#f04a2a] bg-[#f04a2a] text-white" : active ? "border-[#f04a2a] bg-[#fff0e7] text-[#b43b17] dark:bg-[var(--surface-expanded)] dark:text-[#ff9f77]" : "border-[#e6dfd5] bg-[#fbfaf7] text-[#716c60] dark:border-border dark:bg-card dark:text-[#c9c1b4]"}`}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`mx-0.5 h-px min-w-0 flex-1 ${step.completed ? "bg-[#f04a2a]" : "bg-[#e6dfd5] dark:bg-border"}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function nextStepLabel(steps: OrderStep[], current: OrderStepHeader) {
  if (current.status === "cancelled") return "Pedido cancelado";
  if (current.status === "attention") return "Revisar situação do pedido";
  if (current.status === "completed") return "Etapas concluídas";
  const active = steps.findIndex((step) => step.current);
  const next = steps.find((step, index) => index > active && !step.completed);
  return next?.label ?? "Confira a situação do pedido";
}
const clock = (value: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
const fullDate = (value: number) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(value);
function FactTime({
  value,
  format = "clock",
}: {
  value: number;
  format?: "clock" | "fullDate";
}) {
  return (
    <time dateTime={new Date(value).toISOString()} title={fullDate(value)}>
      {format === "fullDate" ? fullDate(value) : clock(value)}
    </time>
  );
}

function historicalSteps(steps: OrderStep[], current: OrderStepHeader) {
  const recorded = (step: OrderStep) =>
    step.completed || step.startedAt !== null || step.completedAt !== null;
  const active =
    current.status === "current" ? steps.findIndex((step) => step.current) : -1;
  const next =
    active >= 0
      ? steps.findIndex(
          (step, index) => index > active && !recorded(step) && !step.current,
        )
      : -1;
  return steps.filter(
    (step, index) => recorded(step) || index === active || index === next,
  );
}

/** DEC-320/321: single visual primitive for customer and operational progress. */
export function OrderStepTimeline({
  steps,
  current,
  title = "Acompanhamento",
  interruptedAt = null,
  presentation = "full",
  nextLabel,
  compactSummary = "text",
  showSteps = true,
}: {
  steps: OrderStep[];
  current: OrderStepHeader;
  title?: string;
  interruptedAt?: number | null;
  presentation?: TimelinePresentation;
  nextLabel?: string;
  compactSummary?: "text" | "icons";
  showSteps?: boolean;
}) {
  const titleId = useId();
  const [expanded, setExpanded] = useState(false);
  const factsId = useId();
  const cancelled = current.status === "cancelled";
  const finished = current.status === "completed";
  const interrupted = cancelled || current.status === "attention";
  const facts = steps
    .flatMap((step) => [step.startedAt, step.completedAt])
    .filter((time): time is number => time !== null);
  if (interruptedAt !== null) facts.push(interruptedAt);
  const updatedAt = facts.length ? Math.max(...facts) : null;
  if (!showSteps)
    return interrupted ? (
      <p
        role="alert"
        className={`break-words rounded-[10px] p-2 ${catalogReadingTextClassName} ${cancelled ? "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300" : "bg-[#fff0e7] text-[#b43b17] dark:bg-[var(--surface-expanded)] dark:text-[#ff9f77]"}`}
      >
        <strong>{current.label}</strong>
        {current.caption && (
          <span className="block font-medium">{current.caption}</span>
        )}
      </p>
    ) : null;
  if (presentation === "compact")
    return (
      <section
        className={`relative space-y-2 ${catalogReadingTextClassName}`}
        aria-label={title}
      >
        <div className="min-w-0 space-y-2 pr-12">
          <OrderStepStrip steps={steps} interrupted={interrupted} />
          {compactSummary === "text" && (
            <p className="break-words leading-snug">
              <span className={catalogProductDescriptionToneClassName}>
                {cancelled
                  ? "Cancelado"
                  : finished
                    ? "Concluído"
                    : interrupted
                      ? "Revisar"
                      : "Agora"}{" "}
                ·{" "}
              </span>
              <strong>{current.label}</strong>
            </p>
          )}
          {compactSummary === "text" && !cancelled && !finished && (
            <p
              className={`break-words text-[length:var(--catalog-text-sm,12px)] ${catalogProductDescriptionToneClassName}`}
            >
              Próximo ·{" "}
              {interrupted
                ? nextStepLabel(steps, current)
                : (nextLabel ?? nextStepLabel(steps, current))}
            </p>
          )}
          {compactSummary === "icons" && interrupted && (
            <p
              role="alert"
              className={`break-words rounded-[10px] p-2 ${cancelled ? "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300" : "bg-[#fff0e7] text-[#b43b17] dark:bg-[var(--surface-expanded)] dark:text-[#ff9f77]"}`}
            >
              <strong>{current.label}</strong>
              {current.caption && (
                <span className="block font-medium">{current.caption}</span>
              )}
            </p>
          )}
        </div>
        <details
          className="group/steps"
          open={expanded}
          onToggle={(event) => setExpanded(event.currentTarget.open)}
        >
          <summary
            className="group-open/steps:bg-[#fff0e7] group-open/steps:text-[#b43b17] dark:group-open/steps:bg-[var(--surface-expanded)] dark:group-open/steps:text-[#ff9f77] absolute right-0 top-0 flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-[8px] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 [&::-webkit-details-marker]:hidden"
            aria-label={`Expandir ${title.toLocaleLowerCase("pt-BR")}`}
            aria-controls={factsId}
            aria-expanded={expanded}
            onClick={(event) => {
              event.preventDefault();
              setExpanded((value) => !value);
            }}
          >
            <ChevronDown
              aria-hidden="true"
              className="h-5 w-5 shrink-0 text-[#596442] group-open/steps:rotate-180 dark:text-[#cbd3ba]"
            />
          </summary>
          <div
            id={factsId}
            className="mt-3 border-t border-[var(--order-card-divider,#e6dfd5)] pt-3 dark:border-[color:var(--order-card-divider,color-mix(in_srgb,var(--border)_50%,transparent))]"
          >
            {expanded && (
              <OrderStepTimeline
                steps={steps}
                current={current}
                title={title}
                interruptedAt={interruptedAt}
                compactSummary={compactSummary}
              />
            )}
          </div>
        </details>
        {compactSummary === "text" && interrupted && current.caption && (
          <p
            role="alert"
            className={`break-words rounded-[10px] p-2 ${cancelled ? "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300" : "bg-[#fff0e7] text-[#b43b17] dark:bg-[var(--surface-expanded)] dark:text-[#ff9f77]"}`}
          >
            {current.caption}
          </p>
        )}
      </section>
    );
  const visibleSteps =
    presentation === "history"
      ? newestHistoryFirst(
          historicalSteps(steps, current).map((step) => ({
            ...step,
            at: step.completedAt ?? step.startedAt,
          })),
        )
      : steps;
  return (
    <section
      aria-labelledby={presentation === "history" ? undefined : titleId}
      aria-label={presentation === "history" ? title : undefined}
      className={`space-y-3 ${catalogReadingTextClassName}`}
    >
      {presentation !== "history" && (
        <>
          <div
            className={`rounded-[12px] p-3 ${cancelled ? "bg-red-50 dark:bg-red-950/30" : "bg-[#fff0e7] dark:bg-[var(--surface-expanded)]"}`}
          >
            {(compactSummary === "text" || interrupted || finished) && (
              <p
                className={`text-[length:var(--catalog-text-sm,12px)] font-bold tracking-wide ${cancelled ? "text-red-700 dark:text-red-300" : "text-[#b43b17] dark:text-[#ff9f77]"}`}
              >
                {cancelled
                  ? "CANCELADO"
                  : finished
                    ? "CONCLUÍDO"
                    : current.status === "attention"
                      ? "REVISAR"
                      : "AGORA"}
              </p>
            )}
            <div role="status" aria-live="polite" aria-atomic="true">
              <h3 className="mt-1 break-words text-[length:var(--catalog-text-lg,18px)] font-extrabold leading-tight text-[#191815] dark:text-[#f7f2ec]">
                {current.label}
              </h3>
              <p
                className={`mt-1 break-words ${catalogProductDescriptionToneClassName}`}
              >
                {current.caption}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <h3 id={titleId} className={catalogSectionTitleClassName}>
              {title}
            </h3>
            {updatedAt !== null && (
              <span
                className={`shrink-0 tabular-nums text-[length:var(--catalog-text-sm,12px)] ${catalogProductDescriptionToneClassName}`}
                aria-label="Última atualização"
              >
                <FactTime value={updatedAt} />
              </span>
            )}
          </div>
        </>
      )}
      <HistoryGroup
        as="ol"
        aria-label="Etapas do pedido"
        enabled={presentation === "history"}
      >
        {visibleSteps.map((step, index) => {
          const done = step.completed;
          const active = !interrupted && step.current === true;
          const Icon = active && !done ? Clock3 : step.icon;
          const status = done
            ? "Concluído"
            : current.status === "attention"
              ? "A revisar"
              : cancelled
                ? "Não realizado"
                : active
                  ? compactSummary === "icons" || presentation === "history"
                    ? "Em andamento"
                    : "Agora"
                  : step.startedAt !== null
                    ? "Em andamento"
                    : "A seguir";
          return (
            <HistoryRecord
              key={step.key}
              as="li"
              eventKey={`step:${title}:${step.key}:${step.completedAt ?? step.startedAt ?? "unknown"}`}
              at={step.completedAt ?? step.startedAt}
              enabled={presentation === "history"}
              aria-label={`${step.label}: ${status}`}
              aria-current={active ? "step" : undefined}
              data-progress-state={
                done ? "completed" : active ? "current" : "pending"
              }
              className={`relative flex min-h-14 items-center gap-3 rounded-[10px] px-2 py-2 ${presentation === "history" ? catalogReadingTextClassName : ""} ${active ? "bg-[#fff0e7] dark:bg-[var(--surface-expanded)]" : ""}`}
            >
              {presentation !== "history" &&
                index < visibleSteps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-[-12px] left-[21px] top-10 w-px ${done ? "bg-[#f04a2a]" : "bg-[#e6dfd5] dark:bg-border"}`}
                  />
                )}
              <span
                aria-hidden="true"
                className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center"
              >
                {done ? (
                  <CatalogChoiceMarker active />
                ) : (
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-[8px] border ${active ? "border-[#f04a2a] bg-[#fff0e7] text-[#b43b17] dark:bg-[var(--surface-expanded)] dark:text-[#ff9f77]" : "border-[#e6dfd5] bg-[#fbfaf7] text-[#716c60] dark:border-border dark:bg-card dark:text-[#c9c1b4]"}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`break-words leading-snug ${active ? "font-bold" : "font-semibold"} ${done ? "text-[#b43b17] dark:text-[#ff9f77]" : active ? "text-[#191815] dark:text-[#f7f2ec]" : catalogProductDescriptionToneClassName}`}
                >
                  {step.label}
                </p>
                <p
                  className={`break-words tabular-nums text-[length:var(--catalog-text-sm,12px)] ${catalogProductDescriptionToneClassName}`}
                >
                  {step.startedAt !== null && (
                    <>
                      <FactTime
                        value={step.startedAt}
                        format={
                          presentation === "history" ? "fullDate" : "clock"
                        }
                      />
                      {step.completedAt !== null &&
                      step.completedAt !== step.startedAt
                        ? " → "
                        : null}
                    </>
                  )}
                  {step.completedAt !== null &&
                    step.completedAt !== step.startedAt && (
                      <>
                        <FactTime
                          value={step.completedAt}
                          format={
                            presentation === "history" ? "fullDate" : "clock"
                          }
                        />
                      </>
                    )}
                  {(step.startedAt !== null || step.completedAt !== null) &&
                  (!done || active)
                    ? " · "
                    : null}
                  {(step.startedAt === null && step.completedAt === null) ||
                  !done ||
                  active
                    ? status
                    : null}
                </p>
                {step.note && (
                  <p
                    className={`break-words text-[length:var(--catalog-text-sm,12px)] ${catalogProductDescriptionToneClassName}`}
                  >
                    {step.note}
                  </p>
                )}
              </div>
            </HistoryRecord>
          );
        })}
      </HistoryGroup>
    </section>
  );
}
