/* eslint-disable react-refresh/only-export-components -- Shared history registration stays with its canonical boundary. */
import {
  Children,
  createContext,
  createElement,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useState,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { OperationalActionReadBoundary } from "../dashboard/_components/OperationalActionReadBoundary";
export type DatedHistory = { at: number | null; sequence?: number };

/** Recorded times only; undated legacy facts stay last and ties remain stable. */
export function newestHistoryFirst<T extends DatedHistory>(
  rows: readonly T[],
): T[] {
  const time = (value: number | null) =>
    value !== null && Number.isFinite(value) ? value : -Infinity;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const aTime = time(a.row.at),
        bTime = time(b.row.at);
      return (
        (aTime === bTime ? 0 : bTime > aTime ? 1 : -1) ||
        (b.row.sequence ?? 0) - (a.row.sequence ?? 0) ||
        a.index - b.index
      );
    })
    .map(({ row }) => row);
}

export function historyTimestamp(
  value: number | string | null | undefined,
): number | null {
  const at = typeof value === "string" ? Date.parse(value) : value;
  return typeof at === "number" && Number.isFinite(at) ? at : null;
}

type Entry = DatedHistory & {
  eventKey: string;
  content: ReactNode;
  label?: string;
  current?: HTMLAttributes<HTMLElement>["aria-current"];
  progressState?: string;
  tools?: boolean;
  summary?: ReactNode;
  actor?: string;
};
type Publish = (owner: string, entry: Entry | null) => void;
const HistoryContext = createContext<Publish | null>(null);
export function useCombinedHistory() {
  return Boolean(useContext(HistoryContext));
}
const portalContexts = new WeakMap<HTMLElement, Publish>();
type Wrapper = "div" | "li" | "p" | "article" | "section" | "ol";
const historyDay = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Manaus",
  dateStyle: "long",
});
const historyTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Manaus",
  hour: "2-digit",
  minute: "2-digit",
});
const recordedDay = (at: number | null) =>
  at === null || !Number.isFinite(at)
    ? "Data não informada"
    : historyDay.format(at);

export function isOrderHistoryTitle(title: string) {
  return ["Histórico", "Histórico do pedido", "Histórico financeiro"].includes(
    title,
  );
}

export function HistoryReadBoundary({ children, message = "Não foi possível carregar o histórico." }: {
  children: ReactNode;
  message?: string;
}) {
  const [attempt, setAttempt] = useState(0);
  return (
    <OperationalActionReadBoundary key={attempt} fallback={
      <div className="space-y-2">
        <p role="alert">{message}</p>
        <Button type="button" variant="contextual" onClick={() => setAttempt(value => value + 1)}>
          Tentar novamente
        </Button>
      </div>
    }>
      {children}
    </OperationalActionReadBoundary>
  );
}

export function HistoryPortalHost({
  onHost,
}: {
  onHost: (node: HTMLDivElement | null) => void;
}) {
  const publish = useContext(HistoryContext);
  const previous = useRef<HTMLDivElement | null>(null);
  const attach = useCallback(
    (node: HTMLDivElement | null) => {
      if (previous.current) portalContexts.delete(previous.current);
      previous.current = node;
      if (node && publish) portalContexts.set(node, publish);
      onHost(node);
    },
    [publish, onHost],
  );
  return <div ref={attach} data-order-action-history />;
}

export function HistoryPortalBridge({
  host,
  children,
}: {
  host: HTMLElement;
  children: ReactNode;
}) {
  const current = useContext(HistoryContext);
  const publish = current ?? portalContexts.get(host);
  return publish ? (
    <HistoryContext.Provider value={publish}>
      {children}
    </HistoryContext.Provider>
  ) : (
    <>{children}</>
  );
}

