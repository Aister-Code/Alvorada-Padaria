import { useState } from "react";
import { useQuery } from "convex/react";
import { ChevronRight, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { chatContext, type SharedChatScope } from "@/pages/chat/api";
import { useNativeChat } from "@/pages/chat/NativeChatProvider";
import { OperationalDialog } from "./OperationalDialog";
import OperationalDock, { type OperationalAction } from "./OperationalDock";
import {
  agendaModuleSnapshot,
  orderModuleSnapshot,
} from "../_lib/navigationApi";
import { useModuleNovelty } from "../_lib/moduleNovelty";
import { agendaRange, type AgendaView } from "../_lib/agenda";
import type { InterfaceScale } from "./InterfaceScalePopover";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
import { CashierHomeShortcut } from "./CashierHomeModules";
import { operationalMenuRowClassName } from "./OperationalMenuSection";

type MessagesPresentation = "signal" | "contents" | "shortcut" | "icon";

export function MainOperationalOverview({
  credential,
  unit,
  presentation = "signal",
}: {
  credential: string;
  unit: string;
  presentation?: MessagesPresentation;
}) {
  const messages = (
    <AdministrativeReadBoundary
      scopeKey={JSON.stringify([credential, unit, "home-messages"])}
      fallback={
        presentation === "contents" ? (
          <p role="status">Mensagens indisponíveis no momento.</p>
        ) : presentation === "shortcut" ? (
          <CashierHomeShortcut label="Mensagens" icon={MessageCircle} disabled />
        ) : presentation === "icon" ? (
          <MessagesHeaderShortcut disabled />
        ) : (
          <MessagesSignal disabled />
        )
      }
    >
      <MessagesSummary
        scope={{ audience: "operator", credential, unit }}
        presentation={presentation}
      />
    </AdministrativeReadBoundary>
  );
  if (presentation === "shortcut" || presentation === "icon") return messages;
  return (
    <section
      aria-label="Avisos do atendimento"
      data-operational-home
      className="mb-2 space-y-3"
    >
      {messages}
    </section>
  );
}
function MessagesHeaderShortcut({ disabled, onClick }: { disabled: boolean; onClick?: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon" aria-label="Conversas" disabled={disabled}
      className="size-11 shrink-0 rounded-full text-[#9ce9b8] hover:bg-white/10 hover:text-[#9ce9b8]" onClick={onClick}>
      <MessageCircle aria-hidden="true" className="size-5" />
    </Button>
  );
}
function MessagesSignal({
  count,
  disabled,
  onClick,
}: {
  count?: number;
  disabled: boolean;
  onClick?: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      aria-label="Mensagens do atendimento"
      onClick={onClick}
      className="h-auto min-h-[62px] min-w-0 justify-between gap-2 whitespace-normal rounded-xl bg-[#e7f0f5] px-3 text-[#226983] dark:bg-[#25383f] dark:text-[#91cde5]"
    >
      <span className="min-w-0 font-semibold">Mensagens</span>
      <strong className="ml-auto tabular-nums">{count ?? "—"}</strong>
    </Button>
  );
}
function MessagesSummary({
  scope,
  presentation,
}: {
  scope: SharedChatScope;
  presentation: MessagesPresentation;
}) {
  const [open, setOpen] = useState(false);
  const { openChat } = useNativeChat();
  const data = useQuery(chatContext, { scope });
  const pending = data?.arrivals.filter((entry) => entry.pending) ?? [];
  const contents = !data?.available ? (
    <p role="status">
      {data === undefined
        ? "Carregando…"
        : "Mensagens indisponíveis no momento."}
    </p>
  ) : pending.length === 0 ? (
    <p>Nenhuma conversa aguardando atendimento.</p>
  ) : (
    pending.map((entry) => (
      <Button
        key={entry.threadId}
        type="button"
        variant="ghost"
        className="h-auto min-h-16 w-full justify-between gap-2 whitespace-normal border-b border-border/60 px-2 text-left"
        onClick={() => {
          setOpen(false);
          openChat(scope, { kind: "thread", threadId: entry.threadId });
        }}
      >
        <span className="min-w-0">
          <strong className="block break-words">{entry.name}</strong>
          <span className="block break-words text-muted-foreground">
            {entry.preview || "Mensagem com mídia"}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </Button>
    ))
  );
  if (presentation === "contents")
    return <div className="min-w-0 py-1">{contents}</div>;
  return (
    <>
      {presentation === "shortcut" ? (
        <CashierHomeShortcut
          label="Mensagens"
          icon={MessageCircle}
          disabled={!data?.available}
          onClick={() => setOpen(true)}
        />
      ) : presentation === "icon" ? (
        <MessagesHeaderShortcut disabled={!data?.available} onClick={() => setOpen(true)} />
      ) : (
        <MessagesSignal
          disabled={!data?.available}
          count={data?.available ? pending.length : undefined}
          onClick={() => setOpen(true)}
        />
      )}
      <OperationalDialog
        compact
        open={open}
        title="Mensagens"
        onClose={() => setOpen(false)}
      >
        {contents}
      </OperationalDialog>
    </>
  );
}

export function DashboardNavigationDock({
  actions,
  credential,
  operatorId,
  unit,
  view,
  scale,
  inline,
  compact,
}: {
  actions: OperationalAction[];
  credential: string;
  operatorId: string;
  unit: string;
  view: AgendaView;
  scale: InterfaceScale;
  inline?: boolean;
  compact?: "inline";
}) {
  const orders = useQuery(orderModuleSnapshot, { credential, unit });
  const range = agendaRange(view);
  const agenda = useQuery(agendaModuleSnapshot, {
    credential,
    unit,
    ...range,
    scope: view.scope,
  });
  const orderNovelty = useModuleNovelty(
    JSON.stringify([operatorId, unit, "orders"]),
    orders,
  );
  const agendaNovelty = useModuleNovelty(
    JSON.stringify([operatorId, unit, "agenda", range, view.scope]),
    agenda,
  );
  const withCounters = actions.map((action) => {
    const snapshot =
      action.label === "Pedidos"
        ? orders
        : action.label === "Agenda"
          ? agenda
          : undefined;
    const novelty = action.label === "Pedidos" ? orderNovelty : agendaNovelty;
    if (action.label !== "Pedidos" && action.label !== "Agenda") return action;
    return {
      ...action,
      counter: {
        count: snapshot?.total,
        limited: snapshot?.limited,
        newCount: novelty.newCount,
        description:
          action.label === "Pedidos"
            ? "pedidos no contexto autorizado"
            : "compromissos em aberto no período da Agenda",
      },
      onClick: () => {
        novelty.observe();
        action.onClick?.();
      },
    };
  });
  return <OperationalDock primaryActions={withCounters} scale={scale} inline={inline} compact={compact} />;
}

export function DashboardMenuActions({ actions, close }: { actions: OperationalAction[]; close: () => void }) {
  return actions.map(({ label, icon: Icon, counter, onClick }) => (
    <Button key={label} type="button" variant="ghost" aria-label={label} className={operationalMenuRowClassName}
      aria-description={counter?.count != null ? `${counter.count} ${counter.description}${counter.newCount > 0 ? `, ${counter.newCount} novos` : ""}` : undefined}
      onClick={() => { close(); onClick?.(); }}>
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">{label}</span>
      {counter?.count != null && (
        <span className="shrink-0 rounded-md bg-muted px-1.5 font-bold tabular-nums" aria-hidden="true">
          {counter.count}{counter.limited && "+"}
          {counter.newCount > 0 && <span className="ml-1 text-primary">+{counter.newCount}</span>}
        </span>
      )}
    </Button>
  ));
}
