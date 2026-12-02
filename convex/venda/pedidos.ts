import { isValidSaleQuantity, saleTotalCents } from "../catalog/saleQuantity";
import { productCanAppearInSale, supportsInternalSupplies } from "../catalog/productClassContracts";
import { effectiveUnitPrices } from "../catalog/unitProductPrices";
import {
  orderTotalsWithDelivery,
  storedDeliveryCents,
} from "../operations/orderDeliveryFees";
import { isOpenOrderDraft } from "./orderDraft";
import { hasReceivedDeliveryProblems } from "../operations/receivedDelivery";
import {
  legacyScope,
  authorizeLegacy,
  scopedLegacyOrder,
  scopedLegacyItem,
  assertLegacyWorkflow,
  legacyOrderSummary,
} from "./legacyAccess";
import { mutation, query } from "../_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel.d.ts";
import { authorize } from "./presencialUtils";
import { enqueuePresencialItems } from "./presencialPreparation";
import {
  buildCatalogCartItemSnapshot,
  calculatePizzaPrice,
  hasConfirmedPrice,
  isComplementItemSellable,
  isUpgradeSellable,
  validateComplementSelections,
  type PizzaSize,
} from "../catalog/helpers";

export function isLegacyProductPrice(
  price: number | undefined,
): price is number {
  return typeof price === "number" && Number.isFinite(price);
}

const pizzaSizeValidator = v.union(
  v.literal("P"),
  v.literal("M"),
  v.literal("G"),
);

const catalogSelectionValidator = v.object({
  selectedOptionId: v.optional(v.id("productOptions")),
  complementSelections: v.optional(
    v.array(
      v.object({
        groupId: v.id("complementGroups"),
        itemId: v.id("complementItems"),
        quantity: v.number(),
        clientUnitPrice: v.optional(v.number()),
      }),
    ),
  ),
  upgradeId: v.optional(v.id("commercialUpgrades")),
  pizza: v.optional(
    v.object({
      size: pizzaSizeValidator,
      flavorProductIds: v.array(v.id("products")),
    }),
  ),
  clientUnitPrice: v.optional(v.number()),
  clientItemTotal: v.optional(v.number()),
});

function assertSameNumber(
  expected: number,
  received: number | undefined,
  code: string,
) {
  if (received !== undefined && Math.abs(expected - received) > 0.001) {
    throw new ConvexError({
      message: "Preco enviado pelo cliente diverge do valor autoritativo",
      code,
    });
  }
}

async function gerarNumeroPedido(
  ctx: QueryCtx | MutationCtx,
  unit: string,
): Promise<string> {
  const ultimo = await ctx.db
    .query("pedidos")
    .withIndex("by_unit_numero", (q) => q.eq("unit", unit))
    .order("desc")
    .first();
  const proximo = ultimo ? parseInt(ultimo.numero, 10) + 1 : 1;
  return String(proximo).padStart(6, "0");
}

async function resolverOperadorNome(
  ctx: QueryCtx | MutationCtx,
  operadorId: Id<"operators">,
): Promise<string> {
  const op = await ctx.db.get(operadorId);
  if (!op)
    throw new ConvexError({
      message: "Operador não encontrado",
      code: "NOT_FOUND",
    });
  if (!op.active)
    throw new ConvexError({ message: "Operador inativo", code: "FORBIDDEN" });
  return op.name;
}

async function registrarEvento(
  ctx: MutationCtx,
  args: {
    pedidoId: Id<"pedidos">;
    unit: string;
    tipo: string;
    categoria: "operacional" | "financeiro";
    operadorId: Id<"operators">;
    operadorNomeSnapshot: string;
    payload?: Record<string, unknown>;
  },
): Promise<void> {
  await ctx.db.insert("eventosPedido", {
    pedidoId: args.pedidoId,
    unit: args.unit,
    tipo: args.tipo,
    categoria: args.categoria,
    operadorId: args.operadorId,
    operadorNomeSnapshot: args.operadorNomeSnapshot,
    payload: args.payload ? JSON.stringify(args.payload) : undefined,
    timestamp: new Date().toISOString(),
  });
}

async function recalcularTotais(
  ctx: MutationCtx,
  pedidoId: Id<"pedidos">,
): Promise<void> {
  const pedido = await ctx.db.get(pedidoId);
  if (!pedido) return;
  const itens = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", pedidoId))
    .collect();
  const totalBruto = itens
    .filter((i) => i.statusEntidade === "ativo")
    .reduce((acc, i) => acc + i.subtotal, 0);
  const desconto = pedido.desconto ?? 0;
  await ctx.db.patch(
    pedidoId,
    orderTotalsWithDelivery(
      Math.round(totalBruto * 100),
      Math.round(desconto * 100),
      storedDeliveryCents(pedido),
    ),
  );
}

type CatalogSelections = {
  selectedOptionId?: Id<"productOptions">;
  complementSelections?: Array<{
    groupId: Id<"complementGroups">;
    itemId: Id<"complementItems">;
    quantity: number;
    clientUnitPrice?: number;
  }>;
  upgradeId?: Id<"commercialUpgrades">;
  pizza?: {
    size: PizzaSize;
    flavorProductIds: Id<"products">[];
  };
  clientUnitPrice?: number;
  clientItemTotal?: number;
};

async function listarOpcoesAtivasDoProduto(
  ctx: QueryCtx | MutationCtx,
  productId: Id<"products">,
) {
  return (
    await ctx.db
      .query("productOptions")
      .withIndex("by_product_active_order", (q) =>
        q.eq("productId", productId).eq("active", true),
      )
      .collect()
  ).sort((a, b) => a.displayOrder - b.displayOrder);
}

