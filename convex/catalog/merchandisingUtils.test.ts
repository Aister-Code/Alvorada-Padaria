import { describe, expect, it } from "vitest";
import {
  createCatalogSession,
  daytimeSandwichKeys,
  getCatalogDaypart,
  getDaypartHighlights,
  initialMerchandising,
  isValidMerchandising,
  orderFeaturedFirst,
  orderTraditionalSandwiches,
} from "./merchandisingUtils";

const misto = {
  _id: "misto",
  documentKey: daytimeSandwichKeys[0],
  featured: false,
};
const bauru = {
  _id: "bauru",
  documentKey: daytimeSandwichKeys[1],
  featured: false,
};
const xtudo = {
  _id: "xtudo",
  documentKey: initialMerchandising.nightPriorityKeys[0],
  featured: true,
};
const xsalada = {
  _id: "xsalada",
  documentKey: "CATALOG-ALVORADA:PRODUCT:LAN-003",
  featured: false,
};
const artesanal = {
  _id: "art",
  documentKey: initialMerchandising.nightPriorityKeys[1],
  featured: true,
};
const pizza = {
  _id: "pizza",
  documentKey: initialMerchandising.nightPriorityKeys[2],
  featured: true,
};

describe("DEC-CATALOGO-210: ordering and frozen day/night session", () => {
  it.each([
    ["2026-10-03T09:59:00Z", "night"],
    ["2026-10-03T10:00:00Z", "day"],
    ["2026-10-03T21:59:00Z", "day"],
    ["2026-10-03T22:00:00Z", "night"],
    ["2026-10-04T04:00:00Z", "night"],
  ])("uses store timezone and exact boundary %s", (date, expected) => {
    expect(getCatalogDaypart(new Date(date), initialMerchandising)).toBe(
      expected,
    );
  });
  it("supports minute precision and periods crossing midnight", () => {
    const settings = {
      ...initialMerchandising,
      dayStartsAt: "20:30",
      nightStartsAt: "06:15",
    };
    expect(getCatalogDaypart(new Date("2026-10-04T00:29:00Z"), settings)).toBe(
      "night",
    );
    expect(getCatalogDaypart(new Date("2026-10-04T00:30:00Z"), settings)).toBe(
      "day",
    );
    expect(getCatalogDaypart(new Date("2026-10-04T10:15:00Z"), settings)).toBe(
      "night",
    );
  });
  it("copies configuration and freezes the opening period", () => {
    const settings = structuredClone(initialMerchandising);
    const session = createCatalogSession(
      settings,
      new Date("2026-10-03T21:59:00Z"),
    );
    settings.dayStartsAt = "23:00";
    settings.dayPriorityKeys.reverse();
    expect(session.daypart).toBe("day");
    expect(session.settings).toEqual(initialMerchandising);
    expect(
      createCatalogSession(
        initialMerchandising,
        new Date("2026-10-03T22:00:00Z"),
      ).daypart,
    ).toBe("night");
  });
  it("puts day sandwiches first and night X/artisanal/pizza first without duplicates", () => {
    const products = [pizza, bauru, xsalada, xtudo, misto, artesanal];
    expect(getDaypartHighlights(products, initialMerchandising, "day")).toEqual(
      [misto, bauru, pizza, xtudo, artesanal],
    );
    expect(
      getDaypartHighlights(products, initialMerchandising, "night"),
    ).toEqual([xtudo, artesanal, pizza]);
    expect(products[0]).toBe(pizza);
  });
  it("honors manual priorities, ignores missing products, and keeps remaining featured stable", () => {
    const settings = {
      ...initialMerchandising,
      dayPriorityKeys: [pizza.documentKey, "missing", bauru.documentKey],
    };
    expect(
      getDaypartHighlights([xtudo, pizza, bauru, misto], settings, "day"),
    ).toEqual([pizza, bauru, xtudo]);
  });
  it("changes only traditional order and keeps every sandwich", () => {
    const products = [xsalada, xtudo, bauru, misto];
    expect(
      orderTraditionalSandwiches(products, initialMerchandising, "day"),
    ).toEqual([misto, bauru, xtudo, xsalada]);
    expect(
      orderTraditionalSandwiches(products, initialMerchandising, "night"),
    ).toEqual([xtudo, xsalada, misto, bauru]);
    expect(products).toEqual([xsalada, xtudo, bauru, misto]);
  });
  it("disabled mode preserves featured ordering and ignores day/night priorities", () => {
    const settings = { ...initialMerchandising, enabled: false };
    const products = [xsalada, xtudo, bauru, misto];
    expect(getDaypartHighlights(products, settings, "day")).toEqual([xtudo]);
    expect(orderTraditionalSandwiches(products, settings, "night")).toEqual(
      orderFeaturedFirst(products),
    );
    expect(orderFeaturedFirst([misto, pizza, bauru, xtudo])).toEqual([
      pizza,
      xtudo,
      misto,
      bauru,
    ]);
  });
  it("rejects ambiguous hours, repeated priorities and excess products", () => {
    expect(isValidMerchandising(initialMerchandising)).toBe(true);
    for (const patch of [
      { dayStartsAt: "18:00" },
      { dayStartsAt: "24:00" },
      { nightStartsAt: "18:60" },
      { dayPriorityKeys: [misto.documentKey, misto.documentKey] },
      { nightPriorityKeys: Array.from({ length: 9 }, (_, i) => String(i)) },
    ])
      expect(isValidMerchandising({ ...initialMerchandising, ...patch })).toBe(
        false,
      );
  });
});
