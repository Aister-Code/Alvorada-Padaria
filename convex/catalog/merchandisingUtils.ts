import { v } from "convex/values";

// DEC-CATALOGO-210: one shared policy for manager settings and public ordering.
export const merchandisingValidator = v.object({
  enabled: v.boolean(),
  dayStartsAt: v.string(),
  nightStartsAt: v.string(),
  dayPriorityKeys: v.array(v.string()),
  nightPriorityKeys: v.array(v.string()),
});
export type CatalogDaypart = "day" | "night";
export type CatalogMerchandising = {
  enabled: boolean;
  dayStartsAt: string;
  nightStartsAt: string;
  dayPriorityKeys: string[];
  nightPriorityKeys: string[];
};

const productKey = (id: string) => `CATALOG-ALVORADA:PRODUCT:${id}`;
export const daytimeSandwichKeys = [
  productKey("LAN-001"),
  productKey("LAN-002"),
];
export const initialMerchandising: CatalogMerchandising = {
  enabled: true,
  dayStartsAt: "06:00",
  nightStartsAt: "18:00",
  dayPriorityKeys: [...daytimeSandwichKeys],
  nightPriorityKeys: ["LAN-016", "ART-002", "PIZ-S-004", "PIZ-S-007"].map(
    productKey,
  ),
};
export const CATALOG_STORE_TIME_ZONE = "America/Manaus";
export const MAX_CATALOG_PRIORITIES = 8;

export function timeInMinutes(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function isValidMerchandising(settings: CatalogMerchandising): boolean {
  return (
    [settings.dayStartsAt, settings.nightStartsAt].every((time) =>
      /^([01]\d|2[0-3]):[0-5]\d$/.test(time),
    ) &&
    settings.dayStartsAt !== settings.nightStartsAt &&
    [settings.dayPriorityKeys, settings.nightPriorityKeys].every(
      (keys) =>
        keys.length <= MAX_CATALOG_PRIORITIES &&
        new Set(keys).size === keys.length &&
        keys.every((key) => key.length > 0 && key.length <= 200),
    )
  );
}

export function getCatalogDaypart(
  date: Date,
  settings: CatalogMerchandising,
): CatalogDaypart {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CATALOG_STORE_TIME_ZONE,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const minutes =
    Number(parts.find((part) => part.type === "hour")!.value) * 60 +
    Number(parts.find((part) => part.type === "minute")!.value);
  const start = timeInMinutes(settings.dayStartsAt);
  const end = timeInMinutes(settings.nightStartsAt);
  return (
    start < end
      ? minutes >= start && minutes < end
      : minutes >= start || minutes < end
  )
    ? "day"
    : "night";
}

export function createCatalogSession(
  settings: CatalogMerchandising,
  date: Date,
  preview?: CatalogDaypart,
) {
  const snapshot = {
    ...settings,
    dayPriorityKeys: [...settings.dayPriorityKeys],
    nightPriorityKeys: [...settings.nightPriorityKeys],
  };
  return {
    settings: snapshot,
    daypart: preview ?? getCatalogDaypart(date, snapshot),
  };
}

type MerchandisingProduct = {
  _id: string;
  documentKey?: string;
  featured?: boolean;
};
export function getMerchandisingProductKey(product: MerchandisingProduct) {
  return product.documentKey ?? product._id;
}

export function orderFeaturedFirst<T extends MerchandisingProduct>(
  products: readonly T[],
): T[] {
  return [
    ...products.filter((product) => product.featured),
    ...products.filter((product) => !product.featured),
  ];
}

export function getPriorityKeys(
  settings: CatalogMerchandising,
  daypart: CatalogDaypart,
) {
  return settings.enabled
    ? daypart === "day"
      ? settings.dayPriorityKeys
      : settings.nightPriorityKeys
    : [];
}

export function getDaypartHighlights<T extends MerchandisingProduct>(
  products: readonly T[],
  settings: CatalogMerchandising,
  daypart: CatalogDaypart,
): T[] {
  const priorities = getPriorityKeys(settings, daypart);
  const byKey = new Map(
    products.map((product) => [getMerchandisingProductKey(product), product]),
  );
  const selected = priorities.flatMap((key) =>
    byKey.has(key) ? [byKey.get(key)!] : [],
  );
  const seen = new Set(selected.map(getMerchandisingProductKey));
  const featured = products.filter(
    (product) =>
      product.featured && !seen.has(getMerchandisingProductKey(product)),
  );
  const visible = [...selected, ...featured];
  return visible;
}

export function orderTraditionalSandwiches<T extends MerchandisingProduct>(
  products: readonly T[],
  settings: CatalogMerchandising,
  daypart: CatalogDaypart,
): T[] {
  const featuredFirst = orderFeaturedFirst(products);
  if (!settings.enabled) return featuredFirst;
  const priorities = getPriorityKeys(settings, daypart);
  const rank = (product: T) => {
    const key = getMerchandisingProductKey(product);
    const selected = priorities.indexOf(key);
    if (selected >= 0) return selected;
    const sandwich = daytimeSandwichKeys.indexOf(key);
    return (
      priorities.length +
      (daypart === "day"
        ? sandwich >= 0
          ? sandwich
          : daytimeSandwichKeys.length
        : sandwich >= 0
          ? sandwich + 1
          : 0)
    );
  };
  return featuredFirst
    .map((product, index) => ({ product, index }))
    .sort((a, b) => rank(a.product) - rank(b.product) || a.index - b.index)
    .map(({ product }) => product);
}
