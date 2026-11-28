/* eslint-disable react-refresh/only-export-components -- Pure fact projections are verified alongside the shared operational visual. */
import { useQuery } from "convex/react";
import {
  ChronologicalHistory,
  HistoryGroup,
  HistoryRecord,
} from "./OperationalHistory";
import { AuthorizedOrderFinancialHistory } from "./OrderFinancialHistory";
import { OrderHistoryPrelude } from "./OrderHistoryPrelude";
import { OperationalHistorySearch } from "./OperationalHistorySearch";
import {
  Bike,
  CheckCheck,
  ClipboardCheck,
  ChefHat,
  PackageCheck,
  ShoppingBag,
  UserCheck,
  Banknote,
  CreditCard,
  Store,
} from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { ProductionPrintHistory } from "./ProductionPrintHistory";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import {
  netReceived,
  formatPaymentCents,
} from "@/convex/operations/financeContracts";
import {
  OrderStepTimeline,
  type OrderStep,
  type OrderStepHeader,
  type TimelinePresentation,
} from "../catalog/_components/OrderStepTimeline";
import { CustomerOrderTimeline } from "../catalog/_components/CustomerOrderTimeline";

type Progress = { steps: OrderStep[]; current: OrderStepHeader };
function flow(
  steps: OrderStep[],
  interrupted: boolean | "attention",
  caption: string,
): Progress {
  const next = steps.find((step) => !step.completed);
  if (next && !interrupted) next.current = true;
  return {
    steps,
    current: {
      label: interrupted ? caption : (next?.label ?? steps.at(-1)!.label),
      caption: interrupted ? "Confira a situação antes de continuar." : caption,
      status:
        interrupted === "attention"
          ? "attention"
          : interrupted
            ? "cancelled"
            : next
              ? "current"
              : "completed",
    },
  };
}
export function OperatorOrderTimeline({
  credential,
  requestId,
  presentation,
  showSteps,
}: {
  credential: string;
  requestId: Id<"catalogOrderRequests">;
  presentation?: TimelinePresentation;
  showSteps?: boolean;
}) {
  const data = useQuery(api.catalog.tracking.operatorProgress, {
    credential,
    requestId,
    unit: "matriz",
    mode: "atendimento",
  });
  if (!data) return null;
  return (
    <CustomerOrderTimeline
      progress={data}
      title="Atendimento"
      receivedLabel="Pedido recebido"
      compactSummary="icons"
      presentation={presentation}
      showSteps={showSteps}
      nextLabel={
        data.stage === "accepted"
          ? data.steps.some((step) => step.kind === "preparing")
            ? "Preparo e conferência"
            : "Separação e conferência"
          : undefined
      }
    />
  );
}

type Conference = NonNullable<
  FunctionReturnType<typeof api.operations.fulfillment.detail>
>;
export type ConferenceFacts = Pick<
  Conference,
  | "cancelled"
  | "changed"
  | "items"
  | "checkedKeys"
  | "numbers"
  | "basketIssue"
  | "sender"
  | "owner"
  | "released"
  | "service"
  | "destination"
  | "state"
  | "impediment"
> &
  Partial<Pick<Conference, "confirmed" | "separateConfirmation">> & {
    events?: Conference["events"];
  };
