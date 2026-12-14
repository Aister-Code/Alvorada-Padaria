import {
  Bike,
  ChefHat,
  House,
  PackageCheck,
  PackageSearch,
  Send,
  ShoppingBag,
} from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { CATALOG_STORE_TIME_ZONE } from "@/convex/catalog/merchandisingUtils";
import {
  OrderStepTimeline,
  type TimelinePresentation,
} from "./OrderStepTimeline";
export type CustomerProgress = NonNullable<
  FunctionReturnType<typeof api.catalog.tracking.customerProgress>
>;
type Stage = CustomerProgress["stage"];
const stages: Record<
  Stage,
  { label: string; caption: string; icon: typeof Send }
> = {
  submitted: {
    label: "Pedido enviado",
    caption: "Seu pedido foi enviado e aguarda o aceite da equipe.",
    icon: Send,
  },
  accepted: {
    label: "Pedido aceito",
    caption: "A equipe aceitou seu pedido.",
    icon: ShoppingBag,
  },
  preparing: {
    label: "Em preparo",
    caption: "Estamos preparando seu pedido.",
    icon: ChefHat,
  },
  separating: {
    label: "Separação e conferência",
    caption: "Estamos conferindo seu pedido.",
    icon: PackageSearch,
  },
  ready: {
    label: "Pronto",
    caption: "Seu pedido está pronto e aguarda a saída para entrega.",
    icon: PackageCheck,
  },
  pickup_ready: {
    label: "Pronto para retirada",
    caption: "Seu pedido está pronto para retirada no balcão.",
    icon: PackageCheck,
  },
  en_route: {
    label: "A caminho",
    caption: "Seu pedido saiu para entrega.",
    icon: Bike,
  },
  delivered: {
    label: "Entregue",
    caption: "A entrega do seu pedido foi confirmada.",
    icon: House,
  },
  picked_up: {
    label: "Retirado",
    caption: "A retirada do seu pedido foi confirmada.",
    icon: ShoppingBag,
  },
  cancelled: {
    label: "Pedido cancelado",
    caption: "Este pedido foi cancelado.",
    icon: ShoppingBag,
  },
};

export function CustomerOrderTimeline({
  progress,
  title = "Acompanhamento",
  receivedLabel,
  presentation,
  nextLabel,
  compactSummary,
  showSteps,
}: {
  progress: CustomerProgress;
  title?: string;
  receivedLabel?: string;
  presentation?: TimelinePresentation;
  nextLabel?: string;
  compactSummary?: "text" | "icons";
  showSteps?: boolean;
}) {
  const cancelled = progress.stage === "cancelled";
  const finished =
    progress.stage === "delivered" || progress.stage === "picked_up";
  return (
    <div className="space-y-3">
      {progress.estimate && (
        <div className="rounded-xl bg-emerald-50 p-3 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100" role="status">
          <p className="font-semibold">Entrega prevista</p>
          <p className="text-xl font-bold tabular-nums">
            {new Date(progress.estimate.earliestAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: CATALOG_STORE_TIME_ZONE })}
            {" a "}
            {new Date(progress.estimate.latestAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: CATALOG_STORE_TIME_ZONE })}
          </p>
        </div>
      )}
    <OrderStepTimeline
      title={title}
      presentation={presentation}
      nextLabel={nextLabel}
      compactSummary={compactSummary}
      showSteps={showSteps}
      interruptedAt={progress.cancelledAt}
      current={{
        ...stages[progress.stage],
        label:
          progress.stage === "submitted" && receivedLabel
            ? receivedLabel
            : stages[progress.stage].label,
        status: cancelled ? "cancelled" : finished ? "completed" : "current",
      }}
      steps={progress.steps.map((step) => ({
        key: step.kind,
        ...stages[step.kind],
        label:
          step.kind === "submitted" && receivedLabel
            ? receivedLabel
            : stages[step.kind].label,
        startedAt: step.startedAt,
        completedAt: step.completedAt,
        completed: step.completedAt !== null,
        current: !cancelled && step.kind === progress.stage,
      }))}
    />
    </div>
  );
}
