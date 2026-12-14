import { ClipboardList, Map } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { OperationalStageConversations } from "@/pages/catalog/_components/OperationalStageConversations";
import type { StageConversationSelection } from "@/pages/catalog/_components/useStageConversations";
import { useManualOrderContacts } from "@/pages/catalog/_components/useManualOrderContacts";
import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import {
  deliveryStages,
  type OrderDestination,
  type PresencialSection,
} from "../_lib/orderNavigation";
import {
  managerDeliveryQueue,
  managerMessageCount,
} from "../_lib/managerMessageCounts";
import { ManagerModuleTabs, type ManagerModule } from "./ManagerModuleTabs";
import { OperationalQueueBadge } from "./OperationalQueueBadge";
import { OperationalQueueCounter } from "./OperationalQueueCounter";
import { OperationalRequestRows } from "./OperationalRequestNavigation";
import type { OperationalStage } from "./operationalStageTone";

type Result = FunctionReturnType<typeof api.dashboard.summary.orders>;
type Counter = {
  label: string;
  count: number | undefined;
  destination: OrderDestination;
  stageTone?: OperationalStage;
};
type PanelProps = {
  expanded: boolean;
  onToggle: () => void;
  view: "grid" | "list";
};

/** Independent queue and conversation actions; neither changes an order. */
export function ManagerQueueRow({
  module,
  label,
  count,
  limited,
  onOpen,
  scope,
  selection,
  messageCount,
  stageTone,
}: {
  module: string;
  label: string;
  count: number | undefined;
  limited?: boolean;
  onOpen?: () => void;
  scope?: { credential: string; unit: string };
  selection: StageConversationSelection;
  messageCount?: number;
  stageTone?: OperationalStage;
}) {
  return (
    <div
      className={`flex min-h-[62px] min-w-0 items-center border-b border-border/60 py-1 ${catalogReadingTextClassName}`}
    >
      <Button
        type="button"
        variant="ghost"
        disabled={count === undefined || !onOpen}
        aria-label={`${module} · ${label}`}
        aria-description={
          count === undefined
            ? "Contagem indisponível"
            : `${count}${limited ? " ou mais" : ""} pedidos`
        }
        className={`h-auto min-h-11 min-w-0 flex-1 justify-between gap-1 whitespace-normal px-2 py-1 text-left font-semibold ${catalogReadingTextClassName}`}
        onClick={onOpen}
      >
        {stageTone ? (
          <OperationalQueueBadge label={label} stage={stageTone} />
        ) : (
          <span className="min-w-0 break-words">{label}</span>
        )}
        <OperationalQueueCounter
          icon={ClipboardList}
          count={count}
          limited={limited}
        />
      </Button>
      {scope && (
        <div className="shrink-0 border-l border-border/60 pl-1">
          <OperationalStageConversations
            {...scope}
            label={`${module} · ${label}`}
            selection={selection}
            counter={{ count: messageCount }}
          />
        </div>
      )}
    </div>
  );
}

