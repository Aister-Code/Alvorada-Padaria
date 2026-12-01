import { useEffect, useId, useRef, useState, type ReactElement } from "react";
import { useQuery } from "convex/react";
import { Popover, Tabs } from "radix-ui";
import { ChevronDown, MessageCircle, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { MetaWhatsAppInbox } from "@/pages/whatsapp/MetaWhatsAppInbox";
import { OperationalQueueCounter } from "@/pages/dashboard/_components/OperationalQueueCounter";
import { OperationalReadingSurface } from "@/pages/dashboard/_components/OperationalReadingSurface";
import { OperationalOrderContact } from "./OperationalOrderContact";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "./CatalogChoicePrimitives";
import {
  stageConversationsAvailable,
  stageConversationsPage,
  type StageConversation,
  type StageConversationSelection,
} from "./useStageConversations";

type Props = {
  credential: string;
  unit: string;
  selection: StageConversationSelection;
  label: string;
  pending?: boolean;
  disabled?: boolean;
  className?: string;
  showLabel?: boolean;
  triggerLabel?: string;
  counter?: { count: number | undefined; limited?: boolean };
  whatsapp?: { onStartOrder?: () => void; onConfigure?: () => void };
};
type Group = {
  recipientKey: string;
  name: string;
  contacts: StageConversation[];
};
function orderKey(contact: StageConversation) {
  return contact.order.kind === "catalog"
    ? `catalog:${contact.order.requestId}`
    : `presencial:${contact.order.pedidoId}`;
}
function groups(rows: StageConversation[]) {
  const byRecipient = new Map<string, Group>();
  for (const row of rows) {
    const group = byRecipient.get(row.recipientKey) ?? {
      recipientKey: row.recipientKey,
      name: row.name,
      contacts: [],
    };
    const index = group.contacts.findIndex(
      (contact) => orderKey(contact) === orderKey(row),
    );
    if (index >= 0) group.contacts[index] = row;
    else group.contacts.push(row);
    byRecipient.set(row.recipientKey, group);
  }
  return [...byRecipient.values()];
}

export function OperationalStageConversations(props: Props): ReactElement | null {
  return props.whatsapp
    ? <DeliveryConversations {...props} />
    : <ConversationPopover {...props} />;
}

function DeliveryConversations(props: Props) {
  const unread = useQuery(api.ojc.whatsapp.metaUnread, {
    credential: props.credential, unit: props.unit,
  });
  return <ConversationPopover {...props} whatsappUnread={unread} />;
}

/** DEC-337 and DEC-616 use the same trigger and the authorized stage directory. */
function ConversationPopover(props: Props & { whatsappUnread?: number }) {
  const available = useQuery(stageConversationsAvailable, {
    credential: props.credential,
    unit: props.unit,
  });
  const [open, setOpen] = useState(false);
  if (!available && !props.whatsapp) return null;
  const count = props.whatsappUnread ?? 0;
  const badge = count > 99 ? "99+" : String(count);
  const unreadDescription = count > 99
    ? "100 ou mais mensagens não lidas no WhatsApp"
    : `${count} ${count === 1 ? "mensagem não lida" : "mensagens não lidas"} no WhatsApp`;
  const directory = available && (
    <Directory
      key={JSON.stringify([props.credential, props.unit, props.selection])}
      {...props}
    />
  );
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant={props.showLabel && !props.triggerLabel ? "contextual" : "ghost"}
          size={props.triggerLabel || props.showLabel || props.counter ? "default" : "icon"}
          disabled={
            !props.whatsapp && (
              props.disabled || Boolean(props.counter && props.counter.count === undefined)
            )
          }
          aria-label={props.triggerLabel ?? `Conversas de ${props.label}`}
          aria-description={
            count > 0 ? unreadDescription : props.counter
              ? props.counter.count === undefined
                ? "Contagem indisponível"
                : `${props.counter.count} conversas pendentes`
              : undefined
          }
          title={`Conversas de ${props.label}`}
          className={props.triggerLabel
            ? `relative ${props.className ?? ""}`
            : `relative min-h-11 shrink-0 ${props.counter ? "h-auto px-0 text-[#166b42] dark:text-[#8fe4b2]" : props.showLabel ? "gap-2 rounded-xl px-3" : "h-11 w-11 rounded-full text-current"} ${props.className ?? ""}`}
        >
          {props.counter ? (
            <OperationalQueueCounter icon={MessageCircle} {...props.counter} />
          ) : (
            <MessageCircle
              aria-hidden="true"
              data-operational-conversation-icon
              className="h-5 w-5 text-[color:var(--operational-conversation-color,#166b42)] dark:text-[color:var(--operational-conversation-color,#8fe4b2)]"
            />
          )}
          {props.triggerLabel ?? (props.showLabel && "Mensagens")}
          {count > 0 && (
            <span
              aria-hidden="true"
              data-whatsapp-unread
              className="absolute right-0 top-0 min-w-4 rounded-full bg-[#a03923] px-1 text-center text-xs font-bold leading-4 text-white tabular-nums dark:bg-[#ffad93] dark:text-[#422110]"
            >{badge}</span>
          )}
          {count === 0 && props.pending && !props.counter && (
            <span
              aria-hidden="true"
              data-stage-contact-pending="true"
              className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#f04a2a] ring-2 ring-background"
            />
          )}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <OperationalReadingSurface>
          <Popover.Content
            align="end"
            sideOffset={6}
            collisionPadding={8}
            aria-label={`Conversas de ${props.label}`}
            className={`z-[180] max-h-[min(75dvh,var(--radix-popover-content-available-height))] w-[min(24rem,calc(100vw-24px))] overflow-y-auto overscroll-contain rounded-[14px] border border-[#aaa995] bg-white p-3 text-[#26281f] shadow-lg dark:border-[#898776] dark:bg-card dark:text-[#f7f2ec] ${catalogReadingTextClassName}`}
          >
            <div className="sticky top-0 z-10 flex min-w-0 items-center gap-2 bg-white pb-2 dark:bg-card">
              <h2
                className={`min-w-0 flex-1 break-words ${catalogSectionTitleClassName}`}
              >
                {props.whatsapp ? "Conversas" : `Conversas · ${props.label}`}
              </h2>
              <Popover.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  aria-label="Fechar conversas"
                >
                  <X aria-hidden="true" className="h-5 w-5" />
                </Button>
              </Popover.Close>
            </div>
            {open && (props.whatsapp ? (
              <Tabs.Root defaultValue="whatsapp">
                <Tabs.List aria-label="Canal de conversa" className="mb-2 flex flex-wrap gap-2">
                  <Tabs.Trigger value="whatsapp" asChild>
                    <Button type="button" variant="outline" className="min-h-11 gap-2 data-[state=active]:bg-accent">
                      WhatsApp
                      {count > 0 && <span className="font-bold tabular-nums" aria-label={unreadDescription}>{badge}</span>}
                    </Button>
                  </Tabs.Trigger>
                  <Tabs.Trigger value="orders" asChild>
                    <Button type="button" variant="outline" className="min-h-11 gap-2 data-[state=active]:bg-accent">
                      Pedidos da etapa
                      {props.pending && <span className="size-2 rounded-full bg-[#f04a2a]" aria-label="Conversas pendentes na etapa" />}
                    </Button>
                  </Tabs.Trigger>
                </Tabs.List>
                <Tabs.Content value="whatsapp">
                  <MetaWhatsAppInbox
                    credential={props.credential}
                    unit={props.unit}
                    inline
                    onStartOrder={props.whatsapp.onStartOrder}
                    onConfigure={props.whatsapp.onConfigure && (() => {
                      setOpen(false);
                      props.whatsapp?.onConfigure?.();
                    })}
                  />
                </Tabs.Content>
                <Tabs.Content value="orders">
                  {directory || <p role="status" className="py-2">Conversas da etapa indisponíveis.</p>}
                </Tabs.Content>
              </Tabs.Root>
            ) : directory)}
          </Popover.Content>
        </OperationalReadingSurface>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Directory(props: Props) {
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [pages, setPages] = useState<
    Record<number, { rows: StageConversation[]; next: string | null }>
  >({});
  const [selected, setSelected] = useState<string | null>(null);
  const rows = Object.entries(pages)
    .sort(([a], [b]) => Number(a) - Number(b))
    .flatMap(([, page]) => page.rows);
  const contacts = groups(rows);
  const nameCounts = new Map<string, number>();
  for (const group of contacts) {
    const name = group.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  const last = pages[cursors.length - 1];
  return (
    <div className="min-w-0 space-y-1">
      {cursors.map((cursor, index) => (
        <Page
          key={`${index}:${cursor}`}
          {...props}
          cursor={cursor}
          onData={(data) =>
            setPages((current) => {
              const next = data.isDone ? null : data.continueCursor;
              const previous = current[index];
              return previous &&
                JSON.stringify(previous.rows) === JSON.stringify(data.page) &&
                previous.next === next
                ? current
                : { ...current, [index]: { rows: data.page, next } };
            })
          }
        />
      ))}
      {contacts.map((group) => (
        <Client
          key={group.recipientKey}
          group={group}
          ambiguousName={
            (nameCounts.get(
              group.name
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLocaleLowerCase("pt-BR"),
            ) ?? 0) > 1
          }
          open={selected === group.recipientKey}
          onToggle={() =>
            setSelected((value) =>
              value === group.recipientKey ? null : group.recipientKey,
            )
          }
          credential={props.credential}
          unit={props.unit}
        />
      ))}
      {last && !rows.length && (
        <p className="py-3">
          Nenhum cliente com conversa disponível nesta etapa.
        </p>
      )}
      {last?.next && (
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 w-full"
          onClick={() => setCursors((current) => [...current, last.next!])}
        >
          Ver mais clientes
        </Button>
      )}
    </div>
  );
}
function Page({
  credential,
  unit,
  selection,
  cursor,
  onData,
}: Props & {
  cursor: string | null;
  onData: (data: {
    page: StageConversation[];
    isDone: boolean;
    continueCursor: string;
  }) => void;
}) {
  const data = useQuery(stageConversationsPage, {
    credential,
    unit,
    selection,
    paginationOpts: { numItems: 20, cursor },
  });
  // Query changes flow through a child effect so reactive updates never write parent state during render.
  return data ? (
    <PageData data={data} onData={onData} />
  ) : (
    <p role="status" className="py-2">
      Carregando…
    </p>
  );
}

function PageData({
  data,
  onData,
}: {
  data: { page: StageConversation[]; isDone: boolean; continueCursor: string };
  onData: (data: {
    page: StageConversation[];
    isDone: boolean;
    continueCursor: string;
  }) => void;
}) {
  usePageData(data, onData);
  return null;
}

function usePageData(
  data: { page: StageConversation[]; isDone: boolean; continueCursor: string },
  onData: (data: {
    page: StageConversation[];
    isDone: boolean;
    continueCursor: string;
  }) => void,
) {
  const callback = useRef(onData);
  callback.current = onData;
  const payload = JSON.stringify(data);
  useEffect(() => {
    callback.current(JSON.parse(payload));
  }, [payload]);
}
function Client({
  group,
  ambiguousName,
  open,
  onToggle,
  credential,
  unit,
}: {
  group: Group;
  ambiguousName: boolean;
  open: boolean;
  onToggle: () => void;
  credential: string;
  unit: string;
}) {
  const id = useId();
  const pending = group.contacts.some(
    (contact) => (contact.unreadCount ?? 0) > 0,
  );
  return (
    <section className="min-w-0 border-t border-[#b9b6a7] dark:border-[#777465]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        className="flex min-h-11 w-full min-w-0 items-center gap-2 py-2 text-left font-semibold focus-visible:outline-2 focus-visible:outline-primary"
        onClick={onToggle}
      >
        <span className="min-w-0 flex-1 break-words">{group.name}</span>
        {pending && (
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#f04a2a]"
          />
        )}
        <ChevronDown
          aria-hidden="true"
          className={`h-5 w-5 shrink-0 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div id={id} hidden={!open}>
        {open &&
          group.contacts.map((contact) => (
            <div
              key={orderKey(contact)}
              className="min-w-0 border-t border-border/60 pb-2 pt-1"
            >
              {(group.contacts.length > 1 || ambiguousName) && (
                <p className="break-words font-semibold">
                  {contact.name !== group.name ? `${contact.name} · ` : ""}
                  {contact.protocol}
                  {contact.submittedAt === undefined
                    ? ""
                    : ` · ${new Date(contact.submittedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`}
                </p>
              )}
              <div className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 flex-1">Abrir conversa</span>
                <OperationalOrderContact
                  credential={credential}
                  unit={unit}
                  order={contact.order}
                  protocol={contact.protocol}
                />
              </div>
              <OperationalOrderContact
                credential={credential}
                unit={unit}
                order={contact.order}
                protocol={contact.protocol}
                presentation="status"
                expanded
              />
            </div>
          ))}
      </div>
    </section>
  );
}
