/* eslint-disable react-refresh/only-export-components -- Context and its hook are the single native-chat entry. */
import {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "convex/react";
import { useOperatorAccess } from "@/auth/sessionCredential";
import type {
  SharedChatScope,
  ChatTarget,
} from "@/convex/chat/nativeContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { ChatPanel } from "./ChatPanel";
import { chatConversation } from "./api";
import { createNativeChatFeedback } from "./useChatAlerts";

type Selection = {
  scope: SharedChatScope;
  target: ChatTarget;
  operatorIdentity: string;
};
const selectionKey = (selection: Pick<Selection, "scope" | "target">) =>
  JSON.stringify([selection.scope, selection.target]);
type Context = {
  openChat: (scope: SharedChatScope, target: ChatTarget) => void;
  closeChat: () => void;
  closeChatForScope: (scope: SharedChatScope) => void;
  activeScope: SharedChatScope | null;
  activeTarget: ChatTarget | null;
  activeThreadId: Id<"erpChatThreads"> | null;
  notifyArrival: () => void;
};
const NativeChatContext = createContext<Context | null>(null);
export function useNativeChat() {
  const value = useContext(NativeChatContext);
  if (!value) throw new Error("native_chat_provider_required");
  return value;
}
export function NativeChatProvider({ children }: { children: ReactNode }) {
  const access = useOperatorAccess();
  const operatorIdentity = JSON.stringify([access.credential, access.operator]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [resolved, setResolved] = useState<{
    key: string;
    id: Id<"erpChatThreads"> | null;
  } | null>(null);
  const selectedUnit =
    selection?.scope.audience === "operator" ? selection.scope.unit : undefined;
  const visible =
    selection &&
    (selection.scope.audience === "customer" ||
      (access.ready &&
        access.credential === selection.scope.credential &&
        selection.operatorIdentity === operatorIdentity &&
        Boolean(
          access.operator?.units.some(
            (unit) => unit === "*" || unit === selectedUnit,
          ),
        )))
      ? selection
      : null;
  const feedback = useRef<ReturnType<typeof createNativeChatFeedback> | null>(
    null,
  );
  useEffect(() => {
    const current = createNativeChatFeedback();
    feedback.current = current;
    const activate = () => current.activate();
    document.addEventListener("pointerdown", activate, { passive: true });
    document.addEventListener("keydown", activate);
    document.addEventListener("click", activate);
    return () => {
      document.removeEventListener("pointerdown", activate);
      document.removeEventListener("keydown", activate);
      document.removeEventListener("click", activate);
      current.dispose();
      if (feedback.current === current) feedback.current = null;
    };
  }, []);
  const openChat = useCallback(
    (scope: SharedChatScope, target: ChatTarget) => {
      setSelection({ scope, target, operatorIdentity });
    },
    [operatorIdentity],
  );
  const closeChat = useCallback(() => setSelection(null), []);
  const closeChatForScope = useCallback((scope: SharedChatScope) => {
    setSelection((current) =>
      current && JSON.stringify(current.scope) === JSON.stringify(scope)
        ? null
        : current,
    );
  }, []);
  const notifyArrival = useCallback(() => feedback.current?.notify(), []);
  const onResolved = useCallback(
    (key: string, id: Id<"erpChatThreads"> | null) =>
      setResolved((current) =>
        current?.key === key && current.id === id ? current : { key, id },
      ),
    [],
  );
  const onUnavailable = useCallback((key: string) => {
    setSelection((current) =>
      current && selectionKey(current) === key ? null : current,
    );
  }, []);
  const visibleKey = visible ? selectionKey(visible) : null;
  const value = useMemo<Context>(
    () => ({
      openChat,
      closeChat,
      closeChatForScope,
      notifyArrival,
      activeScope: visible?.scope ?? null,
      activeTarget: visible?.target ?? null,
      activeThreadId: resolved?.key === visibleKey ? resolved.id : null,
    }),
    [
      openChat,
      closeChat,
      closeChatForScope,
      notifyArrival,
      visible,
      resolved,
      visibleKey,
    ],
  );
  return (
    <NativeChatContext.Provider value={value}>
      {children}
      {visible && (
        <NativeChatReadBoundary
          key={visibleKey}
          onUnavailable={() => onUnavailable(visibleKey!)}
        >
          <ResolvedChat
            selection={visible}
            onClose={closeChat}
            onResolved={onResolved}
            onUnavailable={onUnavailable}
          />
        </NativeChatReadBoundary>
      )}
    </NativeChatContext.Provider>
  );
}
class NativeChatReadBoundary extends Component<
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
function ResolvedChat({
  selection,
  onClose,
  onResolved,
  onUnavailable,
}: {
  selection: Selection;
  onClose: () => void;
  onResolved: (key: string, id: Id<"erpChatThreads"> | null) => void;
  onUnavailable: (key: string) => void;
}) {
  const key = selectionKey(selection);
  const conversation = useQuery(chatConversation, {
    scope: selection.scope,
    target: selection.target,
  });
  useEffect(() => {
    if (conversation === null) onUnavailable(key);
    else onResolved(key, conversation?.threadId ?? null);
  }, [conversation, key, onResolved, onUnavailable]);
  if (conversation === null) return null;
  return (
    <ChatPanel
      scope={selection.scope}
      target={selection.target}
      onClose={onClose}
    />
  );
}
