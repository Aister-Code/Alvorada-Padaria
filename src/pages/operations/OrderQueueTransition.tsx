/* eslint-disable react-refresh/only-export-components -- Queue boundary and its action/card hooks share one context. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { CenteredNoticeMessage } from "./PendingActionNotice";

export type QueueTransition = { orderKey: string; destination: string; protocol?: string };
type Queue = { value: string; label?: string; count?: number | null; available?: boolean };
type Context = {
  stage: string;
  normalize: (stage: string) => string;
  departed: ReadonlySet<string>;
  observed: (key: string) => void;
  begin: (source?: HTMLElement) => (result: QueueTransition) => void;
};
const TransitionContext = createContext<Context | null>(null);
type TransferNotice = { title: string; protocol?: string; message?: string };
const TransferNoticeContext = createContext<((notice: TransferNotice) => void) | null>(null);

function TransferConfirmation({ notice, close }: { notice: TransferNotice; close: () => void }) {
  const [reading, setReading] = useState(false);
  const pauseReading = useCallback(() => setReading(true), []);
  useEffect(() => {
    if (reading) return;
    let remaining = 6000;
    let started = 0;
    let timer: number | undefined;
    const sync = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        remaining = Math.max(0, remaining - (Date.now() - started));
        timer = undefined;
      }
      if (!document.hidden) {
        started = Date.now();
        timer = window.setTimeout(close, remaining);
      }
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [close, reading]);
  return <OperationalDialog open compact abovePage title={notice.title} onClose={close}
    footer={<div className="flex justify-end"><Button type="button" data-order-transfer-confirm className="min-h-11" onClick={close}>OK</Button></div>}>
    <CenteredNoticeMessage transfer onKeyboardRead={pauseReading}
      message={notice.message ?? (notice.protocol ? `Pedido ${notice.protocol.replace(/^#/, "")}` : "Transferência concluída.")} />
  </OperationalDialog>;
}

export function OrderTransferNoticeBoundary({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<(TransferNotice & { id: number }) | null>(null);
  const nextId = useRef(0);
  const show = useCallback((next: TransferNotice) => setNotice({ ...next, id: ++nextId.current }), []);
  const close = useCallback(() => setNotice(null), []);
  return <TransferNoticeContext.Provider value={show}>
    {children}
    {notice && <TransferConfirmation key={notice.id} notice={notice} close={close} />}
  </TransferNoticeContext.Provider>;
}

export function useOrderTransferNotice() {
  return useContext(TransferNoticeContext);
}

const stageLabels: Record<string, string> = {
  preparing: "Em preparo", ready: "Prontos", delivery: "Entrega", delivered: "Entregues",
  returning: "Retorno", settlement: "Acerto", served: "Servidos", completed: "Concluídos",
  scheduled: "Agendadas",
};

/** Counts are unfiltered, server-authorized queue totals, never the visible page size. */
export function queueTransitionDestination(
  queues: readonly Queue[],
  source: string,
  destination: string,
) {
  const origin = queues.find((queue) => queue.value === source);
  if (origin?.count !== 0) return null;
  return queues.some(
    (queue) => queue.value === destination && queue.available === true,
  )
    ? destination
    : null;
}

/** Presentation follows a successful canonical mutation; it never advances an order itself. */
type TransitionProps = {
  credential: string;
  unit: string;
  stage: string;
  contextKey?: string;
  queues: readonly Queue[];
  onNavigate: (destination: string) => void;
  stageAliases?: Readonly<Record<string, string>>;
  children: ReactNode;
};

export function OrderQueueTransitionBoundary(props: TransitionProps) {
  return <OrderTransferNoticeBoundary key={`${props.credential}:${props.unit}`}>
    <OrderQueueTransitionContent {...props} />
  </OrderTransferNoticeBoundary>;
}

