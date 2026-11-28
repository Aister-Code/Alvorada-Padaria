// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import { resolveOperationalItem } from "@/convex/catalog/bagResolver";
import type { BagInput } from "@/convex/catalog/bagContracts";
import { OperationalItemCard } from "./OperationalItemCard";
afterEach(cleanup);
async function fixture() {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("@/convex/_generated/server"),
    "./catalog/alvoradaMigration.ts": () =>
      import("@/convex/catalog/alvoradaMigration"),
  });
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const products = await t.run((ctx) => ctx.db.query("products").collect());
  return { t, products };
}
it("produção mostra composição e retiradas junto da metade correta", async () => {
  const { t, products } = await fixture(),
    pizzas = products
      .filter((product) => product.documentalId?.startsWith("PIZ-S-"))
      .slice(0, 2);
  const removed = await t.run(async (ctx) =>
    Promise.all(
      pizzas.map(async (product) => {
        const link = (
          await ctx.db
            .query("productComplementGroups")
            .withIndex("by_product", (q) => q.eq("productId", product._id))
            .collect()
        )[0];
        return (
          await ctx.db
            .query("complementItems")
            .withIndex("by_group_active_order", (q) =>
              q.eq("groupId", link.groupId).eq("active", true),
            )
            .collect()
        )[0].name;
      }),
    ),
  );
  const input: BagInput = {
    itemKey: "pizza",
    productKey: pizzas[0].documentKey!,
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Bem assada",
    expectedUnitCents: 0,
    pizza: {
      mode: "double",
      size: "G",
      flavorKeys: pizzas.map((product) => product.documentKey!),
      borderKey: "none",
      removed: { flavor1: [removed[0]], flavor2: [removed[1]] },
      previewComplements: [],
    },
  };
  const item = await t.run((ctx) => resolveOperationalItem(ctx, input));
  render(<OperationalItemCard item={item} />);
  for (const [index, flavor] of item.pizza!.flavors.entries()) {
    const section = screen.getByRole("heading", {
      name: `${index + 1}ª metade · ${flavor.name.replace(/^Pizza\s+/i, "")}`,
    }).parentElement!;
    expect(
      within(section).getByText(flavor.description, { exact: false }),
    ).toBeTruthy();
    expect(section.textContent).toContain(
      `Sem ${removed[index].charAt(0).toLowerCase()}${removed[index].slice(1)}`,
    );
  }
  expect(screen.getByText("Bem assada", { exact: false })).toBeTruthy();
  expect(screen.queryByText(/R\$/)).toBeNull();
});
it("DEC463 consumo exibe quantidade e subtotal confirmado; produção omite preço", async () => {
  const { t, products } = await fixture(),
    product = products.find((product) => product.documentalId === "ART-001")!;
  const item = await t.run((ctx) =>
    resolveOperationalItem(ctx, {
      itemKey: "burger",
      productKey: product.documentKey!,
      quantity: 2,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "",
      expectedUnitCents: 0,
      pizza: null,
    }),
  );
  render(<OperationalItemCard item={item} showPrice />);
  expect(screen.getByText("02 un.")).toBeTruthy();
  expect(screen.getByLabelText("Subtotal do item").textContent).toBe(
    (item.totalCents / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    }),
  );
  expect(
    screen.queryByText(
      (item.unitCents / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      }),
      { exact: false },
    ),
  ).toBeNull();
  expect(screen.getByRole("heading", { name: product.name })).toBeTruthy();
});
