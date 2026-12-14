/* eslint-disable react-refresh/only-export-components -- Shared pure queue projection is covered by its UI tests. */
import {
  Banknote,
  Bike,
  ChefHat,
  CheckCheck,
  ClipboardCheck,
  CreditCard,
  House,
  PackageCheck,
  PackageSearch,
  Send,
  ShoppingBag,
  UserCheck,
} from "lucide-react";
import type { SectorProgress } from "@/convex/catalog/trackingProgress";
import {
  OrderStepTimeline,
  OrderStepStrip,
  type OrderStep,
  type OrderStepHeader,
  type TimelinePresentation,
} from "./OrderStepTimeline";

export type QueueProgressContext =
  | "catalog"
  | "production"
  | "conference"
  | "delivery"
  | "finance"
  | "counter"
  | "table"
  | "basket";
export type OrderQueueProgressProps = {
  context?: QueueProgressContext;
  stage?: string;
  workState?: string;
  sectors?: readonly SectorProgress[];
  fulfillment?: "delivery" | "pickup";
  currentLabel?: string;
  nextLabel?: string;
  currentKey?: string;
  completedKeys?: readonly string[];
  attention?: boolean;
  compact?: boolean;
  presentation?: TimelinePresentation;
  showSteps?: boolean;
};
type Template = [string, string, OrderStep["icon"]];
const templates: Record<
  Exclude<QueueProgressContext, "catalog">,
  Template[]
> = {
  production: [
    ["received", "Pedido recebido", ShoppingBag],
    ["preparing", "Preparo", ChefHat],
    ["ready", "Preparo concluído", PackageCheck],
  ],
  conference: [
    ["forwarded", "Encaminhado", ShoppingBag],
    ["prepared", "Pronto", ChefHat],
    ["released", "Conferido pelo embalador", ClipboardCheck],
  ],
  delivery: [
    ["pending", "Aguardando designação", ShoppingBag],
    ["assigned", "Entregador designado", UserCheck],
    ["en_route", "Saída para entrega", Bike],
    ["delivered", "Entrega ao cliente", House],
    ["received", "Recebimento", Banknote],
    ["closed", "Finalização", CheckCheck],
  ],
  finance: [
    ["pending", "A receber", CreditCard],
    ["received", "Recebimento", Banknote],
    ["checked", "Conferência pelo caixa", ClipboardCheck],
    ["finalized", "Finalização do atendimento", CheckCheck],
  ],
  counter: [
    ["received", "Pedido recebido", ShoppingBag],
    ["preparing", "Preparo", ChefHat],
    ["ready", "Pronto para retirada", PackageCheck],
    ["served", "Retirado no balcão", UserCheck],
  ],
  table: [
    ["opened", "Comanda aberta", ShoppingBag],
    ["preparing", "Preparo", ChefHat],
    ["ready", "Pronto para servir", PackageCheck],
    ["served", "Servido na mesa", PackageCheck],
    ["payment", "Pagamento", CreditCard],
  ],
  basket: [], // Retired operational context; old facts remain in order history.
};

