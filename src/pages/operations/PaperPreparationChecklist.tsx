import { useContext, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import { ChefHat, ChevronDown, Check, LockKeyhole } from "lucide-react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import {
  CatalogChoiceMarker,
  catalogConferenceCheckedClassName,
  catalogConferenceRecipeClassName,
  catalogConferencePreparerClassName,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { OrderItemRecipeDetails } from "../catalog/_components/OrderItemDetailText";
import { usePreparationEmphasis } from "../catalog/_components/usePreparationEmphasis";
import { formatItemQuantity } from "../catalog/_components/catalogQuantityPresentation";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { CashChangeHandoff } from "./CashChangeHandoff";
import { CourierAssignment } from "./CourierAssignment";
import { courierAvailable, singlePeriodCourier, useCourierMinute } from "./courierPeriodApi";
import { DeliveryIssueAction } from "./DispatchPanel";
import { cashHandoffDetail } from "./cashHandoffApi";
import { usePreparationCompletionFeedback } from "./PreparationCompletionFeedback";
import { useOrderQueueTransition, useOrderTransferNotice } from "./OrderQueueTransition";
import { OrderCardStatus } from "../catalog/_components/ServiceCommunication";
import { GuideWaiting } from "./OperationalGuide";
import { ReadyDeliveryScope } from "../catalog-reception/DeliveryPendencies";
import { ReadyDeliveryRelease } from "../catalog-reception/ReadyDeliveryRelease";
import { packagingPending, StockPackagingChecklist } from "./StockPackagingChecklist";
import { openOrderPendingCorrection, pendingControl, revealOrderPendingControl, usePendingActionNotice } from "./PendingActionNotice";
type Api = ApiFromModules<{
  paper: typeof import("@/convex/operations/paperPreparation");
}>["paper"];
const paperPreparationDetail = makeFunctionReference<
  "query",
  Api["detail"]["_args"],
  Api["detail"]["_returnType"]
>("operations/paperPreparation:detail");
const changeRef = makeFunctionReference<
  "mutation",
  Api["change"]["_args"],
  Api["change"]["_returnType"]
>("operations/paperPreparation:change");
const sendToReadyLabel = "Enviar para Prontos";
type Props = {
  credential: string;
  unit: string;
  order: BasketOrder;
  presentation?: "items" | "action" | "full";
  phase?: "preparing" | "handoff";
  fallback?: ReactNode;
  enabled?: boolean;
  showCourierIdentity?: boolean;
  journeyActionHost?: HTMLElement | null;
};
const stations: Record<string, string> = {
  tradicionais: "Tradicionais",
  artesanais: "Artesanais",
  pizzas: "Pizzas",
  padaria: "Padaria · Encomendas",
  montador: "Montador",
  separacao: "Separação",
};

function PreparerLabel({ children, attention }: { children: ReactNode; attention: boolean }) {
  const preparation = usePreparationEmphasis<HTMLSpanElement>(attention);
  return <span ref={preparation} className="min-w-0 break-words"><span data-preparation-emphasis-text={attention || undefined}>{children}</span></span>;
}
/** Read-only status shared by the closed summary and the item header. */
export function ReadyConferenceStatus({ credential, unit, order, released, assigned, confirmed }: {
  credential: string; unit: string; order: BasketOrder; released: boolean; assigned: boolean; confirmed: boolean;
}) {
  const card = useOrderCardControls();
  const detail = useQuery(paperPreparationDetail, { credential, unit, order, readyHandoff: true });
  const complete = detail ? detail.received : confirmed;
  const label = released ? assigned ? "Aguardando saída" : "Aguardando entregador"
    : !complete && card?.readySummary && !card.detailsOpen ? "Conferência" : "Conferido";
  return <OrderCardStatus compact tone={released ? "neutral" : complete ? "success" : "warning"}
    counter={{ checked: detail ? detail.items.filter(item => item.handoffChecked).length : null, total: detail ? detail.items.length : null }}>
    {label}
  </OrderCardStatus>;
}
export function PaperPreparationChecklist({
  credential,
  unit,
  order,
  presentation = "full",
  phase,
  fallback = null,
  enabled = true,
  showCourierIdentity = true,
  journeyActionHost,
}: Props) {
  const inJourney = journeyActionHost !== undefined;
  const card = useOrderCardControls();
  const readyReview = useContext(ReadyDeliveryScope) && phase === "handoff";
  const scope = { credential, unit, order };
  const preparationScope = {
    ...scope,
    ...(card?.readySummary || (readyReview && card?.readyDeliveryActions) ? { readyHandoff: true } : {}),
    ...(readyReview ? { readyDeliveryReview: true as const } : {}),
  };
  const data = useQuery(paperPreparationDetail, enabled ? preparationScope : "skip");
  const refreshMinute = useCourierMinute();
  const onlyCourier = singlePeriodCourier(useQuery(courierAvailable,
    readyReview && data?.phase === "handoff" && data.destination === "delivery" &&
    data.canAssignCourier && !data.courier ? { credential, unit, refreshMinute } : "skip"));
  const cash = useQuery(
    cashHandoffDetail,
    data?.phase === "handoff" &&
      data.destination === "delivery" &&
      unit === "matriz"
      ? scope
      : "skip",
  );
  const completionFeedback = usePreparationCompletionFeedback();
  const beginQueueTransition = useOrderQueueTransition();
  const announceTransfer = useOrderTransferNotice();
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const [busy, setBusy] = useState(false),
    [takeover, setTakeover] = useState(false),
    [producerKey, setProducerKey] = useState<string | null>(null);
  const pendingNotice = usePendingActionNotice();
  const checklist = useRef<HTMLDivElement>(null);
  const preparation = usePreparationEmphasis<HTMLDivElement>(data?.phase === "preparing", "[data-preparation-recipe-label], [data-preparation-delegation]");
  const standardProgress = usePreparationEmphasis<HTMLSpanElement>(data?.phase === "preparing" && !data.complete);
  const lock = useRef(false),
    intent = useRef<{ key: string; id: string } | null>(null);
  const released = data?.phase === "released";
  if (!data || (released && !card?.readySummary) ||
    (phase && data.phase !== phase && !(released && card?.readySummary)))
    return fallback;
  const handoff = data.phase === "handoff" || released,
    mine = data.receiver?.mine === true;
  const orderedReview = readyReview && handoff && data.destination === "delivery";
  const pendingPackaging = packagingPending(data.packaging);
  const preparingDelivery = card?.preparingDeliverySummary && !handoff && data.destination === "delivery";
  const correctionBlocked = orderedReview && data.correctionBlocked === true;
  const itemView = presentation !== "action",
    actionView = presentation !== "items";
  const compactPreparation = Boolean((inJourney || card?.preparingSummary || card?.readySummary) && itemView);
  const compactHandoff = compactPreparation && handoff;
  const mayClaimOnCheck = Boolean(card?.readySummary && !data.receiver && data.receiverEligible);
  const mayTakeOver = Boolean(card?.readySummary && data.receiver && !mine && data.receiverEligible && data.canTakeOver);
  const writable = !busy && !released &&
    (handoff ? mine || mayClaimOnCheck : data.canPrepare);
  const editing = data.items.find((i) => i.key === producerKey);
  async function save(
    input: Pick<
      Api["change"]["_args"],
      "action" | "key" | "checked" | "producerId"
    >,
    button?: HTMLElement,
  ) {
    if (!data || lock.current) return;
    if (!navigator.onLine) {
      feedback.show({
        kind: "error",
        message: "Sem conexão. Tente novamente.",
      });
      return;
    }
    const args = {
      ...preparationScope,
      ...input,
      ...(orderedReview && input.action === "release" ? { readyDeliveryDirect: true as const } : {}),
      ...(onlyCourier && input.action === "release"
        ? { expectedPeriodCourier: { id: onlyCourier.id, version: onlyCourier.version } } : {}),
      expectedVersion: data.version,
      signature: data.signature,
    };
    const key = JSON.stringify(args);
    if (intent.current?.key !== key)
      intent.current = { key, id: clientRequestId() };
    lock.current = true;
    setBusy(true);
    const moveQueue = beginQueueTransition(button);
    const completionNotice =
      input.action === "send"
        ? completionFeedback.begin(credential, button)
        : null;
    try {
      const result = await http.mutation(changeRef, {
        ...args,
        operationId: intent.current.id,
      });
      intent.current = null;
      if ("transition" in result && result.transition)
        moveQueue(result.transition);
      if (completionNotice && !(announceTransfer && "transition" in result && result.transition))
        completionNotice.success(
          "complete",
          "completion" in result ? result.completion : undefined,
        );
      if (input.action === "producer") setProducerKey(null);
      if (input.action === "claim") setTakeover(false);
      if (input.action === "release" || input.action === "producer" || input.action === "confirm_handoff")
        feedback.show({
          kind: "success",
          message:
            input.action === "release"
              ? "Pedido conferido e liberado."
              : input.action === "confirm_handoff" ? "Conferência final confirmada." : "Preparador atualizado.",
        });
    } catch (error) {
      const code = error instanceof ConvexError ? String(error.data) : "";
      const errorNotice = {
        kind: "error",
        message:
          code === "preparation_review_required" ||
          code === "production_conflict" ||
          code === "conference_conflict"
            ? "Pedido atualizado. Revise os itens e tente novamente."
            : code === "conference_not_owner" ||
                code === "conference_already_claimed"
              ? "Outro responsável assumiu a conferência. Atualize o pedido."
              : code === "conference_courier_required" ||
                  code === "conference_courier_changed"
                ? "Escolha e confira o entregador antes de liberar."
            : code === "delivery_address_pending"
              ? "Resolva a pendência do endereço antes de liberar o pedido."
            : code === "preparing_correction_required"
              ? "Resolva a pendência antes de enviar."
            : code === "dispatch_issue_pending" || code === "conference_correction_required"
                  ? "Resolva a pendência da entrega antes de liberar o pedido."
                  : code.includes("cash") || code.includes("handoff")
                    ? "Confira a entrega e o recebimento do troco antes de liberar."
                    : code === "client_forbidden"
                      ? "Ação não autorizada para este responsável."
                      : "Não foi possível salvar. Revise o pedido e tente novamente.",
      } as const;
      if (completionNotice) completionNotice.error(errorNotice.message);
      else feedback.show(errorNotice);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const count = data.items.filter((i) =>
    handoff ? i.handoffChecked : i.checked,
  ).length;
  const required = data.items.filter(
    (i) => !(!handoff && data.delegated && i.sector === "atendimento"),
  );
  const readyCount = required.filter((i) =>
    handoff ? i.handoffChecked : i.checked,
  ).length;
  const itemCount = handoff ? data.items.length : required.length;
  const progress = preparingDelivery ? (
    <OrderCardStatus compact preparationEmphasis={!data.complete} tone={data.complete ? "success" : "warning"} counter={{ checked: readyCount, total: itemCount }}>
      Conferidos
    </OrderCardStatus>
  ) : (
    <span
      ref={standardProgress}
      className={compactPreparation
        ? `block text-left font-medium tabular-nums leading-snug ${(handoff ? data.received : data.complete) ? "text-green-800 dark:text-green-200" : ""}`
        : "max-w-[42%] shrink-0 text-right font-semibold tabular-nums text-[length:var(--catalog-text-sm,14px)] leading-snug"}
      aria-live="polite"
      aria-atomic="true"
    >
      <span data-preparation-emphasis-text>{handoff ? count : readyCount} de {itemCount} {itemCount === 1 ? "conferido" : "conferidos"}</span>
    </span>
  );
  const cashBlocked =
    handoff &&
    data.destination === "delivery" &&
    unit === "matriz" &&
    (cash === undefined || cash?.blocked);
  const target =
    data.destination === "delivery"
      ? "entrega"
      : data.destination === "table"
        ? "serviço"
        : "retirada";
  const compactReleaseHost = inJourney ? undefined : card?.readyReleaseCompactHost;
  const prepareBlock = data.preparingCorrectionBlocked
    ? "Resolva a pendência antes de enviar."
    : !data.complete ? "Confira os itens antes de enviar." : undefined;
  const compactPrepare = preparingDelivery && Boolean(compactReleaseHost);
  const prepareAction = preparingDelivery && (
    <>
      {prepareBlock && (inJourney || card?.detailsOpen || !compactPrepare) &&
        <p className="text-sm text-muted-foreground">{prepareBlock}</p>}
      {(inJourney || card?.detailsOpen || !prepareBlock) && <Button
        type="button" variant="orderPrimary" data-ready-delivery-release data-preparing-delivery-send
        data-operational-guide-unit={unit} data-operational-guide-step={20}
        data-operational-guide-ambient={compactPrepare && !prepareBlock && data.canPrepare && !busy ? "" : undefined}
        className={compactPrepare ? "my-1.5 h-auto min-h-[34px] min-w-0 px-2 py-1 text-[length:var(--catalog-text-sm,12px)] font-bold whitespace-normal [@media(pointer:coarse)]:min-h-11"
          : "h-auto min-h-11 w-full min-w-0 whitespace-normal font-bold"}
        disabled={busy || !data.canPrepare} aria-disabled={prepareBlock ? true : undefined} aria-busy={busy}
        onClick={event => {
          const anchor = event.currentTarget;
          if (!prepareBlock) return void save({ action: "send" }, anchor);
          if (data.preparingCorrectionBlocked) {
            const responsible = anchor.closest("[data-operational-order-card]")?.getAttribute("data-pending-responsible") || undefined;
            return pendingNotice.show(prepareBlock, responsible ? undefined : () => openOrderPendingCorrection(anchor), responsible);
          }
          pendingNotice.show(prepareBlock, () => pendingControl(checklist.current, "[data-pending-check]") ??
            revealOrderPendingControl(anchor, "[data-pending-check]"));
        }}>
        {data.preparingCorrectionBlocked && <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" />}
        {busy ? "Salvando..." : inJourney ? "Concluir preparo" : sendToReadyLabel}
      </Button>}
    </>
  );
  const readyRelease = orderedReview ? (
    <ReadyDeliveryRelease
      blocker={correctionBlocked ? "correction" : data.addressBlocked || card?.readyDeliveryHasPending ? "pending" : !data.received ? "conference" : pendingPackaging ? "packaging" : undefined}
      blocked={!mine || !data.received || Boolean(cashBlocked) || (!data.courier && !onlyCourier)}
      conferenceResponsible={!mine && !mayTakeOver && !mayClaimOnCheck ? data.receiver?.name || "Conferência" : undefined}
      busy={busy}
      compact={Boolean(compactReleaseHost)}
      supportHost={compactReleaseHost ? undefined : card?.readyReleaseSupportHost}
      blockedReason={!mine ? "Aguarde quem está conferindo o pedido."
        : cashBlocked ? "Confira o troco antes de liberar."
        : !data.courier && !onlyCourier ? "Escolha o entregador para liberar." : undefined}
      onRelease={(event) => void save({ action: "release" }, event.currentTarget)}
    />
  ) : null;
  const displayPrimaryAction = (action: ReactNode) => inJourney
    ? journeyActionHost && createPortal(action, journeyActionHost)
    : action;
  return (
    <div
      ref={node => {
        checklist.current = node;
        preparation.current = node;
      }}
      className={`min-w-0 ${inJourney ? "space-y-1 text-sm" : presentation === "action" ? "grid" : "space-y-3"} ${inJourney ? "" : catalogReadingTextClassName}`}
      data-paper-preparation={data.phase}
      data-operational-guide-scope={!card || undefined}
      data-operational-guide-active={!card && presentation === "full" || undefined}
      data-operational-guide-unit={unit}
    >
      {pendingNotice.node}
      {itemView && !released && (data.guideCorrection ? (
        <GuideWaiting unit={unit} {...data.guideCorrection} />
      ) : handoff && !mine && !mayClaimOnCheck && !mayTakeOver && (
        <GuideWaiting unit={unit} responsible={data.receiver?.name || "Conferência"}
          action="A sequência depende de conferir os itens do pedido." />
      ))}
      {actionView && completionFeedback.node}
      {!inJourney && actionView && preparingDelivery && !card?.detailsOpen && card?.preparationProgressHost &&
        createPortal(progress, card.preparationProgressHost)}
      {itemView && (
        <>
          {handoff && !released && !compactHandoff && (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              {!compactHandoff && <p className="font-semibold">
                {data.receiver
                  ? `${data.receiver.id} | ${data.receiver.name}`
                  : "Aguardando conferente"}
              </p>}
              {!mine && (
                <Button
                  variant="secondary"
                  data-operational-guide-step={5}
                  className="min-h-11 whitespace-normal"
                  disabled={
                    busy ||
                    !data.receiverEligible ||
                    Boolean(data.receiver && !data.canTakeOver)
                  }
                  onClick={() => void save({ action: "claim" })}
                >
                  Receber para conferir
                </Button>
              )}
            </div>
          )}
          {inJourney || card?.readySummary ? null : compactPreparation && card?.preparationProgressHost ? (
            createPortal(progress, card.preparationProgressHost)
          ) : (
            <div data-preparation-progress className={`flex items-center gap-2 ${compactPreparation ? "justify-start" : "justify-between"}`}>
              {!compactPreparation && <h3 className="font-bold">{handoff ? `Conferência para ${target}` : "Conferir itens prontos"}</h3>}
              {progress}
            </div>
          )}
          {data.items.map((item, index) => {
            const checked = handoff ? item.handoffChecked : item.checked;
            const canUncheck = orderedReview && mine && checked;
            const canToggle = writable || (mayTakeOver && !busy && !released);
            const awaitingCorrection = canToggle && correctionBlocked && !canUncheck;
            const disabled = !canToggle || (!handoff &&
              (item.prepared || (data.delegated && item.sector === "atendimento")));
            const producerFirst = compactPreparation && !handoff && item.sector === "cozinha";
            const assignmentInHeading = !inJourney && producerFirst && card?.preparationAssignmentHost &&
              item.key === data.items.find((candidate) => candidate.sector === "cozinha")?.key;
            const assignment = (
              <div
                data-conference-item-assignment
                className={inJourney ? "min-w-0 text-xs text-muted-foreground" : `min-w-0 text-[length:var(--catalog-text-sm,15px)] text-muted-foreground ${producerFirst ? "mb-1" : "ml-8 mt-3.5"}`}
              >
                {handoff ? (
                  <p className="flex items-center gap-1 text-sm font-semibold text-green-800 dark:text-green-200">
                    {item.prepared ? (
                      <><Check className="size-4 shrink-0" aria-hidden="true" />Preparo conferido</>
                    ) : "Separar e conferir"}
                  </p>
                ) : item.sector === "cozinha" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={assignmentInHeading && !preparingDelivery ? "ghost" : "outline"}
                    className={inJourney ? "min-h-11 max-w-[110px] gap-1 whitespace-normal px-1.5 text-left text-[11px] leading-tight" : `${catalogConferencePreparerClassName} ${assignmentInHeading && !preparingDelivery ? "justify-end bg-transparent px-0" : ""}`}
                    aria-label={`Alterar preparador de ${item.name}`}
                    disabled={!writable}
                    onClick={() => setProducerKey(item.key)}
                  >
                    {!inJourney && <ChefHat className="size-4 shrink-0" aria-hidden="true" />}
                    <PreparerLabel attention={!item.producer}>
                      {item.producer
                        ? `${item.producer.code} | ${item.producer.name}`
                        : `${stations[item.station ?? ""] ?? "Preparador"} · A definir`}
                    </PreparerLabel>
                    <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
                  </Button>
                ) : (
                  <p>{data.delegated ? "Entregador separa e confere" : "Separar e conferir no atendimento"}</p>
                )}
              </div>
            );
            return (
              <div
                key={item.key}
                data-ready-conference-item={compactHandoff || preparingDelivery || undefined}
                className={inJourney ? "rounded-md border border-border/85 bg-card px-1.5" : `space-y-1 ${compactPreparation ? "py-1.5" : "py-3"} ${checked ? catalogConferenceCheckedClassName : ""} ${index < data.items.length - 1 ? "border-b border-border" : ""}`}
              >
                <div className={inJourney && producerFirst ? "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1" : "contents"}>
                {assignmentInHeading
                  ? createPortal(assignment, card.preparationAssignmentHost!)
                  : producerFirst && !inJourney && assignment}
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  aria-disabled={awaitingCorrection || undefined}
                  data-pending-check={!checked && !disabled && !awaitingCorrection || undefined}
                  data-operational-guide-step={!checked && !disabled && !awaitingCorrection && !data.preparingCorrectionBlocked ? 10 : undefined}
                  aria-label={`${handoff ? "Conferir recebimento de" : "Conferir pronto"} ${item.name}`}
                  disabled={disabled}
                  onClick={(event) => {
                    if (awaitingCorrection) {
                      const anchor = event.currentTarget;
                      const responsible = anchor.closest("[data-operational-order-card]")?.getAttribute("data-pending-responsible") || undefined;
                      pendingNotice.show("Resolva a correção antes de conferir o item.",
                        responsible ? undefined : () => openOrderPendingCorrection(anchor), responsible);
                      return;
                    }
                    if (mayTakeOver) return setTakeover(true);
                    void save({
                      action: handoff ? "receive" : "check",
                      key: item.key,
                      checked: !checked,
                    });
                  }}
                  className={`flex w-full min-w-0 ${inJourney ? "items-center gap-1.5" : "items-start gap-3"} ${catalogChoiceRowClassName}`}
                >
                  <CatalogChoiceMarker active={checked} disabled={disabled || awaitingCorrection} emphasis />
                  <span className="min-w-0 text-left">
                    <span data-ready-conference-item-name={compactHandoff || preparingDelivery || undefined} className="block font-bold">
                      <strong className="font-extrabold tabular-nums">
                        {formatItemQuantity(item.quantity, item.saleUnit)}
                      </strong>{" "}
                      {item.name}
                    </span>
                    {!inJourney && <span data-conference-item-recipe className={catalogConferenceRecipeClassName}>
                      <OrderItemRecipeDetails
                        details={item.details}
                        recipe={item.recipe}
                        note={item.note}
                      />
                    </span>}
                  </span>
                </button>
                {inJourney && producerFirst && assignment}
                </div>
                {inJourney && (item.details.length > 0 || item.recipe || item.note) && (
                  <details className="ml-6 border-t border-border text-xs">
                    <summary className="w-fit py-1 text-muted-foreground">Detalhes do item</summary>
                    <span className={catalogConferenceRecipeClassName}>
                      <OrderItemRecipeDetails details={item.details} recipe={item.recipe} note={item.note} />
                    </span>
                  </details>
                )}
                {!producerFirst && !compactHandoff && assignment}
              </div>
            );
          })}
          {!handoff &&
            data.destination === "delivery" &&
            data.items.some(
              (i) => i.sector === "atendimento" && !i.prepared,
            ) && (
              <button
                type="button"
                role="checkbox"
                aria-checked={data.delegated}
                className={`flex w-full items-center gap-3 ${catalogChoiceRowClassName}`}
                disabled={!writable}
                onClick={() =>
                  void save({ action: "delegate", checked: !data.delegated })
                }
              >
                <CatalogChoiceMarker
                  active={data.delegated}
                  disabled={!writable}
                  emphasis
                />
                <span data-preparation-delegation className="min-w-0 text-left">
                  Deixar itens sem preparo para o entregador separar
                </span>
              </button>
            )}
          {handoff && <StockPackagingChecklist packaging={data.packaging} scope={{ credential, unit, order }} canConfirm={mine && !busy && !correctionBlocked} />}
          {handoff && !compactHandoff && data.canAssignCourier && showCourierIdentity && (
            <div data-pending-courier data-operational-guide-step={handoff && data.received && !data.courier && !onlyCourier ? 25 : undefined}><CourierAssignment
              scope={{ credential, unit }}
              order={order}
              version={data.courierVersion}
              currentName={data.courier ?? undefined}
            /></div>
          )}
          {handoff && data.destination === "delivery" && (!compactHandoff || cash) && (
            <div data-pending-cash><CashChangeHandoff {...scope} summary={false} expedition={compactHandoff} /></div>
          )}
          {(handoff || data.complete) && !compactPreparation && (
            <p className="text-sm font-semibold" aria-live="polite">
              {handoff
                ? !mine
                  ? "Aguardando recebimento e conferência."
                  : !data.received
                    ? "Confira os itens antes de liberar."
                    : cashBlocked
                      ? "Aguardando conferência do troco."
                      : "Itens recebidos e conferidos."
                : data.delegated
                  ? "Preparo conferido. Separação atribuída ao entregador."
                  : "Itens prontos e separados."}
            </p>
          )}
          <OperationalDialog
            open={takeover}
            title="Receber para conferir"
            busy={busy}
            onClose={() => !busy && setTakeover(false)}
          >
            {data.receiver && <p>{data.receiver.id} | {data.receiver.name}</p>}
            <Button type="button" variant="orderPrimary" className="mt-3 min-h-11 w-full" disabled={busy || !mayTakeOver}
              onClick={() => void save({ action: "claim" })}>Receber para conferir</Button>
          </OperationalDialog>
          <OperationalDialog
            open={Boolean(editing)}
            title="Alterar preparador"
            busy={busy}
            onClose={() => !busy && setProducerKey(null)}
          >
            {editing && (
              <div className="space-y-3">
                <p className="font-bold">{editing.name}</p>
                {editing.producerOptions.length ? (
                  editing.producerOptions.map((person) => (
                    <Button
                      key={person.id}
                      type="button"
                      variant="outline"
                      className="h-auto min-h-11 w-full justify-start whitespace-normal text-left"
                      disabled={busy}
                      onClick={() =>
                        void save({
                          action: "producer",
                          key: editing.key,
                          producerId: person.id,
                        })
                      }
                    >
                      <CatalogChoiceMarker
                        active={editing.producer?.id === person.id}
                      />
                      {person.code} | {person.name}
                    </Button>
                  ))
                ) : (
                  <p>
                    Nenhum preparador cadastrado para este posto. Solicite a
                    configuração ao gerente.
                  </p>
                )}
              </div>
            )}
          </OperationalDialog>
        </>
      )}
      {actionView && !released && (
        <div className={orderedReview ? "grid min-w-0 gap-1.5" : "grid min-w-0"}>
          {handoff && data.deliveryIssue ? (
            data.canResolveDeliveryIssue ? (
              <DeliveryIssueAction {...scope} disabled={busy} />
            ) : (
              <p className="font-semibold">Aguardando solução da pendência.</p>
            )
          ) : orderedReview ? (
            compactReleaseHost ? createPortal(readyRelease, compactReleaseHost) : readyRelease
          ) : preparingDelivery ? (
            compactReleaseHost ? createPortal(prepareAction, compactReleaseHost) : displayPrimaryAction(prepareAction)
          ) : displayPrimaryAction(
            <Button
              type="button"
              variant={card?.readySummary ? "orderPrimary" : "default"}
              className="h-auto min-h-11 w-full whitespace-normal font-bold"
              data-order-delivery-release={handoff && data.destination === "delivery" ? true : undefined}
              data-operational-guide-step={40}
              disabled={busy}
              aria-disabled={(handoff ? !mine || !data.received || pendingPackaging || Boolean(cashBlocked) ||
                data.destination === "delivery" && !data.courier && !onlyCourier : !data.complete) || undefined}
              aria-busy={busy}
              onClick={(event) => {
                const anchor = event.currentTarget;
                const find = (selector: string) => pendingControl(checklist.current, selector) ??
                  revealOrderPendingControl(anchor, selector);
                if (handoff && !mine && !mayTakeOver)
                  return pendingNotice.show("Aguarde a conferência do pedido.", undefined, data.receiver?.name || "Conferência");
                if (handoff && (!mine || !data.received) || !handoff && !data.complete) {
                  if (!handoff && !data.canPrepare)
                    return pendingNotice.show("Aguarde a conferência do preparo.", undefined, "Responsável pelo preparo");
                  return pendingNotice.show("Confira os itens antes de avançar.", () => find("[data-pending-check]"));
                }
                if (handoff && pendingPackaging)
                  return pendingNotice.show("Confira os sachês e as embalagens para liberar.", () => find("[data-pending-stock-packaging]"));
                if (cashBlocked) return pendingNotice.show("Confira o troco antes de liberar.", () => find("[data-pending-cash]"),
                  pendingControl(checklist.current, "[data-pending-cash]") ? undefined : "Caixa");
                if (handoff && data.destination === "delivery" && !data.courier && !onlyCourier)
                  return pendingNotice.show("Escolha o entregador para liberar.", data.canAssignCourier ? () => find("[data-pending-courier]") : undefined,
                    data.canAssignCourier ? undefined : "Conferência");
                void save(
                  { action: handoff ? "release" : "send" },
                  anchor,
                );
              }}
            >
              {busy
                ? "Salvando..."
                : handoff
                  ? `Liberar para ${target}`
                  : data.destination === "delivery"
                    ? sendToReadyLabel
                    : `Encaminhar para ${target}`}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