/** Keeps each existing authorized reader mounted and merges its recorded facts. */
export function ChronologicalHistory({ children }: { children: ReactNode }) {
  const outer = useContext(HistoryContext);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const publish = useCallback<Publish>((owner, entry) => {
    setEntries((previous) => {
      if (!entry && !(owner in previous)) return previous;
      if (entry) return { ...previous, [owner]: entry };
      const next = { ...previous };
      delete next[owner];
      return next;
    });
  }, []);
  if (outer) return <>{children}</>;
  const unique = new Map<string, Entry>();
  for (const entry of Object.values(entries)) unique.set(entry.eventKey, entry);
  const tools = [...unique.values()].filter((entry) => entry.tools);
  const ordered = newestHistoryFirst(
    [...unique.values()].filter((entry) => !entry.tools),
  );
  return (
    <HistoryContext.Provider value={publish}>
      <div className="min-w-0 space-y-3" data-chronological-history>
        {tools.map((entry) => (
          <div key={entry.eventKey}>{entry.content}</div>
        ))}
        {ordered.length > 0 && (
          <ol aria-label="Histórico do pedido" className="min-w-0 space-y-3">
            {ordered.map((entry, index) => (
              <li
                key={entry.eventKey}
                data-history-record={entry.eventKey}
                aria-label={entry.label}
                aria-current={entry.current}
                data-progress-state={entry.progressState}
              >
                {(index === 0 ||
                  recordedDay(entry.at) !==
                    recordedDay(ordered[index - 1].at)) && (
                  <h4
                    className="mb-3 border-b border-border pb-2 font-bold"
                    data-history-day
                  >
                    {recordedDay(entry.at)}
                  </h4>
                )}
                <div className="flex min-w-0 items-start gap-3">
                  {entry.at !== null && Number.isFinite(entry.at) && (
                    <time
                      className="shrink-0 pt-0.5 text-xs font-semibold tabular-nums text-muted-foreground"
                      dateTime={new Date(entry.at).toISOString()}
                    >
                      {historyTime.format(entry.at)}
                    </time>
                  )}
                  <div className="min-w-0 flex-1" data-history-content>
                    {entry.summary ? (
                      <details className="min-w-0">
                        <summary className="min-h-11 cursor-pointer py-1 font-semibold">
                          {entry.summary}
                          {entry.actor && (
                            <span className="block font-normal text-muted-foreground">
                              {entry.actor}
                            </span>
                          )}
                        </summary>
                        <div className="mt-2 min-w-0">{entry.content}</div>
                      </details>
                    ) : (
                      entry.content
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
        <div className="min-w-0 space-y-3 empty:hidden [&_section:empty]:hidden [&_ol:empty]:hidden">
          {children}
        </div>
      </div>
    </HistoryContext.Provider>
  );
}

type RecordProps = Omit<HTMLAttributes<HTMLElement>, "children"> &
  DatedHistory & {
    eventKey: string;
    children: ReactNode;
    as?: Exclude<Wrapper, "ol">;
    enabled?: boolean;
    tools?: boolean;
    summary?: ReactNode;
    actor?: string;
    details?: ReactNode;
  };

/** Publishes a read-only position while preserving the original row and its actions. */
export function HistoryRecord({
  eventKey,
  at,
  sequence,
  children,
  as = "div",
  enabled = true,
  tools,
  summary,
  actor,
  details,
  ...attributes
}: RecordProps) {
  const context = useContext(HistoryContext);
  const publish = enabled ? context : null;
  const owner = useId();
  const {
    "aria-label": label,
    "aria-current": current,
    ...contentAttributes
  } = attributes;
  const progressState = (attributes as { "data-progress-state"?: string })[
    "data-progress-state"
  ];
  useLayoutEffect(() => {
    if (!publish) return;
    publish(owner, {
      eventKey,
      at,
      sequence,
      label,
      current,
      progressState,
      tools,
      summary,
      actor,
      content: createElement(
        as === "li" ? "div" : as,
        contentAttributes,
        details ?? children,
      ),
    });
    return () => publish(owner, null);
  }, [
    publish,
    owner,
    eventKey,
    at,
    sequence,
    as,
    label,
    current,
    progressState,
    tools,
    summary,
    actor,
    details,
    children,
    contentAttributes,
  ]);
  return publish ? null : createElement(as, attributes, children);
}

/** Empty source wrappers disappear inside a combined history; controls stay local. */
export function HistoryGroup({
  children,
  heading,
  as = "div",
  enabled = true,
  ...attributes
}: HTMLAttributes<HTMLElement> & {
  children: ReactNode;
  heading?: ReactNode;
  as?: Wrapper;
  enabled?: boolean;
}) {
  const context = useContext(HistoryContext);
  if (enabled && context) return <>{children}</>;
  const nodes = Children.toArray(children);
  const recorded =
    enabled &&
    nodes.every(
      (node) =>
        isValidElement<RecordProps>(node) && node.type === HistoryRecord,
    );
  const ordered = recorded
    ? newestHistoryFirst(
        nodes.map((node) => {
          const element = node as React.ReactElement<RecordProps>;
          return {
            node,
            at: element.props.at,
            sequence: element.props.sequence,
          };
        }),
      ).map(({ node }) => node)
    : nodes;
  return createElement(as, attributes, heading, ...ordered);
}