export default function ManagerSummary({
  result,
  onOpenOrders,
  onOpenTables,
  conversationScope,
  encomendas,
  overview,
}: {
  result?: Result;
  onOpenOrders?: (destination: OrderDestination) => void;
  onOpenTables?: () => void;
  conversationScope?: { credential: string; unit: string };
  pending?: (props: PanelProps) => ReactNode;
  encomendas?: (props: PanelProps & { presentation: "rows" }) => ReactNode;
  overview?: ReactNode;
}) {
  const [active, setActive] = useState<ManagerModule>("delivery");
  const contacts = useManualOrderContacts(conversationScope ?? null);
  const counts = result?.catalog;
  const deliveryCounts = {
    received: counts?.recebido,
    preparing: counts ? counts.emPreparo + counts.aceito : undefined,
    ready: counts?.pronto,
    delivery: counts?.entrega,
    settlement: counts ? counts.voltaLoja + counts.acerto : undefined,
    completed: counts?.concluido,
  };
  const catalog: Counter[] = deliveryStages.map(([stage, label, stageTone]) => ({
    label,
    stageTone,
    count: deliveryCounts[stage],
    destination: { origin: "catalog", stage },
  }));
  const presencialCounters = (section: PresencialSection): Counter[] => {
    const counts = section === "mesa" ? result?.mesas : result?.balcao;
    return [
      {
        label: "Abertos",
        count: counts?.aberto,
        destination: { origin: "presencial", stage: "open", section },
      },
      {
        label: "Em preparo",
        count: counts?.emPreparo,
        destination: { origin: "presencial", stage: "preparing", section },
      },
      {
        label: "Prontos",
        count: counts?.pronto,
        destination: { origin: "presencial", stage: "ready", section },
      },
      {
        label: section === "mesa" ? "Servidos" : "Entregues",
        count: counts?.entregue,
        destination: {
          origin: "presencial",
          stage: section === "mesa" ? "served" : "delivered",
          section,
        },
      },
      {
        label: "Concluídos",
        count: counts?.concluido,
        destination: { origin: "presencial", stage: "completed", section },
      },
    ];
  };
  const group =
    active === "delivery"
      ? {
          label: "Delivery",
          counters: catalog,
          available: result?.catalog.available,
          limited: result?.catalog.limited,
        }
      : active === "mesas" || active === "balcao"
        ? {
            label: active === "mesas" ? "Mesas" : "Balcão",
            counters: presencialCounters(
              active === "mesas" ? "mesa" : "balcao",
            ),
            available: true,
            limited:
              active === "mesas"
                ? result?.mesas.limited
                : result?.balcao.limited,
          }
        : null;
  return (
    <section aria-label="Resumo de pedidos" className="min-w-0 space-y-2">
      <ManagerModuleTabs active={active} onSelect={setActive} />
      {group && (
        <section aria-label={group.label}>
          {group.available === false ? (
            <p
              className={`px-2 py-4 ${catalogProductDescriptionToneClassName}`}
            >
              Pedidos online disponíveis na Matriz.
            </p>
          ) : (
            <>
              {active === "mesas" && onOpenTables && (
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Mesas · Mapa de mesas"
                  className={`min-h-[62px] w-full justify-between border-b border-border/60 px-2 font-semibold ${catalogReadingTextClassName}`}
                  onClick={onOpenTables}
                >
                  Mapa de mesas{" "}
                  <Map aria-hidden="true" className="mr-2 size-5" />
                </Button>
              )}
              {group.counters.map((counter) => {
                const destination = counter.destination;
                const selection: StageConversationSelection =
                  destination.origin === "catalog"
                    ? destination.stage === "ready" ||
                      destination.stage === "delivery" ||
                      destination.stage === "returning" ||
                      destination.stage === "settlement" ||
                      destination.stage === "completed"
                      ? { kind: "journey", view: destination.stage }
                      : { kind: "catalog", view: destination.stage }
                    : {
                        kind: "presencial",
                        view: destination.stage,
                        section: destination.section,
                      };
                return (
                  <ManagerQueueRow
                    key={counter.label}
                    module={group.label}
                    label={counter.label}
                    count={counter.count}
                    stageTone={counter.stageTone}
                    limited={group.limited}
                    onOpen={
                      onOpenOrders ? () => onOpenOrders(destination) : undefined
                    }
                    scope={conversationScope}
                    selection={selection}
                    messageCount={managerMessageCount(contacts, (order) =>
                      destination.origin === "catalog"
                        ? managerDeliveryQueue(order) === destination.stage
                        : order.presencialQueue === destination.stage &&
                          order.presencialSection === destination.section,
                    )}
                  />
                );
              })}
              <OperationalRequestRows sector={group.label} />
              {group.limited && (
                <p
                  className={`px-2 py-3 ${catalogProductDescriptionToneClassName}`}
                >
                  Contagem mínima. Consulte os pedidos em{" "}
                  {active === "delivery"
                    ? "Delivery"
                    : `Presencial · ${group.label}`}
                  .
                </p>
              )}
            </>
          )}
        </section>
      )}
      {active === "encomendas" && (
        <>
          {encomendas?.({
            expanded: true,
            onToggle: () => undefined,
            view: "list",
            presentation: "rows",
          })}
          <OperationalRequestRows sector="Encomendas" />
        </>
      )}
      {active === "mensagens" && overview}
      {group && result === undefined && (
        <p role="status" className={catalogProductDescriptionToneClassName}>
          Carregando…
        </p>
      )}
    </section>
  );
}