async function resolverOpcaoProduto(
  ctx: QueryCtx | MutationCtx,
  args: {
    product: Doc<"products">;
    unit: string;
    selectedOptionId?: Id<"productOptions">;
    pizzaSize?: PizzaSize;
  },
) {
  const originalOptions = await listarOpcoesAtivasDoProduto(ctx, args.product._id);
  const { options } = await effectiveUnitPrices(ctx, args.unit, args.product, originalOptions);
  if (args.selectedOptionId) {
    const stored = await ctx.db.get(args.selectedOptionId);
    if (!stored)
      throw new ConvexError({
        message: "Opcao nao encontrada",
        code: "NOT_FOUND",
      });
    if (stored.productId !== args.product._id) {
      throw new ConvexError({
        message: "Opcao nao pertence ao produto",
        code: "BAD_REQUEST",
      });
    }
    const selected = options.find(option => option._id === stored._id);
    if (
      !selected?.active ||
      !selected.sellable ||
      !hasConfirmedPrice(selected.priceStatus, selected.price)
    ) {
      throw new ConvexError({
        message: "Opcao indisponivel para venda",
        code: "BAD_REQUEST",
      });
    }
    if (args.pizzaSize && selected.metadata?.size !== args.pizzaSize) {
      throw new ConvexError({
        message: "Opcao de pizza nao corresponde ao tamanho escolhido",
        code: "BAD_REQUEST",
      });
    }
    return selected;
  }

  if (args.pizzaSize) {
    const selected = options.find(
      (option) =>
        option.optionType === "pizza_tamanho" &&
        option.metadata?.size === args.pizzaSize &&
        option.sellable &&
        hasConfirmedPrice(option.priceStatus, option.price),
    );
    if (!selected)
      throw new ConvexError({
        message: "Tamanho de pizza indisponivel",
        code: "BAD_REQUEST",
      });
    return selected;
  }

  if (options.length === 0) return null;
  const sellableOptions = options.filter(
    (option) =>
      option.sellable && hasConfirmedPrice(option.priceStatus, option.price),
  );
  if (sellableOptions.length === 1) return sellableOptions[0];
  throw new ConvexError({
    message: "Opcao do produto deve ser informada",
    code: "BAD_REQUEST",
  });
}

async function resolverConfiguracaoPizza(
  ctx: QueryCtx | MutationCtx,
  productId: Id<"products">,
) {
  const config = await ctx.db
    .query("pizzaConfigurations")
    .withIndex("by_product", (q) => q.eq("productId", productId))
    .first();
  return config?.active ? config : null;
}