export function conferenceProgress(
  data: ConferenceFacts,
  physical = false,
): Progress {
  void physical;
  const valid = !data.changed;
  const prepared =
    valid && data.items.length > 0 && data.items.every((i) => i.prepared);
  const released = valid && !!data.released;
  const checked = valid ? (data.confirmed ?? data.released) : null;
  const at = (action: string) =>
    data.events?.filter((e) => e.action === action).at(-1)?.fact.at ?? null;
  const actor = (name?: string) => (name ? name : undefined);
  const step = (
    key: string,
    label: string,
    icon: OrderStep["icon"],
    completed: boolean,
    completedAt: number | null,
    note?: string,
  ): OrderStep => ({
    key,
    label,
    icon,
    completed,
    completedAt: completed ? completedAt : null,
    startedAt: null,
    note,
  });
  const steps: OrderStep[] = [
    step(
      "forwarded",
      "Encaminhado",
      ShoppingBag,
      true,
      data.sender.at,
      actor(data.sender.actor.name),
    ),
  ];
  steps.push(step("prepared", "Pronto", ChefHat, prepared, at("prepare")));
  steps.push(
    step(
      "released",
      "Conferido pelo embalador",
      ClipboardCheck,
      !!checked,
      checked?.at ?? null,
      actor(checked?.actor.name),
    ),
  );
  if (data.separateConfirmation)
    steps.push(
      step(
        "destination_ready",
        data.destination === "delivery"
          ? "Encaminhado à entrega"
          : data.destination === "table"
            ? "Pronto para servir"
            : "Pronto para retirada",
        PackageCheck,
        released,
        data.released?.at ?? null,
        actor(released ? data.released?.actor.name : undefined),
      ),
    );
  if (data.destination !== "delivery")
    steps.push(
      step(
        "served",
        data.destination === "table" ? "Servido na mesa" : "Retirado no balcão",
        PackageCheck,
        valid && !!data.service,
        data.service?.at ?? null,
        actor(valid ? data.service?.actor.name : undefined),
      ),
    );
  const interruption = data.cancelled
    ? "Pedido cancelado"
    : data.changed
      ? "Conferência precisa ser refeita"
      : "";
  const result = flow(
    steps,
    data.cancelled ? true : data.changed ? "attention" : false,
    interruption ||
      data.impediment ||
      "Confirme cada etapa ao concluir o trabalho.",
  );
  if (!interruption) {
    const labels: Record<string, string> = {
      prepared: "Aguardando preparo",
      released: "Aguardando conferência",
      destination_ready: "Aguardando encaminhamento",
      served:
        data.destination === "table"
          ? "Aguardando serviço na mesa"
          : "Aguardando retirada",
    };
    const next = result.steps.find((step) => step.current);
    result.current.label = next
      ? (labels[next.key] ?? next.label)
      : "Pedido concluído";
  }
  return result;
}
export function ConferenceTimeline({
  data,
  physical = false,
  presentation,
  showSteps,
}: {
  data: ConferenceFacts;
  physical?: boolean;
  presentation?: TimelinePresentation;
  showSteps?: boolean;
}) {
  const progress = conferenceProgress(data, physical);
  return (
    <OrderStepTimeline
      {...progress}
      title={physical ? "Pedido" : "Conferência"}
      compactSummary="icons"
      presentation={presentation}
      showSteps={showSteps}
    />
  );
}

/** Mount authorized workflow and unified print readers only inside the opened history. */
export function OrderConferenceHistory({
  credential,
  unit,
  order,
  physical = false,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  physical?: boolean;
}) {
  const data = useQuery(api.operations.fulfillment.detail, {
    credential,
    unit,
    order,
  });
  return (
    <ChronologicalHistory>
      {data && (
        <>
          <OrderHistoryPrelude data={data.historyPrelude} through="initial" />
          <ConferenceTimeline
            data={data}
            physical={physical}
            presentation="history"
          />
          {data.events?.some(
            (event) =>
              event.action.startsWith("correction_") ||
              event.action === "corrected",
          ) && (
            <HistoryGroup
              as="ol"
              aria-label="Histórico das correções"
              className="space-y-2"
            >
              {data.events
                .filter(
                  (event) =>
                    event.action.startsWith("correction_") ||
                    event.action === "corrected",
                )
                .map((event) => (
                  <HistoryRecord
                    key={event._id}
                    as="li"
                    eventKey={`correction:${event._id}`}
                    at={event.fact.at}
                    summary={event.note}
                    actor={event.fact.actor.name}
                    className="border-l-2 border-border pl-3"
                  >
                    <p className="font-semibold">{event.note}</p>
                    <p className="text-sm">
                      {event.fact.actor.name} ·{" "}
                      {new Date(event.fact.at).toLocaleString("pt-BR")}
                    </p>
                  </HistoryRecord>
                ))}
            </HistoryGroup>
          )}
        </>
      )}
      <ProductionPrintHistory
        credential={credential}
        unit={unit}
        order={order}
      />
      <OperationalHistorySearch scope={{ credential, unit }} order={order} />
      {data && (
        <AuthorizedOrderFinancialHistory
          scope={{ credential, unit }}
          order={order}
        />
      )}
    </ChronologicalHistory>
  );
}

