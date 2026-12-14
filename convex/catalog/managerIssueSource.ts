import type { QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import {
  hasConfirmedPrice,
  hasLegacyPrice,
  isComplementItemSellable,
  isOptionCommerciallySellable,
  isUpgradeSellable,
} from "./helpers";
import {
  alvoradaProducts,
  managerDocumentPendingIssues,
  managerPhotoPendingIds,
  managerVolumePendingIds,
} from "./alvoradaCatalogData";
import { recordedDay, type ManagerIssue } from "./managerIssueContracts";

// Shared source of automatic observations; closure never overrides a live condition.
export async function collectCatalogIssues(ctx: Pick<QueryCtx, "db">) {
  // These independent reads cover the same complete source as the former
  // per-product queries. No pagination cap may hide an automatic condition.
  const [
    products,
    operators,
    availabilityRows,
    optionRows,
    linkRows,
    groupRows,
    itemRows,
    upgradeLinkRows,
    upgradeRows,
    pizzaRows,
  ] = await Promise.all([
    ctx.db.query("products").collect(),
    ctx.db.query("operators").collect(),
    ctx.db
      .query("productUnitAvailability")
      .withIndex("by_unit_available", (q) => q.eq("unit", "matriz"))
      .collect(),
    ctx.db
      .query("productOptions")
      .filter((q) => q.eq(q.field("active"), true))
      .collect(),
    ctx.db
      .query("productComplementGroups")
      .filter((q) => q.eq(q.field("active"), true))
      .collect(),
    ctx.db.query("complementGroups").collect(),
    ctx.db
      .query("complementItems")
      .filter((q) => q.eq(q.field("active"), true))
      .collect(),
    ctx.db
      .query("productUpgrades")
      .filter((q) => q.eq(q.field("active"), true))
      .collect(),
    ctx.db.query("commercialUpgrades").collect(),
    ctx.db.query("pizzaConfigurations").collect(),
  ]);
  function grouped<T>(values: T[], key: (value: T) => string) {
    const groups = new Map<string, T[]>();
    for (const value of values) {
      const id = key(value),
        group = groups.get(id) ?? [];
      group.push(value);
      groups.set(id, group);
    }
    return groups;
  }
  // collect() is in creation order; stable displayOrder sorting retains the
  // tie order of the original product/group display-order indexes.
  const ordered = <T extends { displayOrder: number }>(values: T[]) =>
    values.sort((a, b) => a.displayOrder - b.displayOrder);
  const availabilityByProduct = grouped(
    availabilityRows.filter((row) => row.active),
    (row) => row.productId,
  );
  const optionsByProduct = grouped(ordered(optionRows), (row) => row.productId);
  const linksByProduct = grouped(ordered(linkRows), (row) => row.productId);
  const itemsByGroup = grouped(ordered(itemRows), (row) => row.groupId);
  const upgradesByProduct = grouped(
    ordered(upgradeLinkRows),
    (row) => row.productId,
  );
  const groupsById = new Map(groupRows.map((row) => [row._id, row]));
  const upgradesById = new Map(upgradeRows.map((row) => [row._id, row]));
  const pizzasByProduct = grouped(pizzaRows, (row) => row.productId);
  const rows: {
    productId: Id<"products"> | null;
    productKey: string;
    name: string;
    active: boolean;
    notes: string[];
    issues: ManagerIssue[];
  }[] = [];
  for (const product of products) {
    const notes = new Set<string>();
    const availability = availabilityByProduct.get(product._id) ?? [];
    if (product.active && !availability.length)
      notes.add("Disponibilidade da Matriz pendente de conferência.");
    if (availability.length > 1)
      notes.add(
        "Mais de uma configuração ativa de disponibilidade; conferir os vínculos.",
      );
    const options = optionsByProduct.get(product._id) ?? [];
    if (
      options.some(
        (option) => !hasConfirmedPrice(option.priceStatus, option.price),
      )
    )
      notes.add("Opção sem preço confirmado.");
    if (
      !options.some(isOptionCommerciallySellable) &&
      !hasConfirmedPrice(product.priceStatus, product.basePrice) &&
      !(product.priceStatus === undefined && hasLegacyPrice(product.price))
    )
      notes.add("Produto sem preço confirmado.");
    const links = linksByProduct.get(product._id) ?? [];
    for (const link of links) {
      const group = groupsById.get(link.groupId);
      if (!group?.active) {
        notes.add("Grupo de personalização vinculado indisponível.");
        continue;
      }
      const items = itemsByGroup.get(group._id) ?? [];
      if (
        items.some((item) => !isComplementItemSellable(item)) ||
        (group.required && !items.length)
      )
        notes.add("Personalização vinculada pendente de confirmação.");
    }
    const upgrades = upgradesByProduct.get(product._id) ?? [];
    for (const link of upgrades) {
      const upgrade = upgradesById.get(link.upgradeId);
      if (!upgrade || !isUpgradeSellable(upgrade))
        notes.add("Upgrade ou borda vinculados pendentes de confirmação.");
    }
    const configurations = pizzasByProduct.get(product._id) ?? [];
    // Preserve Convex's original unique() failure for inconsistent duplicates.
    const pizza =
      configurations.length > 1
        ? await ctx.db
            .query("pizzaConfigurations")
            .withIndex("by_product", (q) => q.eq("productId", product._id))
            .unique()
        : (configurations[0] ?? null);
    if (
      pizza &&
      (!pizza.active ||
        (pizza.secondFlavorAllowed &&
          pizza.pricingPolicy === "pendente_validacao"))
    )
      notes.add("Configuração da pizza pendente de confirmação.");
    const source = alvoradaProducts.find(
      (source) => source.documentKey === product.documentKey,
    );
    if (
      product.migrationStatus === "aplicado_com_pendencias" &&
      source?.pendingReason &&
      (!source.pendingReason.startsWith("Preço provisório") ||
        product.basePrice === source.basePrice)
    )
      notes.add(source.pendingReason);
    if (
      managerVolumePendingIds.includes(product.documentalId ?? "") &&
      !/\d[\d,.]*\s*(ml|l|litro)/i.test(product.name)
    )
      notes.add("Conferir o volume da embalagem.");
    if (
      managerPhotoPendingIds.includes(product.documentalId ?? "") &&
      !product.imageUrl
    )
      notes.add("Foto do produto pendente.");
    if (
      product.documentalId === "BEB-004" &&
      product.imageUrl !==
        "/catalog/bebidas/lote-295/lindagua-com-gas-500ml-foto-real-v1.jpg"
    )
      notes.add(
        "Conferir a apresentação da foto da água com gás nas opções da Água Mineral.",
      );
    const operator = operators.find(
      (operator) =>
        operator.operatorId === product.createdBy ||
        String(operator._id) === product.createdBy,
    );
    const collaboratorId = operator?.operatorId ?? "unknown";
    const collaborator = operator?.name ?? "Não informado";
    const date = recordedDay(product.createdAt ?? product._creationTime);
    const issues = [...notes].map((note): ManagerIssue => ({
      origin:
        note.startsWith("Foto") || note.includes("apresentação da foto")
          ? "fotos"
          : note.includes("volume da embalagem")
            ? "volumes"
            : note.includes("preço") || note.includes("Preço provisório")
              ? "precos"
              : note.includes("disponibilidade") ||
                  note.startsWith("Disponibilidade")
                ? "disponibilidade"
                : "personalizacao",
      note,
      date,
      collaboratorId,
      collaborator,
    }));
    if (issues.length)
      rows.push({
        productId: product._id,
        productKey: product.documentKey ?? String(product._id),
        name: product.name,
        active: product.active,
        notes: [...notes],
        issues,
      });
  }
  for (const pending of managerDocumentPendingIssues) {
    rows.push({
      productId: null,
      productKey: pending.key,
      name: pending.name,
      active: false,
      notes: [pending.note],
      issues: [
        {
          origin: "cadastro",
          note: pending.note,
          date: pending.date,
          collaboratorId: "unknown",
          collaborator: "Não informado",
        },
      ],
    });
  }
  return rows;
}