export async function resolverSnapshotCatalogo(
  ctx: MutationCtx,
  args: {
    pedidoId: Id<"pedidos">;
    produtoId: Id<"products">;
    quantidade: number;
    observacaoItem?: string;
    selections: CatalogSelections;
  },
) {
  const [master, pedido] = await Promise.all([ctx.db.get(args.produtoId), ctx.db.get(args.pedidoId)]);
  if (!isValidSaleQuantity(args.quantidade, master?.saleUnit)) {
    throw new ConvexError({
      message: "Quantidade deve ser maior que zero",
      code: "BAD_REQUEST",
    });
  }

  if (!master || !pedido)
    throw new ConvexError({
      message: "Produto nao encontrado",
      code: "NOT_FOUND",
    });
  if (!master.active || !productCanAppearInSale(master, supportsInternalSupplies(pedido)))
    throw new ConvexError({ message: "Produto inativo", code: "BAD_REQUEST" });
  const { product: produto } = await effectiveUnitPrices(ctx, pedido.unit, master, []);
  if (!produto.documentKey) {
    throw new ConvexError({
      message: "Produto sem documentKey para catalogo estruturado",
      code: "BAD_REQUEST",
    });
  }

  const categoria = await ctx.db.get(produto.categoryId);
  if (categoria && !categoria.active) {
    throw new ConvexError({
      message: "Categoria inativa",
      code: "BAD_REQUEST",
    });
  }

  let selectedOption = await resolverOpcaoProduto(ctx, {
    product: master,
    unit: pedido.unit,
    selectedOptionId: args.selections.selectedOptionId,
    pizzaSize: args.selections.pizza?.size,
  });
  let unitPrice = selectedOption?.price;
  let pizzaSnapshot:
    | {
        size: PizzaSize;
        firstFlavorProductId?: Id<"products">;
        firstFlavorDocumentKey: string;
        firstFlavorNameSnapshot: string;
        secondFlavorProductId?: Id<"products">;
        secondFlavorDocumentKey?: string;
        secondFlavorNameSnapshot?: string;
        maxFlavorsForSize: number;
        pricingPolicy: "pendente_validacao" | "media_arredondada_050";
        priceStatus: "confirmado" | "pendente" | "aguardando_confirmacao";
      }
    | undefined;

  if (args.selections.pizza) {
    const config = await resolverConfiguracaoPizza(ctx, args.produtoId);
    if (!config)
      throw new ConvexError({
        message: "Configuracao de pizza nao encontrada",
        code: "BAD_REQUEST",
      });
    if (args.selections.pizza.flavorProductIds.length < 1) {
      throw new ConvexError({
        message: "Pizza exige ao menos um sabor",
        code: "BAD_REQUEST",
      });
    }
    if (args.selections.pizza.flavorProductIds[0] !== args.produtoId) {
      throw new ConvexError({
        message: "Primeiro sabor deve ser o produto escolhido",
        code: "BAD_REQUEST",
      });
    }

    const flavors = await Promise.all(
      args.selections.pizza.flavorProductIds.map(async (flavorProductId) => {
        const flavor = await ctx.db.get(flavorProductId);
        if (!flavor || !flavor.active || !flavor.documentKey || !productCanAppearInSale(flavor)) {
          throw new ConvexError({
            message: "Sabor de pizza indisponivel",
            code: "BAD_REQUEST",
          });
        }
        const option = await resolverOpcaoProduto(ctx, {
          product: flavor,
          unit: pedido.unit,
          pizzaSize: args.selections.pizza!.size,
        });
        if (!option || option.optionType !== "pizza_tamanho") {
          throw new ConvexError({
            message: "Sabor sem tamanho de pizza vendavel",
            code: "BAD_REQUEST",
          });
        }
        return {
          product: flavor,
          option,
          documentKey: flavor.documentKey,
          name: flavor.name,
          price: option.price,
          priceStatus: option.priceStatus,
        };
      }),
    );

    const price = calculatePizzaPrice({
      config: {
        active: config.active,
        allowedSizes: config.allowedSizes as PizzaSize[],
        maxFlavorsBySize: config.maxFlavorsBySize,
        secondFlavorAllowed: config.secondFlavorAllowed,
        pricingPolicy: config.pricingPolicy,
      },
      size: args.selections.pizza.size,
      flavors,
    });
    if (!price.sellable || !hasConfirmedPrice(price.priceStatus, price.price)) {
      throw new ConvexError({
        message: "Pizza indisponivel pela politica de preco atual",
        code: "BAD_REQUEST",
      });
    }

    selectedOption = flavors[0].option;
    unitPrice = price.price;
    const [firstFlavor, secondFlavor] = flavors;
    pizzaSnapshot = {
      size: args.selections.pizza.size,
      firstFlavorProductId: firstFlavor.product._id,
      firstFlavorDocumentKey: firstFlavor.product.documentKey!,
      firstFlavorNameSnapshot: firstFlavor.product.name,
      secondFlavorProductId: secondFlavor?.product._id,
      secondFlavorDocumentKey: secondFlavor?.product.documentKey,
      secondFlavorNameSnapshot: secondFlavor?.product.name,
      maxFlavorsForSize: config.maxFlavorsBySize[args.selections.pizza.size],
      pricingPolicy: config.pricingPolicy,
      priceStatus: price.priceStatus,
    };
  }

  if (!hasConfirmedPrice(selectedOption?.priceStatus, unitPrice)) {
    if (hasConfirmedPrice(produto.priceStatus, produto.basePrice)) {
      unitPrice = produto.basePrice;
    } else if (
      produto.priceStatus === undefined &&
      isLegacyProductPrice(produto.price)
    ) {
      unitPrice = produto.price;
    } else {
      throw new ConvexError({
        message: "Produto sem preco confirmado",
        code: "BAD_REQUEST",
      });
    }
  }
  if (unitPrice === undefined) {
    throw new ConvexError({
      message: "Produto sem preco confirmado",
      code: "BAD_REQUEST",
    });
  }
  const resolvedUnitPrice = unitPrice;
  assertSameNumber(
    resolvedUnitPrice,
    args.selections.clientUnitPrice,
    "BAD_REQUEST",
  );

  const productGroupLinks = (
    await ctx.db
      .query("productComplementGroups")
      .withIndex("by_product_active_order", (q) =>
        q.eq("productId", args.produtoId).eq("active", true),
      )
      .collect()
  ).sort((a, b) => a.displayOrder - b.displayOrder);
  const groups = (
    await Promise.all(
      productGroupLinks.map(async (link) => {
        const group = await ctx.db.get(link.groupId);
        if (!group || !group.active) return null;
        const items = (
          await ctx.db
            .query("complementItems")
            .withIndex("by_group_active_order", (q) =>
              q.eq("groupId", group._id).eq("active", true),
            )
            .collect()
        ).sort((a, b) => a.displayOrder - b.displayOrder);
        return { ...group, items };
      }),
    )
  ).filter((group) => group !== null);

  const complementSelections = args.selections.complementSelections ?? [];
  validateComplementSelections({
    groups,
    selections: complementSelections.map((selection) => ({
      groupDocumentKey:
        groups.find((group) => group._id === selection.groupId)?.documentKey ??
        "",
      itemDocumentKey:
        groups
          .flatMap((group) => group.items)
          .find((item) => item._id === selection.itemId)?.documentKey ?? "",
      quantity: selection.quantity,
    })),
  });

  const complements = complementSelections.map((selection) => {
    const group = groups.find(
      (candidate) => candidate._id === selection.groupId,
    );
    if (!group)
      throw new ConvexError({
        message: "Grupo de complemento invalido",
        code: "BAD_REQUEST",
      });
    const item = group.items.find(
      (candidate) => candidate._id === selection.itemId,
    );
    if (!item)
      throw new ConvexError({
        message: "Complemento nao pertence ao grupo",
        code: "BAD_REQUEST",
      });
    if (!isComplementItemSellable(item)) {
      throw new ConvexError({
        message: "Complemento indisponivel",
        code: "BAD_REQUEST",
      });
    }
    assertSameNumber(item.price!, selection.clientUnitPrice, "BAD_REQUEST");
    return {
      groupId: group._id,
      groupDocumentKey: group.documentKey,
      groupNameSnapshot: group.name,
      itemId: item._id,
      itemDocumentKey: item.documentKey,
      itemNameSnapshot: item.name,
      quantity: selection.quantity,
      unitPrice: item.price,
      priceStatus: item.priceStatus,
    };
  });

  let upgrade:
    | {
        upgradeId: Id<"commercialUpgrades">;
        upgradeDocumentKey: string;
        nameSnapshot: string;
        price?: number;
        priceStatus: "confirmado" | "pendente" | "aguardando_confirmacao";
        operationalStatus: "pendente_modelagem" | "inativo" | "ativo";
      }
    | undefined;
  if (args.selections.upgradeId) {
    const link = (
      await ctx.db
        .query("productUpgrades")
        .withIndex("by_product_active_order", (q) =>
          q.eq("productId", args.produtoId).eq("active", true),
        )
        .collect()
    ).find((candidate) => candidate.upgradeId === args.selections.upgradeId);
    const upgradeDoc = await ctx.db.get(args.selections.upgradeId);
    if (!link || !upgradeDoc || !isUpgradeSellable(upgradeDoc)) {
      throw new ConvexError({
        message: "Upgrade indisponivel",
        code: "BAD_REQUEST",
      });
    }
    upgrade = {
      upgradeId: upgradeDoc._id,
      upgradeDocumentKey: upgradeDoc.documentKey,
      nameSnapshot: upgradeDoc.name,
      price: upgradeDoc.price,
      priceStatus: upgradeDoc.priceStatus,
      operationalStatus: upgradeDoc.operationalStatus,
    };
  }

  const complementsTotal = complements.reduce(
    (total, complement) =>
      total + (complement.unitPrice ?? 0) * complement.quantity,
    0,
  );
  const upgradeTotal = upgrade?.price ?? 0;
  const itemTotal =
    saleTotalCents(
      Math.round((resolvedUnitPrice + complementsTotal + upgradeTotal) * 100),
      args.quantidade,
      produto.saleUnit,
    ) / 100;
  assertSameNumber(itemTotal, args.selections.clientItemTotal, "BAD_REQUEST");

  const now = new Date().toISOString();
  const catalogSnapshot = buildCatalogCartItemSnapshot({
    cartItemId: `${args.pedidoId}:${args.produtoId}:${now}`,
    productId: produto._id,
    productDocumentKey: produto.documentKey,
    productNameSnapshot: produto.name,
    productDescriptionSnapshot: produto.description,
    categoryId: produto.categoryId,
    categoryDocumentKey: categoria?.documentKey,
    categoryNameSnapshot: categoria?.name,
    subcategorySnapshot: produto.subcategory,
    familySnapshot: produto.family,
    productOriginSnapshot: produto.origin ?? "produzido",
    productionSectorSnapshot: produto.productionSector,
    documentVersion: produto.documentVersion,
    quantity: args.quantidade,
    ...(produto.saleUnit ? { saleUnit: produto.saleUnit } : {}),
    selectedOption: selectedOption
      ? {
          optionId: selectedOption._id,
          optionDocumentKey: selectedOption.documentKey,
          code: selectedOption.code,
          label: selectedOption.label,
          optionType: selectedOption.optionType,
          price: selectedOption.price,
          priceStatus: selectedOption.priceStatus,
          metadata: selectedOption.metadata,
        }
      : undefined,
    pizzaConfiguration: pizzaSnapshot,
    complements,
    upgrade,
    customerNote: args.observacaoItem,
    unitPrice: resolvedUnitPrice,
    priceComponents: [
      {
        kind: selectedOption ? "opcao" : "produto",
        label: selectedOption?.label ?? produto.name,
        amount: resolvedUnitPrice,
        priceStatus: "confirmado",
        documentKey: selectedOption?.documentKey ?? produto.documentKey,
      },
      ...complements.map((complement) => ({
        kind: "complemento" as const,
        label: complement.itemNameSnapshot,
        amount: (complement.unitPrice ?? 0) * complement.quantity,
        priceStatus: complement.priceStatus,
        documentKey: complement.itemDocumentKey,
      })),
      ...(upgrade
        ? [
            {
              kind: "upgrade" as const,
              label: upgrade.nameSnapshot,
              amount: upgrade.price,
              priceStatus: upgrade.priceStatus,
              documentKey: upgrade.upgradeDocumentKey,
            },
          ]
        : []),
    ],
    itemTotal,
    createdAt: now,
    updatedAt: now,
  });

  return {
    produto,
    categoria,
    unitPrice: resolvedUnitPrice,
    itemTotal,
    catalogSnapshot,
    dataAdicionado: now,
  };
}