/** Queue summaries only mark explicit facts. They never reconstruct missing intermediate confirmations. */
export function queueProgress({
  context = "catalog",
  stage,
  workState,
  sectors = [],
  fulfillment = "delivery",
  currentLabel,
  nextLabel,
  currentKey,
  completedKeys = [],
  attention = false,
}: OrderQueueProgressProps) {
  const completed = new Set(completedKeys);
  let rows: Template[];
  let label = currentLabel;
  let next = nextLabel;
  let key = currentKey;
  const cancelled = stage === "cancelled" || workState === "cancelled";
  if (context === "catalog") {
    const kitchen = sectors.find((row) => row.sector === "cozinha");
    const separation = sectors.find((row) => row.sector === "atendimento");
    rows = [
      ["received", "Pedido recebido", Send],
      ["accepted", "Pedido aceito", ShoppingBag],
    ];
    // Before acceptance these are planned steps. After acceptance use actual sector routes.
    if (!sectors.length || kitchen)
      rows.push(["preparing", "Preparo", ChefHat]);
    rows.push(
      ["separating", "Separação e conferência", PackageSearch],
      [
        "ready",
        fulfillment === "pickup"
          ? "Pronto para retirada"
          : "Pronto para entrega",
        PackageCheck,
      ],
    );
    if (fulfillment === "delivery")
      rows.push(
        ["en_route", "Saída para entrega", Bike],
        ["delivered", "Entrega ao cliente", House],
      );
    else rows.push(["picked_up", "Retirado no balcão", ShoppingBag]);
    // The row itself is a received request. Acceptance and sector completion are separate recorded facts.
    completed.add("received");
    if (
      ["accepted", "preparing", "ready"].includes(workState ?? "") ||
      stage === "accepted"
    )
      completed.add("accepted");
    if (kitchen?.state === "complete" || workState === "ready")
      completed.add("preparing");
    // Completed separation routes do not by themselves confirm the conference/release.
    if (stage === "ready" || stage === "pickup_ready") completed.add("ready");
    if (stage === "delivered") completed.add("delivered");
    if (stage === "picked_up") completed.add("picked_up");
    if (cancelled) label ??= "Pedido cancelado";
    else if (stage === "changed" || attention)
      label ??= "Pedido precisa de revisão";
    else if (stage === "delivered" || stage === "picked_up") {
      label ??=
        stage === "delivered" ? "Entrega concluída" : "Retirado no balcão";
      key ??= stage;
    } else if (stage === "en_route") {
      label ??= "Entrega em andamento";
      next ??= "Confirmação da entrega";
      key ??= "en_route";
    } else if (stage === "ready" || stage === "pickup_ready") {
      label ??=
        fulfillment === "pickup"
          ? "Pronto para retirada"
          : "Pronto para entrega";
      next ??=
        fulfillment === "pickup"
          ? "Confirmação da retirada"
          : "Saída para entrega";
      key ??= "ready";
    } else if (workState === "ready") {
      label ??= "Preparo concluído";
      next ??= "Conferência e liberação";
      key ??= "separating";
    } else if (
      workState === "preparing" ||
      stage === "preparing" ||
      stage === "separating"
    ) {
      label ??=
        kitchen?.state === "in_progress" && separation?.state === "in_progress"
          ? "Preparo e separação em andamento"
          : stage === "separating" || (!kitchen && sectors.length > 0)
            ? "Separação em andamento"
            : "Preparo em andamento";
      next ??= "Conferência e liberação";
      key ??=
        stage === "separating" || (!kitchen && sectors.length > 0)
          ? "separating"
          : "preparing";
    } else if (workState === "accepted" || stage === "accepted") {
      label ??= kitchen ? "Aguardando preparo" : "Separação e conferência";
      next ??=
        kitchen && separation
          ? "Preparo e separação"
          : !kitchen && sectors.length > 0
            ? "Separação e conferência"
            : "Preparo";
      key ??= kitchen ? "preparing" : "separating";
    } else {
      label ??= "Pedido recebido";
      next ??= "Aceite do pedido";
      key ??= "received";
    }
  } else rows = templates[context];
  const interrupted = cancelled || attention || stage === "changed";
  const steps: OrderStep[] = rows.map(([stepKey, stepLabel, icon]) => ({
    key: stepKey,
    label: stepLabel,
    icon,
    completed: completed.has(stepKey),
    current: !interrupted && stepKey === key,
    startedAt: null,
    completedAt: null,
  }));
  const allDone = steps.length > 0 && steps.every((step) => step.completed);
  const current: OrderStepHeader = {
    label: cancelled
      ? (label ?? "Pedido cancelado")
      : (label ?? "Situação do pedido"),
    caption: "",
    status: cancelled
      ? "cancelled"
      : interrupted
        ? "attention"
        : allDone
          ? "completed"
          : "current",
  };
  return {
    steps,
    current,
    nextLabel: interrupted
      ? "Revisar situação do pedido"
      : (next ?? "Consulte os detalhes"),
  };
}

export function OrderQueueProgress(props: OrderQueueProgressProps) {
  const progress = queueProgress(props);
  if (
    props.compact &&
    props.showSteps !== false &&
    props.presentation !== "history"
  )
    return (
      <div className="my-2 space-y-1">
        <OrderStepStrip
          steps={progress.steps}
          interrupted={
            progress.current.status === "attention" ||
            progress.current.status === "cancelled"
          }
        />
        {(progress.current.status === "attention" ||
          progress.current.status === "cancelled") && (
          <p role="alert" className="font-semibold">
            {progress.current.label}
          </p>
        )}
      </div>
    );
  return (
    <OrderStepTimeline
      {...progress}
      title="Etapas do pedido"
      presentation={props.presentation ?? "compact"}
      compactSummary="icons"
      showSteps={props.showSteps}
    />
  );
}
