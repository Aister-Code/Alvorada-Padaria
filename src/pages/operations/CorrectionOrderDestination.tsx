/* eslint-disable react-refresh/only-export-components -- Shared completion context and its native destination stay in one boundary. */
import { useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { createContext, useContext, useEffect, useRef } from "react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type {
  OrderSearchEntry,
  OrderSearchScope,
} from "@/convex/operations/orderSearchContracts";
import { OrderSearchDestination } from "./OrderSearchDestination";
import { Button } from "@/components/ui/button";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";

export const CorrectionCompletionContext = createContext<
  ((order: BasketOrder) => void) | null
>(null);
export function useCorrectionCompletion(unit: string) {
  const local = useContext(CorrectionCompletionContext);
  const navigation = useContext(OperationalNavigationContext);
  return (order: BasketOrder) => {
    if (navigation?.openCorrectedOrder)
      navigation.openCorrectedOrder(unit, order);
    else local?.(order);
  };
}
const resolve = makeFunctionReference<
  "query",
  { credential: string; unit: string; order: BasketOrder },
  {
    scope: Pick<OrderSearchScope, "context" | "mode">;
    entry: OrderSearchEntry;
  } | null
>("operations/fulfillment:correctionDestination");
export function CorrectionOrderDestination({
  credential,
  unit,
  order,
  onBack,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  onBack: () => void;
}) {
  const current = useQuery(resolve, { credential, unit, order });
  const returned = useRef(false);
  useEffect(() => {
    if (current === null && !returned.current) {
      returned.current = true;
      onBack();
    }
  }, [current, onBack]);
  if (current === undefined) return <p role="status">Abrindo pedido...</p>;
  if (!current)
    return (
      <div className="space-y-3 p-3">
        <p role="status">
          Correção registrada. O pedido permanece na etapa atual.
        </p>
        <Button onClick={onBack}>Voltar à tela anterior</Button>
      </div>
    );
  return (
    <OrderSearchDestination
      scope={{ credential, unit, ...current.scope }}
      entry={current.entry}
      onBack={onBack}
    />
  );
}