export const criarPedido = mutation({
  args: {
    ...legacyScope,
    canalOrigem: v.string(),
    modalidadeAtendimento: v.string(),
    operadorAberturaId: v.optional(v.id("operators")),
    clienteId: v.optional(v.id("clientes")),
    clienteNomeSnapshot: v.optional(v.string()),
    clienteNomeImpressaoSnapshot: v.optional(v.string()),
    clienteNomeEntregaSnapshot: v.optional(v.string()),
    clienteTelefoneSnapshot: v.optional(v.string()),
    clienteCpfSnapshot: v.optional(v.string()),
    mesaId: v.optional(v.string()),
    mesaNumeroSnapshot: v.optional(v.number()),
    observacoes: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ pedidoId: Id<"pedidos">; numero: string }> => {
    const actor = await authorizeLegacy(ctx, args, args.operadorAberturaId);
    const operadorNome = actor.name;
    if (args.clienteId) {
      const client = await ctx.db.get(args.clienteId);
      if (!client || client.unit !== args.unit)
        throw new ConvexError("client_forbidden");
    }
    const numero = await gerarNumeroPedido(ctx, args.unit);
    const pedidoId = await ctx.db.insert("pedidos", {
      numero,
      unit: args.unit,
      canalOrigem: args.canalOrigem,
      modalidadeAtendimento: args.modalidadeAtendimento,
      ...(args.unit === "matriz" && args.modalidadeAtendimento === "delivery"
        ? { deliveryFeeRequired: true }
        : {}),
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor._id,
      operadorAberturaNomeSnapshot: operadorNome,
      clienteId: args.clienteId,
      clienteNomeSnapshot: args.clienteNomeSnapshot,
      clienteNomeImpressaoSnapshot: args.clienteNomeImpressaoSnapshot,
      clienteNomeEntregaSnapshot: args.clienteNomeEntregaSnapshot,
      clienteTelefoneSnapshot: args.clienteTelefoneSnapshot,
      clienteCpfSnapshot: args.clienteCpfSnapshot,
      mesaId: args.mesaId,
      mesaNumeroSnapshot: args.mesaNumeroSnapshot,
      totalBruto: 0,
      totalLiquido: 0,
      observacoes: args.observacoes,
      dataAbertura: new Date().toISOString(),
    });
    await registrarEvento(ctx, {
      pedidoId,
      unit: args.unit,
      tipo: "pedido_criado",
      categoria: "operacional",
      operadorId: actor._id,
      operadorNomeSnapshot: operadorNome,
    });
    return { pedidoId, numero };
  },
});

