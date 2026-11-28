import { CalendarClock } from "lucide-react";
import { useQuery } from "convex/react";
import { Button } from "@/components/ui/button";
import { ManagerSectorCard } from "../dashboard/_components/ManagerSectorCard";
import { encomendaSummary } from "./api";
import {
  encomendaStageNames,
  type EncomendaStage,
} from "@/convex/encomendas/contracts";
import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import { useManualOrderContacts } from "../catalog/_components/useManualOrderContacts";
import { ManagerQueueRow } from "../dashboard/_components/ManagerSummary";
import { managerMessageCount } from "../dashboard/_lib/managerMessageCounts";
export function EncomendaSummary({
  credential,
  unit,
  view,
  expanded,
  onToggle,
  onOpen,
  presentation = "card",
}: {
  credential: string;
  unit: string;
  view: "grid" | "list";
  expanded: boolean;
  onToggle: () => void;
  onOpen: (stage?: EncomendaStage) => void;
  presentation?: "card" | "rows";
}) {
  const data = useQuery(encomendaSummary, { credential, unit });
  const contacts = useManualOrderContacts({ credential, unit });
  const conversationPending = data?.orders.some((row) =>
    contacts?.orders.some(
      (contact) => contact.orderKey === `presencial:${row.id}`,
    ),
  );
  if (presentation === "rows")
    return (
      <section aria-label="Encomendas">
        {(
          ["confirm", "scheduled", "preparing", "ready", "completed"] as const
        ).map((stage) => (
          <ManagerQueueRow
            key={stage}
            module="Encomendas"
            label={encomendaStageNames[stage]}
            count={data?.counts[stage]}
            limited={data?.limited}
            onOpen={() => onOpen(stage)}
            scope={{ credential, unit }}
            selection={{ kind: "encomendas", period: "all", stage }}
            messageCount={
              data
                ? managerMessageCount(contacts, (contact) =>
                    data.orders.some(
                      (row) =>
                        row.stage === stage &&
                        contact.orderKey === `presencial:${row.id}`,
                    ),
                  )
                : undefined
            }
          />
        ))}
        {data?.limited && (
          <p className={`px-2 py-3 ${catalogProductDescriptionToneClassName}`}>
            Contagem mínima. Consulte as filas.
          </p>
        )}
      </section>
    );
  return (
    <ManagerSectorCard
      title="Encomendas"
      icon={CalendarClock}
      tone="preorders"
      view={view}
      expanded={expanded}
      onToggle={onToggle}
      conversation={
        contacts ? (
          <OperationalStageConversations
            credential={credential}
            unit={unit}
            label="Encomendas"
            selection={{ kind: "encomendas", period: "all" }}
            pending={conversationPending}
          />
        ) : undefined
      }
      conversationPending={conversationPending}
      count={data ? data.today + data.tomorrow + data.upcoming : undefined}
      limited={data?.limited}
    >
      {(
        ["confirm", "scheduled", "preparing", "ready", "completed"] as const
      ).map((stage) => (
        <div
          key={stage}
          className="flex min-h-[62px] min-w-0 items-center gap-1 px-1"
        >
          <Button
            type="button"
            variant="ghost"
            className={`h-auto min-h-11 min-w-0 flex-1 justify-between whitespace-normal py-2 text-left ${catalogReadingTextClassName}`}
            onClick={() => onOpen(stage)}
          >
            <span>{encomendaStageNames[stage]}</span>
            <span className="ml-auto px-2 font-extrabold tabular-nums">
              {data ? `${data.counts[stage]}${data.limited ? "+" : ""}` : "—"}
            </span>
          </Button>
          <OperationalStageConversations
            credential={credential}
            unit={unit}
            label={`Encomendas · ${encomendaStageNames[stage]}`}
            selection={{ kind: "encomendas", period: "all", stage }}
            pending={data?.orders.some(
              (row) =>
                row.stage === stage &&
                contacts?.orders.some(
                  (contact) => contact.orderKey === `presencial:${row.id}`,
                ),
            )}
          />
        </div>
      ))}
      {data?.limited && (
        <p className={`px-3 py-2 ${catalogProductDescriptionToneClassName}`}>
          Contagem mínima. Consulte as filas.
        </p>
      )}
    </ManagerSectorCard>
  );
}
