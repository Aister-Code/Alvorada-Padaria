import { useEffect, useState } from "react";
import { usePaginatedQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as ClientApi from "@/convex/clients/manage";
import type { Id } from "@/convex/_generated/dataModel";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { operationalUnitLabel } from "@/pages/dashboard/_lib/unitLabel";

type Orders = ApiFromModules<{ clients: typeof ClientApi }>["clients"]["orders"];
const clientOrders = makeFunctionReference<"query", Orders["_args"], Orders["_returnType"]>("clients/manage:orders");
const pageSize = 20;
const purchasedAt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" });

export default function ClientOrderHistory({ credential, unit, clientId, name, onClose }: {
  credential: string; unit: string; clientId: Id<"clientRegistrations">; name: string; onClose: () => void;
}) {
  const scope = { credential, unit, clientId };
  const native = usePaginatedQuery(clientOrders, { ...scope, source: "native" }, { initialNumItems: pageSize });
  const catalog = usePaginatedQuery(clientOrders, unit === "matriz" ? { ...scope, source: "catalog" } : "skip",
    { initialNumItems: pageSize });
  const [limit, setLimit] = useState(pageSize);
  const streams = unit === "matriz" ? [native, catalog] : [native];
  const waiting = streams.some(stream => stream.isLoading);
  const unfinished = streams.filter(stream => stream.status !== "Exhausted");
  const watermark = (stream: typeof native) => stream.results.at(-1)?.at ?? Infinity;
  // An unfinished stream may still have rows tied at its oldest loaded timestamp.
  const floor = Math.max(-Infinity, ...unfinished.map(watermark));
  const rows = streams.flatMap(stream => stream.results).filter(row => row.at > floor)
    .sort((a, b) => b.at - a.at || a.key.localeCompare(b.key));
  useEffect(() => {
    if (waiting || rows.length >= limit) return;
    for (const stream of unit === "matriz" ? [native, catalog] : [native]) {
      if (stream.status === "CanLoadMore" && watermark(stream) === floor) stream.loadMore(pageSize);
    }
  }, [catalog, floor, limit, native, rows.length, unit, waiting]);

  return <OperationalDialog open title="Pedidos do cliente" subtitle={name + " · " + operationalUnitLabel(unit)}
    onClose={onClose}>
    <div className="space-y-3">
      {rows.length > 0 && <ol className="space-y-2" aria-label="Pedidos do cliente">
        {rows.slice(0, limit).map(order => <li key={order.key} className="rounded-xl border border-border bg-card px-3 py-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <strong>{order.number ? "Pedido " + order.number : "Pedido do cardápio"}</strong>
            <strong className="tabular-nums">{formatPaymentCents(order.totalCents)}</strong>
          </div>
          <p className="text-sm text-muted-foreground">{order.channel} · {purchasedAt.format(order.at)}</p>
          <p className="text-sm font-semibold">{order.status}</p>
        </li>)}
      </ol>}
      {!unfinished.length && !rows.length && <p>Nenhum pedido vinculado a este cliente nesta unidade.</p>}
      {unfinished.length > 0 && rows.length < limit && <p role="status">Carregando pedidos…</p>}
      {(rows.length > limit || (unfinished.length > 0 && rows.length === limit)) &&
        <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setLimit(current => current + pageSize)}>
          Ver mais pedidos
        </Button>}
    </div>
  </OperationalDialog>;
}
