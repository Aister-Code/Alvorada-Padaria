import {
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  OctagonXIcon,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { HeaderSurfaceCloseButton } from "./HeaderSurfaceCloseButton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const catalogSuccessDurationMs = 3000;

export type CatalogOperationFeedbackKind =
  "error" | "success" | "info" | "loading";

const operationFeedbackClassName: Record<CatalogOperationFeedbackKind, string> =
  {
    success:
      "flex max-w-full items-center gap-2.5 rounded-[14px] border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-[length:var(--catalog-feedback-text,16px)] leading-snug font-semibold text-emerald-800 shadow-lg dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
    error:
      "flex max-w-full items-center gap-2.5 rounded-[14px] border border-red-200 bg-red-50 px-5 py-3.5 text-[length:var(--catalog-feedback-text,16px)] leading-snug font-semibold text-red-800 shadow-lg dark:border-red-800 dark:bg-red-950 dark:text-red-200",
    info: "flex max-w-full items-center gap-2.5 rounded-[14px] border border-amber-200 bg-amber-50 px-5 py-3.5 text-[length:var(--catalog-feedback-text,16px)] leading-snug font-semibold text-amber-900 shadow-lg dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
    loading:
      "flex max-w-full items-center gap-2.5 rounded-[14px] border border-[#ded9cf] bg-[#fffdfa] px-5 py-3.5 text-[length:var(--catalog-feedback-text,16px)] leading-snug font-semibold text-[#515735] shadow-lg dark:border-[#48483a] dark:bg-[#171712] dark:text-[#f4eee4]",
  };

export function CatalogSuccessConfirmation({
  message,
  viewportMetrics,
}: {
  message: string | null;
  viewportMetrics: { height: number; keyboardInset: number };
}) {
  return (
    <CatalogOperationFeedback
      kind="success"
      message={message}
      viewportMetrics={viewportMetrics}
    />
  );
}

export function CatalogOperationFeedback({
  kind,
  message,
  emphasis,
  viewportMetrics,
  onDismiss,
  action,
}: {
  kind: CatalogOperationFeedbackKind;
  message: string | null;
  emphasis?: string;
  viewportMetrics: { height: number; keyboardInset: number };
  onDismiss?: () => void;
  action?: { label: string; onClick: () => void };
}) {
  const reduceMotion = useReducedMotion();
  const dismissibleSuccess = kind === "success" && Boolean(action && onDismiss);
  const Icon =
    kind === "success"
      ? CircleCheckIcon
      : kind === "error"
        ? OctagonXIcon
        : kind === "loading"
          ? LoaderCircleIcon
          : InfoIcon;
  const top =
    viewportMetrics.height > 0 && typeof window !== "undefined"
      ? Math.max(
          0,
          window.innerHeight -
            viewportMetrics.height -
            viewportMetrics.keyboardInset,
        ) +
        viewportMetrics.height / 2
      : "50%";
  return (
    <div
      className="pointer-events-none fixed left-1/2 z-[180] flex w-full max-w-md -translate-x-1/2 -translate-y-1/2 justify-center px-4"
      style={{ top }}
    >
      <AnimatePresence mode="wait">
        {message && (
          <motion.div
            key="catalog-feedback"
            role={kind === "error" ? "alert" : "status"}
            aria-live={kind === "error" ? "assertive" : "polite"}
            aria-atomic="true"
            initial={{
              opacity: reduceMotion ? 1 : 0,
              scale: reduceMotion ? 1 : 0.98,
            }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.16 }}
            className={cn(
              operationFeedbackClassName[kind],
              dismissibleSuccess
                ? "relative grid grid-cols-[auto_minmax(0,1fr)] pr-14"
                : action && "pointer-events-auto flex-wrap justify-center",
            )}
          >
            <Icon
              className={
                kind === "loading"
                  ? "h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none"
                  : "h-5 w-5 shrink-0"
              }
              aria-hidden="true"
            />
            <span className="min-w-0 break-words text-center">
              {emphasis && message.includes(emphasis) ? (
                <>
                  {message.slice(0, message.indexOf(emphasis))}
                  <strong className="font-extrabold">{emphasis}</strong>
                  {message.slice(message.indexOf(emphasis) + emphasis.length)}
                </>
              ) : (
                message
              )}
            </span>
            {action && (
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "pointer-events-auto min-h-11 shrink-0 whitespace-normal",
                  dismissibleSuccess && "col-span-2 justify-self-center",
                )}
                onClick={(event) => {
                  event.stopPropagation();
                  action.onClick();
                }}
              >
                {action.label}
              </Button>
            )}
            {(kind === "error" || dismissibleSuccess) && onDismiss && (
              <span
                className={cn(
                  "pointer-events-auto shrink-0",
                  dismissibleSuccess && "absolute right-1 top-1",
                )}
                // Portal events follow the feedback owner, not the modal's React tree.
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => event.stopPropagation()}
              >
                <HeaderSurfaceCloseButton
                  onClose={onDismiss}
                  ariaLabel="Fechar aviso"
                />
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
