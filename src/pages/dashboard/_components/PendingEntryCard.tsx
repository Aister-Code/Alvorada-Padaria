import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "convex/react";
import { ChevronDown, Clock3, Check, ClipboardCheck } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { PendingEntry } from "@/convex/administration/pendingQueue";
import {
  pendingClosed,
  pendingElapsed,
  pendingResponsible,
} from "@/convex/administration/pendingQueue";
import { centralEntryStatusLabel } from "@/convex/administration/contracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { OrderAuthorizationReview } from "@/pages/operations/OrderAuthorizationReview";
import { ConferenceConfirmation } from "@/pages/operations/OrderConferenceBoard";
import { DeliveryActionButton } from "@/pages/operations/DeliveryActionButton";
import { useClientRequests } from "@/pages/clientes/clientRequests";
import { cancellationResponseReadRef } from "@/pages/operations/cancellationReferences";
import { refundResultReadRef } from "@/pages/operations/refundReferences";
import type { Id } from "@/convex/_generated/dataModel";
import { OrderCorrectionActions } from "@/pages/operations/OrderCorrectionActions";
import { CorrectionTaskCard } from "@/pages/operations/OrderCorrectionTasks";
import { correctionTaskRefs } from "@/pages/operations/correctionTaskReferences";
import { ReasonMediaList } from "@/pages/operations/ReasonMedia";
import { OrderRefundEntry } from "@/pages/operations/DeliveryRefundControl";
import { OperationalHistorySearch } from "@/pages/operations/OperationalHistorySearch";
import {
  ChronologicalHistory,
  HistoryRecord,
  historyTimestamp,
} from "@/pages/operations/OperationalHistory";
import { conferenceActionNames } from "@/convex/operations/fulfillmentContracts";
import { PendingCatalogResolution } from "./PendingCatalogResolution";
import { AdministrativeMessageDetail } from "./AdministrativeMessageDetail";
import {
  OperationalDialog,
  type InlineCorrectionReview,
} from "./OperationalDialog";
import { InlineOrderSection } from "@/pages/catalog/_components/InlineOrderSection";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";

type Scope = { credential: string; unit: string };
export type PendingSourceOpener = Parameters<
  typeof AdministrativeMessageDetail
