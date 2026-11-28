import { EditIconButton } from "@/components/ui/EditIconButton";
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import {
  centralKindLabels,
  type CentralEntry,
} from "@/convex/administration/contracts";
import {
  attentionAreaLabels,
  attentionError,
} from "@/convex/catalog/managerIssueContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { OperationalDialog } from "./OperationalDialog";
import type { InterfaceScale } from "./InterfaceScalePopover";
import {
  AdministrativeEntryStatus,
  ManagerSectorLabel,
} from "./ManagerIssuePrimitives";
import { conferenceNoticePresentation } from "./conferenceNoticePresentation";
import { OrderAuthorizationReview } from "@/pages/operations/OrderAuthorizationReview";
function VersionRecord({ snapshot }: { snapshot: string }) {
  let value: {
    title?: string;
    note?: string;
    recipients?: string[];
    before?: { title: string; note: string };
    after?: { title: string; note: string };
  };
  try {
    value = JSON.parse(snapshot);
  } catch {
    return null;
  }
  return (
    <div className="space-y-2 text-sm">
      {value.before && (
        <div>
          <p className="font-semibold">
            Versão anterior · {value.before.title}
          </p>
          <p className="whitespace-pre-wrap break-words">{value.before.note}</p>
        </div>
      )}
      {value.after && (
        <div>
          <p className="font-semibold">
            Versão atualizada · {value.after.title}
          </p>
          <p className="whitespace-pre-wrap break-words">{value.after.note}</p>
        </div>
      )}
      {value.title && <p className="font-semibold">{value.title}</p>}
      {value.note && (
        <p className="whitespace-pre-wrap break-words">{value.note}</p>
      )}
      {value.recipients && <p>Destinatários: {value.recipients.join(", ")}</p>}
    </div>
  );
}
export function AdministrativeMessageDetail({
  entry,
  credential,
  unit,
  manager,
  onClose,
  onBusyChange,
  onOpenSource,
  scale,
  inline = false,
}: {
  entry: CentralEntry;
  inline?: boolean;
  credential: string;
  unit: string;
  manager: boolean;
  onClose: () => void;
  onBusyChange: (v: boolean) => void;
  onOpenSource: (
    source:
      | "catalog"
      | "agenda"
      | "fulfillment"
      | "correction"
      | "cancellations"
      | "cancellation-mine"
      | "refunds"
      | "refund-result",
    order?: BasketOrder,
    changeId?: Id<"orderChanges">,
    recordId?: Id<"orderFinancialRecords">,
  ) => void;
  scale?: InterfaceScale;
}) {
  const respond = useMutation(api.administration.central.respond),
    edit = useMutation(api.administration.central.edit),
    approve = useMutation(api.auth.pinReset.approveReset),
    reject = useMutation(api.auth.pinReset.rejectReset);
  const history = useQuery(
    api.administration.central.events,
    entry.source === "authorization"
      ? "skip"
      : {
          credential,
          unit,
          key: entry.key,
        },
  );
  const [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [editing, setEditing] = useState(false),
    [title, setTitle] = useState(entry.title),
    [note, setNote] = useState(entry.note);
  const conference = entry.source === "fulfillment";
  if (entry.source === "authorization" && entry.order && entry.changeId) {
    return (
      <OperationalDialog
      inline={inline}
        compact
        open
        title="Analisar autorização"
        onClose={onClose}
        scale={scale}
        busy={busy}
      >
        <p className="font-semibold">
          {entry.customerName} · {entry.orderNumber}
        </p>
        <OrderAuthorizationReview
          credential={credential}
          unit={unit}
          order={entry.order}
          changeId={entry.changeId}
          onBusyChange={(value) => {
            setBusy(value);
            onBusyChange(value);
          }}
        />
      </OperationalDialog>
    );
  }
  const conferencePresentation = conferenceNoticePresentation(entry);
  const cancellation = entry.source === "cancellation";
  const refund = entry.source === "refund";
  const cancellationTarget =
    cancellation &&
    entry.changeId &&
    entry.key === `cancellation:${entry.changeId}`
      ? (entry.changeId as Id<"orderChanges">)
      : undefined;
  const canEdit =
    !entry.conferenceDifference &&
    entry.sent &&
    entry.source === "message" &&
    !entry.closed;
  const canArchive =
    !cancellation &&
    !refund &&
    (entry.closed ||
      ((entry.kind === "notice" || entry.kind === "result") &&
        entry.acknowledged)) &&
    !entry.archived &&
    (entry.recipient || entry.sent);
  async function run(
    action:
      | "acknowledge"
      | "assume"
      | "return"
      | "clarify"
      | "approve"
      | "reject"
      | "archive"
      | "edit"
      | "cancel",
  ) {
    if (busy || cancellation || refund) return;
    setBusy(true);
    onBusyChange(true);
    setError("");
    try {
      if (action === "edit" || action === "cancel")
        await edit({
          credential,
          unit,
          messageId: entry.messageId as Id<"administrativeMessages">,
          version: entry.version,
          title,
          note,
          cancel: action === "cancel",
          reason,
        });
      else if (
        entry.source === "pin" &&
        (action === "approve" || action === "reject")
      ) {
        const result =
          action === "approve"
            ? await approve({
                credential,
                unit,
                resetId: entry.resetId as Id<"pinResets">,
              })
            : await reject({
                credential,
                unit,
                resetId: entry.resetId as Id<"pinResets">,
                reason,
              });
        if (!result.success)
          throw new Error("A solicitação já foi encerrada. Atualize a lista.");
      } else
        await respond({
          credential,
          unit,
          key: entry.key,
          fingerprint: entry.fingerprint,
          action,
          reason,
        });
      toast.success(
        action === "acknowledge"
          ? "Ciência registrada."
          : action === "assume"
            ? "Responsabilidade confirmada."
            : "Registro atualizado.",
      );
      onClose();
      if (conference && action === "assume" && entry.order)
        onOpenSource("fulfillment", entry.order);
    } catch (e) {
      setError(
        e instanceof Error && !("data" in e) ? e.message : attentionError(e),
      );
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }
  const button = (
    label: string,
    action: Parameters<typeof run>[0],
    needsReason = false,
  ) => (
    <Button
      className="min-h-11 flex-1"
      variant={
        action === "reject" || action === "return" || action === "clarify"
          ? "outline"
          : "default"
      }
      disabled={
        busy ||
        (conference && action === "assume" && !entry.order) ||
        (needsReason &&
          (conference ? reason.trim().length < 3 : !reason.trim()))
      }
      onClick={() => void run(action)}
    >
      {label}
    </Button>
  );
  return (
    <OperationalDialog
      open
      title={conferencePresentation?.title ?? entry.title}
      scale={scale}
      onClose={onClose}
      busy={busy}
      footer={
        <div className="space-y-2">
          {editing ? (
            <div className="flex gap-2">
              {button("Salvar e solicitar nova ciência", "edit")}
              <Button
                className="min-h-11"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setEditing(false);
                  setTitle(entry.title);
                  setNote(entry.note);
                }}
              >
                Cancelar edição
              </Button>
            </div>
          ) : refund ? (
            <Button
              className="min-h-11 w-full"
              disabled={
                busy ||
                !entry.recipient ||
                !(entry.refundReply
                  ? entry.refundChangeId
                  : entry.financialRecordId)
              }
              onClick={() => {
                if (busy || !entry.recipient) return;
                onClose();
                onOpenSource(
                  entry.refundReply ? "refund-result" : "refunds",
                  undefined,
                  entry.refundReply && entry.refundChangeId
                    ? (entry.refundChangeId as Id<"orderChanges">)
                    : undefined,
                  !entry.refundReply && entry.financialRecordId
                    ? (entry.financialRecordId as Id<"orderFinancialRecords">)
                    : undefined,
                );
              }}
            >
              {entry.refundReply ? "Ver resultado" : "Abrir devolução"}
            </Button>
          ) : cancellation ? (
            <Button
              className="min-h-11 w-full"
              disabled={
                busy ||
                (!manager && !entry.sent) ||
                unit !== "matriz" ||
                !cancellationTarget
              }
              onClick={() => {
                if (
                  (!manager && !entry.sent) ||
                  unit !== "matriz" ||
                  !cancellationTarget ||
                  busy
                )
                  return;
                onClose();
                onOpenSource(
                  entry.cancellationReply || (!manager && entry.sent)
                    ? "cancellation-mine"
                    : "cancellations",
                  undefined,
                  cancellationTarget,
                );
              }}
            >
              {entry.cancellationReply || (!manager && entry.sent)
                ? "Ver solicitação"
                : "Analisar cancelamento"}
            </Button>
          ) : (
            <>
              {entry.recipient && !entry.closed && (
                <div className="flex flex-wrap gap-2">
                  {(entry.kind === "notice" ||
                    entry.kind === "result" ||
                    entry.kind === "issue") &&
                    !entry.acknowledged &&
                    button("Ciente", "acknowledge")}
                  {manager &&
                    entry.kind === "request" &&
                    button("Aprovar", "approve")}
                  {manager &&
                    entry.kind === "request" &&
                    button("Recusar", "reject", true)}
                  {entry.source === "agenda" &&
                    !entry.assumed &&
                    button("Assumir", "assume")}
                  {conference && (
                    <Button
                      className="min-h-11 flex-1"
                      variant="outline"
                      disabled={busy || !entry.order}
                      onClick={() => {
                        onClose();
                        onOpenSource("fulfillment", entry.order);
                      }}
                    >
                      Informar problema
                    </Button>
                  )}
                  {entry.source === "agenda" &&
                    button("Solicitar reencaminhamento", "return", true)}
                  {entry.source === "message" &&
                    !entry.conferenceDifference &&
                    entry.kind === "notice" &&
                    button("Pedir esclarecimento", "clarify", true)}
                </div>
              )}
              {(entry.source === "catalog" ||
                entry.source === "agenda" ||
                entry.source === "return" ||
                entry.source === "fulfillment") && (
                <Button
                  className="min-h-11 w-full"
                  variant={conference ? "outline" : "default"}
                  disabled={busy || (conference && !entry.order)}
                  onClick={() => {
                    onClose();
                    if (conference) onOpenSource("fulfillment", entry.order);
                    else
                      onOpenSource(
                        entry.source === "catalog" ? "catalog" : "agenda",
                      );
                  }}
                >
                  {entry.source === "catalog"
                    ? "Abrir pendências por área"
                    : conference
                      ? "Abrir pedido"
                      : "Abrir Agenda"}
                </Button>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      }
    >
      {conference ? (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            {entry.conferenceLabel && (
              <>
                <span className="font-semibold">{entry.conferenceLabel}</span>
                <span aria-hidden>·</span>
              </>
            )}
            <AdministrativeEntryStatus entry={entry} />
          </p>
          {conferencePresentation?.showSender && (
            <p className="text-sm text-muted-foreground">
              Encaminhado por {entry.sender} ·{" "}
              <time dateTime={entry.forwardedAt ?? entry.date}>
                {new Date(entry.forwardedAt ?? entry.date).toLocaleString(
                  "pt-BR",
                )}
              </time>
            </p>
          )}
        </>
      ) : (
        <>
          <p className="text-sm font-semibold">
            {attentionAreaLabels[entry.area]} · {centralKindLabels[entry.kind]}
          </p>
          <p className="text-sm text-muted-foreground">
            {entry.sender} · {new Date(entry.date).toLocaleString("pt-BR")} ·{" "}
            <AdministrativeEntryStatus entry={entry} />
          </p>
        </>
      )}
      {editing ? (
        <>
          <label className="block space-y-1 text-sm font-semibold">
            Assunto
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
            />
          </label>
          <label className="block space-y-1 text-sm font-semibold">
            Mensagem
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={3000}
            />
          </label>
          <p className="text-sm text-muted-foreground">
            Os destinatários receberão a nova versão para confirmar ciência.
          </p>
        </>
      ) : (
        <p className="whitespace-pre-wrap break-words text-sm">
          {conference ? (
            <ManagerSectorLabel area={entry.area}>
              {conferencePresentation?.note}
            </ManagerSectorLabel>
          ) : (
            entry.note
          )}
        </p>
      )}
      {entry.acknowledged && !cancellation && !refund && (
        <p className="text-sm font-semibold">
          Ciência registrada
          {entry.assumed ? " · Responsabilidade assumida" : ""}
        </p>
      )}
      {entry.response && (
        <p className="whitespace-pre-wrap break-words text-sm">
          Resposta: {entry.response}
        </p>
      )}
      {!entry.closed &&
        !entry.conferenceDifference &&
        !conference &&
        (entry.source === "message" ||
          entry.source === "pin" ||
          entry.source === "agenda" ||
          entry.source === "fulfillment") && (
          <label className="block space-y-1 text-sm font-semibold">
            {conference ? "Motivo do impedimento" : "Motivo ou esclarecimento"}
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-required={conference || undefined}
              maxLength={conference ? 500 : 1000}
            />
          </label>
        )}
      {entry.kind === "issue" && (
        <p className="text-sm text-muted-foreground">
          A ciência confirma o recebimento. A correção e a resolução são feitas
          na origem.
        </p>
      )}
      {entry.sent && entry.recipients.length > 0 && (
        <section className="space-y-2 text-sm">
          <p className="font-semibold">Destinatários e respostas</p>
          {entry.recipients.map((r) => (
            <div key={r.id} className="border-t border-border py-2">
              <p className="font-semibold">{r.name}</p>
              <p className="whitespace-pre-wrap break-words text-muted-foreground">
                {r.response}
              </p>
              {r.date && (
                <p className="text-muted-foreground">
                  {new Date(r.date).toLocaleString("pt-BR")}
                </p>
              )}
            </div>
          ))}
        </section>
      )}
      {!editing && (canEdit || canArchive) && (
        <details className="text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
            Mais ações
          </summary>
          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <>
                <EditIconButton
                  label="Editar mensagem"
                  disabled={busy}
                  onClick={() => setEditing(true)}
                />
                {button("Cancelar envio", "cancel", true)}
              </>
            )}
            {canArchive && button("Arquivar", "archive")}
          </div>
          <p className="py-2 text-muted-foreground">
            O histórico e as respostas ficam preservados.
          </p>
        </details>
      )}
      {history && history.length > 0 && (
        <details className="text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
            Histórico da mensagem
          </summary>
          <ol className="space-y-3 border-l border-border pl-3">
            {history.map((h) => (
              <li key={h._id}>
                <p className="font-semibold">{h.action}</p>
                <p className="text-muted-foreground">
                  {h.actorName} · {new Date(h.date).toLocaleString("pt-BR")}
                </p>
                {h.reason && (
                  <p className="whitespace-pre-wrap break-words">{h.reason}</p>
                )}
                {h.snapshot.startsWith("{") && (
                  <details>
                    <summary className="min-h-11 cursor-pointer py-3">
                      Registro da versão
                    </summary>
                    <VersionRecord snapshot={h.snapshot} />
                  </details>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
    </OperationalDialog>
  );
}
