import type { CentralEntry } from "./contracts";
import type { RequestTrackingFilters } from "./requestTrackingFilters";

export type PendingEntry = CentralEntry & {
  stage?: string;
  groupKey?: string;
  relatedEntries?: PendingEntry[];
};
export type PendingType =
  "all" | "correction" | "authorization" | "cancellation" | "refund" | "other";
export type CashierHomeModule = "Caixa" | "Presencial" | "Delivery" | "Produção";

function moduleForSector(sector?: string): CashierHomeModule | undefined {
  switch (sector) {
    case "Caixa":
    case "Delivery":
    case "Produção":
    case "Presencial":
      return sector;
    case "Balcão":
    case "Mesas":
    case "Encomendas":
      return "Presencial";
  }
}

// Assign the grouped case, so related steps share the primary entry's module.
export function cashierHomeModule(entry: PendingEntry): CashierHomeModule | undefined {
  if (entry.source === "refund" || entry.area === "financeiro" || entry.financialAuthorization) {
    return "Caixa";
  }
  return moduleForSector(entry.responsibleSectorLabel) ?? moduleForSector(entry.orderSectorLabel);
}

export function pendingType(entry: CentralEntry): PendingType {
  return ["correction", "authorization", "cancellation", "refund"].includes(
    entry.source,
  )
    ? (entry.source as PendingType)
    : "other";
}
export function pendingClosed(entry: CentralEntry) {
  return (
    entry.closed ||
    entry.archived ||
    ((entry.kind === "notice" || entry.kind === "result") && entry.acknowledged)
  );
}
export function pendingMine(entry: CentralEntry, actorId: string) {
  return (
    entry.sent ||
    entry.canAct === true ||
    entry.responsibleId === actorId ||
    entry.recipients.some((person) => person.id === actorId)
  );
}
export function selectPendingEntries(
  rows: PendingEntry[],
  args: {
    actorId: string;
    view: "mine" | "sector";
    sector?: string;
    type?: PendingType;
    urgent?: boolean;
    orderKey?: string;
    filters?: RequestTrackingFilters;
  },
) {
  const f = args.filters ?? {};
  return [...new Map(rows.map((row) => [row.key, row])).values()]
    .filter((row) => {
      if (args.view === "mine" && !pendingMine(row, args.actorId)) return false;
      if (
        args.sector &&
        ["Delivery", "Balcão", "Mesas", "Encomendas"].includes(args.sector) &&
        row.source === "catalog" &&
        !row.order
      )
        return false;
      if (
        args.sector &&
        !(
          (args.sector === "Cadastro" &&
            row.source === "catalog" &&
            row.area === "catalogo") ||
          (args.sector === "Agenda" &&
            ["agenda", "return"].includes(row.source)) ||
          (args.sector === "Gerência" &&
            ["pin", "authorization", "cancellation"].includes(row.source)) ||
          row.orderSectorLabel === args.sector ||
          row.responsibleSectorLabel === args.sector ||
          (args.sector === "Produção" && row.source === "correction") ||
          (args.sector === "Caixa" &&
            (row.area === "financeiro" || row.financialAuthorization)) ||
          (!row.order &&
            row.source !== "catalog" &&
            row.source !== "pin" &&
            (args.view === "mine" ||
              row.sent ||
              row.recipients.some((person) => person.id === args.actorId)))
        )
      )
        return false;
      if (args.type && args.type !== "all" && pendingType(row) !== args.type)
        return false;
      if (args.urgent && row.priority !== 0) return false;
      if (
        args.orderKey &&
        (!row.order || JSON.stringify(row.order) !== args.orderKey)
      )
        return false;
      const closed = pendingClosed(row);
      if (
        (f.status === "active" && closed) ||
        (f.status === "closed" && !closed)
      )
        return false;
      const instant = new Date(
        f.date === "sent" ? (row.requestedDate ?? row.date) : row.date,
      );
      const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "America/Manaus",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
          .formatToParts(instant)
          .map((part) => [part.type, part.value]),
      );
      const date = `${parts.year}-${parts.month}-${parts.day}`;
      if ((f.from && date < f.from) || (f.through && date > f.through))
        return false;
      if (f.stage && row.stage !== f.stage) return false;
      if (f.person) {
        const requester = row.senderId === f.person;
        const owner =
          row.responsibleId === f.person ||
          row.recipients.some((p) => p.id === f.person);
        const decider = row.deciderId === f.person;
        if (
          !(f.role === "requester"
            ? requester
            : f.role === "owner"
              ? owner
              : f.role === "decider"
                ? decider
                : requester || owner || decider)
        )
          return false;
      }
      if (
        f.status === "closed" &&
        f.result &&
        row.status !== f.result &&
        !(f.result === "applied" && row.status === "approved") &&
        !(
          f.result === "corrected" &&
          ["resolved", "refund_completed", "concluida"].includes(row.status)
        )
      )
        return false;
      return true;
    })
    .sort(
      (a, b) =>
        Number(pendingClosed(a)) - Number(pendingClosed(b)) ||
        a.priority - b.priority ||
        b.date.localeCompare(a.date),
    );
}