export const adicionarItem = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
    produtoId: v.id("products"),
    quantidade: v.number(),
    observacaoItem: v.optional(v.string()),
    adicionais: v.optional(
      v.array(
        v.object({
          adicionalId: v.string(),
          nomeSnapshot: v.string(),
          precoSnapshot: v.number(),
          quantidade: v.number(),
        }),
      ),
    ),
    catalogSelections: v.optional(catalogSelectionValidator),
  },
  handler: async (ctx, input): Promise<Id<"itensPedido">> => {
    const actor = await authorizeLegacy(ctx, input, input.operadorId);
    const args = { ...input, operadorId: actor._id };
    const scopedOrder = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, scopedOrder);
    const pedido = scopedOrder;
    if (pedido.presencialComandaId) throw new ConvexError("mesas_registered");
    if (pedido.unit === "matriz" && pedido.adjustmentCancelled)
      throw new ConvexError("change_authorization_required");
    if (pedido.status !== "aberto" && pedido.status !== "reaberto")
      throw new ConvexError({
        message: "Pedido não está aberto para edição",
        code: "BAD_REQUEST",
      });
    const produto = await ctx.db.get(args.produtoId);
    if (!produto)
      throw new ConvexError({
        message: "Produto não encontrado",
        code: "NOT_FOUND",
      });
    if (!produto.active || !productCanAppearInSale(produto, supportsInternalSupplies(pedido)))
      throw new ConvexError({
        message: "Produto inativo",
        code: "BAD_REQUEST",
      });
    const categoria = await ctx.db.get(produto.categoryId);
    const operadorNome = actor.name;
    let precoProdutoSnapshot: number;
    let subtotal: number;
    let catalogSnapshot: Doc<"itensPedido">["catalogSnapshot"] | undefined;
    let dataAdicionado = new Date().toISOString();

    if (args.catalogSelections) {
      const resolved = await resolverSnapshotCatalogo(ctx, {
        pedidoId: args.pedidoId,
        produtoId: args.produtoId,
        quantidade: args.quantidade,
        observacaoItem: args.observacaoItem,
        selections: args.catalogSelections,
      });
      precoProdutoSnapshot = resolved.unitPrice;
      subtotal = resolved.itemTotal;
      catalogSnapshot = resolved.catalogSnapshot;
      dataAdicionado = resolved.dataAdicionado;
    } else {
      const { product: priced } = await effectiveUnitPrices(ctx, pedido.unit, produto, []);
      const price = priced === produto ? produto.price :
        hasConfirmedPrice(priced.priceStatus, priced.basePrice) ? priced.basePrice : undefined;
      if (!isLegacyProductPrice(price))
        throw new ConvexError({
          message: "Produto sem preço legado para venda operacional",
          code: "BAD_REQUEST",
        });
      const totalAdicionais = (args.adicionais ?? []).reduce(
        (acc, a) => acc + a.precoSnapshot * a.quantidade,
        0,
      );
      precoProdutoSnapshot = price;
      subtotal = price * args.quantidade + totalAdicionais;
    }
    const itemId = await ctx.db.insert("itensPedido", {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      produtoId: args.produtoId,
      nomeProdutoSnapshot: produto.name,
      precoProdutoSnapshot,
      categoriaProdutoSnapshot: categoria?.name ?? "",
      quantidade: args.quantidade,
      subtotal,
      adicionais: args.adicionais,
      catalogSnapshot,
      observacaoItem: args.observacaoItem,
      statusProducao: "aguardando",
      statusEntidade: "ativo",
      dataAdicionado,
    });
    await recalcularTotais(ctx, args.pedidoId);
    await registrarEvento(ctx, {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      tipo: "item_adicionado",
      categoria: "operacional",
      operadorId: args.operadorId,
      operadorNomeSnapshot: operadorNome,
      payload: { itemId, produto: produto.name, quantidade: args.quantidade },
    });
    return itemId;
  },
});

export async function removeOrderItem(
  ctx: MutationCtx,
  args: { itemId: Id<"itensPedido">; operadorId: Id<"operators"> },
): Promise<void> {
  const item = await ctx.db.get(args.itemId);
  if (!item)
    throw new ConvexError({
      message: "Item não encontrado",
      code: "NOT_FOUND",
    });
  const pedido = await ctx.db.get(item.pedidoId);
  if (!pedido)
    throw new ConvexError({
      message: "Pedido não encontrado",
      code: "NOT_FOUND",
    });
  if (pedido.presencialComandaId) throw new ConvexError("mesas_registered");
  if (pedido.unit === "matriz" && pedido.adjustmentCancelled)
    throw new ConvexError("change_authorization_required");
  if (pedido.status !== "aberto" && pedido.status !== "reaberto")
    throw new ConvexError({
      message: "Pedido não está aberto para edição",
      code: "BAD_REQUEST",
    });
  const operadorNome = await resolverOperadorNome(ctx, args.operadorId);
  await ctx.db.patch(args.itemId, { statusEntidade: "cancelado" });
  await recalcularTotais(ctx, item.pedidoId);
  await registrarEvento(ctx, {
    pedidoId: item.pedidoId,
    unit: pedido.unit,
    tipo: "item_removido",
    categoria: "operacional",
    operadorId: args.operadorId,
    operadorNomeSnapshot: operadorNome,
    payload: { itemId: args.itemId, produto: item.nomeProdutoSnapshot },
  });
}

