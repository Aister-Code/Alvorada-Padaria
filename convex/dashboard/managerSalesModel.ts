import { v } from "convex/values";
import type { Id } from "../_generated/dataModel";
import { storeDay } from "../operations/deliveryFilterContracts";
import { storeMinute } from "../operations/deliveryEstimatesModel";

export const salesSector = v.union(
  v.literal("all"),
  v.literal("delivery"),
  v.literal("table"),
  v.literal("counter"),
  v.literal("scheduled"),
);
export const salesShift = v.union(
  v.literal("all"),
  v.literal("day"),
  v.literal("night"),
);
export const saleCustomer = v.union(
  v.id("clientRegistrations"),
  v.literal("none"),
);
export const saleWorker = v.union(v.id("operators"), v.literal("none"));
export const saleWorkerRole = v.union(
  v.literal("attended"),
  v.literal("closed"),
);
export const nextDate = (day: string, offset: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
export type ShiftWindows = Array<{
  id: "day" | "night";
  startMinute: number;
  endMinute: number;
}>;
const defaultWindows: ShiftWindows = [
  { id: "day", startMinute: 480, endMinute: 1020 },
  { id: "night", startMinute: 1020, endMinute: 120 },
];
export function salesWindows(windows: ShiftWindows) {
  return windows.length ? windows : defaultWindows;
}
export function saleShift(at: number, windows: ShiftWindows) {
  const minute = storeMinute(at);
  const window = windows.find(({ startMinute, endMinute }) =>
    startMinute < endMinute
      ? minute >= startMinute && minute < endMinute
      : minute >= startMinute || minute < endMinute,
  );
  return {
    day: nextDate(
      storeDay(at),
      window &&
        window.startMinute > window.endMinute &&
        minute < window.endMinute
        ? -1
        : 0,
    ),
    shift: window?.id ?? null,
  };
}
export type SaleFact = {
  key: string;
  at: number;
  sector: Exclude<typeof salesSector.type, "all"> | null;
  totalCents: number;
  receivedCents: number;
  knownCostCents: number | null;
  variableCostCents: number | null;
  customerId?: Id<"clientRegistrations"> | null;
  attended?: Id<"operators"> | null;
  closed?: Id<"operators"> | null;
};
export function summarizeSales<T extends SaleFact>(
  facts: T[],
  filters: {
    from: string;
    through: string;
    sector: typeof salesSector.type;
    shift: typeof salesShift.type;
    customer?: typeof saleCustomer.type;
    worker?: { id: typeof saleWorker.type; role: typeof saleWorkerRole.type };
  },
  windows: ShiftWindows,
) {
  const seen = new Set<string>();
  const sales: T[] = [];
  let soldCents = 0,
    receivedCents = 0,
    knownCosts = 0,
    costCount = 0,
    missingCosts = 0;
  for (const sale of facts) {
    if (
      seen.has(sale.key) ||
      (filters.sector !== "all" && sale.sector !== filters.sector) ||
      (filters.customer !== undefined &&
        (sale.customerId ?? "none") !== filters.customer) ||
      (filters.worker !== undefined &&
        (sale[filters.worker.role] ?? "none") !== filters.worker.id)
    )
      continue;
    const { day, shift } = saleShift(sale.at, windows);
    if (
      day < filters.from ||
      day > filters.through ||
      (filters.shift !== "all" && filters.shift !== shift)
    )
      continue;
    seen.add(sale.key);
    sales.push(sale);
    soldCents += sale.totalCents;
    receivedCents += Math.max(0, Math.min(sale.totalCents, sale.receivedCents));
    const cost = sale.variableCostCents ?? sale.knownCostCents;
    if (cost !== null) {
      knownCosts += cost;
      costCount++;
    }
    if (sale.variableCostCents === null) missingCosts++;
  }
  const count = sales.length;
  return {
    sales,
    count,
    soldCents,
    receivedCents,
    receivableCents: soldCents - receivedCents,
    costCents: costCount || !count ? knownCosts : null,
    marginCents: missingCosts ? null : soldCents - knownCosts,
    missingCosts,
    ticketCents: count ? Math.round(soldCents / count) : null,
  };
}
