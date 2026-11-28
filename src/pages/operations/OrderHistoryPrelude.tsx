import { useQuery } from "convex/react";
import {
  Send,
  ShoppingBag,
  ChefHat,
  PackageCheck,
  ClipboardCheck,
  Bike,
} from "lucide-react";
import type { OrderHistoryPrelude as Prelude } from "@/convex/operations/orderHistoryPrelude";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { api } from "@/convex/_generated/api";
import { OrderStepTimeline } from "../catalog/_components/OrderStepTimeline";
const icons = {
  received: Send,
  accepted: ShoppingBag,
  preparing: ChefHat,
  ready: PackageCheck,
  conference: ClipboardCheck,
  basket: ShoppingBag,
  delivery: Bike,
};
/** Completed, recorded milestones only. Current/next remain in the existing sector timeline. */
export function OrderHistoryPrelude({
  data,
  through = "conference",
}: {
  data?: Prelude | null;
  through?: "initial" | "conference" | "dispatch";
}) {
  if (!data) return null;
  const milestones = [
    ...data.initial,
    ...(through !== "initial" ? data.conference : []),
    ...(through === "dispatch" ? data.dispatch : []),
  ];
  if (!milestones.length) return null;
  const steps = milestones.map((m, i) => ({
    key: `past:${i}:${m.key}`,
    label: m.label,
    icon: icons[m.icon],
    completed: true,
    startedAt: null,
    completedAt: m.at,
    note: [m.actor, m.note].filter(Boolean).join(" · "),
  }));
  return (
    <OrderStepTimeline
      steps={steps}
      current={{ label: steps.at(-1)!.label, caption: "", status: "completed" }}
      title="Atendimento"
      presentation="history"
    />
  );
}
export function BasketOrderHistoryPrelude({
  scope,
  order,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
}) {
  const data = useQuery(api.operations.baskets.status, { ...scope, order });
  return <OrderHistoryPrelude data={data?.historyPrelude} through="dispatch" />;
}