type Dispatch = FunctionReturnType<typeof api.operations.dispatch.detail>;
type DispatchFacts = Pick<Dispatch, "dispatch" | "cancelled"> &
  Partial<
    Pick<Dispatch, "paymentProgress" | "basketProgress" | "completion" | "prepaidClosedAt">
  > & {
    handoff?: Omit<Dispatch["handoff"], "checked" | "refused"> &
      Partial<Pick<Dispatch["handoff"], "checked" | "refused">>;
  };
export function dispatchProgress(data: DispatchFacts): Progress {
  const d = data.dispatch,
    p = data.paymentProgress;
  const steps: OrderStep[] = [];
  const add = (
    key: string,
    label: string,
    icon: OrderStep["icon"],
    completed: boolean,
    at: number | null,
    note?: string,
  ) =>
    steps.push({
      key,
      label,
      icon,
      completed,
      completedAt: completed ? at : null,
      startedAt: null,
      note,
    });
  add(
    "assigned",
    "Entregador designado",
    UserCheck,
    !!d?.assigned,
    d?.assigned.at ?? null,
    d?.assignedName,
  );
  if (data.handoff?.checked)
    add(
      "courier_checked",
      "Conferido pelo entregador",
      ClipboardCheck,
      true,
      data.handoff.checked.at,
      data.handoff.checked.actor.name,
    );
  if (data.handoff?.refused)
    add(
      "courier_refused",
      "Não recebido pelo entregador",
      ClipboardCheck,
      true,
      data.handoff.refused.fact.at,
      data.handoff.refused.fact.actor.name,
    );
  if (data.handoff && (!d?.departed || data.handoff.confirmed))
    add(
      "confirmed",
      "Recebido pelo entregador",
      ClipboardCheck,
      !!data.handoff?.confirmed,
      data.handoff?.confirmed?.at ?? null,
      data.handoff?.confirmed?.actor.name,
    );
  add(
    "en_route",
    "Saída para entrega",
    Bike,
    !!d?.departed,
    d?.departed?.at ?? null,
  );
  add(
    "delivered",
    "Entrega ao cliente",
    PackageCheck,
    !!d?.delivered,
    d?.delivered?.at ?? null,
  );
  if (p)
    add(
      "payment",
      p.confirmed ? "Pagamento quitado" : "Receber pagamento",
      Banknote,
      p.confirmed,
      p.receivedAt,
      p.balanceCents > 0
        ? `Falta receber · ${formatPaymentCents(p.balanceCents)}`
        : undefined,
    );
  if (d?.outingKey || d?.storeReturn)
    add(
      "store_return",
      "Volta à loja",
      Store,
      !!d.storeReturn,
      d.storeReturn?.at ?? null,
      d.storeReturn?.actor.name,
    );
  if (p && (p.settlementRequired || p.presentedAt))
    add(
      "presented",
      "Acerto apresentado",
      Banknote,
      !!p.presentedAt,
      p.presentedAt,
    );
  if (p)
    add(
      "settlement",
      data.prepaidClosedAt ? "Pago antes da saída" : "Conferência pelo caixa",
      ClipboardCheck,
      !!(data.prepaidClosedAt || p.checkedAt),
      data.prepaidClosedAt ?? p.checkedAt,
    );
  if (data.completion)
    add(
      "completed",
      "Concluído",
      CheckCheck,
      data.completion.completed,
      data.completion.at,
    );
  const progress = flow(
    steps,
    data.cancelled ? true : data.handoff?.refused ? "attention" : false,
    data.cancelled
      ? "Pedido cancelado"
      : data.handoff?.refused
        ? "A corrigir"
        : d?.issue || "Confirme cada etapa ao concluir o trabalho.",
  );
  if (
    !data.cancelled &&
    d?.assigned &&
    !d.departed &&
    (!data.handoff || data.handoff.confirmed)
  )
    progress.current.label = "Aguardando saída";
  if (!data.cancelled && d?.departed && !d.delivered)
    progress.current.label = "Entrega em andamento";
  if (!data.cancelled && d?.delivered && !p)
    progress.current.label = "Entrega concluída";
  return progress;
}
export function DispatchTimeline({
  data,
  presentation,
  showSteps,
}: {
  data: DispatchFacts;
  presentation?: TimelinePresentation;
  showSteps?: boolean;
}) {
  return (
    <OrderStepTimeline
      {...dispatchProgress(data)}
      title="Entrega"
      compactSummary="icons"
      presentation={presentation}
      showSteps={showSteps}
    />
  );
}

