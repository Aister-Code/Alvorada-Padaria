import type { ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { courierPeriodTime } from "./courierPeriodApi";

export function CourierConferenceStamp({
  scope,
  order,
  pending,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
  pending?: ReactNode;
}) {
  const data = useQuery(api.operations.fulfillment.detail, { ...scope, order });
  if (!data?.released || data.changed) return <>{pending}</>;
  const confirmed = data.confirmed ?? data.released;
  return (
    <p className="break-words font-semibold text-green-800 dark:text-green-200">
      Conferido por {confirmed.actor.name} · {courierPeriodTime(confirmed.at)}
    </p>
  );
}
