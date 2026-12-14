import type { OrderSearchTarget } from "@/convex/operations/orderSearchContracts";

export type OperationalStage = OrderSearchTarget["stage"] | "draft" | "delivery_route" | "delivery_completed";

// Only colors: every stage keeps the canonical badge's shape and typography.
const tones = {
  blue: "bg-[#eff6ff] text-[#1e40af] dark:bg-[#172b3d] dark:text-[#bfdbfe]",
  indigo: "bg-[#eef2ff] text-[#3730a3] dark:bg-[#252449] dark:text-[#c7d2fe]",
  terracotta:
    "bg-[#fff1eb] text-[#9c452d] dark:bg-[#3f251f] dark:text-[#ffc6b0]",
  teal: "bg-[#eefaf7] text-[#176967] dark:bg-[#153b37] dark:text-[#99e1d5]",
  violet: "bg-[#f5f0fa] text-[#68427d] dark:bg-[#30203e] dark:text-[#ddc5ef]",
  olive: "bg-[#f0f3e7] text-[#4d5c2f] dark:bg-[#29311f] dark:text-[#d3dfb4]",
  gray: "bg-[#f3f4f6] text-[#4b5563] dark:bg-[#282d33] dark:text-[#d1d5db]",
  red: "bg-[#fff1f2] text-[#9f1239] dark:bg-[#451b26] dark:text-[#fecdd3]",
  amber: "bg-[#fffbeb] text-[#78350f] dark:bg-[#451a03] dark:text-[#fde68a]",
  green: "bg-[#ddf0e4] text-[#286044] dark:bg-[#233c30] dark:text-[#b8e8ca]",
} as const;

const stageTones: Record<OperationalStage, keyof typeof tones> = {
  open: "blue",
  received: "blue",
  confirm: "blue",
  scheduled: "indigo",
  preparing: "terracotta",
  ready: "teal",
  assigned: "teal",
  delivery: "violet",
  en_route: "violet",
  delivery_route: "blue",
  returning: "violet",
  settlement: "amber",
  delivery_completed: "green",
  delivered: "olive",
  served: "olive",
  completed: "gray",
  finalized: "gray",
  history: "gray",
  cancelled: "red",
  draft: "amber",
};

export function operationalStageTone(stage: OperationalStage): string {
  return tones[stageTones[stage]];
}