type Finance = FunctionReturnType<typeof api.operations.finance.detail>;
export function financeProgress(
  data: Pick<
    Finance,
    | "record"
    | "totalCents"
    | "balanceCents"
    | "settlementRequired"
    | "cancelled"
  > &
    Partial<Pick<Finance, "completion">>,
): Progress {
  const record = data.record;
  const balance = data.balanceCents ?? data.totalCents - netReceived(record);
  const receiptAt = record?.receipt?.fact.at ?? null;
  const lastReceipt = Math.max(
    receiptAt ?? 0,
    ...(record?.supplements ?? []).map((r) => r.fact.at),
    ...(record?.refunds ?? []).map((r) => r.fact.at),
  );
  const received = !!record?.receipt && balance === 0;
  const prepaidClosedAt = record?.prepaidClosed && !record.adjustmentVersion ? record.prepaidClosed.at : null;
  const checked =
    received &&
    (record?.checked?.differenceCents === 0 || Boolean(prepaidClosedAt)) &&
    !!record.saleId &&
    !data.settlementRequired &&
    record.state !== "pending";
  const completed =
    data.completion?.completed ??
    (checked && record?.state === "finalized" && !!record.finalized);
  const result = flow(
    [
      ...(record?.tableSplit
        ? [
            {
              key: "split_account",
              label: "Conta dividida",
              icon: CreditCard,
              completed: true,
              startedAt: null,
              completedAt: record.tableSplit.fact.at,
              note: `${record.tableSplit.participants.length} participantes · ${record.tableSplit.fact.actor.name}`,
            },
          ]
        : []),
      {
        key: "pending",
        label: "A receber",
        icon: CreditCard,
        completed: !!record?.receipt,
        startedAt: null,
        completedAt: receiptAt,
      },
      {
        key: "received",
        label: "Recebimento",
        icon: Banknote,
        completed: received,
        startedAt: null,
        completedAt: received ? lastReceipt : null,
        note: received ? record?.receipt?.fact.actor.name : undefined,
      },
      ...(data.settlementRequired || record?.presented
        ? [
            {
              key: "settlement",
              label: "Acerto do entregador",
              icon: Banknote,
              completed: !data.settlementRequired && !!record?.presented,
              startedAt: null,
              completedAt: !data.settlementRequired
                ? (record?.presented?.fact.at ?? null)
                : null,
              note: record?.presented?.fact.actor.name,
            },
          ]
        : []),
      {
        key: "checked",
        label: prepaidClosedAt ? "Pago antes da saída" : "Conferência pelo caixa",
        icon: ClipboardCheck,
        completed: checked,
        startedAt: null,
        completedAt: checked ? (prepaidClosedAt ?? record?.checked?.fact.at ?? null) : null,
      },
      {
        key: "finalized",
        label: "Finalização do atendimento",
        icon: CheckCheck,
        completed,
        startedAt: null,
        completedAt: completed
          ? (data.completion?.at ?? record?.finalized?.at ?? null)
          : null,
      },
    ],
    data.cancelled,
    data.cancelled
      ? "Pedido cancelado"
      : record?.issue ||
          (balance !== 0 && record?.receipt
            ? "Há ajuste de pagamento pendente."
            : "Recebimento, conferência e finalização são confirmações distintas."),
  );
  if (!data.cancelled)
    result.current.label = completed
      ? "Atendimento concluído"
      : checked
        ? "Aguardando finalização"
        : received
          ? "Aguardando conferência do caixa"
          : "Aguardando pagamento";
  return result;
}
export function FinanceTimeline({
  data,
  presentation,
  showSteps,
}: {
  data: Pick<
    Finance,
    | "record"
    | "totalCents"
    | "balanceCents"
    | "settlementRequired"
    | "cancelled"
  > &
    Partial<Pick<Finance, "completion">>;
  presentation?: TimelinePresentation;
  showSteps?: boolean;
}) {
  return (
    <OrderStepTimeline
      {...financeProgress(data)}
      title="Etapas do pagamento"
      compactSummary="icons"
      presentation={presentation}
      showSteps={showSteps}
    />
  );
}