export const removerItem = mutation({
  args: {
    ...legacyScope,
    itemId: v.id("itensPedido"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, args) => {
    const actor = await authorizeLegacy(ctx, args, args.operadorId);
    const order = await scopedLegacyItem(ctx, args.unit, args.itemId);
    await assertLegacyWorkflow(ctx, order);
    return removeOrderItem(ctx, { ...args, operadorId: actor._id });
  },
});

export async function confirmOpenOrder(
  ctx: MutationCtx,
  args: {
    pedidoId: Id<"pedidos">;
    operadorId: Id<"operators">;
    credential?: string;
  },
): Promise<void> {
  const pedido = await ctx.db.get(args.pedidoId);
  if (!pedido)
    throw new ConvexError({
      message: "Pedido não encontrado",
      code: "NOT_FOUND",
    });
  if (
    pedido.deliveryFeeRequired &&
    pedido.modalidadeAtendimento === "delivery" &&
    !pedido.fulfillmentAdjustment
  )
    throw new ConvexError("change_address_required");
  if (pedido.presencialComandaId) throw new ConvexError("mesas_registered");
  if (pedido.unit === "matriz" && pedido.modalidadeAtendimento === "delivery" && !pedido.encomenda &&
      await hasReceivedDeliveryProblems(ctx, pedido.unit, { kind: "presencial", pedidoId: pedido._id }))
    throw new ConvexError("received_delivery_pending");
  if (pedido.unit === "matriz" && pedido.adjustmentCancelled)
    throw new ConvexError("change_authorization_required");
  if (
    args.credential &&
    ((["balcao", "garcom"].includes(pedido.canalOrigem) &&
      ["consumo_local", "retirada", "mesa"].includes(
        pedido.modalidadeAtendimento,
      )) ||
      (pedido.unit === "matriz" && pedido.modalidadeAtendimento === "delivery"))
  ) {
    const actor = await authorize(ctx, {
      credential: args.credential,
      unit: pedido.unit,
    });
    if (actor._id !== args.operadorId)
      throw new ConvexError("client_forbidden");
    const selected = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", pedido._id))
        .collect()
    ).filter((item) => item.statusEntidade === "ativo");
    if (
      selected.length &&
      selected.every((item) => item.presencialSentAt !== undefined)
    )
      return;
    if (pedido.status !== "aberto") throw new ConvexError("mesas_closed");
    await enqueuePresencialItems(
      ctx,
      pedido,
      actor,
      selected.map((item) => item._id),
    );
    return;
  }
  if (pedido.status !== "aberto")
    throw new ConvexError({
      message: "Apenas pedidos abertos podem ser confirmados",
      code: "BAD_REQUEST",
    });
  const itens = await ctx.db
    .query("itensPedido")
    .withIndex("by_pedido", (q) => q.eq("pedidoId", args.pedidoId))
    .collect();
  if (itens.filter((i) => i.statusEntidade === "ativo").length === 0)
    throw new ConvexError({
      message: "Pedido sem itens ativos",
      code: "BAD_REQUEST",
    });
  const operadorNome = await resolverOperadorNome(ctx, args.operadorId);
  await ctx.db.patch(args.pedidoId, { status: "enviado_producao" });
  await registrarEvento(ctx, {
    pedidoId: args.pedidoId,
    unit: pedido.unit,
    tipo: "pedido_enviado_producao",
    categoria: "operacional",
    operadorId: args.operadorId,
    operadorNomeSnapshot: operadorNome,
  });
}

export const confirmarPedido = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, args) => {
    const actor = await authorizeLegacy(ctx, args, args.operadorId);
    const order = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, order, true);
    return confirmOpenOrder(ctx, { ...args, operadorId: actor._id });
  },
});

export async function cancelOrder(
  ctx: MutationCtx,
  args: {
    pedidoId: Id<"pedidos">;
    operadorId: Id<"operators">;
    motivoCancelamento: string;
  },
): Promise<void> {
  const pedido = await ctx.db.get(args.pedidoId);
  if (!pedido)
    throw new ConvexError({
      message: "Pedido não encontrado",
      code: "NOT_FOUND",
    });
  if (pedido.presencialComandaId) throw new ConvexError("mesas_registered");
  if (pedido.unit === "matriz" && pedido.adjustmentCancelled)
    throw new ConvexError("change_authorization_required");
  if (
    pedido.unit === "matriz" &&
    (pedido.adjustmentCancelled ||
      !["aberto", "reaberto"].includes(pedido.status))
  )
    throw new ConvexError("change_authorization_required");
  if (pedido.status === "pago" || pedido.status === "cancelado")
    throw new ConvexError({
      message: "Pedido não pode ser cancelado neste estado",
      code: "BAD_REQUEST",
    });
  const operadorNome = await resolverOperadorNome(ctx, args.operadorId);
  const agora = new Date().toISOString();
  await ctx.db.patch(args.pedidoId, {
    status: "cancelado",
    statusEntidade: "cancelado",
    operadorCancelamentoId: args.operadorId,
    operadorCancelamentoNomeSnapshot: operadorNome,
    motivoCancelamento: args.motivoCancelamento,
    dataCancelamento: agora,
  });
  await registrarEvento(ctx, {
    pedidoId: args.pedidoId,
    unit: pedido.unit,
    tipo: "pedido_cancelado",
    categoria: "financeiro",
    operadorId: args.operadorId,
    operadorNomeSnapshot: operadorNome,
    payload: { motivo: args.motivoCancelamento },
  });
}

export const cancelarPedido = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
    motivoCancelamento: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await authorizeLegacy(ctx, args, args.operadorId);
    const order = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, order);
    if (!["aberto", "enviado_producao"].includes(order.status))
      await authorizeLegacy(ctx, args, args.operadorId, true);
    return cancelOrder(ctx, { ...args, operadorId: actor._id });
  },
});

