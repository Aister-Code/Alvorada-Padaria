import { allStations, type ProductionStation } from "../production/contracts";
export type ProductionPaperItem = {
  key: string;
  name: string;
  quantity: number;
  saleUnit: string;
  station: ProductionStation;
  responsible?: { name: string; id?: string };
  details: { label: string; text: string }[];
};
/** Compare the full recipe, not the sale/financial or preparation state. */
export const productionItemSignature = (item: ProductionPaperItem) =>
  JSON.stringify(item);
export function productionPrintParts(
  current: ProductionPaperItem[],
  previous: ProductionPaperItem[] = [],
) {
  const before = new Map(previous.map((item) => [item.key, item]));
  const after = new Map(current.map((item) => [item.key, item]));
  const changes = current.flatMap((item) => {
    const old = before.get(item.key);
    if (old && productionItemSignature(old) === productionItemSignature(item))
      return [];
    const replacement = {
      ...item,
      action: old ? ("replace" as const) : ("prepare" as const),
    };
    // A moved recipe explicitly cancels the previous post's instructions.
    return old && old.station !== item.station
      ? [{ ...old, action: "cancel" as const }, replacement]
      : [replacement];
  });
  changes.push(
    ...previous
      .filter((item) => !after.has(item.key))
      .map((item) => ({ ...item, action: "cancel" as const })),
  );
  const stations = [
    ...allStations,
    ...new Set(
      changes
        .filter((item) => !allStations.includes(item.station))
        .map((item) => item.station),
    ),
  ];
  return stations.flatMap((station) => {
    const items = changes.filter((item) => item.station === station);
    return items.length
      ? [
          {
            station,
            responsible:
              items.every((item) => item.responsible) &&
              new Set(items.map((item) => JSON.stringify(item.responsible)))
                .size === 1
                ? items[0].responsible!
                : null,
            items: items.map((item) => ({
              key: item.key,
              name: item.name,
              quantity: item.quantity,
              saleUnit: item.saleUnit,
              details: item.details,
              action: item.action,
            })),
          },
        ]
      : [];
  });
}