function OrderQueueTransitionContent({
  credential,
  unit,
  stage,
  contextKey = "",
  queues,
  onNavigate,
  stageAliases,
  children,
}: TransitionProps) {
  const identity = `${credential}:${unit}:${stage}:${contextKey}`;
  const current = useRef(identity);
  current.current = identity;
  const [state, setState] = useState<{
    identity: string;
    departed: Set<string>;
    pending:
      | (QueueTransition & { beforeCount?: number | null })
      | null;
  }>({ identity, departed: new Set(), pending: null });
  const announce = useOrderTransferNotice();
  const valid = state.identity === identity;
  const pending = valid ? state.pending : null;
  useEffect(() => {
    if (valid) return;
    setState({ identity, departed: new Set(), pending: null });
  }, [valid, identity]);
  useEffect(() => {
    if (
      !pending ||
      queues.find((queue) => queue.value === stage)?.count === undefined
    )
      return;
    const count = queues.find((queue) => queue.value === stage)?.count;
    if (count !== 0 && count === pending.beforeCount) return;
    if (
      count === 0 &&
      queues.find((queue) => queue.value === pending.destination)?.available ===
        undefined
    )
      return;
    const destination = queueTransitionDestination(
      queues,
      stage,
      pending.destination,
    );
    setState((old) => ({ ...old, pending: null }));
    if (destination) onNavigate(destination);
  }, [pending, queues, stage, onNavigate]);
  useEffect(() => {
    if (!pending) return;
    // A concurrent arrival can keep the count unchanged. Stay in the source;
    // never infer an empty queue from a filtered page or a delayed response.
    const timer = setTimeout(
      () =>
        setState((old) =>
          old.pending === pending ? { ...old, pending: null } : old,
        ),
      15000,
    );
    return () => clearTimeout(timer);
  }, [pending]);
  const value: Context = {
    stage,
    normalize: (value) => stageAliases?.[value] ?? value,
    departed: valid ? state.departed : new Set(),
    observed: (key) =>
      setState((old) => {
        if (!old.departed.has(key)) return old;
        const departed = new Set(old.departed);
        departed.delete(key);
        return { ...old, departed };
      }),
    begin: (source) => {
      const origin = identity;
      const card = source?.closest<HTMLElement>("[data-order-feedback-card]");
      const protocol = card?.querySelector("[data-order-feedback-number]")?.textContent?.match(/\d+/)?.[0];
      const sourceSurface = source?.closest("main");
      const searchSignature = () =>
        JSON.stringify(
          Array.from(
            sourceSurface?.querySelectorAll<HTMLInputElement>(
              'input[type="search"]',
            ) ?? [],
          ).map((input) => input.value),
        );
      const originalSearch = searchSignature();
      return (result) => {
        if (
          sourceSurface &&
          (!sourceSurface.isConnected || searchSignature() !== originalSearch)
        )
          return;
        // Storage uses pdv:, shared card/search identity uses presencial:.
        // Financial and dispatch record keys remain untouched.
        result = {
          ...result,
          orderKey: result.orderKey.replace(/^pdv:/, "presencial:"),
          destination: stageAliases?.[result.destination] ?? result.destination,
        };
        // A delayed response may not move a different queue, filter, unit or user.
        if (current.current !== origin || result.destination === stage) return;
        const queue = queues.find((entry) => entry.value === result.destination);
        const label = queue?.available ? queue.label ?? stageLabels[result.destination] : null;
        announce?.({ title: label ? `Enviado para ${label}` : "Pedido encaminhado", protocol: result.protocol ?? protocol });
        // Aggregate screens and an open table account retain the account.
        if (!["open", "received", "confirm", "scheduled", "preparing", "ready",
          "delivery", "returning", "settlement", "delivered", "served"].includes(stage) ||
          !queues.some((entry) => entry.value === stage)) return;
        setState((old) => ({
          identity: origin,
          departed: new Set([
            ...(old.identity === origin ? old.departed : []),
            result.orderKey,
          ]),
          pending: {
            ...result,
            beforeCount: queues.find((queue) => queue.value === stage)?.count,
          },
        }));
      };
    },
  };
  return (
    <TransitionContext.Provider value={value}>
      {children}
    </TransitionContext.Provider>
  );
}

export function useOrderQueueTransition() {
  const context = useContext(TransitionContext);
  return context?.begin ?? (() => () => {});
}
export function useOrderQueueCard(identity?: string, factualStage?: string) {
  const context = useContext(TransitionContext);
  const stage = context?.stage;
  const stageQueue =
    stage &&
    [
      "open",
      "received",
      "preparing",
      "ready",
      "delivery",
      "delivered",
      "served",
    ].includes(stage);
  const effectiveStage = factualStage
    ? context?.normalize(factualStage)
    : undefined;
  const moved = Boolean(
    stageQueue &&
    effectiveStage &&
    effectiveStage !== stage &&
    !(stage === "received" && effectiveStage === "open"),
  );
  const departed = Boolean(identity && context?.departed.has(identity));
  useEffect(() => {
    if (departed && moved && identity) context?.observed(identity);
  }, [context, departed, moved, identity]);
  return {
    departed: departed || moved,
  };
}
