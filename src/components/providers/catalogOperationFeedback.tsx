/* eslint-disable react-refresh/only-export-components -- The provider and hook share one operation-feedback context. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { connectOperationToastHost } from "./operationToast";
import {
  CatalogOperationFeedback,
  catalogSuccessDurationMs,
  type CatalogOperationFeedbackKind,
} from "@/pages/catalog/_components/CheckoutSaveFeedback";

export type CatalogOperationFeedbackRequest = {
  kind: CatalogOperationFeedbackKind;
  message: string;
  emphasis?: string;
  source?: HTMLElement | null;
  action?: {
    label: string;
    dismissible?: boolean;
    run: () => Promise<{
      kind: CatalogOperationFeedbackKind;
      message: string;
      retryable?: boolean;
    }>;
  };
};
type Appearance = { scale: string; dark: boolean };
type Notice = CatalogOperationFeedbackRequest & {
  owner: string;
  token: number;
  appearance: Appearance;
  container: HTMLElement | null;
};
type Channel = {
  show: (owner: string, request: CatalogOperationFeedbackRequest) => number;
  clear: (owner: string, token?: number) => void;
  release: (owner: string) => void;
};
const OperationFeedbackContext = createContext<Channel | null>(null);

function feedbackOrigin(source?: HTMLElement | null) {
  return source !== undefined
    ? source
    : typeof document !== "undefined" &&
        document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
}

function readAppearance(source?: HTMLElement | null): Appearance {
  const origin = feedbackOrigin(source);
  const scale = origin
    ? getComputedStyle(origin).getPropertyValue("--catalog-text-scale").trim()
    : "";
  const numericScale = Number(scale);
  return {
    scale: Number.isFinite(numericScale) && numericScale > 0 ? scale : "1",
    dark: Boolean(origin?.closest(".dark")),
  };
}

function useFeedbackChannel() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const active = useRef<Notice | null>(null);
  const sequence = useRef(0);
  const show = useCallback(
    (owner: string, request: CatalogOperationFeedbackRequest) => {
      const previous = active.current;
      const appearance =
        request.source !== undefined ||
        request.kind === "loading" ||
        !previous ||
        (previous.owner !== owner && previous.kind !== "loading")
          ? readAppearance(request.source)
          : previous.appearance;
      const next: Notice = {
        kind: request.kind,
        message: request.message,
        emphasis: request.emphasis,
        action: request.action,
        owner,
        token: ++sequence.current,
        appearance,
        container:
          request.source !== undefined ||
          request.kind === "loading" ||
          !previous ||
          previous.owner !== owner
            ? (feedbackOrigin(request.source)?.closest<HTMLElement>(
                '[role="dialog"], [role="alertdialog"]',
              ) ?? null)
            : previous.container,
      };
      active.current = next;
      setNotice(next);
      return next.token;
    },
    [],
  );
  const clear = useCallback((owner: string, token?: number) => {
    const current = active.current;
    if (
      !current ||
      current.owner !== owner ||
      (token !== undefined && current.token !== token)
    )
      return;
    active.current = null;
    setNotice(null);
  }, []);
  const release = useCallback(
    (owner: string) => {
      const current = active.current;
      if (current?.owner !== owner) return;
      if (current.kind === "error" || current.kind === "loading") {
        clear(owner, current.token);
      } else if (
        current.kind === "success" &&
        current.action?.dismissible &&
        current.container
      ) {
        const detached = { ...current, container: null };
        active.current = detached;
        setNotice(detached);
      }
    },
    [clear],
  );
  const { kind, owner, token, action } = notice ?? {};
  useEffect(() => {
    if (!owner || token === undefined || (kind !== "success" && kind !== "info"))
      return;
    const timer = window.setTimeout(
      () => clear(owner, token),
      action ? 8000 : catalogSuccessDurationMs,
    );
    return () => window.clearTimeout(timer);
  }, [kind, owner, token, action, clear]);
  const channel = useMemo(
    () => ({ show, clear, release }),
    [show, clear, release],
  );
  return { notice, channel };
}

function viewportMetrics() {
  if (typeof window === "undefined") return { height: 0, keyboardInset: 0 };
  const visual = window.visualViewport;
  const height = visual?.height ?? window.innerHeight;
  return {
    height,
    keyboardInset: Math.max(
      0,
      window.innerHeight - height - (visual?.offsetTop ?? 0),
    ),
  };
}

function OperationFeedbackHost({
  notice,
  clear,
  publish,
}: {
  notice: Notice | null;
  clear: Channel["clear"];
  publish: Channel["show"];
}) {
  const clickedActions = useRef(new Set<number>());
  const [metrics, setMetrics] = useState(viewportMetrics);
  const visible = Boolean(notice);
  useEffect(() => {
    if (!visible) return;
    const refresh = () => setMetrics(viewportMetrics());
    const visual = window.visualViewport;
    refresh();
    visual?.addEventListener("resize", refresh);
    visual?.addEventListener("scroll", refresh);
    window.addEventListener("resize", refresh);
    return () => {
      visual?.removeEventListener("resize", refresh);
      visual?.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, [visible]);
  if (typeof document === "undefined") return null;
  const appearanceStyle = {
    "--catalog-text-scale": notice?.appearance.scale ?? "1",
    "--catalog-feedback-text": "calc(16px * var(--catalog-text-scale))",
  } as CSSProperties;
  const canDismiss =
    notice?.kind === "error" ||
    (notice?.kind === "success" && notice.action?.dismissible);
  const container =
    canDismiss && notice?.container?.isConnected ? notice.container : null;
  const feedback = (
    <CatalogOperationFeedback
      kind={notice?.kind ?? "success"}
      message={notice?.message ?? null}
      emphasis={notice?.emphasis}
      action={
        notice?.action
          ? {
              label: notice.action.label,
              onClick: () => {
                if (!notice.action || clickedActions.current.has(notice.token))
                  return;
                clickedActions.current.add(notice.token);
                const action = notice.action;
                publish(notice.owner, {
                  kind: "loading",
                  message: "Enviando impressão ao caixa...",
                });
                void action
                  .run()
                  .then((result) =>
                    publish(notice.owner, {
                      kind: result.kind,
                      message: result.message,
                      ...(result.retryable
                        ? { action: { ...action, label: "Tentar novamente" } }
                        : {}),
                    }),
                  )
                  .catch(() =>
                    publish(notice.owner, {
                      kind: "error",
                      message:
                        "Não foi possível confirmar o envio. Tente novamente.",
                      action: { ...action, label: "Tentar novamente" },
                    }),
                  );
              },
            }
          : undefined
      }
      viewportMetrics={metrics}
      onDismiss={
        canDismiss && notice
          ? () => clear(notice.owner, notice.token)
          : undefined
      }
    />
  );
  return createPortal(
    // Keep the live region mounted before a modal opens: Radix hideOthers preserves it.
    <div
      data-catalog-operation-feedback-host
      aria-live="polite"
      className={notice?.appearance.dark ? "dark" : undefined}
      style={appearanceStyle}
    >
      {container
        ? createPortal(
            // The close control must belong to the publishing modal's pointer/focus scope.
            <div
              data-catalog-operation-feedback-presentation
              className={notice?.appearance.dark ? "dark" : undefined}
              style={appearanceStyle}
            >
              {feedback}
            </div>,
            container,
          )
        : feedback}
    </div>,
    document.body,
  );
}

export function CatalogOperationFeedbackProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { notice, channel } = useFeedbackChannel();
  const toastOwner = useId();
  useLayoutEffect(() => {
    let current: { id: string | number; token: number } | undefined;
    return connectOperationToastHost({
      show(id, request) {
        current = { id, token: channel.show(toastOwner, request) };
      },
      dismiss(id) {
        if (current && (id === undefined || id === current.id))
          channel.clear(toastOwner, current.token);
      },
    });
  }, [channel, toastOwner]);
  return (
    <OperationFeedbackContext.Provider value={channel}>
      {children}
      <OperationFeedbackHost
        notice={notice}
        clear={channel.clear}
        publish={channel.show}
      />
    </OperationFeedbackContext.Provider>
  );
}

export function useCatalogOperationFeedback() {
  const shared = useContext(OperationFeedbackContext);
  const fallback = useFeedbackChannel();
  const {
    show: publish,
    clear: clearNotice,
    release,
  } = shared ?? fallback.channel;
  const owner = useId();
  const mounted = useRef(true);
  const show = useCallback(
    (request: CatalogOperationFeedbackRequest) =>
      mounted.current ? publish(owner, request) : 0,
    [publish, owner],
  );
  const clear = useCallback(
    (token?: number) => {
      if (mounted.current) clearNotice(owner, token);
    },
    [clearNotice, owner],
  );
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      release(owner);
    };
  }, [release, owner]);
  return {
    show,
    clear,
    node: shared ? null : (
      <OperationFeedbackHost
        notice={fallback.notice}
        clear={fallback.channel.clear}
        publish={fallback.channel.show}
      />
    ),
  };
}