export async function changeItemQuantity(
  ctx: MutationCtx,
  args: {
    itemId: Id<"itensPedido">;
    operadorId: Id<"operators">;
    novaQuantidade: number;
  },
): Promise<void> {
  const item = await ctx.db.get(args.itemId);
  if (!item)
    throw new ConvexError({
      message: "Item não encontrado",
      code: "NOT_FOUND",
    });
  if (item.statusEntidade !== "ativo")
    throw new ConvexError({
      message: "Item não está ativo",
      code: "BAD_REQUEST",
    });
  const pedido = await ctx.db.get(item.pedidoId);
  if (!pedido)
    throw new ConvexError({
      message: "Pedido não encontrado",
      code: "NOT_FOUND",
    });
  if (pedido.presencialComandaId) throw new ConvexError("mesas_registered");
  if (pedido.unit === "matriz" && pedido.adjustmentCancelled)
    throw new ConvexError("change_authorization_required");
  if (pedido.status !== "aberto" && pedido.status !== "reaberto")
    throw new ConvexError({
      message: "Pedido não está aberto para edição",
      code: "BAD_REQUEST",
    });
  const saleUnit =
    item.configurationSnapshot?.saleUnit ?? item.catalogSnapshot?.saleUnit;
  if (!isValidSaleQuantity(args.novaQuantidade, saleUnit))
    throw new ConvexError("bag_invalid_quantity");
  const operadorNome = await resolverOperadorNome(ctx, args.operadorId);
  let novoSubtotal: number;
  let catalogSnapshot = item.catalogSnapshot;
  if (item.configurationSnapshot) {
    novoSubtotal =
      saleTotalCents(
        item.configurationSnapshot.unitCents,
        args.novaQuantidade,
        saleUnit,
      ) / 100;
  } else if (
    catalogSnapshot?.itemTotal !== undefined &&
    catalogSnapshot.quantity > 0
  ) {
    const totalUnitarioSnapshot =
      (catalogSnapshot.unitPrice ?? item.precoProdutoSnapshot) +
      (catalogSnapshot.complements ?? []).reduce(
        (sum, part) => sum + (part.unitPrice ?? 0) * part.quantity,
        0,
      ) +
      (catalogSnapshot.upgrade?.price ?? 0);
    novoSubtotal =
      saleTotalCents(
        Math.round(totalUnitarioSnapshot * 100),
        args.novaQuantidade,
        saleUnit,
      ) / 100;
    catalogSnapshot = {
      ...catalogSnapshot,
      quantity: args.novaQuantidade,
      itemTotal: novoSubtotal,
      updatedAt: new Date().toISOString(),
    };
  } else {
    const totalAdicionais = (item.adicionais ?? []).reduce(
      (acc, a) => acc + a.precoSnapshot * a.quantidade,
      0,
    );
    novoSubtotal =
      item.precoProdutoSnapshot * args.novaQuantidade + totalAdicionais;
  }
  await ctx.db.patch(args.itemId, {
    quantidade: args.novaQuantidade,
    subtotal: novoSubtotal,
    catalogSnapshot,
    configurationSnapshot: item.configurationSnapshot
      ? {
          ...item.configurationSnapshot,
          quantity: args.novaQuantidade,
          totalCents: saleTotalCents(
            item.configurationSnapshot.unitCents,
            args.novaQuantidade,
            saleUnit,
          ),
        }
      : undefined,
  });
  await recalcularTotais(ctx, item.pedidoId);
  await registrarEvento(ctx, {
    pedidoId: item.pedidoId,
    unit: pedido.unit,
    tipo: "item_alterado",
    categoria: "operacional",
    operadorId: args.operadorId,
    operadorNomeSnapshot: operadorNome,
    payload: {
      itemId: args.itemId,
      produto: item.nomeProdutoSnapshot,
      quantidadeAnterior: item.quantidade,
      novaQuantidade: args.novaQuantidade,
    },
  });
}

export const atualizarQuantidadeItem = mutation({
  args: {
    ...legacyScope,
    itemId: v.id("itensPedido"),
    operadorId: v.optional(v.id("operators")),
    novaQuantidade: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await authorizeLegacy(ctx, args, args.operadorId);
    const order = await scopedLegacyItem(ctx, args.unit, args.itemId);
    await assertLegacyWorkflow(ctx, order);
    return changeItemQuantity(ctx, { ...args, operadorId: actor._id });
  },
});

export const reabrirPedido = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
    motivoReabertura: v.string(),
  },
  handler: async (ctx, input): Promise<void> => {
    const actor = await authorizeLegacy(ctx, input, input.operadorId, true);
    const args = { ...input, operadorId: actor._id };
    const scopedOrder = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, scopedOrder);
    const pedido = scopedOrder;
    if (pedido.presencialComandaId) throw new ConvexError("mesas_registered");
    if (pedido.unit === "matriz" && pedido.adjustmentCancelled)
      throw new ConvexError("change_authorization_required");
    if (pedido.status !== "cancelado")
      throw new ConvexError({
        message: "Apenas pedidos cancelados podem ser reabertos",
        code: "BAD_REQUEST",
      });
    const operadorNome = actor.name;
    await ctx.db.patch(args.pedidoId, {
      status: "aberto",
      statusEntidade: "ativo",
      motivoCancelamento: undefined,
      dataCancelamento: undefined,
      operadorCancelamentoId: undefined,
      operadorCancelamentoNomeSnapshot: undefined,
    });
    await registrarEvento(ctx, {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      tipo: "pedido_reaberto",
      categoria: "operacional",
      operadorId: args.operadorId,
      operadorNomeSnapshot: operadorNome,
      payload: {
        motivoReabertura: args.motivoReabertura,
        statusAnterior: "cancelado",
      },
    });
  },
});

export const marcarEntregue = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
    forcar: v.optional(v.boolean()),
  },
  handler: async (ctx, input): Promise<void> => {
    const actor = await authorizeLegacy(
      ctx,
      input,
      input.operadorId,
      Boolean(input.forcar),
    );
    const args = { ...input, operadorId: actor._id };
    const scopedOrder = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, scopedOrder);
    if (
      scopedOrder.unit === "matriz" &&
      scopedOrder.modalidadeAtendimento === "delivery"
    )
      throw new ConvexError("dispatch_unavailable");
    const pedido = scopedOrder;
    if (pedido.presencialComandaId) throw new ConvexError("mesas_registered");
    if (pedido.unit === "matriz" && pedido.adjustmentCancelled)
      throw new ConvexError("change_authorization_required");
    const statusPermitidos = ["pronto"];
    if (args.forcar) statusPermitidos.push("em_producao", "enviado_producao");
    if (!statusPermitidos.includes(pedido.status))
      throw new ConvexError({
        message: `Pedido no status "${pedido.status}" não pode ser marcado como entregue`,
        code: "BAD_REQUEST",
      });
    const operadorNome = actor.name;
    const itensAtivos = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", args.pedidoId))
      .collect();
    const quantidadeItens = itensAtivos.filter(
      (i) => i.statusEntidade === "ativo",
    ).length;
    await ctx.db.patch(args.pedidoId, {
      status: "entregue",
      operadorEntregaId: args.operadorId,
      operadorEntregaNomeSnapshot: operadorNome,
      dataFechamento: new Date().toISOString(),
    });
    await registrarEvento(ctx, {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      tipo: "pedido_entregue",
      categoria: "operacional",
      operadorId: args.operadorId,
      operadorNomeSnapshot: operadorNome,
      payload: { totalLiquido: pedido.totalLiquido, quantidadeItens },
    });
  },
});

