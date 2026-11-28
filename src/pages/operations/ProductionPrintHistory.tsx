import { useQuery } from "convex/react";
import { HistoryGroup, HistoryRecord } from "./OperationalHistory";
import { Printer } from "lucide-react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as OrderPrintApi from "@/convex/operations/orderPrints";
import type { OrderPrintHistoryEvent } from "@/convex/operations/orderPrintContracts";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { AttendancePrintHistory } from "./AttendancePrintHistory";
import { DineInHistory } from "./DineInInbox";

type Prints = ApiFromModules<{ prints: typeof OrderPrintApi }>["prints"];
const historyRef = makeFunctionReference<
  "query",
  Prints["history"]["_args"],
  Prints["history"]["_returnType"]
>("operations/orderPrints:history");
type PrintEvent = Omit<OrderPrintHistoryEvent, "action"> & { action: string };
const printDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Porto_Velho",
  dateStyle: "short",
  timeStyle: "short",
});

/** Only mount inside the authorized order's opened history; never writes or prints. */
export function ProductionPrintHistory({
  credential,
  unit,
  order,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
}) {
  const data = useQuery(historyRef, {
    credential,
    unit,
    order,
  });
  if (data === undefined)
    return (
      <p role="status" className={catalogReadingTextClassName}>
        Carregando impressões...
      </p>
    );
  return (
    <>
      <ProductionPrintEvents events={data} />
      <DineInHistory credential={credential} unit={unit} order={order} />
      <AttendancePrintHistory
        credential={credential}
        unit={unit}
        order={order}
      />
    </>
  );
}

/** Reuses already loaded conference events without a second detail reader. */
export function ProductionPrintEvents({
  events,
}: {
  events?: readonly PrintEvent[];
}) {
  const printed = (events ?? [])
    .filter((event) => event.action === "print")
    .sort((a, b) => b.fact.at - a.fact.at);
  if (!printed.length) return null;
  return (
    <HistoryGroup
      as="ol"
      aria-label="Impressões do pedido"
      className="min-w-0 space-y-3"
    >
      {printed.map((event) => (
        <HistoryRecord
          key={event._id}
          as="li"
          eventKey={`print:${event._id}`}
          at={event.fact.at}
          className={`min-w-0 border-l-2 border-[#f04a2a] pl-3 dark:border-[#ff9f77] ${catalogReadingTextClassName}`}
        >
          <p className="flex min-w-0 items-center gap-2 font-bold">
            <Printer className="size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">
              {event.preliminary === "awaiting_acceptance"
                ? "Pedido emitido · Aguardando aceite"
                : event.preliminary === "awaiting_forwarding"
                  ? "Pedido emitido · Aguardando envio"
                  : "Ficha de produção emitida"}
            </span>
          </p>
          <p className="min-w-0 break-words">
            {event.fact.actor.name} ·{" "}
            <time dateTime={new Date(event.fact.at).toISOString()}>
              {printDate.format(event.fact.at)}
            </time>
          </p>
        </HistoryRecord>
      ))}
    </HistoryGroup>
  );
}
