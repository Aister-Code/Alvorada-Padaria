import { useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ArrowLeft, MapPin, Navigation, Store } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import { defaultClientCity, defaultClientUf } from "@/convex/clients/contracts";
import { OperationalOrderAddress } from "../catalog/_components/OperationalOrderFacts";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";

function deliveryRouteHref(
  address: OrderCardSummary["deliveryAddress"],
  point?: { latitude: number; longitude: number } | null,
) {
  if (!point && (!address?.logradouro.trim() || !address.bairro.trim()))
    return null;
  const destination = point
    ? `${point.latitude},${point.longitude}`
    : [
        address?.logradouro,
        address?.numero,
        address?.bairro,
        address?.cidade || defaultClientCity,
        address?.uf || defaultClientUf,
      ]
        .filter(Boolean)
        .join(", ");
  const parameters = new URLSearchParams({
    api: "1",
    destination,
    travelmode: "two-wheeler",
    dir_action: "navigate",
  });
  return `https://www.google.com/maps/dir/?${parameters}`;
}
export function DeliveryRouteControl({
  address,
  point,
  label = "Abrir rota",
  compact = false,
  inline = false,
}: {
  address: OrderCardSummary["deliveryAddress"];
  point?: { latitude: number; longitude: number } | null;
  label?: string;
  compact?: boolean;
  inline?: boolean;
}) {
  const href = deliveryRouteHref(address, point);
  return (
    <div className={inline ? "min-w-0 max-w-full" : "space-y-1"}>
      {href ? (
        <Button
          variant="outline"
          className={inline
            ? "min-h-11 max-w-full gap-1.5 whitespace-normal px-2 text-[length:var(--catalog-text-sm)] [&_svg]:size-4"
            : "min-h-11 w-full gap-2 whitespace-normal"}
          asChild
        >
          <a href={href} target="_blank" rel="noopener noreferrer">
            <Navigation aria-hidden="true" className="size-5" />
            {label}
          </a>
        </Button>
      ) : (
        <p role="status" className={inline ? "text-[length:var(--catalog-text-sm)] text-muted-foreground" : undefined}>
          Complete o endereço para abrir a rota.
        </p>
      )}
      {href && !compact && !inline && (
        <p className="text-[length:var(--catalog-text-sm)] text-muted-foreground">
          Confira o destino e inicie a navegação antes de pilotar.
        </p>
      )}
    </div>
  );
}

type Outing = FunctionReturnType<
  typeof api.operations.dispatch.courierRoute
>["outings"][number];

export function CourierRoutePreview({
  credential,
  unit,
  renderOrder,
}: {
  credential: string;
  unit: string;
  renderOrder: (
    order: BasketOrder,
    returnOnly: boolean,
    onNext?: () => void,
  ) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState<BasketOrder | null>(null);
  const [selectedOuting, setSelectedOuting] = useState<Outing | null>(null);
  const route = useQuery(api.operations.dispatch.courierRoute, {
    credential,
    unit,
  });
  const outings = route?.outings ?? [];
  const outing =
    outings.find((row) => row.id === selectedOuting?.id) ?? selectedOuting;
  const returnTarget = outing?.orders.find((item) => item.eligible);
  function close() {
    setOpen(false);
    setOrder(null);
    setSelectedOuting(null);
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        className={`h-auto min-h-11 w-full justify-between gap-2 whitespace-normal ${catalogReadingTextClassName}`}
      >
        <span className="inline-flex items-center gap-2 font-bold">
          <MapPin aria-hidden="true" className="size-5 shrink-0" />
          Rota de hoje
        </span>
        {route && (
          <span>
            {route.stops.length}
            {route.limited ? "+" : ""}{" "}
            {route.stops.length === 1 ? "parada" : "paradas"}
          </span>
        )}
      </Button>
      <OperationalDialog
        open={open}
        onClose={close}
        title={
          order ? "Pedido da rota" : outing ? "Retorno à loja" : "Rota de hoje"
        }
      >
        <div className={`space-y-3 ${catalogReadingTextClassName}`}>
          {order || outing ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              onClick={() => (order ? setOrder(null) : setSelectedOuting(null))}
            >
              <ArrowLeft aria-hidden="true" />
              {order && outing ? "Voltar ao retorno" : "Voltar para a rota"}
            </Button>
          ) : null}
          {order ? (
            renderOrder(
              order,
              false,
              !outing && route?.stops.length ? () => setOrder(null) : undefined,
            )
          ) : outing ? (
            <>
              <ul className="divide-y divide-border rounded-xl border border-border bg-card px-3">
                {outing.orders.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-bold">
                        {item.customer.trim() || "Consumidor final"}
                      </p>
                      <p className="text-muted-foreground">
                        {item.protocol} ·{" "}
                        {item.delivered
                          ? "Entregue"
                          : "Entrega ou devolução pendente"}
                      </p>
                    </div>
                    {item.eligible && (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11"
                        onClick={() => setOrder(item.order)}
                      >
                        Ver pedido
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              {returnTarget ? (
                renderOrder(returnTarget.order, true)
              ) : (
                <p role="status">
                  Há pedidos desta saída com entrega ou devolução pendente.
                </p>
              )}
            </>
          ) : !route ? (
            <p role="status">Carregando paradas…</p>
          ) : (
            <>
              {route.stops.length ? (
                <ol className="space-y-2">
                  {route.stops.map((stop, index) => (
                    <li
                      key={stop.id}
                      className="flex items-start gap-2 rounded-xl border border-border bg-card p-2.5"
                    >
                      <span
                        aria-hidden="true"
                        className="shrink-0 rounded-full bg-muted px-2 font-bold"
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-muted-foreground">
                          {index === 0
                            ? "Próxima parada"
                            : `Parada ${index + 1}`}{" "}
                          · {stop.protocol}
                        </p>
                        <p className="break-words text-[length:var(--catalog-text-lg,18px)] font-bold leading-tight">
                          {stop.customer.trim() || "Consumidor final"}
                        </p>
                        {stop.address ? (
                          <OperationalOrderAddress address={stop.address} />
                        ) : (
                          <p>Endereço pendente</p>
                        )}
                        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <p className="text-[length:var(--catalog-text-sm)] text-muted-foreground">
                            {stop.state === "en_route" ? "A caminho" : "Aguardando saída"}
                          </p>
                          {stop.state === "assigned" && (
                            <DeliveryRouteControl address={stop.address ?? undefined} point={stop.point} inline />
                          )}
                        </div>
                        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11 whitespace-normal"
                            onClick={() => setOrder(stop.order)}
                          >
                            Ver pedido
                          </Button>
                          {stop.state !== "assigned" && (
                            <DeliveryRouteControl
                              address={stop.address ?? undefined}
                              point={stop.point}
                              compact
                            />
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p role="status">
                  Nenhuma parada pendente para este entregador.
                </p>
              )}
              {route.limited && <p>Há mais paradas na fila de entregas.</p>}
              {outings.map((item, index) => (
                <Button
                  key={item.id}
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full whitespace-normal"
                  onClick={() => setSelectedOuting(item)}
                >
                  <Store aria-hidden="true" />
                  {outings.length === 1
                    ? "Retorno à loja"
                    : `Retorno à loja · Saída ${index + 1}`}
                </Button>
              ))}
              {route.returnsLimited && (
                <p>Há mais pedidos nas filas de entrega e acerto.</p>
              )}
            </>
          )}
        </div>
      </OperationalDialog>
    </>
  );
}