export const avancarStatus = mutation({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
    operadorId: v.optional(v.id("operators")),
  },
  handler: async (ctx, input): Promise<{ novoStatus: string }> => {
    const actor = await authorizeLegacy(ctx, input, input.operadorId, false);
    const args = { ...input, operadorId: actor._id };
    const scopedOrder = await scopedLegacyOrder(ctx, args.unit, args.pedidoId);
    await assertLegacyWorkflow(ctx, scopedOrder);
    if (
      scopedOrder.unit === "matriz" &&
      scopedOrder.modalidadeAtendimento === "delivery"
    )
      throw new ConvexError("dispatch_unavailable");
    const pedido = scopedOrder;
    if (pedido.presencialComandaId) throw new ConvexError("mesas_registered");
    if (pedido.unit === "matriz" && pedido.adjustmentCancelled)
      throw new ConvexError("change_authorization_required");
    const maquinaEstados: Record<string, string> = {
      enviado_producao: "em_producao",
      em_producao: "pronto",
      pronto: "entregue",
    };
    const novoStatus = maquinaEstados[pedido.status];
    if (!novoStatus)
      throw new ConvexError({
        message: `Pedido no status "${pedido.status}" não pode avançar`,
        code: "BAD_REQUEST",
      });
    const operadorNome = actor.name;
    if (novoStatus === "entregue") {
      await ctx.db.patch(args.pedidoId, {
        status: novoStatus,
        operadorEntregaId: args.operadorId,
        operadorEntregaNomeSnapshot: operadorNome,
        dataFechamento: new Date().toISOString(),
      });
    } else {
      await ctx.db.patch(args.pedidoId, { status: novoStatus });
    }
    await registrarEvento(ctx, {
      pedidoId: args.pedidoId,
      unit: pedido.unit,
      tipo: `pedido_${novoStatus}`,
      categoria: "operacional",
      operadorId: args.operadorId,
      operadorNomeSnapshot: operadorNome,
      payload: { statusAnterior: pedido.status, novoStatus },
    });
    return { novoStatus };
  },
});

export const listarPedidosEmAndamento = query({
  args: {
    ...legacyScope,
  },
  handler: async (ctx, args) => {
    await authorizeLegacy(ctx, args);
    const statusFila = [
      "enviado_producao",
      "em_producao",
      "pronto",
      "entregue",
    ] as const;
    const resultados = await Promise.all(
      statusFila.map((status) =>
        ctx.db
          .query("pedidos")
          .withIndex("by_unit_status", (q) =>
            q.eq("unit", args.unit).eq("status", status),
          )
          .order("asc")
          .take(100),
      ),
    );
    return resultados
      .flat()
      .sort((a, b) => a.dataAbertura.localeCompare(b.dataAbertura))
      .map(legacyOrderSummary);
  },
});

export const listarPedidosAbertos = query({
  args: {
    ...legacyScope,
  },
  handler: async (ctx, args) => {
    await authorizeLegacy(ctx, args);
    const orders = [];
    for await (const order of ctx.db
      .query("pedidos")
      .withIndex("by_unit_status", (q) =>
        q.eq("unit", args.unit).eq("status", "aberto"),
      )
      .order("desc")) {
      if (await isOpenOrderDraft(ctx, order)) continue;
      orders.push(legacyOrderSummary(order));
      if (orders.length === 50) break;
    }
    return orders;
  },
});

export const getPedidoDetalhe = query({
  args: {
    ...legacyScope,
    pedidoId: v.id("pedidos"),
  },
  handler: async (ctx, args) => {
    await authorizeLegacy(ctx, args);
    const pedido = await ctx.db.get(args.pedidoId);
    if (!pedido) return null;
    if (pedido.unit !== args.unit) throw new ConvexError("client_forbidden");
    const itens = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", args.pedidoId))
      .collect();
    const eventos = await ctx.db
      .query("eventosPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", args.pedidoId))
      .order("asc")
      .collect();
    return {
      pedido: {
        ...legacyOrderSummary(pedido),
        operadorAberturaNomeSnapshot: pedido.operadorAberturaNomeSnapshot,
      },
      itens: itens.filter(
        (i) => i.statusEntidade === "ativo" && i.unit === args.unit,
      ),
      eventos: eventos
        .filter((event) => event.unit === args.unit)
        .map((event) => ({
          _id: event._id,
          tipo: event.tipo,
          operadorNomeSnapshot: event.operadorNomeSnapshot,
          timestamp: event.timestamp,
        })),
    };
  },
});

export const listarPedidosDoDia = query({
  args: {
    ...legacyScope,
  },
  handler: async (ctx, args) => {
    await authorizeLegacy(ctx, args);
    const inicioDia = new Date();
    inicioDia.setUTCHours(0, 0, 0, 0);
    const fimDia = new Date();
    fimDia.setUTCHours(23, 59, 59, 999);
    const orders = await ctx.db
      .query("pedidos")
      .withIndex("by_unit_data", (q) =>
        q
          .eq("unit", args.unit)
          .gte("dataAbertura", inicioDia.toISOString())
          .lte("dataAbertura", fimDia.toISOString()),
      )
      .order("desc")
      .take(200);
    return orders.map(legacyOrderSummary);
  },
});
