import { useState } from "react";
import { useQuery } from "convex/react";
import {
  Banknote,
  CircleCheck,
  ClipboardCheck,
  CreditCard,
  ReceiptText,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import {
  hasOperationalRole,
  isManagerRole,
} from "@/convex/auth/rolePermissions";
import { useOperatorAccess } from "@/auth/sessionCredential";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { dispatchKey } from "@/convex/operations/dispatchContracts";
import { formatPaymentCents, netReceived } from "@/convex/operations/financeContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { PaymentControl, type FinanceScope } from "./PaymentControl";
import { GuideWaiting } from "./OperationalGuide";
import { DeliveryActionButton } from "./DeliveryActionButton";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { TerminalPanel } from "./TerminalPanel";
import { DeliverySettlementEquipment } from "./DeliverySettlementControls";

type Equipment = { id: Id<"paymentTerminals">; name: string };

export function DeliveryEquipmentSummary({
  equipment,
}: {
  equipment: readonly (Equipment & { status?: string })[];
}) {
  if (!equipment.length) return null;
  return (
    <div className={`space-y-1 ${catalogReadingTextClassName}`}>
      {equipment.map(({ id, name, status }) => (
        <p key={id} role={status ? "status" : undefined} className="flex items-center gap-2">
          <CreditCard aria-hidden="true" className="size-5 shrink-0" />
          <span>Maquineta · {name}{status && ` · ${status}`}</span>
        </p>
      ))}
    </div>
  );
}

export function DeliveryFinanceAction({
  scope,
  order,
  deliveryVersion,
  returnedDispatch,
  settlementEquipment,
  linkedOrderAction,
  courierHome = false,
  blockPresentation = false,
  showEquipment = true,
  equipmentOnly = false,
  soloShiftCourier = false,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  deliveryVersion?: number;
  returnedDispatch?: {
    assignedTo: Id<"operators">;
    equipment?: { id: Id<"paymentTerminals"> }[];
  };
  settlementEquipment?: readonly Equipment[];
  linkedOrderAction?: (key: string) => (() => void) | undefined;
  courierHome?: boolean;
  blockPresentation?: boolean;
  showEquipment?: boolean;
  equipmentOnly?: boolean;
  soloShiftCourier?: boolean;
}) {
  const { operator } = useOperatorAccess();
  const card = useOrderCardControls();
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const cashier = hasOperationalRole(
    operator,
    ["gerente", "caixa"],
    scope.unit,
  );
  const courier = hasOperationalRole(
    operator,
    ["gerente", "delivery"],
    scope.unit,
  );
  const canReceive = hasOperationalRole(
    operator,
    ["gerente", "caixa", "delivery", "atendente"],
    scope.unit,
  );
  const queryScope = {
    ...scope,
    mode: cashier
      ? ("caixa" as const)
      : courier
        ? ("delivery" as const)
        : scope.mode,
  };
  const data = useQuery(api.operations.finance.detail, {
    ...queryScope,
    order,
  });
  const terminalScope = { credential: scope.credential, unit: scope.unit };
  const receipt = data?.record?.receipt;
  const returnedEquipment = returnedDispatch?.equipment ??
    (receipt?.equipment && data?.storeReturn ? [receipt.equipment] : undefined);
  const returnedCourier = returnedDispatch?.assignedTo ?? receipt?.courierId;
  const checkTerminalReturn = Boolean(
    scope.unit === "matriz" && (cashier || courier) && data?.storeReturn &&
    !data.completion.completed && returnedCourier && returnedEquipment?.length,
  );
  const groupedSettlement = scope.unit === "matriz" && (cashier || courier) && Boolean(data?.storeReturn);
  const outing = useQuery(api.operations.terminals.settlement,
    groupedSettlement ? { ...terminalScope, order } : "skip");
  const terminals = useQuery(
    api.operations.terminals.list,
    (!groupedSettlement || outing === null) && checkTerminalReturn ? terminalScope : "skip",
  );
  const settlementCard = settlementEquipment !== undefined;
  const compactSettlement = card?.compactSettlement || (settlementCard && scope.mode === "atendimento");
  const checkingEquipment = (groupedSettlement && outing === undefined) ||
    ((!groupedSettlement || outing === null) && checkTerminalReturn && !terminals);
  const recordedEquipment = settlementEquipment?.length ? settlementEquipment
    : receipt?.equipment ? [receipt.equipment] : [];
  const equipmentSummary = showEquipment && (courierHome
    ? Boolean(outing?.equipment.length || recordedEquipment.length || checkingEquipment)
    : (settlementCard && (!compactSettlement || recordedEquipment.length || checkingEquipment)) || outing?.equipment.length) ? (
    <DeliverySettlementEquipment scope={scope} order={order} outing={outing} compact={compactSettlement}
      linkedOrderAction={linkedOrderAction}
      fallback={recordedEquipment.length || !data || checkingEquipment ? (
        <>
          <DeliveryEquipmentSummary equipment={recordedEquipment} />
          {(!data || checkingEquipment) && <p role="status">Verificando maquinetas da saída…</p>}
        </>
      ) : undefined}
    />
  ) : null;
  if (!data) return equipmentSummary ?? null;
  if (data.cancelled) return null;
  if (equipmentOnly && !checkTerminalReturn) return equipmentSummary;
  if (data.completion.completed)
    return (
      <>
        {equipmentSummary}
        <DeliveryActionButton
          tone="completed"
          icon={<CircleCheck aria-hidden="true" />}
          disabled
        >
          Concluído
        </DeliveryActionButton>
      </>
    );
  if (checkingEquipment)
    return equipmentSummary ?? <p role="status">Verificando devolução da maquineta…</p>;
  const heldTerminals = terminals?.rows.filter((terminal) =>
    terminal.holderId === returnedCourier &&
    (!terminal.issued?.at || terminal.issued.at <= (data.storeReturn?.at ?? 0)) &&
    returnedEquipment?.some((equipment) => equipment.id === terminal.id),
  );
  if (heldTerminals?.length) {
    if (courierHome && !showEquipment) return null;
    const returnRequested = heldTerminals.some((terminal) => terminal.custody?.returnRequested);
    const terminalLabel = cashier && returnRequested
      ? compactSettlement ? "Recolher maquineta" : "Conferir devolução da maquineta" : "Devolver maquineta";
    const heldEquipment = heldTerminals.map((terminal) => ({
      id: terminal.id,
      name: terminal.name,
      status: terminal.custody?.returnRequested
        ? "Aguardando confirmação do Caixa"
        : settlementEquipment ? undefined : "Com o entregador",
    }));
    return (
      <div className="space-y-2">
        {settlementEquipment ? (
          <DeliverySettlementEquipment scope={scope} order={order} compact={compactSettlement} fallback={<DeliveryEquipmentSummary equipment={[
            ...settlementEquipment.filter(({ id }) => !heldEquipment.some((terminal) => terminal.id === id)),
            ...heldEquipment,
          ]} />} />
        ) : (
          heldEquipment.map(({ id, name, status }) => (
            <p key={id} role="status">{name} · {status}</p>
          ))
        )}
        <DeliveryActionButton tone="return" onClick={() => setTerminalOpen(true)}>
          {terminalLabel}
        </DeliveryActionButton>
        {terminalOpen && (
          <OperationalDialog open title={terminalLabel} onClose={() => setTerminalOpen(false)}>
            <TerminalPanel scope={terminalScope} />
          </OperationalDialog>
        )}
      </div>
    );
  }
  if (equipmentOnly) return equipmentSummary;
  const balance = data.balanceCents;
  const paymentReview = data.record?.paymentReview;
  const awaitingEquipment = outing?.equipment.filter(terminal =>
    terminal.orders.some(linked => linked.key === dispatchKey(order)) &&
    terminal.status !== "kept" && terminal.status !== "returned");
  const awaitingEquipmentLabel = awaitingEquipment?.some(terminal => terminal.status === "unavailable")
    ? "A maquineta vinculada está indisponível. Confira a situação em Caixa → Equipamentos do turno."
    : awaitingEquipment?.some(terminal => terminal.status === "ready" && terminal.canChoose)
    ? "Escolha devolver ou manter a maquineta para seguir com o acerto."
    : awaitingEquipment?.some(terminal => terminal.status === "pending")
      ? "Acerto disponível após a conferência da maquineta pelo Caixa."
      : "Aguardando a decisão do entregador sobre a maquineta.";
  if ((!open && awaitingEquipment?.length) || (paymentReview?.kind === "refund" && balance !== 0))
    return (
      <>
        {equipmentSummary}
        {paymentReview?.kind === "refund" && (
          <p className="font-semibold">Líquido recebido · {formatPaymentCents(netReceived(data.record))}</p>
        )}
        <p role="status">
          {paymentReview?.kind === "refund" ? "Acerto em revisão · Estorno registrado"
            : awaitingEquipmentLabel}
        </p>
      </>
    );
  const presenting =
    balance === 0 && data.settlementRequired && !data.record?.presented;
  const waitingReturn = data.returnRequired && !data.storeReturn;
  if (!open && balance <= 0 && waitingReturn)
    return (
      <>
        {equipmentSummary}
        {!courier && <GuideWaiting unit={scope.unit} responsible={data.assignedName || "Entregador"}
          action="A sequência depende de registrar a volta à loja." />}
        <DeliveryActionButton tone="return" disabled>
          Aguardando volta à loja
        </DeliveryActionButton>
      </>
    );
  if (settlementCard && cashier && presenting && !soloShiftCourier)
    return (
      <>
        {equipmentSummary}
        {paymentReview && <p role="status" className="font-semibold">Acerto em revisão</p>}
        <p role="status">Acerto disponível para o entregador apresentar.</p>
        <GuideWaiting unit={scope.unit} responsible={data.assignedName || "Entregador"}
          action="A sequência depende de apresentar o acerto ao Caixa." />
      </>
    );
  if (settlementCard && courier && !cashier && balance === 0 && data.record?.presented)
    return (
      <>
        {equipmentSummary}
        {!courierHome && <p role="status" className="font-semibold">Acerto apresentado</p>}
        <GuideWaiting unit={scope.unit} responsible="Caixa"
          action="A sequência depende de conferir o acerto da saída." />
      </>
    );
  const allowed =
    !data.dispatchIssue &&
    !data.record?.issue &&
    !(presenting && blockPresentation) &&
    (balance > 0
      ? canReceive
      : balance < 0
        ? cashier
        : presenting
          ? courier || isManagerRole(operator?.role)
          : cashier);
  const label =
    balance > 0
      ? deliveryVersion === undefined ? "Receber pagamento" : "Registrar pagamento e entrega"
      : balance < 0
        ? "Devolução pendente"
        : presenting
          ? "Apresentar acerto"
          : cashier
            ? card?.compactSettlement ? "Concluir acerto" : compactSettlement ? "Confirmar acerto" : "Conferir acerto da entrega"
            : "Aguardando caixa";
  const mode = presenting || deliveryVersion !== undefined
    ? ("delivery" as const)
    : cashier
      ? ("caixa" as const)
      : courier
        ? ("delivery" as const)
        : scope.mode;
  const close = () => {
    if (!busy) {
      setOpen(false);
      card?.revealHeading();
    }
  };
  const paymentControl = (
    <PaymentControl
      scope={{ ...scope, mode }}
      order={order}
      showProgress={false}
      showHistory={false}
      embedded={courierHome}
      settlementReview={!courierHome && deliveryVersion === undefined && balance === 0 && cashier && !presenting}
      deliveryVersion={deliveryVersion}
      onBusyChange={setBusy}
      onPaymentRegistered={({ balanceCents }) => {
        if (balanceCents === 0) {
          setOpen(false);
          card?.revealHeading();
        }
      }}
    />
  );
  const panelTitle = deliveryVersion === undefined ? label : "Pagamento e entrega";
  return (
    <>
      {equipmentSummary}
      {paymentReview && <p role="status" className="font-semibold">Acerto em revisão</p>}
      <DeliveryActionButton
        tone="payment"
        data-operational-guide-unit={scope.unit} data-operational-guide-step={25}
        className={courierHome ? "courier-home-primary" : undefined}
        icon={
          courierHome ? undefined : balance !== 0 ? (
            <Banknote aria-hidden="true" />
          ) : presenting ? (
            <ReceiptText aria-hidden="true" />
          ) : (
            <ClipboardCheck aria-hidden="true" />
          )
        }
        disabled={!allowed}
        onClick={() => setOpen(true)}
      >
        {label}
      </DeliveryActionButton>
      {open && (courierHome ? (
        <section className="courier-home-panel" aria-label={panelTitle}>
          <header className="courier-home-state">
            <h4>{panelTitle}</h4>
            <button type="button" disabled={busy} onClick={close}>Fechar</button>
          </header>
          {paymentControl}
        </section>
      ) : (
        <OperationalDialog
          open
          title={label}
          subtitle={data.number}
          onClose={close}
          busy={busy}
          navigation={
            balance > 0
              ? { backLabel: "Voltar para o pedido", subtitle: data.number }
              : undefined
          }
        >
          {paymentControl}
        </OperationalDialog>
      ))}
    </>
  );
}
