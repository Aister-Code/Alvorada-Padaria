import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";

export function ConferenceResponsibility({
  scope,
  order,
  version,
  designated,
}: {
  scope: { credential: string; unit: string };
  order?: BasketOrder;
  version?: number;
  designated?: { operatorId: Id<"operators">; name: string } | null;
}) {
  const queryScope = { credential: scope.credential, unit: scope.unit };
  const data = useQuery(api.operations.fulfillment.responsibility, queryScope),
    http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const [selected, setSelected] = useState<Id<"operators"> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const flight = useRef(false),
    intent = useRef<{ key: string; id: string } | null>(null);
  if (!data) return null;
  if (!data.manager)
    return order ? (
      <p className="font-semibold">
        Conferência · {designated?.name ?? "Aguardando designação do gerente"}
      </p>
    ) : null;
  const value =
    selected ?? (order ? designated?.operatorId : data.operatorId) ?? "";
  return (
    <InlineOrderSection
      title={
        order
          ? "Responsável pela conferência"
          : "Conferência · responsável padrão"
      }
      summary={order ? designated?.name : (data.name ?? "Definir")}
    >
      <div className="space-y-3">
        <label className="block font-semibold">
          Conferidor
          <select
            aria-label={order ? "Conferidor deste pedido" : "Conferidor padrão"}
            className={`${catalogContactFieldClassName} mt-2 w-full`}
            value={value}
            disabled={busy}
            onChange={(e) => setSelected(e.target.value as Id<"operators">)}
          >
            <option value="" disabled>
              Selecionar responsável
            </option>
            {data.candidates.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <Button
          disabled={busy || !value}
          onClick={(event) => {
            if (flight.current || !value) return;
            const source = event.currentTarget;
            feedback.clear();
            flight.current = true;
            setBusy(true);
            setError("");
            const key = JSON.stringify([order, version, data.version, value]);
            if (intent.current?.key !== key)
              intent.current = { key, id: clientRequestId() };
            const request = order
              ? http.mutation(api.operations.fulfillment.change, {
                  ...queryScope,
                  order,
                  action: "assign",
                  assigneeId: value as Id<"operators">,
                  expectedVersion: version!,
                  operationId: intent.current.id,
                })
              : http.mutation(api.operations.fulfillment.saveResponsibility, {
                  ...queryScope,
                  operatorId: value as Id<"operators">,
                  expectedVersion: data.version,
                  operationId: intent.current.id,
                });
            void request
              .then(() => {
                feedback.show({
                  kind: "success",
                  message: order
                    ? "Responsável do pedido salvo."
                    : "Responsável padrão salvo.",
                  source,
                });
                intent.current = null;
                setSelected(null);
              })
              .catch(() =>
                setError(
                  "Não foi possível salvar. Confira o responsável e tente novamente.",
                ),
              )
              .finally(() => {
                flight.current = false;
                setBusy(false);
              });
          }}
        >
          {busy ? "Salvando…" : "Salvar responsável"}
        </Button>
        {!order && (
          <p className="text-sm">
            Aplicado aos próximos pedidos. Pedidos em andamento podem ser
            designados individualmente.
          </p>
        )}
        {error && (
          <p role="alert" className="text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
      </div>
      {feedback.node}
    </InlineOrderSection>
  );
}
