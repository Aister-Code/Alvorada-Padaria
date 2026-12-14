import { expect, it } from "vitest";
import { retainedQueueRows } from "./retainedQueueRows";
const original = { id: "selected", total: 6000, items: 1, stage: "open" };
const current = { id: "selected", total: 6900, items: 2, stage: "preparing" };
const keyOf = (row: typeof original) => row.id;
const selection = {
  key: original.id,
  row: original,
  position: 1,
  ownsPage: true,
  current,
};
it("DEC480 replaces all selected facts, even while the queue still has its old row", () => {
  const rows = [original];
  expect(retainedQueueRows(rows, keyOf, selection)).toEqual([current]);
  expect(rows).toEqual([original]);
});
it("DEC480 retains the original position without changing the native page or its count", () => {
  const rows = [
    { ...original, id: "first" },
    { ...original, id: "last" },
  ];
  expect(retainedQueueRows(rows, keyOf, selection).map(keyOf)).toEqual([
    "first",
    "selected",
    "last",
  ]);
  expect(rows).toHaveLength(2);
});
it("DEC480 keeps receiving later updates instead of freezing the first replacement", () => {
  expect(retainedQueueRows([], keyOf, selection)[0]).toBe(current);
  const next = { ...current, total: 7800, items: 3, stage: "ready" };
  expect(retainedQueueRows([], keyOf, { ...selection, current: next })[0]).toBe(
    next,
  );
});
it("DEC480 a different page/sector does not duplicate the consultation", () => {
  expect(
    retainedQueueRows([current], keyOf, { ...selection, ownsPage: false }),
  ).toEqual([]);
});
it("DEC480 explicit unavailability or mismatched identity never revives old facts", () => {
  expect(
    retainedQueueRows([original], keyOf, { ...selection, current: null }),
  ).toEqual([]);
  expect(
    retainedQueueRows([original], keyOf, {
      ...selection,
      current: { ...current, id: "different" },
    }),
  ).toEqual([]);
});
it("DEC480 while loading, the native row wins over an older snapshot", () => {
  expect(
    retainedQueueRows([current], keyOf, {
      ...selection,
      current: undefined,
    })[0],
  ).toBe(current);
  expect(
    retainedQueueRows([], keyOf, { ...selection, current: undefined })[0],
  ).toBe(original);
  expect(retainedQueueRows([current], keyOf)).toEqual([current]);
});
