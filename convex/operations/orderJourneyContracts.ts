export const journeyKeys = [
  "entry",
  "round",
  "sale",
  "preparation",
  "conference",
  "departure",
  "delivery",
  "settlement",
  "service",
  "pickup",
  "payment",
] as const;
export type JourneyKey = (typeof journeyKeys)[number];
export type JourneyChannel = "delivery" | "tables" | "counter" | "pdv";
export type JourneyFact = {
  label: string;
  at: number | null;
  actor: string | null;
};
export type JourneyStep = {
  key: JourneyKey;
  title: string;
  state: "done" | "current" | "future";
  startAt: number | null;
  endAt: number | null;
  dueAt: number | null;
  targetMinutes: number | null;
  actor: string | null;
  rule: string;
  facts: JourneyFact[];
  pending: string[];
  occurrences?: JourneyFact[];
  review: {
    label: string;
    checked: boolean;
    version: number;
    at: number | null;
    actor: string | null;
  };
};

export type OrderJourneyData = {
  channel: JourneyChannel;
  origin: string;
  number: string;
  customer: string;
  table: number | null;
  financial: "Pago online" | "Pago" | "A receber";
  state: "active" | "completed" | "cancelled";
  entryAt: number | null;
  endAt: number | null;
  now: number;
  canReview: boolean;
  estimate: { earliestAt: number; latestAt: number } | null;
  itemNames: string[];
  steps: JourneyStep[];
};

export type TurnChecklistEntry = Pick<OrderJourneyData, "channel" | "number" | "customer" | "table" | "entryAt" | "canReview"> & {
  order: import("./basketContracts").BasketOrder;
  view?: "pdv";
  step: Pick<JourneyStep, "key" | "title" | "startAt" | "dueAt" | "pending" | "review">;
};

export type TurnChecklistCursor = { at: number; seen: string[] };
export type TurnChecklistsData = { rows: TurnChecklistEntry[]; limited: boolean; next?: TurnChecklistCursor; now: number };

export function compareTurnChecklists(a: TurnChecklistEntry, b: TurnChecklistEntry) {
  return (a.step.dueAt ?? Infinity) - (b.step.dueAt ?? Infinity) ||
    (a.step.startAt ?? a.entryAt ?? Infinity) - (b.step.startAt ?? b.entryAt ?? Infinity) ||
    a.number.localeCompare(b.number);
}
