import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export const operationalViewportClassName =
  "h-[var(--operational-embedded-height,max(0px,calc(100dvh-var(--operational-notice-height,0px))))]";
export const operationalStableViewportClassName =
  "h-[max(0px,calc(100svh-var(--operational-notice-height,0px)))]";
export const operationalLegacyViewportClassName =
  "h-[var(--operational-embedded-height,max(0px,calc(100vh-var(--operational-notice-height,0px))))]";

const PersistentNoticeContext = createContext<{
  notice: ReactNode;
  height: number;
  portalActive: boolean;
  activeSlot?: symbol;
  publish: (id: symbol, notice: ReactNode) => void;
  mountSlot: (id: symbol) => () => void;
}>({
  notice: null,
  height: 0,
  portalActive: false,
  publish: () => {},
  mountSlot: () => () => {},
});

const OperationalPortalContext = createContext<HTMLElement | null>(null);
export const OperationalPortalScope = OperationalPortalContext.Provider;
// eslint-disable-next-line react-refresh/only-export-components -- The hook consumes the canonical portal context defined with its provider.
export function useOperationalPortalContainer() {
  return useContext(OperationalPortalContext);
}

// eslint-disable-next-line react-refresh/only-export-components -- Notice presentation and modal slots must consume the same canonical context.
export function useOperationalPersistentNotice() {
  const { notice, height } = useContext(PersistentNoticeContext);
  return { notice, height };
}

/** Publish presentation only; portal readers never repeat the private query. */
export function OperationalPersistentNotice({
  children,
  container,
}: {
  children: ReactNode;
  container?: HTMLElement | null;
}) {
  const { publish, portalActive } = useContext(PersistentNoticeContext);
  const [id] = useState(() => Symbol("persistent-notice"));
  useLayoutEffect(() => {
    publish(id, children);
    return () => publish(id, null);
  }, [children, publish, id]);
  const presentation = (
    <div
      data-operational-notice-presentation
      aria-hidden={portalActive || undefined}
      className={portalActive ? "invisible" : undefined}
    >
      {children}
    </div>
  );
  return container ? createPortal(presentation, container) : presentation;
}

/** The same notice belongs inside the active modal's focus and pointer scope. */
export function OperationalNoticeSlot({ busy = false }: { busy?: boolean }) {
  const { notice, mountSlot, activeSlot } = useContext(PersistentNoticeContext);
  const [id] = useState(() => Symbol("notice-slot"));
  const present = Boolean(notice);
  useLayoutEffect(
    () => (present ? mountSlot(id) : undefined),
    [mountSlot, present, id],
  );
  return present ? (
    <fieldset
      disabled={busy}
      aria-hidden={activeSlot !== id || undefined}
      data-operational-notice-slot
      className={`min-w-0 shrink-0 border-0 p-0 ${activeSlot !== id ? "invisible" : ""}`}
    >
      {notice}
    </fieldset>
  ) : null;
}

/** Only operational page roots consume this local notice-height variable. */
export function OperationalViewport({
  notice,
  children,
}: {
  notice: ReactNode;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const [notices, setNotices] = useState<Map<symbol, ReactNode>>(
    () => new Map(),
  );
  const publish = useCallback((id: symbol, notice: ReactNode) => {
    setNotices((previous) => {
      if (notice === null && !previous.has(id)) return previous;
      const next = new Map(previous);
      if (notice === null) next.delete(id);
      else next.set(id, notice);
      return next;
    });
  }, []);
  const persistentNotice = useMemo(
    () =>
      notices.size ? (
        <>
          {[...notices.values()].map((node, index) => (
            <Fragment key={index}>{node}</Fragment>
          ))}
        </>
      ) : null,
    [notices],
  );
  const [noticeHeight, setNoticeHeight] = useState(0);
  const [slots, setSlots] = useState<symbol[]>([]);
  const mountSlot = useCallback((id: symbol) => {
    setSlots((value) => [...value.filter((slot) => slot !== id), id]);
    return () => setSlots((value) => value.filter((slot) => slot !== id));
  }, []);
  const context = useMemo(
    () => ({
      notice: persistentNotice,
      height: persistentNotice ? noticeHeight : 0,
      portalActive: slots.length > 0,
      activeSlot: slots.at(-1),
      publish,
      mountSlot,
    }),
    [persistentNotice, noticeHeight, slots, mountSlot, publish],
  );

  useLayoutEffect(() => {
    const root = rootRef.current;
    const noticeElement = noticeRef.current;
    if (!root || !noticeElement) return;
    const update = () => {
      const height = Math.max(0, noticeElement.getBoundingClientRect().height);
      root.style.setProperty("--operational-notice-height", `${height}px`);
      setNoticeHeight((current) => (current === height ? current : height));
    };
    update();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(noticeElement);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <PersistentNoticeContext.Provider value={context}>
      <div ref={rootRef}>
        <div ref={noticeRef}>{notice}</div>
        {children}
      </div>
    </PersistentNoticeContext.Provider>
  );
}
