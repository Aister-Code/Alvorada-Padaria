import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { conferenceStateNames } from "@/convex/operations/fulfillmentContracts";
import { ConferenceTimeline } from "./OperationalTimelines";
import { OrderConferencePrimary } from "./OrderConferenceBoard";
import type { TimelinePresentation } from "../catalog/_components/OrderStepTimeline";
export function OrderConferenceSummary({
  credential,
  unit,
  order,
  showProgress = true,
  presentation,
  showSteps,
  editableReady = false,
  showConfirmation = true,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  showProgress?: boolean;
  presentation?: TimelinePresentation;
  showSteps?: boolean;
  editableReady?: boolean;
  showConfirmation?: boolean;
}) {
  const data = useQuery(api.operations.fulfillment.detail, {
    credential,
    unit,
    order,
  });
  if (!data) return null;
  if (editableReady && showConfirmation)
    return (
      <OrderConferencePrimary
        credential={credential}
        unit={unit}
        order={order}
        includeService
      />
    );
  return (
    <section className="space-y-2 rounded-xl border border-border p-3">
      <h3 className="font-bold">Separação e conferência</h3>
      {showProgress && (
        <ConferenceTimeline
          data={data}
          physical={order.kind === "presencial"}
          presentation={presentation}
          showSteps={showSteps}
        />
      )}
      <p>
        {data.changed
          ? "Conteúdo alterado · refazer conferência"
          : data.confirmed && ["pending", "claimed"].includes(data.state)
            ? "Pedido conferido"
            : conferenceStateNames[data.state]}
        {data.owner ? ` · ${data.owner.actor.name}` : ""}
      </p>
      {data.impediment && <p>Impedimento: {data.impediment}</p>}
      {data.canServe &&
        data.state === "released" &&
        !data.changed &&
        !data.cancelled &&
        data.destination !== "delivery" && (
          <OrderConferencePrimary
            credential={credential}
            unit={unit}
            order={order}
            includeService
            showFact={false}
          />
        )}
    </section>
  );
}