>[0]["onOpenSource"];
type Props = {
  entry: PendingEntry;
  scope: Scope;
  manager: boolean;
  onOpen: () => void;
  onOpenSource?: PendingSourceOpener;
  onBusyChange?: (busy: boolean) => void;
};
const pendingCardClassName = `overflow-hidden rounded-[13px] border border-[#d7ddcd] bg-[#fffefa] ${catalogReadingTextClassName} text-[#292d23] dark:border-[#566149] dark:bg-[#2a3025] dark:text-[#f4f0e6]`;
const pendingCardStyle = {
  "--catalog-reading-text": "calc(17px * var(--catalog-text-scale,1))",
  "--catalog-reading-leading": "calc(21px * var(--catalog-text-scale,1))",
  "--catalog-text-title": "calc(19px * var(--catalog-text-scale,1))",
  "--catalog-text-sm": "calc(13px * var(--catalog-text-scale,1))",
} as CSSProperties;
export function PendingEntryCard({
  entry: queueEntry,
  scope,
  manager,
  onOpen,
  onOpenSource,
  onBusyChange,
}: Props) {
  const members = queueEntry.relatedEntries ?? [queueEntry];
  const [selectedKey, setSelectedKey] = useState("");
  const entry =
    members.find((row) => row.key === selectedKey && !pendingClosed(row)) ??
    members.find((row) => row.key === queueEntry.key) ??
    queueEntry;
  const [expanded, setExpanded] = useState(false);
  const [resolution, setResolution] = useState<{
    key: string;
    open: boolean;
  } | null>(null);
  const [completedReview, setCompletedReview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const correctionTrigger = useRef<HTMLButtonElement>(null);
  const [, tick] = useState(0);
  const workingCorrection =
    entry.source === "correction" &&
    !!entry.order &&
    entry.status === "correction_working" &&
    !entry.requiresAuthorization;
  useEffect(() => {
    const timer = window.setInterval(() => tick((n) => n + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const closed = pendingClosed(entry);
  const canAct = !closed && entry.canAct === true;
  const resolutionKey = `${entry.key}:${workingCorrection}`;
  const resolving =
    resolution?.key === resolutionKey
      ? resolution.open
      : workingCorrection && canAct;
  const setResolving = (open: boolean) =>
    setResolution({ key: resolutionKey, open });
  const elapsed = pendingElapsed(
    queueEntry.requestedDate ?? queueEntry.date,
    Date.now(),
  );
  const who = closed ? "Concluída" : canAct ? "Sua ação" : "Quem precisa agir";
  const responsible = pendingResponsible(entry);
  const corrections = members.filter((row) => row.source === "correction");
  const pendingCorrections = corrections.filter((row) => !pendingClosed(row));
  const conference = members.find((row) => row.source === "fulfillment");
  const tracksPreparation = corrections.some(
    (row) => row.preparationComplete !== undefined,
  );
  const preparationDone = pendingCorrections.length
    ? pendingCorrections.every((row) => row.preparationComplete === true)
    : corrections.length > 0;
  const correctionDone =
    corrections.length > 0 && pendingCorrections.length === 0;
  const reviewKey = `${entry.key}:${entry.version}:${entry.fingerprint}`;
  const awaitingUpdate = completedReview === reviewKey;
  const compactCorrection =
    workingCorrection && (canAct || resolving || awaitingUpdate);
  const title = [
    entry.orderNumber && `Pedido ${entry.orderNumber.replace(/^#/, "")}`,
    entry.customerName || entry.title,
  ]
    .filter(Boolean)
    .join(" · ");
  const correctionPicker = pendingCorrections.length > 1 && (
    <label className="grid gap-1 text-[length:var(--catalog-text-sm)]">
      Pendência do pedido
      <select
        className="min-h-11 min-w-0 rounded-md border bg-background px-2"
        disabled={busy}
        value={entry.key}
        onChange={(event) => {
          setSelectedKey(event.target.value);
          setResolving(false);
        }}
      >
        {pendingCorrections.map((row) => (
          <option key={row.key} value={row.key}>
            {row.correctionItemName ?? row.title} ·{" "}
            {row.canAct ? "Sua ação" : pendingResponsible(row)}
          </option>
        ))}
      </select>
    </label>
  );
  const decision =
    entry.cancellationReply ||
    entry.refundReply ||
    (!entry.cancellationReply &&
      ["authorization", "cancellation"].includes(entry.source));
  const actionLabel =
    entry.cancellationReply || entry.refundReply
      ? "Ciente"
      : entry.source === "correction"
        ? entry.requiresAuthorization
          ? "Autorizar retorno"
          : "Conferir item"
        : entry.source === "authorization"
          ? "Analisar alteração"
          : entry.source === "cancellation"
            ? "Analisar cancelamento"
            : entry.source === "refund"
              ? "Conferir devolução"
              : entry.source === "fulfillment"
                ? "Conferir pedido"
                : entry.source === "catalog"
                  ? "Revisar cadastro"
                  : entry.source === "agenda"
                    ? "Resolver tarefa"
                    : entry.source === "pin"
                      ? "Analisar acesso"
                      : "Resolver";
  if (compactCorrection) {
    const attachmentCount = new Set(
      members.flatMap((row) => row.attachmentIds ?? []),
    ).size;
    return (
      <article className={pendingCardClassName} style={pendingCardStyle}>
        <div className="min-w-0 space-y-2 p-3">
          {correctionPicker}
          {resolving ? (
            <PendingResolution
              key={entry.key}
              {...{ entry, scope, manager, onOpen, onOpenSource }}
              onBusyChange={(value) => {
                setBusy(value);
                onBusyChange?.(value);
              }}
              onClose={() => setResolving(false)}
              inlineReview={{
                subtitle: responsible,
                onClose: () => {
                  setResolving(false);
                  window.requestAnimationFrame(() =>
                    correctionTrigger.current?.focus(),
                  );
                },
                onComplete: () => {
                  setCompletedReview(reviewKey);
                  setResolving(false);
                },
              }}
            />
          ) : (
            <>
              <h3 className={catalogSectionTitleClassName}>
                {awaitingUpdate ? "Correção concluída" : "Correção de preparo"}
              </h3>
              <p className="break-words text-[length:var(--catalog-text-sm)] text-muted-foreground">
                {responsible}
              </p>
              {canAct && !awaitingUpdate && (
                <div className="flex justify-end">
                  <DeliveryActionButton
                    ref={correctionTrigger}
                    tone="completed"
                    className="min-h-11 w-auto px-3"
                    onClick={() => setResolving(true)}
                  >
                    Conferir correção
                  </DeliveryActionButton>
                </div>
              )}
            </>
          )}
          {conference && (
            <p
              role="status"
              className="break-words text-[length:var(--catalog-text-sm)] text-muted-foreground"
            >
              Conferência final ·{" "}
              {awaitingUpdate && pendingCorrections.length === 1
                ? "Atualizando"
                : "Aguarda a correção"}
            </p>
          )}
          <div className="border-t border-border">
            <InlineOrderSection
              key={resolving ? "review" : "summary"}
              title="Detalhes da pendência"
              summary={
                attachmentCount
                  ? `· ${attachmentCount} ${attachmentCount === 1 ? "anexo" : "anexos"}`
                  : undefined
              }
              compact
              keepSummaryTogether
            >
              <PendingEvidence
                {...{ entry, members, scope }}
                compact
                orderHeading={title}
              />
            </InlineOrderSection>
          </div>
        </div>
      </article>
    );
  }
  return (
    <article className={pendingCardClassName} style={pendingCardStyle}>
      <div className="grid gap-[7px] p-3 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded bg-[#fff0d7] px-1.5 py-1 text-[length:var(--catalog-text-sm)] font-semibold text-[#84510d] dark:bg-[#493c25] dark:text-[#ffce8e]">
            {centralEntryStatusLabel(entry)}
          </span>
          <time
            dateTime={entry.requestedDate ?? entry.date}
            className="flex shrink-0 items-center gap-1 text-[length:var(--catalog-text-sm)] text-muted-foreground"
          >
            <Clock3 className="size-3.5" aria-hidden />
            {elapsed}
          </time>
        </div>
        <h3 className={catalogSectionTitleClassName}>{title}</h3>
        {entry.customerName && (
          <p className="font-semibold">
            {entry.correctionItemName
              ? `Correção · ${entry.correctionItemName}`
              : entry.source === "fulfillment"
                ? "Conferência final"
                : entry.title}
          </p>
        )}
        <p className="whitespace-pre-wrap break-words">
          {entry.correctionReason || entry.note}
        </p>
        <p className="text-[length:var(--catalog-text-sm)]">
          <strong
            className={canAct ? "text-[#23664c] dark:text-[#a6dfbf]" : ""}
          >
            {who}
          </strong>
          {!closed && (
            <span className="text-muted-foreground"> · {responsible}</span>
          )}
        </p>
        {corrections.length > 0 && (
          <ol
            aria-label="Sequência do pedido"
            className="grid gap-2 border-t border-border pt-2"
          >
            {tracksPreparation && (
              <li className="flex items-center gap-2">
                <span aria-hidden>
                  {preparationDone ? (
                    <Check className="size-4 text-emerald-700 dark:text-emerald-300" />
                  ) : (
                    <Clock3 className="size-4" />
                  )}
                </span>
                Concluir preparo
                {!preparationDone
                  ? " · " +
                    (entry.responsibleSectorLabel?.replace(
                      /^Preparo na cozinha/i,
                      "Cozinha",
                    ) ?? "Setor responsável")
                  : " · Concluído"}
              </li>
            )}
            <li className="flex items-center gap-2">
              <span aria-hidden>
                {correctionDone ? (
                  <Check className="size-4 text-emerald-700 dark:text-emerald-300" />
                ) : (
                  <ClipboardCheck className="size-4" />
                )}
              </span>
              Conferir correção
              {pendingCorrections.length > 1
                ? " · " + pendingCorrections.length + " itens"
                : correctionDone
                  ? " · Concluída"
                  : ""}
            </li>
            {conference && (
              <li className="flex items-center gap-2">
                <span aria-hidden>
                  {pendingClosed(conference) ? (
                    <Check className="size-4 text-emerald-700 dark:text-emerald-300" />
                  ) : (
                    <ClipboardCheck className="size-4" />
                  )}
                </span>
                Conferência final
                {!correctionDone
                  ? " · Aguarda a correção"
                  : pendingClosed(conference)
                    ? " · Concluída"
                    : ""}
              </li>
            )}
          </ol>
        )}
        {correctionPicker}
        {entry.totalCents !== undefined && (
          <div className="flex flex-wrap items-center justify-between gap-1 rounded-md bg-secondary/60 px-2 py-1.5">
            <span>
              {entry.previousTotalCents !== undefined &&
              entry.previousTotalCents !== entry.totalCents
                ? `Total atual ${money(entry.previousTotalCents)} →`
                : "Total do pedido"}
            </span>
            <strong>{money(entry.totalCents)}</strong>
          </div>
        )}
        {entry.response && <p>{entry.response}</p>}
      </div>
      {expanded && (
        <div className="space-y-2 px-3 pb-3 text-[length:var(--catalog-text-sm)]">
          <PendingEvidence {...{ entry, members, scope }} />
        </div>
      )}
      {resolving && (
        <div className="px-3 pb-3">
          <PendingResolution
            key={entry.key}
            {...{ entry, scope, manager, onOpen, onOpenSource }}
            onBusyChange={(value) => {
              setBusy(value);
              onBusyChange?.(value);
            }}
            onClose={() => setResolving(false)}
          />
        </div>
      )}
      <footer className="flex flex-wrap items-center justify-between gap-2 bg-[#eef1e5] px-3 py-2 dark:bg-[#35402c]">
        <Button
          variant="ghost"
          className="min-h-11 gap-1 px-0 text-[length:var(--catalog-text-sm)] font-semibold text-[#a14727] hover:bg-transparent dark:text-[#ffb48b]"
          aria-expanded={expanded}
          disabled={busy}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Ver menos" : "Expandir"}
          <ChevronDown
            aria-hidden
            className={`size-3.5 ${expanded ? "rotate-180" : ""}`}
          />
        </Button>
        {canAct && decision && (
          <div className="min-w-0 flex-1">
            <PendingResolution
              {...{ entry, scope, manager, onOpen }}
              onBusyChange={(value) => {
                setBusy(value);
                onBusyChange?.(value);
              }}
              onClose={() => setResolving(false)}
            />
          </div>
        )}
        {canAct && !resolving && !decision && (
          <Button
            className="min-h-11 rounded-lg bg-[#505735] px-3 text-[length:var(--catalog-text-sm)] font-semibold text-[#fff5e8]"
            onClick={() => setResolving(true)}
          >
            {actionLabel}
          </Button>
        )}
        {resolving && !decision && (
          <Button
            variant="ghost"
            disabled={busy}
            className="min-h-11 text-[length:var(--catalog-text-sm)]"
            onClick={() => setResolving(false)}
          >
            Fechar ação
          </Button>
        )}
      </footer>
    </article>
  );
}

function PendingEvidence({
  entry,
  members,
  scope,
  compact = false,
  orderHeading,
}: {
  entry: PendingEntry;
  members: readonly PendingEntry[];
  scope: Scope;
  compact?: boolean;
  orderHeading?: string;
}) {
  const requestedDate = entry.requestedDate ?? entry.date;
  return (
    <>
      <div
        className={`space-y-1 text-muted-foreground ${compact ? "text-[length:var(--catalog-text-sm)]" : "border-t border-border pt-2.5"}`}
      >
        {orderHeading && <p>{orderHeading}</p>}
        <p>Origem: {entry.orderSectorLabel || entry.area}</p>
        <p>
          Solicitado por {entry.sender} ·{" "}
          {new Date(requestedDate).toLocaleString("pt-BR")}
        </p>
        {(!compact || Date.parse(requestedDate) !== Date.parse(entry.date)) && (
          <p>Atualizado em {new Date(entry.date).toLocaleString("pt-BR")}</p>
        )}
        {compact && (entry.correctionReason || entry.note) && (
          <p className="whitespace-pre-wrap break-words">
            {entry.correctionReason || entry.note}
          </p>
        )}
      </div>
      {members.map((member) => (
        <Evidence
          key={member.key}
          entry={member}
          scope={scope}
          showHistory={member.key === entry.key}
        />
      ))}
      {!entry.order && <AdministrativeHistory entry={entry} scope={scope} />}
    </>
  );
}
function AdministrativeHistory({
  entry,
  scope,
}: {
  entry: PendingEntry;
  scope: Scope;
}) {
  const events = useQuery(api.administration.central.events, {
    ...scope,
    key: entry.key,
  });
  return (
    <details className={`min-w-0 ${catalogReadingTextClassName}`}>
      <summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#a14727] dark:text-[#ffb48b]">
        Histórico
      </summary>
      <ChronologicalHistory>
        {events?.map((event) => (
          <HistoryRecord
            key={event._id}
            eventKey={`administration:${event._id}`}
            at={historyTimestamp(event.date)}
            className="min-w-0 space-y-1 break-words"
          >
            <p className="font-semibold">{event.action}</p>
            <p className="text-[length:var(--catalog-text-sm)] text-muted-foreground">
              {event.actorName}
            </p>
            {event.reason && (
              <p className="whitespace-pre-wrap">{event.reason}</p>
            )}
          </HistoryRecord>
        ))}
      </ChronologicalHistory>
    </details>
  );
}
function Evidence({
  entry,
  scope,
  showHistory = true,
}: {
  entry: PendingEntry;
  scope: Scope;
  showHistory?: boolean;
}) {
  const conference = useQuery(
    api.operations.fulfillment.detail,
    (entry.source === "fulfillment" ||
      (entry.source === "correction" && entry.key.split(":").length > 2)) &&
      entry.order
      ? { ...scope, order: entry.order }
      : "skip",
  );
  const tasks = useQuery(
    correctionTaskRefs.list,
    entry.source === "correction" &&
      entry.order &&
      entry.key.split(":").length === 2
      ? { ...scope, order: entry.order, includeClosed: true }
      : "skip",
  );
  const changeHistory = useQuery(
    api.operations.changes.detail,
    showHistory &&
      entry.order &&
      scope.unit === "matriz" &&
      ["authorization", "cancellation"].includes(entry.source)
      ? { ...scope, unit: "matriz", mode: "atendimento", order: entry.order }
      : "skip",
  );
  const issue = conference?.corrections.find((i) =>
    entry.key.endsWith(":" + i.id),
  );
  const task = tasks?.page.find((t) => entry.key === `correction:${t._id}`);
  return (
    <>
      {entry.order && (
        <ReasonMediaList
          ids={
            entry.attachmentIds ??
            issue?.attachmentIds ??
            task?.attachmentIds ??
            []
          }
          scope={{
            ...scope,
            order: entry.order,
            mode: entry.key.split(":").length > 2 ? "separacao" : "atendimento",
            purpose:
              entry.key.split(":").length > 2 ? "report" : "correction_task",
          }}
        />
      )}
      {showHistory &&
        entry.order &&
        entry.source === "correction" &&
        entry.key.split(":").length === 2 && (
          <details>
            <summary className="min-h-9 text-[#a14727] dark:text-[#ffb48b]">
              Histórico
            </summary>
            <OperationalHistorySearch scope={scope} order={entry.order} />
          </details>
        )}
      {showHistory && changeHistory && (
        <details>
          <summary className="min-h-9 text-[#a14727] dark:text-[#ffb48b]">
            Histórico
          </summary>
          {changeHistory.changes
            .filter((change) => String(change._id) === entry.changeId)
            .map((change) => (
              <div key={change._id} className="space-y-1">
                <p>
                  Solicitado por {change.requested.actor.name} ·{" "}
                  {new Date(change.requested.at).toLocaleString("pt-BR")}
                </p>
                {change.decided && (
                  <p>
                    {change.state === "approved" ? "Aprovado" : "Recusado"} por{" "}
                    {change.decided.actor.name} ·{" "}
                    {new Date(change.decided.at).toLocaleString("pt-BR")}
                  </p>
                )}
                {change.decisionNote && <p>{change.decisionNote}</p>}
              </div>
            ))}
        </details>
      )}
      {showHistory && conference?.events.length ? (
        <details className={`min-w-0 ${catalogReadingTextClassName}`}>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#a14727] dark:text-[#ffb48b]">
            Histórico
          </summary>
          <ChronologicalHistory>
            {conference.events.map((event) => (
              <HistoryRecord
                key={event._id}
                eventKey={`conference:${event._id}`}
                at={historyTimestamp(event.fact.at)}
                sequence={event._creationTime}
                className="min-w-0 space-y-1 break-words"
              >
                <p className="font-semibold">
                  {conferenceActionNames[event.action] ?? "Registro atualizado"}
                </p>
                <p className="text-[length:var(--catalog-text-sm)] text-muted-foreground">
                  {event.actorPublicId ? `${event.actorPublicId} · ` : ""}
                  {event.fact.actor.name}
                </p>
                {event.note && (
                  <p className="whitespace-pre-wrap">{event.note}</p>
                )}
              </HistoryRecord>
            ))}
          </ChronologicalHistory>
        </details>
      ) : null}
    </>
  );
}
export function PendingResolution({
  entry,
  scope,
  manager,
  onOpen,
  onOpenSource,
  onBusyChange,
  onClose,
  inlineReview,
}: Props & { onClose: () => void; inlineReview?: InlineCorrectionReview }) {
  if (entry.source === "catalog")
    return manager ? (
      <PendingCatalogResolution
        entry={entry}
        scope={scope}
        onClose={onClose}
        onBusyChange={onBusyChange ?? (() => {})}
      />
    ) : (
      <p role="status">A revisão deste cadastro depende da gerência.</p>
    );
  if (entry.cancellationReply || entry.refundReply)
    return (
      <ResponseReceipt
        entry={entry}
        scope={scope}
        onBusyChange={onBusyChange}
      />
    );
  if (entry.source === "fulfillment" && entry.order)
    return (
      <ConferenceResolution
        entry={entry}
        scope={scope}
        onBusyChange={onBusyChange}
      />
    );
  if (
    entry.order &&
    entry.changeId &&
    ["authorization", "cancellation"].includes(entry.source)
  )
    return (
      <OrderAuthorizationReview
        {...scope}
        order={entry.order}
        changeId={entry.changeId}
        inline
        onBusyChange={onBusyChange}
      />
    );
  if (entry.source === "correction" && entry.order)
    return (
      <CorrectionResolution
        entry={entry}
        scope={scope}
        onBusyChange={onBusyChange}
        inlineReview={inlineReview}
      />
    );
  if (entry.source === "refund" && entry.order && !entry.refundReply)
    return (
      <OrderRefundEntry
        scope={{ ...scope, mode: "caixa" }}
        order={entry.order}
        inline
        onBusyChange={onBusyChange}
      />
    );
  return (
    <AdministrativeMessageDetail
      {...{ entry, ...scope, manager, onClose }}
      inline
      onBusyChange={onBusyChange ?? (() => {})}
      onOpenSource={onOpenSource ?? onOpen}
    />
  );
}
function CorrectionResolution({
  entry,
  scope,
  onBusyChange,
  inlineReview,
}: {
  entry: PendingEntry;
  scope: Scope;
  onBusyChange?: (busy: boolean) => void;
  inlineReview?: InlineCorrectionReview;
}) {
  const embedded = entry.key.split(":").length > 2;
  const conference = useQuery(
    api.operations.fulfillment.detail,
    embedded && entry.order ? { ...scope, order: entry.order } : "skip",
  );
  const tasks = useQuery(
    correctionTaskRefs.list,
    !embedded && entry.order
      ? { ...scope, order: entry.order, includeClosed: true }
      : "skip",
  );
  const correctionId = entry.key.split(":").slice(2).join(":");
  if (
    conference &&
    embedded &&
    (!inlineReview ||
      conference.corrections.some(
        (issue) => issue.id === correctionId && !issue.canAuthorize,
      ))
  )
    return (
      <OrderCorrectionActions
        row={conference}
        {...scope}
        correctionId={correctionId}
        onBusyChange={onBusyChange}
        inlineReview={inlineReview}
        inline
      />
    );
  const task = tasks?.page.find((row) => entry.key === `correction:${row._id}`);
  if (task && (!inlineReview || (task.canCorrect && !task.canAuthorize)))
    return (
      <CorrectionTaskCard
        row={task}
        scope={scope}
        onBusyChange={onBusyChange}
        inlineReview={inlineReview}
        inline
      />
    );
  const message = (
    <p role="status">
      {conference || tasks
        ? "Pendência atualizada. Confira a lista."
        : "Carregando conferência…"}
    </p>
  );
  return inlineReview ? (
    <OperationalDialog
      inline
      inlineReview
      open
      title="Conferir correção"
      subtitle={inlineReview.subtitle}
      onClose={inlineReview.onClose}
    >
      {message}
    </OperationalDialog>
  ) : (
    message
  );
}

function ConferenceResolution({
  entry,
  scope,
  onBusyChange,
}: {
  entry: PendingEntry;
  scope: Scope;
  onBusyChange?: (busy: boolean) => void;
}) {
  const row = useQuery(
    api.operations.fulfillment.detail,
    entry.order ? { ...scope, order: entry.order } : "skip",
  );
  return row ? (
    <ConferenceConfirmation
      row={row}
      {...scope}
      inline
      onBusyChange={onBusyChange}
    />
  ) : (
    <p role="status">Carregando conferência…</p>
  );
}
function ResponseReceipt({
  entry,
  scope,
  onBusyChange,
}: {
  entry: PendingEntry;
  scope: Scope;
  onBusyChange?: (busy: boolean) => void;
}) {
  const http = useClientRequests();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function acknowledge() {
    if (busy) return;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      if (entry.cancellationReply && entry.changeId && scope.unit === "matriz")
        await http.mutation(cancellationResponseReadRef, {
          ...scope,
          unit: "matriz",
          changeId: entry.changeId as Id<"orderChanges">,
          expectedVersion: entry.version,
        });
      else if (entry.refundReply && entry.refundChangeId)
        await http.mutation(refundResultReadRef, {
          ...scope,
          changeId: entry.refundChangeId as Id<"orderChanges">,
          eventId: entry.key.slice(
            "refund-result:".length,
          ) as Id<"orderFinancialEvents">,
        });
    } catch {
      setError(
        "Resposta atualizada. Confira a lista antes de tentar novamente.",
      );
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  return (
    <div className="space-y-2">
      <Button disabled={busy} onClick={() => void acknowledge()}>
        Confirmar ciência
      </Button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
