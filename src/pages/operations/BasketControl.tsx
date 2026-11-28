import { useState } from "react";
import { HistoryRecord } from "./OperationalHistory";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import type {
  BasketAction,
  BasketOrder,
} from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";

import {
  catalogReadingTextClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";

export type BasketScope = { credential: string; unit: string };
const basketActionLabels: Record<BasketAction, string> = {
  issue: "Uso da cestinha assinalado",
  return: "Devolução registrada",
  receive: "Cestinha recebida pelo Embalo",
  report_issue: "Problema registrado",
  resolve_issue: "Problema resolvido",
};
const reading = catalogReadingTextClassName;
/** DEC371: retained import compatibility; no basket action remains in the active UI. */
export function BasketControl(_props: {
  scope: BasketScope;
  order: BasketOrder;
  showHistory?: boolean;
}) {
  void _props;
  return null;
}
export function BasketHistory({
  scope,
  order,
}: {
  scope: BasketScope;
  order: BasketOrder;
}) {
  const data = useQuery(api.operations.baskets.status, { ...scope, order });
  const basket = data?.basket;
  if (!basket) return null;
  return (
    <>
      <p className="font-semibold">Registros anteriores de cestinhas</p>
      <BasketEvents scope={scope} order={order} />
    </>
  );
}
export function BasketEvents({
  scope,
  order,
  cursor = null,
}: {
  scope: BasketScope;
  order: BasketOrder;
  cursor?: string | null;
}) {
  const data = useQuery(api.operations.baskets.events, {
    ...scope,
    order,
    paginationOpts: { numItems: 10, cursor },
  });
  const [more, setMore] = useState(false);
  if (!data) return null;
  return (
    <div className="space-y-2">
      {data.page.map((event) => (
        <HistoryRecord
          key={event.id}
          as="p"
          eventKey={`basket:${event.id}`}
          at={event.at}
          summary={basketActionLabels[event.action]}
          actor={event.actor}
          className={`border-l-2 border-[#cbd3ba] pl-3 ${reading}`}
        >
          <span className="block font-semibold">
            {basketActionLabels[event.action]}
          </span>
          <span className={`block ${catalogProductDescriptionToneClassName}`}>
            {event.actor} ·{" "}
            <time dateTime={new Date(event.at).toISOString()}>
              {new Intl.DateTimeFormat("pt-BR", {
                dateStyle: "short",
                timeStyle: "short",
              }).format(event.at)}
            </time>
          </span>
          {event.note && <span className="block">{event.note}</span>}
        </HistoryRecord>
      ))}
      {!data.isDone &&
        (more ? (
          <BasketEvents
            key={data.continueCursor}
            scope={scope}
            order={order}
            cursor={data.continueCursor}
          />
        ) : (
          <Button
            variant="outline"
            type="button"
            size="lg"
            className={`min-h-11 font-bold ${reading}`}
            onClick={() => setMore(true)}
          >
            Carregar mais histórico
          </Button>
        ))}
    </div>
  );
}
