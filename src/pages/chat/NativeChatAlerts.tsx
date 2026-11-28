import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { MessageCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SharedChatScope } from "@/convex/chat/nativeContracts";
import { OperationalReadingSurface } from "@/pages/dashboard/_components/OperationalReadingSurface";
import {
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { useNativeChat } from "./NativeChatProvider";
import { useChatAlerts, type NativeChatArrival } from "./useChatAlerts";
import { useAdministrativeArrivalHost } from "@/pages/dashboard/_components/AdministrativeArrivalPlacement";

export function NativeChatAlerts({ scope }: { scope: SharedChatScope | null }) {
  const { closeChatForScope } = useNativeChat();
  return (
    <AlertReadBoundary
      key={JSON.stringify(scope)}
      onUnavailable={() => {
        if (scope) closeChatForScope(scope);
      }}
    >
      <AlertsForScope scope={scope} />
    </AlertReadBoundary>
  );
}
class AlertReadBoundary extends Component<
  { children: ReactNode; onUnavailable: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onUnavailable();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function AlertsForScope({ scope }: { scope: SharedChatScope | null }) {
  const homeHost = useAdministrativeArrivalHost();
  const audience = scope?.audience;
  const credential = scope?.credential;
  const unit = scope?.audience === "operator" ? scope.unit : undefined;
  const stableScope = useMemo<SharedChatScope | null>(
    () =>
      !credential
        ? null
        : audience === "customer"
          ? { audience, credential }
          : audience === "operator" && unit
            ? { audience, credential, unit }
            : null,
    [audience, credential, unit],
  );
  const scopeKey = stableScope ? JSON.stringify(stableScope) : "";
  const {
    openChat,
    closeChatForScope,
    activeScope,
    activeThreadId,
    activeTarget,
    notifyArrival,
  } = useNativeChat();
  const [notice, setNotice] = useState<{
    scopeKey: string;
    entries: NativeChatArrival[];
  }>({ scopeKey: "", entries: [] });
  const [dismissed, setDismissed] = useState<{
    scopeKey: string;
    sequences: Record<string, number>;
  }>({ scopeKey: "", sequences: {} });
  const arrived = useCallback(
    (entries: NativeChatArrival[]) => {
      setNotice((previous) => {
        const merged = new Map(
          (previous.scopeKey === scopeKey ? previous.entries : []).map(
            (entry) => [entry.threadId, entry],
          ),
        );
        for (const entry of entries) merged.set(entry.threadId, entry);
        return {
          scopeKey,
          entries: [...merged.values()].sort((a, b) => b.at - a.at),
        };
      });
      notifyArrival();
    },
    [scopeKey, notifyArrival],
  );
  const data = useChatAlerts(stableScope, arrived);
  useEffect(() => {
    if (!stableScope) return;
    return () => closeChatForScope(stableScope);
  }, [stableScope, closeChatForScope]);
  useEffect(() => {
    if (stableScope && data?.available === false)
      closeChatForScope(stableScope);
  }, [stableScope, data?.available, closeChatForScope]);
  if (
    !stableScope ||
    !data?.available ||
    (stableScope.audience === "operator" && homeHost?.label === "A corrigir")
  )
    return null;
  const current = new Map(
    data.arrivals.map((entry) => [entry.threadId, entry]),
  );
  const sameScope = activeScope && JSON.stringify(activeScope) === scopeKey;
  const viewing = (entry: NativeChatArrival) =>
    sameScope &&
    (activeThreadId === entry.threadId ||
      (activeTarget &&
        JSON.stringify(activeTarget) === JSON.stringify(entry.target)));
  const entriesByThread = new Map(
    (notice.scopeKey === scopeKey ? notice.entries : [])
      .filter((entry) => {
        const latest = current.get(entry.threadId);
        return latest?.pending && !viewing(entry);
      })
      .map((entry) => [entry.threadId, entry]),
  );
  const customerUnread =
    stableScope.audience === "customer"
      ? data.arrivals.filter((entry) => entry.pending && !viewing(entry))
      : [];
  // On return, an unread reply is visible without replaying old sounds. X
  // minimizes the notice only; the compact counter stays until actual reading.
  for (const entry of customerUnread) {
    const dismissedSeq =
      dismissed.scopeKey === scopeKey
        ? (dismissed.sequences[entry.threadId] ?? 0)
        : 0;
    if (entry.lastIncomingSeq > dismissedSeq)
      entriesByThread.set(entry.threadId, entry);
  }
  const entries = [...entriesByThread.values()].sort((a, b) => b.at - a.at);
  if (!entries.length) {
    if (!customerUnread.length) return null;
    const count = customerUnread.reduce(
      (sum, entry) => sum + entry.unreadCount,
      0,
    );
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={`${count} ${count === 1 ? "mensagem não lida" : "mensagens não lidas"}. Abrir conversa`}
        className="fixed top-1/2 right-3 z-[240] h-11 w-11 -translate-y-1/2 rounded-full border-[#aaa995] bg-background text-[#596442] shadow-md dark:text-[#d6dfbd]"
        onClick={() =>
          openChat(stableScope, {
            kind: "thread",
            threadId: customerUnread[0].threadId,
          })
        }
      >
        <MessageCircle aria-hidden className="h-5 w-5" />
        <span
          aria-hidden
          className="absolute -top-1 -right-1 min-w-5 rounded-full bg-[#f04a2a] px-1 text-xs font-bold text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      </Button>
    );
  }
  return (
    <div className="pointer-events-none fixed top-1/2 left-1/2 z-[240] w-full max-w-md -translate-x-1/2 -translate-y-1/2 px-3">
      <OperationalReadingSurface>
        <aside
          role="alert"
          aria-label="Nova mensagem no chat"
          className={`pointer-events-auto max-h-[min(65dvh,28rem)] overflow-y-auto overscroll-contain rounded-[16px] border border-[#aaa995] bg-background p-4 text-foreground shadow-lg dark:border-[#898776] ${catalogReadingTextClassName}`}
        >
          <div className="flex items-center gap-2">
            <MessageCircle
              aria-hidden
              className="h-5 w-5 shrink-0 text-[#f04a2a]"
            />
            <h2 className={`min-w-0 flex-1 ${catalogPanelTitleClassName}`}>
              {entries.length === 1 ? "Nova mensagem" : "Novas mensagens"}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Dispensar aviso de mensagem"
              className="h-11 w-11 shrink-0"
              onClick={() => {
                setNotice({ scopeKey, entries: [] });
                setDismissed((previous) => ({
                  scopeKey,
                  sequences: {
                    ...(previous.scopeKey === scopeKey
                      ? previous.sequences
                      : {}),
                    ...Object.fromEntries(
                      entries.map((entry) => [
                        entry.threadId,
                        entry.lastIncomingSeq,
                      ]),
                    ),
                  },
                }));
              }}
            >
              <X aria-hidden className="h-5 w-5" />
            </Button>
          </div>
          <div className="space-y-3">
            {entries.map((entry) => (
              <section
                key={`${entry.threadId}:${entry.lastIncomingSeq}`}
                className="min-w-0 border-t border-border pt-3"
              >
                <p className="break-words font-bold">
                  {stableScope.audience === "customer"
                    ? "Alvorada"
                    : entry.name}
                </p>
                <p className="line-clamp-2 break-words">{entry.preview}</p>
                <Button
                  type="button"
                  className="mt-2 min-h-11 w-full font-bold"
                  onClick={() =>
                    openChat(stableScope, {
                      kind: "thread",
                      threadId: entry.threadId,
                    })
                  }
                >
                  {stableScope.audience === "operator"
                    ? "Responder"
                    : "Abrir conversa"}
                </Button>
              </section>
            ))}
          </div>
        </aside>
      </OperationalReadingSurface>
    </div>
  );
}
