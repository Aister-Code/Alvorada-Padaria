import { storeDay } from "@/convex/operations/deliveryFilterContracts";
import type { ReportEntry } from "@/convex/operations/accountingContracts";

type ReportShift = { key: string; start: number; end: number | null; ordinal: number; movementCents: number };
type Group = "shift" | "date" | "weekday";
type Bucket = { label: string; cents: number };
const weekdays = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Manaus" });
const dateLabel = (day: string) => day.slice(8) + "/" + day.slice(5, 7);

export function cashSalesReport(entries: Pick<ReportEntry, "at" | "kind" | "cents">[], shifts: ReportShift[],
  from: string, through: string, group: Group) {
  const singleDay = from === through;
  const days = new Map<string, number>();
  const sales = new Map<string, number>();
  const cash = new Map<string, number>();
  const labels = new Map<string, { label: string; order: number }>();
  const shiftBucket = (shift: ReportShift) => singleDay ? shift.key : String(shift.ordinal);
  const activeShifts = [...shifts].sort((a, b) => b.start - a.start);
  for (const shift of activeShifts) {
    const day = storeDay(shift.start);
    const last = shift.end === null ? through : storeDay(Math.max(shift.start, shift.end - 1));
    for (let cursor = Date.parse((day < from ? from : day) + "T00:00:00Z");
      cursor <= Date.parse((last > through ? through : last) + "T00:00:00Z"); cursor += 86_400_000) {
      days.set(new Date(cursor).toISOString().slice(0, 10), 0);
    }
    const key = shiftBucket(shift);
    const started = day < from ? dateLabel(day) + " " : "";
    labels.set(key, { label: shift.ordinal + "º turno" + (singleDay ? " · " + started + time.format(shift.start) : ""),
      order: singleDay ? shift.start : shift.ordinal });
    if (!sales.has(key)) sales.set(key, 0);
    cash.set(key, (cash.get(key) ?? 0) + shift.movementCents);
  }
  let total = 0;
  for (const entry of entries) {
    if (entry.kind === "reclassification") continue;
    const day = storeDay(entry.at);
    if (day < from || day > through) continue;
    total += entry.cents;
    days.set(day, (days.get(day) ?? 0) + entry.cents);
    const shift = activeShifts.find(item => entry.at >= item.start && (item.end === null || entry.at < item.end));
    const key = shift ? shiftBucket(shift) : "";
    sales.set(key, (sales.get(key) ?? 0) + entry.cents);
  }
  const shiftBuckets = (source: Map<string, number>) => Array.from(source).sort(([a], [b]) =>
    (labels.get(a)?.order ?? Infinity) - (labels.get(b)?.order ?? Infinity))
    .map(([key, cents]) => ({ label: labels.get(key)?.label ?? "Sem turno vinculado", cents }));
  let chart: Bucket[];
  if (group === "shift") chart = shiftBuckets(sales);
  else if (group === "date") chart = [...days].sort(([a], [b]) => a.localeCompare(b)).map(([day, cents]) => ({
    label: dateLabel(day) + (from.slice(0, 4) !== through.slice(0, 4) ? "/" + day.slice(0, 4) : ""), cents,
  }));
  else chart = weekdays.flatMap((label, index) => {
    const counts = [...days].filter(([day]) => new Date(day + "T00:00:00Z").getUTCDay() === index);
    if (!counts.length) return [];
    const average = counts.reduce((sum, [, cents]) => sum + cents, 0) / counts.length;
    return [{ label: label + " · " + counts.length + (counts.length === 1 ? " dia" : " dias"), cents: Math.round(average) }];
  });
  return { chart, total, cash: shiftBuckets(cash) };
}