/** Group the authorized work records of an order; never replace their native identities. */
export function groupPendingEntries(
  rows: PendingEntry[],
  context = rows,
): PendingEntry[] {
  const work = (entry: PendingEntry) =>
    !!entry.order && ["correction", "fulfillment"].includes(entry.source);
  const identity = (entry: PendingEntry) => JSON.stringify(entry.order);
  const emitted = new Set<string>();
  return rows.flatMap((entry) => {
    if (!work(entry)) return [entry];
    const groupKey = `order-work:${identity(entry)}`;
    if (emitted.has(groupKey)) return [];
    emitted.add(groupKey);
    const members = context.filter(
      (item) => work(item) && identity(item) === identity(entry),
    );
    const pending = members.filter((item) => !pendingClosed(item));
    const corrections = pending.filter((item) => item.source === "correction");
    const candidates = corrections.length
      ? corrections
      : pending.length
        ? pending
        : members;
    const primary =
      candidates.find((item) => item.canAct) ?? candidates[0] ?? entry;
    const dates = (pending.length ? pending : members)
      .map((item) => item.requestedDate ?? item.date)
      .filter((date) => Number.isFinite(Date.parse(date)))
      .sort();
    return [
      {
        ...primary,
        groupKey,
        relatedEntries: members,
        closed: members.every(pendingClosed),
        priority: Math.min(
          ...(pending.length ? pending : members).map((item) => item.priority),
        ),
        requestedDate: dates[0] ?? primary.requestedDate,
      },
    ];
  });
}

export function pendingElapsed(date: string, now: number): string {
  const instant = Date.parse(date);
  if (!Number.isFinite(instant)) return "Horário não informado";
  const minutes = Math.max(0, Math.floor((now - instant) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24)
    return `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
  return `${Math.floor(hours / 24)} d${hours % 24 ? ` ${hours % 24} h` : ""}`;
}

export function pendingResponsible(entry: PendingEntry) {
  const sector = entry.responsibleSectorLabel?.replace(
    /^Preparo na cozinha\b/i,
    "Cozinha",
  );
  const name = entry.responsibleName;
  const normalized = (value: string) => value.trim().toLocaleLowerCase("pt-BR");
  const values = [name, sector].filter((value): value is string => !!value);
  const unique = values.filter(
    (value, index) =>
      values.findIndex((other) => normalized(other) === normalized(value)) ===
      index,
  );
  return (
    unique.join(" · ") ||
    (entry.source === "catalog"
      ? "Gerência · Cadastro"
      : entry.requiresAuthorization ||
          ["authorization", "cancellation"].includes(entry.source)
        ? "Gerência"
        : entry.recipients.map((person) => person.name).join(", ") ||
          "Responsável do setor")
  );
}
