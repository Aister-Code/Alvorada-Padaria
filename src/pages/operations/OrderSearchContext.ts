import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { DispatchSelection } from "./DispatchPanel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { OrderSearchEntry } from "@/convex/operations/orderSearchContracts";
export const OrderSearchContext = createContext<{
  search: string;
  change: (
    value: string,
    input: HTMLInputElement | null,
    onClose?: () => void,
  ) => void;
  close: () => void;
  openWorkspace?: (inputId: string, trigger: HTMLButtonElement) => void;
  openInlineResult?: (entry: OrderSearchEntry, originQueue: string) => void;
} | null>(null);
export const OrderSearchVisitContext = createContext<{
  order: BasketOrder;
  unit?: string;
  onBack: () => void;
} | null>(null);
export const OrderSearchVisibilityContext = createContext(true);
export const useOrderSearchVisit = () => useContext(OrderSearchVisitContext);

export function orderSearchOrderKey(order: BasketOrder) {
  return order.kind === "catalog"
    ? `catalog:${order.requestId}`
    : `presencial:${order.pedidoId}`;
}
export function useSearchOrderMatch(identity?: string) {
  const visit = useOrderSearchVisit();
  const visible = useContext(OrderSearchVisibilityContext);
  return Boolean(
    visible && visit && identity === orderSearchOrderKey(visit.order),
  );
}

/** Native dispatch pages can pin a searched order beyond their first cursor. */
export function useSearchDispatchSelection(scope: {
  credential: string;
  unit: string;
  mode: "atendimento" | "delivery";
}) {
  const visit = useOrderSearchVisit();
  const [selected, setSelected] = useState<DispatchSelection | null>(null);
  const consumed = useRef(false);
  const detail = useQuery(
    api.operations.dispatch.detail,
    selected
      ? {
          credential: scope.credential,
          unit: scope.unit,
          mode: scope.mode,
          order: selected.row.order,
        }
      : visit && !consumed.current
        ? {
            credential: scope.credential,
            unit: scope.unit,
            mode: scope.mode,
            order: visit.order,
          }
        : "skip",
  );
  useEffect(() => {
    if (visit && detail && !consumed.current) {
      consumed.current = true;
      setSelected({
        row: { ...detail, order: visit.order },
        source: "search",
        position: 0,
      });
    }
  }, [visit, detail]);
  return { selected, setSelected, detail };
}
