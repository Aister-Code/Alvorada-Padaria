import { Button } from "@/components/ui/button";
import { createContext } from "react";
import { OperationalMenuGroup, operationalMenuRowClassName } from "../dashboard/_components/OperationalMenuSection";

export type BasicOrderQueueOrder = "arrival" | "number";
export type OrderQueueOrder = BasicOrderQueueOrder | "distance";
export const OrderQueueOrderingScope = createContext<OrderQueueOrder | undefined>(undefined);

export function OrderQueueOrdering({ order, distance, choose }: {
  order: OrderQueueOrder;
  distance: boolean;
  choose: (order: OrderQueueOrder) => void;
}) {
  const options: [OrderQueueOrder, string][] = [
    ["arrival", "Ordem de chegada"],
    ["number", "Número do pedido"],
  ];
  if (distance) options.push(["distance", "Mais perto da loja"]);
  return <OperationalMenuGroup title="Ordenar fichas">
    {options.map(([value, label]) => <Button key={value} type="button" variant="ghost"
      className={operationalMenuRowClassName} aria-pressed={order === value} onClick={() => choose(value)}>
      {label}
    </Button>)}
  </OperationalMenuGroup>;
}
