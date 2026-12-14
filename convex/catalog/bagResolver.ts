import { isValidSaleQuantity, saleTotalCents } from "./saleQuantity";
import { ConvexError } from "convex/values";
import type { QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import {
  calculatePizzaPrice,
  compareCatalogOrder,
  hasConfirmedPrice,
  hasLegacyPrice,
  isComplementItemSellable,
  isOptionCommerciallySellable,
  isUpgradeSellable,
  validateComplementSelections,
} from "./helpers";
import type { BagInput, BagProjection, BagResolvedItem } from "./bagContracts";
import {
  campaignComboBagKey,
  campaignComboItemPrefix,
  campaignComboProductKey,
  campaignDay,
  campaignRunsOn,
  type CampaignCombo,
} from "./campaignContracts";
import { allocateCents } from "../operations/accountingContracts";
import { productCanAppearInSale } from "./productClassContracts";
import { effectiveUnitPrices } from "./unitProductPrices";

function fail(code: string): never {
  throw new ConvexError(code);
}
export function cents(value: number | undefined): number {
  if (
    value === undefined ||
    !Number.isFinite(value) ||
    value < 0 ||
    !Number.isSafeInteger(Math.round(value * 100)) ||
    Math.abs(value * 100 - Math.round(value * 100)) > 0.000001
  )
    fail("bag_invalid_price");
  return Math.round(value * 100);
}
function quantity(value: number) {
  if (!Number.isSafeInteger(value) || value < 1) fail("bag_invalid_quantity");
}
const normalize = (value: string) =>
  value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ");
export async function productByKey(ctx: QueryCtx, key: string) {
  const id = ctx.db.normalizeId("products", key);
  return id
    ? ctx.db.get(id)
    : ctx.db
        .query("products")
        .withIndex("by_document_key", (q) => q.eq("documentKey", key))
        .unique();
}
async function validProduct(ctx: QueryCtx, key: string, unit: string, allowSupplies = false) {
  const product = await productByKey(ctx, key);
  if (!product?.active || !productCanAppearInSale(product, allowSupplies)) fail("bag_product_unavailable");
  const category = await ctx.db.get(product.categoryId);
  if (!category?.active) fail("bag_category_unavailable");
  const availability = (
    await ctx.db
      .query("productUnitAvailability")
      .withIndex("by_product_unit", (q) =>
        q.eq("productId", product._id).eq("unit", unit),
      )
      .collect()
  ).filter((row) => row.active);
  if (
    availability.length > 1 ||
    availability.some((row) => !row.available || row.temporarilyUnavailable)
  )
    fail("bag_product_unavailable");
  const options = (
    await ctx.db
      .query("productOptions")
      .withIndex("by_product_active_order", (q) =>
        q.eq("productId", product._id).eq("active", true),
      )
      .collect()
  ).sort(compareCatalogOrder);
  return {
    ...await effectiveUnitPrices(ctx, unit, product, options),
    category,
    availabilityVersion: availability[0]?.version ?? null,
  };
}
type ValidProduct = Awaited<ReturnType<typeof validProduct>>;
async function groupsFor(ctx: QueryCtx, product: Doc<"products">) {
  const links = (
    await ctx.db
      .query("productComplementGroups")
      .withIndex("by_product_active_order", (q) =>
        q.eq("productId", product._id).eq("active", true),
      )
      .collect()
  ).sort(compareCatalogOrder);
  const groups = [];
  for (const link of links) {
    const group = await ctx.db.get(link.groupId);
    if (!group || (!group.active && group.required))
      fail("bag_complement_unavailable");
    if (!group?.active) continue;
    const items = (
      await ctx.db
        .query("complementItems")
        .withIndex("by_group_active_order", (q) =>
          q.eq("groupId", group._id).eq("active", true),
        )
        .collect()
    ).sort(compareCatalogOrder);
    groups.push({
      ...group,
      items,
      rules: link.rules,
      linkVersion: link.version,
    });
  }
  return groups;
}
function optionSnapshot(option: Doc<"productOptions">) {
  return {
    id: option._id,
    key: option.documentKey,
    label: option.label,
    type: option.optionType,
    metadata: option.metadata ?? null,
    version: option.version,
  };
}
async function resolveUpgrade(
  ctx: QueryCtx,
  product: Doc<"products">,
  key: string | null,
) {
  if (!key || key === "none") return null;
  const links = await ctx.db
    .query("productUpgrades")
    .withIndex("by_product_active_order", (q) =>
      q.eq("productId", product._id).eq("active", true),
    )
    .collect();
  for (const link of links) {
    const upgrade = await ctx.db.get(link.upgradeId);
    if (
      !upgrade ||
      (upgrade.documentKey !== key && String(upgrade._id) !== key)
    )
      continue;
    if (!isUpgradeSellable(upgrade)) fail("bag_upgrade_unavailable");
    return {
      id: upgrade._id,
      key: upgrade.documentKey,
      name: upgrade.name,
      amountCents: cents(upgrade.price),
      version: upgrade.version,
      linkVersion: link.version,
    };
  }
  return fail("bag_upgrade_unavailable");
}
function configuredScope(
  metadata?: Record<string, string>,
  rules?: Record<string, string>,
) {
  for (const record of [metadata, rules])
    for (const key of ["pizzaAddonScope", "pizzaScope", "scope", "escopo"]) {
      const value = normalize(record?.[key] ?? "").replace(/[\s_-]+/g, "");
      if (["flavor1", "metade1", "half1", "sabor1"].includes(value))
        return "flavor1";
      if (["flavor2", "metade2", "half2", "sabor2"].includes(value))
        return "flavor2";
      if (["global", "pizza", "pizzainteira", "wholepizza"].includes(value))
        return "global";
    }
  return null;
}
async function resolveComplements(
  ctx: QueryCtx,
  product: Doc<"products">,
  input: BagInput,
) {
  const groups = await groupsFor(ctx, product),
    selected: BagResolvedItem["complements"] = [];
  const double = input.pizza?.mode === "double";
  const explicitHalf = groups.some(
    (group) =>
      group.rules?.interactionType !== "removal" &&
      group.items.some((item) =>
        ["flavor1", "flavor2"].includes(
          configuredScope(item.metadata, group.rules) ?? "",
        ),
      ),
  );
  const seen = new Set<string>();
  for (const selection of input.complements) {
    quantity(selection.quantity);
    if (seen.has(selection.key)) fail("bag_duplicate_complement");
    seen.add(selection.key);
    const prefix = selection.key.match(/^(flavor1|flavor2):/);
    const key = prefix ? selection.key.slice(prefix[0].length) : selection.key;
    const group = groups.find((group) =>
      group.items.some(
        (item) => item.documentKey === key || String(item._id) === key,
      ),
    );
    const item = group?.items.find(
      (item) => item.documentKey === key || String(item._id) === key,
    );
    if (!group || !item || !isComplementItemSellable(item))
      fail("bag_complement_unavailable");
    if (input.pizza) {
      const maximum = Math.floor(item.maxQuantity ?? 1);
      const limit = Number.isFinite(maximum) && maximum > 1 ? maximum : 1;
      if (selection.quantity > limit) fail("bag_invalid_quantity");
    }
    const operation =
      group.rules?.interactionType === "removal" ? "removal" : "addition";
    let scope: BagResolvedItem["complements"][number]["scope"] = "product";
    if (input.pizza) {
      if (operation === "removal") {
        if (prefix) fail("bag_invalid_complement_scope");
        scope = "flavor1";
      } else {
        const configured = configuredScope(item.metadata, group.rules);
        if (!configured) fail("bag_invalid_complement_scope");
        if (prefix) {
          if (!double || explicitHalf || configured !== "global")
            fail("bag_invalid_complement_scope");
          scope = prefix[1] as "flavor1" | "flavor2";
        } else {
          if (
            (configured === "flavor2" && !double) ||
            (double && !explicitHalf && configured === "global")
          )
            fail("bag_invalid_complement_scope");
          scope = configured;
        }
      }
    } else if (prefix) fail("bag_invalid_complement_scope");
    if (
      selected.some((part) => part.itemId === item._id && part.scope === scope)
    )
      fail("bag_duplicate_complement");
    let unitCents = cents(item.price);
    if (operation === "removal") {
      if (selection.quantity !== 1) fail("bag_invalid_quantity");
      const reduction = Number(item.metadata?.managerPriceReduction ?? 0);
      if (!Number.isFinite(reduction) || reduction < 0)
        fail("bag_invalid_price");
      unitCents = -cents(reduction);
    }
    selected.push({
      groupId: group._id,
      groupKey: group.documentKey,
      groupName: group.name,
      itemId: item._id,
      itemKey: item.documentKey,
      name: item.name,
      quantity: selection.quantity,
      scope,
      operation,
      unitCents,
      groupVersion: group.version,
      itemVersion: item.version,
      linkVersion: group.linkVersion,
    });
  }
  // Duplicated whole-pizza groups are validated independently for each half, just as in the builder.
  const scopes = double && !explicitHalf ? ["flavor1", "flavor2"] : ["all"];
  for (const scope of scopes) {
    const applicable = groups.filter(
      (group) => !input.pizza || group.rules?.interactionType !== "removal",
    );
    validateComplementSelections({
      groups: applicable,
      selections: selected
        .filter((item) => scope === "all" || item.scope === scope)
        .map((item) => ({
          groupDocumentKey: item.groupKey,
          itemDocumentKey: item.itemKey,
          quantity: item.quantity,
        })),
    });
  }
  return selected.sort((a, b) =>
    `${a.scope}:${a.itemKey}`.localeCompare(`${b.scope}:${b.itemKey}`),
  );
}
async function resolvePizza(
  ctx: QueryCtx,
  input: BagInput,
  primary: ValidProduct,
  unit: string,
) {
  const selected = input.pizza;
  if (!selected) return null;
  if (selected.previewComplements.length) fail("bag_unapproved_preview");
  if (
    selected.flavorKeys.length !== (selected.mode === "double" ? 2 : 1) ||
    selected.flavorKeys[0] !== input.productKey
  )
    fail("bag_invalid_flavors");
  if (selected.mode === "single" && selected.removed.flavor2.length)
    fail("bag_invalid_removal");
  const flavors: NonNullable<BagResolvedItem["pizza"]>["flavors"] = [];
  let primaryConfig: Doc<"pizzaConfigurations"> | null = null;
  for (const [index, key] of selected.flavorKeys.entries()) {
    const current = index === 0 ? primary : await validProduct(ctx, key, unit);
    const config = await ctx.db
      .query("pizzaConfigurations")
      .withIndex("by_product", (q) => q.eq("productId", current.product._id))
      .unique();
    if (
      !config?.active ||
      !config.allowedSizes.includes(selected.size) ||
      config.maxFlavorsBySize[selected.size] < selected.flavorKeys.length ||
      (selected.mode === "double" && !config.secondFlavorAllowed)
    )
      fail("bag_pizza_unavailable");
    if (
      selected.mode === "double" &&
      config.pricingPolicy !== "media_arredondada_050"
    )
      fail("bag_pizza_unavailable");
    if (primaryConfig && config.pizzaKind !== primaryConfig.pizzaKind)
      fail("bag_incompatible_flavors");
    primaryConfig ??= config;
    const option = current.options.find(
      (option) =>
        option.optionType === "pizza_tamanho" &&
        option.metadata?.size === selected.size,
    );
    if (!option || !isOptionCommerciallySellable(option))
      fail("bag_option_unavailable");
    const groups = await groupsFor(ctx, current.product);
    const allowed = groups
      .filter((group) => group.rules?.interactionType === "removal")
      .flatMap((group) => group.items.filter(isComplementItemSellable));
    const removed = selected.removed[index === 0 ? "flavor1" : "flavor2"];
    const removals = removed.map((name) => {
      const item = allowed.find(
        (item) => normalize(item.name) === normalize(name),
      );
      if (!item) fail("bag_invalid_removal");
      return {
        id: item._id,
        key: item.documentKey,
        name: item.name,
        version: item.version,
      };
    });
    if (new Set(removals.map((item) => item.id)).size !== removals.length)
      fail("bag_invalid_removal");
    const removalGroups = groups.filter(
      (group) => group.rules?.interactionType === "removal",
    );
    validateComplementSelections({
      groups: removalGroups,
      selections: removalGroups.flatMap((group) =>
        group.items.flatMap((item) => {
          const explicit = removals.some((removed) => removed.id === item._id);
          const legacy =
            index === 0
              ? input.complements.find(
                  (selected) =>
                    selected.key === item.documentKey ||
                    selected.key === String(item._id),
                )
              : undefined;
          if (explicit && legacy) fail("bag_duplicate_complement");
          return explicit || legacy
            ? [
                {
                  groupDocumentKey: group.documentKey,
                  itemDocumentKey: item.documentKey,
                  quantity: explicit ? 1 : legacy!.quantity,
                },
              ]
            : [];
        }),
      ),
    });
    flavors.push({
      id: current.product._id,
      key: current.product.documentKey ?? String(current.product._id),
      name: current.product.name,
      description:
        current.product.description ?? current.product.shortDescription ?? "",
      unitCents: cents(option.price),
      productVersion: current.product.version ?? "legacy",
      configurationVersion: config.version,
      availabilityVersion: current.availabilityVersion,
      option: optionSnapshot(option),
      removals: removals.sort((a, b) => a.key.localeCompare(b.key)),
    });
  }
  if (!primaryConfig) fail("bag_pizza_unavailable");
  const calculated = calculatePizzaPrice({
    config: primaryConfig,
    size: selected.size,
    flavors: flavors.map((flavor) => ({
      documentKey: flavor.key,
      name: flavor.name,
      price: flavor.unitCents / 100,
      priceStatus: "confirmado",
    })),
  });
  if (!calculated.sellable) fail("bag_invalid_price");
  return {
    pizza: {
      size: selected.size,
      kind: primaryConfig.pizzaKind,
      policy: primaryConfig.pricingPolicy,
      flavors,
      border: await resolveUpgrade(ctx, primary.product, selected.borderKey),
    },
    baseCents: cents(calculated.price),
  };
}
export async function resolveOperationalItem(
  ctx: QueryCtx,
  input: BagInput,
  unit: string = "matriz",
  allowSupplies = false,
): Promise<BagResolvedItem> {
  if (!unit || unit === "*") fail("bag_invalid_item");
  if (
    !input.itemKey ||
    input.itemKey.length > 16384 ||
    input.note.length > 2000 ||
    input.complements.length > 200 ||
    input.productKey.length > 200
  )
    fail("bag_invalid_item");
  const primary = await validProduct(ctx, input.productKey, unit, allowSupplies),
    { product, category, options } = primary;
  if (!isValidSaleQuantity(input.quantity, product.saleUnit))
    fail("bag_invalid_quantity");
  const pizza = await resolvePizza(ctx, input, primary, unit);
  let option: Doc<"productOptions"> | undefined,
    baseCents: number,
    legacySizeLabel: string | null = null;
  if (pizza) {
    if (
      input.optionKey !== null ||
      input.legacySizeIndex !== null ||
      input.upgradeKey !== null
    )
      fail("bag_invalid_item");
    baseCents = pizza.baseCents;
  } else {
    const config = await ctx.db
      .query("pizzaConfigurations")
      .withIndex("by_product", (q) => q.eq("productId", product._id))
      .unique();
    if (config) fail("bag_pizza_configuration_required");
    if (input.optionKey)
      option = options.find(
        (candidate) =>
          candidate.documentKey === input.optionKey ||
          String(candidate._id) === input.optionKey,
      );
    else if (options.length === 1) option = options[0];
    if (input.optionKey && !option) fail("bag_option_unavailable");
    if (option) {
      if (
        !isOptionCommerciallySellable(option) ||
        input.legacySizeIndex !== null
      )
        fail("bag_option_unavailable");
      baseCents = cents(option.price);
    } else {
      if (options.length) fail("bag_option_required");
      if (hasConfirmedPrice(product.priceStatus, product.basePrice))
        baseCents = cents(product.basePrice);
      else if (
        product.priceStatus === undefined &&
        hasLegacyPrice(product.price)
      )
        baseCents = cents(product.price);
      else fail("bag_invalid_price");
      if (input.legacySizeIndex !== null) {
        if (
          product.documentKey ||
          !Number.isInteger(input.legacySizeIndex) ||
          !product.sizes?.[input.legacySizeIndex]
        )
          fail("bag_option_unavailable");
        const legacy = product.sizes[input.legacySizeIndex];
        baseCents += cents(legacy.extraPrice);
        legacySizeLabel = legacy.label;
      } else if (
        !product.documentKey &&
        product.hasSizes &&
        product.sizes?.length
      )
        fail("bag_option_required");
    }
  }
  const complements = await resolveComplements(ctx, product, input);
  const upgrade = await resolveUpgrade(ctx, product, input.upgradeKey);
  const unitCents =
    baseCents +
    complements.reduce((sum, item) => sum + item.unitCents * item.quantity, 0) +
    (upgrade?.amountCents ?? 0) +
    (pizza?.pizza.border?.amountCents ?? 0);
  const totalCents = saleTotalCents(
    unitCents,
    input.quantity,
    product.saleUnit,
  );
  if (
    !Number.isSafeInteger(unitCents) ||
    unitCents < 0 ||
    !Number.isSafeInteger(totalCents)
  )
    fail("bag_invalid_price");
  const name = pizza
    ? `Pizza ${pizza.pizza.size} - ${pizza.pizza.flavors.map((flavor) => flavor.name.replace(/^pizza\s+/i, "")).join(" / ")}`
    : product.name;
  return {
    itemKey: input.itemKey,
    productId: product._id,
    productKey: product.documentKey ?? String(product._id),
    name,
    description: product.description ?? product.shortDescription ?? "",
    categoryId: category._id,
    categoryName: category.name,
    productVersion: product.version ?? "legacy",
    categoryVersion: category.version ?? "legacy",
    origin: product.origin ?? null,
    productionSector: product.productionSector ?? null,
    documentVersion: product.documentVersion ?? null,
    availabilityVersion: primary.availabilityVersion,
    quantity: input.quantity,
    ...(product.saleUnit ? { saleUnit: product.saleUnit } : {}),
    note: input.note.trim(),
    option: option ? optionSnapshot(option) : null,
    legacySizeLabel,
    baseCents,
    unitCents,
    totalCents,
    complements,
    upgrade,
    pizza: pizza?.pizza ?? null,
  };
}
export async function resolveCampaignComponent(
  ctx: QueryCtx,
  { productId, input }: CampaignCombo["items"][number],
) {
  if (
    !Number.isInteger(input.quantity) ||
    input.quantity < 1 ||
    input.quantity > 99 ||
    input.campaignClickId
  )
    fail("bag_invalid_quantity");
  const resolved = await resolveOperationalItem(ctx, input);
  if (resolved.productId !== productId || resolved.saleUnit === "kg")
    fail("bag_product_unavailable");
  return resolved;
}

export async function resolveCampaignCombo(
  ctx: QueryCtx,
  combo: CampaignCombo,
) {
  if (
    combo.items.length > 40 ||
    combo.items.reduce((count, line) => count + line.input.quantity, 0) < 2 ||
    (combo.fixedCents !== undefined &&
      (!Number.isSafeInteger(combo.fixedCents) || combo.fixedCents < 1))
  )
    fail("bag_invalid_item");
  const items = await Promise.all(
    combo.items.map((line) => resolveCampaignComponent(ctx, line)),
  );
  const fullPrice = items.reduce((sum, item) => sum + item.totalCents, 0);
  if (!Number.isSafeInteger(fullPrice)) fail("bag_invalid_price");
  return { items, totalCents: combo.fixedCents ?? fullPrice };
}

async function expandCampaignCombo(ctx: QueryCtx, input: BagInput) {
  const click = input.campaignClickId
    ? await ctx.db.get(input.campaignClickId)
    : null;
  if (
    !click ||
    click.unit !== "matriz" ||
    click.requestId ||
    click.comboVersion === undefined ||
    input.itemKey !== campaignComboBagKey(click._id) ||
    !Number.isInteger(input.quantity) ||
    input.quantity < 1 ||
    input.quantity > 99
  )
    fail("bag_campaign_combo_unavailable");
  const campaign = await ctx.db.get(click.campaignId);
  const board = await ctx.db
    .query("catalogCampaignBoards")
    .withIndex("by_unit", (q) => q.eq("unit", "matriz"))
    .unique();
  if (
    !board?.enabled ||
    !campaign?.combo ||
    !campaign.enabled ||
    campaign.unit !== click.unit ||
    campaign.version !== click.comboVersion ||
    !campaignRunsOn(campaign, campaignDay()) ||
    !campaign.slots.some(
      (slot) => slot.enabled && slot.assetId === click.assetId,
    )
  )
    fail("bag_campaign_combo_unavailable");
  const combo = await resolveCampaignCombo(ctx, campaign.combo);
  const rawWeights = combo.items.map((line) => line.totalCents);
  const amounts = allocateCents(
    combo.totalCents,
    rawWeights.some(Boolean)
      ? rawWeights
      : combo.items.map((line) => line.quantity),
  );
  const prefix = campaignComboItemPrefix(input.itemKey);
  const items = combo.items.flatMap((item, index) => {
    const centsPerUnit = Math.floor(amounts[index] / item.quantity);
    const remainder = amounts[index] % item.quantity;
    // Split only when needed so both the line subtotal and its integer unit price stay exact.
    return [item.quantity - remainder, remainder].flatMap(
      (units, extraCent) => {
        if (!units) return [];
        const unitCents = centsPerUnit + extraCent;
        const quantity = units * input.quantity;
        return [
          {
            ...item,
            itemKey: `${prefix}${index}:${extraCent}`,
            unitCents,
            quantity,
            totalCents: saleTotalCents(unitCents, quantity, item.saleUnit),
          },
        ];
      },
    );
  });
  return { items, unitCents: combo.totalCents };
}

export async function resolveBag(
  ctx: QueryCtx,
  inputs: BagInput[],
  contextVersion: number,
): Promise<BagProjection> {
  if (
    !inputs.length ||
    inputs.length > 100 ||
    new Set(inputs.map((item) => item.itemKey)).size !== inputs.length
  )
    fail("bag_invalid_items");
  const items: BagResolvedItem[] = [],
    issues: BagProjection["issues"] = [];
  let comboPriceChanged = false;
  for (const input of inputs) {
    try {
      if (input.productKey === campaignComboProductKey) {
        const combo = await expandCampaignCombo(ctx, input);
        items.push(...combo.items);
        comboPriceChanged ||= combo.unitCents !== input.expectedUnitCents;
        continue;
      }
      if (input.itemKey.startsWith(campaignComboBagKey("")))
        fail("bag_invalid_item");
      items.push(await resolveOperationalItem(ctx, input));
    } catch (error) {
      if (
        !(error instanceof ConvexError) &&
        !(
          error instanceof Error &&
          /^(quantidade_|grupo_|selecao_|complemento_|maximo_|pizza_|tamanho_|segundo_|sabor_)/.test(
            error.message,
          )
        )
      )
        throw error;
      const isCombo = input.productKey === campaignComboProductKey;
      const product = isCombo
        ? null
        : await productByKey(ctx, input.productKey);
      issues.push({
        itemKey: input.itemKey,
        productName: product?.name ?? (isCombo ? "Combo" : "Produto"),
        code: error instanceof ConvexError ? String(error.data) : error.message,
      });
    }
  }
  if (items.length > 100) fail("bag_invalid_items");
  const sum = items.reduce((total, item) => total + item.totalCents, 0);
  if (!Number.isSafeInteger(sum)) fail("bag_invalid_price");
  const payload = {
    contractVersion: "catalog-checkout-bag-v2" as const,
    unit: "matriz" as const,
    contextVersion,
    items,
    issues,
    subtotalCents: issues.length ? null : sum,
  };
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const conditionsHash = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return {
    ...payload,
    conditionsHash,
    priceChanged:
      comboPriceChanged ||
      items.some(
        (item) =>
          !item.itemKey.startsWith(campaignComboBagKey("")) &&
          item.unitCents !==
            inputs.find((input) => input.itemKey === item.itemKey)
              ?.expectedUnitCents,
      ),
  };
}
