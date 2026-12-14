import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OperationalOrderTime } from "../catalog/_components/OrderSummaryCard";
import { encomendaProductionReference } from "./api";
import { EncomendaPhotos } from "./EncomendaDetails";
export function EncomendaProductionReference({
  credential,
  unit,
  pedidoId,
  dueAt,
}: {
  credential: string;
  unit: string;
  pedidoId: Id<"pedidos">;
  dueAt: number;
}) {
  return (
    <InlineOrderSection
      title="Encomenda"
      summary={<OperationalOrderTime timestamp={dueAt} />}
    >
      <Reference credential={credential} unit={unit} pedidoId={pedidoId} />
    </InlineOrderSection>
  );
}
function Reference({
  credential,
  unit,
  pedidoId,
}: {
  credential: string;
  unit: string;
  pedidoId: Id<"pedidos">;
}) {
  const data = useQuery(encomendaProductionReference, {
    credential,
    unit,
    pedidoId,
  });
  if (!data) return null;
  return (
    <div className="space-y-2">
      {[
        ["Sabores", data.details.flavors],
        ["Peso / unidades", data.details.measure],
        ["Decoração", data.details.decoration],
        ["Observações", data.details.note],
      ]
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <p className="break-words whitespace-pre-wrap" key={label}>
            <strong>{label}: </strong>
            {value}
          </p>
        ))}
      <EncomendaPhotos scope={{ credential, unit }} pedidoId={pedidoId} />
    </div>
  );
}
