import {
  Component,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { OperationalReadingSurface } from "./OperationalReadingSurface";

/** The recovery panel is shared by the arrival surface and an active notice slot. */
export function AdministrativeArrivalPanel({
  children,
  maxHeight,
}: {
  children: ReactNode;
  maxHeight?: number;
}) {
  return (
    <OperationalReadingSurface>
      <aside
        aria-label="Novidades da Central Administrativa"
        className="pointer-events-auto max-h-[min(65dvh,28rem)] overflow-y-auto overscroll-contain rounded-[16px] border border-border bg-background p-4 text-foreground shadow-lg"
        style={maxHeight === undefined ? undefined : { maxHeight }}
      >
        {children}
      </aside>
    </OperationalReadingSurface>
  );
}

export function AdministrativeArrivalSurface({
  children,
}: {
  children: ReactNode;
}) {
  const [viewport, setViewport] = useState<{
    top: number;
    height: number;
  } | null>(null);
  useEffect(() => {
    const visual = window.visualViewport;
    if (!visual) return;
    const refresh = () =>
      setViewport({ top: visual.offsetTop, height: visual.height });
    refresh();
    visual.addEventListener("resize", refresh);
    visual.addEventListener("scroll", refresh);
    return () => {
      visual.removeEventListener("resize", refresh);
      visual.removeEventListener("scroll", refresh);
    };
  }, []);
  return (
    <div
      className="pointer-events-none fixed top-1/2 left-1/2 z-[180] w-full max-w-md -translate-x-1/2 -translate-y-1/2 px-3 [[inert]_&]:hidden"
      style={viewport ? { top: viewport.top + viewport.height / 2 } : undefined}
    >
      <AdministrativeArrivalPanel
        maxHeight={
          viewport
            ? Math.min(448, Math.max(0, viewport.height - 24))
            : undefined
        }
      >
        {children}
      </AdministrativeArrivalPanel>
    </div>
  );
}

type ReadState = { failed: boolean; hidden: boolean; attempt: number };
type ReadGroup = {
  version: number;
  readers: Map<string, ReadState>;
  listeners: Set<() => void>;
};
const groups = new Map<string, ReadGroup>();
function groupFor(scopeKey: string): ReadGroup {
  let group = groups.get(scopeKey);
  if (!group) {
    group = { version: 0, readers: new Map(), listeners: new Set() };
    groups.set(scopeKey, group);
  }
  return group;
}
function publish(group: ReadGroup) {
  group.version++;
  group.listeners.forEach((listener) => listener());
}
function releaseGroup(scopeKey: string, group: ReadGroup) {
  queueMicrotask(() => {
    if (
      !group.readers.size &&
      !group.listeners.size &&
      groups.get(scopeKey) === group
    )
      groups.delete(scopeKey);
  });
}
function retry(group: ReadGroup) {
  group.readers.forEach((reader) => {
    if (reader.failed) {
      reader.failed = false;
      reader.attempt++;
    }
  });
  publish(group);
}
class ReadBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed
      ? (this.props.fallback ?? null)
      : this.props.children;
  }
}

/** One recovery surface per session/unit; retry resubscribes all affected Central readers. */
export function AdministrativeReadBoundary({
  scopeKey,
  hidden = false,
  fallback,
  renderRecovery,
  children,
}: {
  scopeKey: string;
  hidden?: boolean;
  fallback?: ReactNode;
  renderRecovery?: (recovery: ReactNode) => ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const group = useMemo(() => groupFor(scopeKey), [scopeKey]);
  useSyncExternalStore(
    useMemo(
      () => (listener: () => void) => {
        group.listeners.add(listener);
        return () => {
          group.listeners.delete(listener);
          releaseGroup(scopeKey, group);
        };
      },
      [group, scopeKey],
    ),
    () => group.version,
  );
  const previousHidden = useRef(hidden);
  const local = useRef<{ group: ReadGroup; state: ReadState } | null>(null);
  if (local.current?.group !== group)
    local.current = { group, state: { failed: false, hidden, attempt: 0 } };
  const reader = local.current.state;
  reader.hidden = hidden;
  useEffect(() => {
    group.readers.set(id, reader);
    publish(group);
    return () => {
      group.readers.delete(id);
      publish(group);
      releaseGroup(scopeKey, group);
    };
  }, [group, id, scopeKey, reader]);
  useEffect(() => {
    const reader = group.readers.get(id);
    if (reader) {
      reader.hidden = hidden;
      if (previousHidden.current !== hidden && reader.failed) retry(group);
      else publish(group);
    }
    previousHidden.current = hidden;
  }, [group, id, hidden]);
  const winner = [...group.readers].find(
    ([, reader]) => reader.failed && !reader.hidden,
  )?.[0];
  const recovery = useMemo(
    () =>
      !hidden && winner === id ? (
        <>
          <p role="status" className={catalogReadingTextClassName}>
            Não foi possível consultar os novos avisos.
          </p>
          <Button
            variant="outline"
            className="mt-3 min-h-11 w-full"
            onClick={() => retry(group)}
          >
            Tentar novamente
          </Button>
        </>
      ) : null,
    [hidden, winner, id, group],
  );
  return (
    <>
      <ReadBoundary
        key={`${scopeKey}:${reader.attempt}`}
        fallback={fallback}
        onFailure={() => {
          reader.failed = true;
          reader.hidden = hidden;
          group.readers.set(id, reader);
          publish(group);
        }}
      >
        {children}
      </ReadBoundary>
      {renderRecovery ? (
        renderRecovery(recovery)
      ) : recovery ? (
        <AdministrativeArrivalSurface>{recovery}</AdministrativeArrivalSurface>
      ) : null}
    </>
  );
}
