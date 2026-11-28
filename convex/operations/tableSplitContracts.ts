import { v, type Infer } from "convex/values";
import { basketFact } from "./basketContracts";

export const tableParticipant = v.object({
  id: v.string(),
  name: v.string(),
  amountCents: v.number(),
});
export const tableSplit = v.object({
  totalCents: v.number(),
  participants: v.array(tableParticipant),
  fact: basketFact,
});
export type TableParticipant = Infer<typeof tableParticipant>;
type Receipt = { amountCents: number; participantId?: string };
type SplitRecord = {
  receipt?: Receipt;
  supplements?: Receipt[];
  refunds?: Receipt[];
  tableSplit?: { totalCents: number; participants: TableParticipant[] };
};
export function equalTableShares(
  total: number,
  count: number,
): TableParticipant[] {
  if (
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    !Number.isSafeInteger(count) ||
    count < 2 ||
    count > 40 ||
    count > total
  )
    throw new Error("table_split_invalid");
  const cents = Math.floor(total / count),
    extra = total % count;
  return Array.from({ length: count }, (_, i) => ({
    id: `person-${i + 1}`,
    name: `Pessoa ${i + 1}`,
    amountCents: cents + (i < extra ? 1 : 0),
  }));
}
export function participantReceived(
  record: SplitRecord | null | undefined,
  id: string,
) {
  const belongs = (p: Receipt) => (p.participantId ?? "previous") === id;
  return (
    (record?.receipt && belongs(record.receipt)
      ? record.receipt.amountCents
      : 0) +
    (record?.supplements ?? [])
      .filter(belongs)
      .reduce((s, p) => s + p.amountCents, 0) -
    (record?.refunds ?? [])
      .filter(belongs)
      .reduce((s, p) => s + p.amountCents, 0)
  );
}
export function tableSplitProgress(
  record: SplitRecord | null | undefined,
  total: number,
) {
  if (!record?.tableSplit) return null;
  return {
    needsReview: record.tableSplit.totalCents !== total,
    participants: record.tableSplit.participants.map((p) => ({
      ...p,
      receivedCents: participantReceived(record, p.id),
      remainingCents: Math.max(
        0,
        p.amountCents - participantReceived(record, p.id),
      ),
    })),
  };
}
export function validTableShares(
  participants: TableParticipant[],
  total: number,
  record: SplitRecord | null,
) {
  if (
    participants.length < 2 ||
    participants.length > 41 ||
    !Number.isSafeInteger(total) ||
    total <= 0
  )
    return false;
  if (new Set(participants.map((p) => p.id)).size !== participants.length)
    return false;
  if (
    participants.some(
      (p) =>
        !/^(person-[1-9]\d{0,2}|previous)$/.test(p.id) ||
        !p.name.trim() ||
        p.name.trim().length > 60 ||
        !Number.isSafeInteger(p.amountCents) ||
        p.amountCents <= 0 ||
        p.amountCents < participantReceived(record, p.id),
    )
  )
    return false;
  if (participants.reduce((s, p) => s + p.amountCents, 0) !== total)
    return false;
  const oldIds = new Set(
    [record?.receipt, ...(record?.supplements ?? [])]
      .filter(Boolean)
      .map((p) => p!.participantId ?? "previous"),
  );
  return (
    [...oldIds].every(
      (id) =>
        participantReceived(record, id) <= 0 ||
        participants.some((p) => p.id === id),
    ) &&
    (!participants.some((p) => p.id === "previous") ||
      participants.find((p) => p.id === "previous")!.amountCents ===
        participantReceived(record, "previous"))
  );
}
