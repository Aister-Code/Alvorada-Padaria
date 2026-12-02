import { useRef, useState } from "react";
import { makeFunctionReference, type FunctionReference } from "convex/server";
import { ConvexError } from "convex/values";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { CatalogChoiceMarker } from "../catalog/_components/CatalogChoicePrimitives";
import { useClientRequests } from "@/pages/clientes/clientRequests";

const confirm = makeFunctionReference<"mutation", FunctionReference<"mutation">["_args"]>(
  "operations/fulfillment:confirmStockPackaging",
);
type Packaging = {
  rows: readonly { productId: string; name: string; quantity: number }[];
  fingerprint: string;
  confirmed: boolean;
};

export function packagingPending(packaging?: Packaging) {
  return Boolean(packaging?.rows.length && !packaging.confirmed);
}

type ChecklistProps = {
  packaging?: Packaging;
  scope: { credential: string; unit: string; order: BasketOrder };
  canConfirm: boolean;
};

export function StockPackagingChecklist({ packaging, ...rest }: ChecklistProps) {
  if (!packaging?.rows.length) return null;
  return <PackagingControls key={packaging.fingerprint} {...rest} packaging={packaging} />;
}

function PackagingControls({ packaging, scope, canConfirm }: Omit<ChecklistProps, "packaging"> & { packaging: Packaging }) {
  const http = useClientRequests();
  const flight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(current: Packaging) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(confirm, { ...scope, fingerprint: current.fingerprint });
    } catch (failure) {
      setError(failure instanceof ConvexError && failure.data === "conference_item_not_ready"
        ? "Aguarde os itens ficarem prontos para conferir."
        : "Não foi possível registrar a conferência. Confira as quantidades e tente novamente.");
    } finally {
      setBusy(false);
      flight.current = false;
    }
  }
  return <section aria-label="Sachês e embalagens" className="my-2 space-y-2 rounded-lg border bg-background p-3">
    <h4 className="font-semibold">Sachês e embalagens</h4>
    <ul className="space-y-1">{packaging.rows.map(row =>
      <li key={row.productId} className="flex justify-between gap-2">
        <span>{row.name}</span><strong className="shrink-0 tabular-nums">{row.quantity} un.</strong>
      </li>)}</ul>
    {packaging.confirmed ? <p role="status" className="text-sm font-semibold text-green-800 dark:text-green-300">Conferidos</p> :
      <Button type="button" variant="outline" className="min-h-11 w-full justify-start whitespace-normal"
        data-pending-stock-packaging disabled={!canConfirm || busy} onClick={() => void save(packaging)}>
        <CatalogChoiceMarker active={false} disabled={!canConfirm || busy} />
        {busy ? "Registrando…" : "Confirmar sachês e embalagens"}
      </Button>}
    {error && !packaging.confirmed && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}
