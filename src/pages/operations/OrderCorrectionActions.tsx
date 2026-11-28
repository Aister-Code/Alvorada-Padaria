import { ReasonMediaList } from "./ReasonMedia";
import { pendingCheckbox, pendingControl, usePendingActionNotice } from "./PendingActionNotice";
import { ContextualResolution } from "./ContextualResolution";
import { operationalReasonLabel } from "@/convex/operations/reasonMediaContracts";
import { ReturnStageSummary } from "./ReturnStageSummary";
import { OrderConferenceChecklist } from "./OrderConferenceChecklist";
import { ConferenceIdentity } from "./ConferenceIdentity";
import { useCorrectionCompletion } from "./CorrectionOrderDestination";
import { useEffect, useRef, useState } from "react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { DeliveryActionButton } from "./DeliveryActionButton";
import { GuideWaiting } from "./OperationalGuide";
import {
  OperationalDialog,
  type InlineCorrectionReview,
} from "../dashboard/_components/OperationalDialog";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
type Conference = FunctionReturnType<
  typeof api.operations.fulfillment.queue
>[number];
export function OrderCorrectionActions({
  row,
  credential,
  unit,
  inline = false,
  onBusyChange,
  correctionId,
  inlineReview,
}: {
  row: Conference;
  inline?: boolean;
  onBusyChange?: (busy: boolean) => void;
  correctionId?: string;
  inlineReview?: InlineCorrectionReview;
  credential: string;
  unit: string;
}) {
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const completed = useCorrectionCompletion(unit);
  const [checked, setChecked] = useState<string[]>([]);
  const [selected, setSelected] = useState(""),
    [open, setOpen] = useState<{ version: number; fingerprint: string } | null>(
      inline ? {version:row.version,fingerprint:row.reviewFingerprint} : null,
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [awaiting, setAwaiting] = useState(0);
  const flight = useRef(false),
    intent = useRef<{ key: string; id: string } | null>(null);
  const checklist = useRef<HTMLDivElement>(null);
  const pendingNotice = usePendingActionNotice();
  const busyReporter = useRef(onBusyChange);
  busyReporter.current = onBusyChange;
  useEffect(() => { busyReporter.current?.(busy); return () => busyReporter.current?.(false); }, [busy]);
  const issue =
    row.corrections.find((i) => i.id === (correctionId ?? selected)) ??
    row.corrections.find((i) => i.canAuthorize || i.canCorrect) ??
    row.corrections[0];
  if (!issue) return null;
  const action: "authorize" | "correct" = issue.canAuthorize
      ? "authorize"
      : "correct",
    label = issue.canAuthorize ? "Autorizar retorno" : "Conferir itens";
  const items = row.items.filter((item) => item.key === issue.itemKey);
  const allChecked =
    items.length > 0 && items.every((item) => checked.includes(item.key));
  const stale =
    !!open &&
    (open.version !== row.version ||
      open.fingerprint !== row.reviewFingerprint ||
      !(issue.canAuthorize || issue.canCorrect));
  const waiting = awaiting > row.version;
  async function save() {
    if (
      flight.current ||
      !open ||
      stale ||
      waiting ||
      !issue ||
      (action === "correct" && !allChecked)
    )
      return;
    const payload = {
      credential,
      unit,
      order: row.order,
      action,
      correctionId: issue.id,
      expectedVersion: open.version,
      expectedFingerprint: open.fingerprint,
      ...(action === "authorize"
        ? { returnFingerprint: issue.returnFingerprint }
        : {}),
    };
    const key = JSON.stringify(payload);
    if (intent.current?.key !== key)
      intent.current = { key, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    const token = feedback.show({ kind: "loading", message: "Registrando..." });
    try {
      const result = await http.mutation(
        api.operations.fulfillment.correctionChange,
        { ...payload, operationId: intent.current.id },
      );
      setAwaiting(result.version);
      setOpen(null);
      intent.current = null;
      feedback.show({
        kind: "success",
        message:
          action === "authorize"
            ? "Retorno autorizado."
            : "Correção registrada.",
      });
      if (action === "correct") inlineReview?.onComplete();
      if (!inline && action === "correct") completed(row.order);
    } catch {
      setError(
        "Não foi possível registrar. Atualize e confira o pedido antes de tentar novamente.",
      );
    } finally {
      feedback.clear(token);
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="min-w-0 space-y-2">
      {feedback.node}
      {!issue.canAuthorize && !issue.canCorrect && !issue.ready && <GuideWaiting unit={unit}
        responsible={issue.requiresReturn && !issue.authorized ? "Gerência" : issue.recipient?.name || issue.label}
        action={issue.requiresReturn && !issue.authorized
          ? `A sequência depende de autorizar o retorno de ${issue.itemName}.`
          : `A sequência depende de corrigir ${issue.itemName}.`} />}
      {!correctionId && row.corrections.length > 1 && (
        <label className="block space-y-1 text-sm font-semibold">
          Correção
          <select
            aria-label="Correção"
            className={catalogContactFieldClassName + " w-full"}
            value={issue.id}
            disabled={busy}
            onChange={(e) => {
              setSelected(e.target.value);
              setOpen(null);
              setError("");
            }}
          >
            {row.corrections.map((i) => (
              <option key={i.id} value={i.id}>
                {i.itemName} · {i.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {!inline && <>
      <p
        role="status"
        className="break-words font-semibold text-amber-900 dark:text-amber-200"
      >
        {issue.status === "A corrigir"
          ? `A corrigir: ${operationalReasonLabel(issue.reason)}`
          : issue.status}
      </p>
      <p className="break-words text-sm">
        {issue.itemName}
        {issue.status !== "A corrigir"
          ? ` · ${operationalReasonLabel(issue.reason)}`
          : ""}
      </p>
      <ReasonMediaList
        ids={issue.attachmentIds}
        scope={{
          credential,
          unit,
          order: row.order,
          mode: "separacao",
          purpose: "report",
        }}
      />
      {issue.blockedReturn && (
        <p className="text-sm font-semibold">
          Retorno indisponível pelas regras atuais do pedido. A gerência deve
          tratar a pendência pelos controles de alteração.
        </p>
      )}
      </>}
      {!open && (issue.canAuthorize || issue.canCorrect) && (
        <DeliveryActionButton
          data-pending-correction-action
          data-operational-guide-unit={unit} data-operational-guide-step={5}
          tone={issue.canAuthorize ? "return" : "completed"}
          disabled={busy || waiting}
          aria-busy={busy || waiting}
          onClick={() => {
            setChecked([]);
            setOpen({
              version: row.version,
              fingerprint: row.reviewFingerprint,
            });
            setError("");
          }}
        >
          {busy || waiting ? "Registrando…" : label}
        </DeliveryActionButton>
      )}
      {error && !open && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <OperationalDialog
        inline={inline}
        inlineReview={Boolean(inlineReview)}
        compact
        open={!!open}
        title={issue.canAuthorize ? "Autorizar retorno?" : "Conferir correção"}
        subtitle={inlineReview?.subtitle}
        headerActions={inlineReview && open && action === "correct" && (
          <ContextualResolution
            scope={{ credential, unit }}
            order={row.order}
            action="verify_correction"
            subject={issue.id}
            inActionsMenu
          />
        )}
        busy={busy}
        onClose={inlineReview?.onClose ?? (() => !busy && setOpen(null))}
        footer={
          <DeliveryActionButton
            tone={issue.canAuthorize ? "return" : "completed"}
            className={
              inlineReview
                ? "disabled:!bg-muted disabled:!text-muted-foreground dark:disabled:!bg-muted dark:disabled:!text-muted-foreground"
                : undefined
            }
            disabled={
              busy || stale || waiting
            }
            aria-disabled={action === "correct" && !allChecked || undefined}
            data-operational-guide-unit={unit} data-operational-guide-step={30}
            onClick={() => {
              if (action === "correct" && !allChecked)
                return pendingNotice.show("Confira o item antes de finalizar a correção.", () => pendingControl(checklist.current, pendingCheckbox));
              void save();
            }}
          >
            {busy
              ? "Registrando…"
              : action === "correct"
                ? "Finalizar correção"
                : label}
          </DeliveryActionButton>
        }
      >
        {pendingNotice.node}
        {!inline && <ConferenceIdentity
          customer={row.cardSummary?.customerName || row.label}
          number={row.number}
          reviewer={row.reviewer}
        />}
        {!inlineReview && open && action === "correct" && (
          <ContextualResolution scope={{ credential, unit }} order={row.order}
            action="verify_correction" subject={issue.id} />
        )}
        {issue.canAuthorize && (
          <ReturnStageSummary current={row.currentStage ?? row.state} />
        )}
        {!inline && <><p>{operationalReasonLabel(issue.reason)}</p>
        <ReasonMediaList
          ids={issue.attachmentIds}
          scope={{
            credential,
            unit,
            order: row.order,
            mode: "separacao",
            purpose: "report",
          }}
        />
        </>}
        {issue.canAuthorize && issue.returnLabel && (
          <>
            <p>Setor responsável: {issue.label}</p>
            <p>Retornar etapa de preparo? {issue.returnLabel}</p>
          </>
        )}
        {issue.canAuthorize ? (
          <p>O pedido retornará ao setor pelas regras atuais de preparo.</p>
        ) : (
          <div ref={checklist}><OrderConferenceChecklist
            items={items}
            checked={checked}
            onChange={setChecked}
            disabled={busy || stale || waiting}
            affectedKeys={[issue.itemKey]}
            showAffectedLabel={!inlineReview}
          /></div>
        )}
        {stale && (
          <p role="alert">
            Pedido atualizado. Feche e confira a situação atual.
          </p>
        )}
        {error && (
          <p role="alert" className="text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
      </OperationalDialog>
    </div>
  );
}
