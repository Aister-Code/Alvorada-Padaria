import { ConvexError } from "convex/values";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
import { currentReceipt } from "../catalog/requests";
import {
  initialDeliveryRates,
  type DeliveryProjection,
} from "../catalog/deliveryContracts";
import { getRuralCustomerCondition } from "../catalog/deliveryFeeUtils";
import type { CatalogCustomerData } from "../catalog/customerContextContracts";
import type { Doc } from "../_generated/dataModel";
import type { ClientAddress } from "../clients/contracts";
import { normalizeClientSearch } from "../clients/contracts";
import {
  allocateCode,
  auditClient,
  projectCatalogContext,
  refreshAddressIssues,
} from "../clients/registry";
type Ctx = QueryCtx | MutationCtx;
export function operationalModalityLabel(value: string) {
  return (
    (
      {
        consumo_local: "Balcão",
        balcao: "Balcão",
        retirada: "Retirada",
        delivery: "Delivery",
        mesa: "Mesa",
      } as Record<string, string>
    )[value] ?? value
  );
}
export async function fulfillmentOptions(
  ctx: Ctx,
  unit: string,
  order: BasketOrder,
) {
  const settings = await ctx.db
    .query("catalogDeliverySettings")
    .withIndex("by_unit", (q) => q.eq("unit", "matriz"))
    .unique();
  const rates = settings
    ? {
        version: settings.version,
        urbanCents: settings.urbanCents,
        ruralCents: settings.ruralCents,
      }
    : initialDeliveryRates;
  let addresses: CatalogCustomerData["addresses"] = [],
    wasRural = false,
    override: boolean | undefined,
    contextVersion = 0,
    current: "delivery" | "pickup" = "pickup",
    addressId: string | null = null,
    eligible = false,
    pickupTransfer = false;
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit) throw new ConvexError("change_unavailable");
    const receipt = currentReceipt(row),
      context = await ctx.db.get(row.contextId);
    if (context && context.unit !== unit)
      throw new ConvexError("change_unavailable");
    addresses = context?.addresses ?? [];
    contextVersion = context?.version ?? receipt.contextVersion;
    if (
      receipt.delivery.destination &&
      !addresses.some((a) => a.id === receipt.delivery.destination!.id)
    )
      addresses = [...addresses, receipt.delivery.destination];
    wasRural = context?.ruralCustomer ?? receipt.delivery.rule === "rural";
    override = context?.ruralOverride;
    current = receipt.delivery.fulfillment;
    addressId =
      receipt.delivery.destination?.id ?? context?.selectedAddressId ?? null;
    eligible = !row.cancelled;
  } else {
    const row = await ctx.db.get(order.pedidoId);
    if (!row || row.unit !== unit) throw new ConvexError("change_unavailable");
    const profile = row.clientRegistrationId
      ? await ctx.db.get(row.clientRegistrationId)
      : null;
    if (profile && profile.unit !== unit && profile.unit !== "*")
      throw new ConvexError("change_unavailable");
    addresses = (profile?.addresses ?? []).map(
      ({ id, logradouro, numero, bairro, complemento, referencia }) => ({
        id,
        logradouro,
        numero,
        bairro,
        complemento,
        referencia,
      }),
    );
    const old = row.enderecoEntrega;
    let currentAddressId: string | null = null;
    if (old) {
      const address = {
        id: "order-address",
        logradouro: old.logradouro,
        numero: old.numero,
        bairro: old.bairro,
        complemento: old.complemento ?? "",
        referencia: old.referencia ?? "",
      };
      currentAddressId =
        addresses.find((a) =>
          (
            [
              "logradouro",
              "numero",
              "bairro",
              "complemento",
              "referencia",
            ] as const
          ).every(
            (key) =>
              (a[key] ?? "").trim().toLocaleLowerCase("pt-BR") ===
              (address[key] ?? "").trim().toLocaleLowerCase("pt-BR"),
          ),
        )?.id ?? null;
      if (!currentAddressId) {
        addresses = [address, ...addresses];
        currentAddressId = address.id;
      }
    }
    wasRural = profile?.ruralCustomer ?? false;
    override = profile?.ruralOverride;
    contextVersion = profile?.kind === "general" ? 0 : (profile?.version ?? 0);
    current = row.modalidadeAtendimento === "delivery" ? "delivery" : "pickup";
    addressId =
      row.fulfillmentAdjustment?.destination?.id ??
      currentAddressId ??
      addresses[0]?.id ??
      null;
    eligible =
      !row.presencialComandaId &&
      ["delivery", "retirada", "balcao", "consumo_local"].includes(
        row.modalidadeAtendimento,
      ) &&
      row.statusEntidade === "ativo" &&
      !row.adjustmentCancelled &&
      row.status !== "cancelado";
    pickupTransfer = ["balcao", "consumo_local"].includes(
      row.modalidadeAtendimento,
    );
  }
  return {
    current,
    addressId,
    ...(order.kind === "presencial" &&
    current === "delivery" &&
    !(await ctx.db.get(order.pedidoId))?.fulfillmentAdjustment
      ? { feeMissing: true }
      : {}),
    addresses,
    eligible,
    pickupTransfer,
    rates,
    contextVersion,
    rural: getRuralCustomerCondition(wasRural, addresses, override),
    ruleSource:
      override !== undefined
        ? ("manager" as const)
        : ("customer_condition" as const),
  };
}
export function projectFulfillment(
  options: Awaited<ReturnType<typeof fulfillmentOptions>>,
  choice: { fulfillment: "delivery" | "pickup"; addressId: string | null },
): DeliveryProjection {
  if (!options.eligible)
    throw new ConvexError("change_fulfillment_unavailable");
  const destination =
    choice.fulfillment === "delivery"
      ? (options.addresses.find((a) => a.id === choice.addressId) ?? null)
      : null;
  if (
    choice.fulfillment === "delivery" &&
    (!destination ||
      !destination.logradouro.trim() ||
      !destination.bairro.trim() ||
      !destination.numero.trim())
  )
    throw new ConvexError("change_address_required");
  return {
    unit: "matriz",
    contextVersion: options.contextVersion,
    ratesVersion: options.rates.version,
    fulfillment: choice.fulfillment,
    destination,
    rule:
      choice.fulfillment === "pickup"
        ? "pickup"
        : options.rural
          ? "rural"
          : "urban",
    ruleSource: choice.fulfillment === "pickup" ? "pickup" : options.ruleSource,
    amountCents:
      choice.fulfillment === "pickup"
        ? 0
        : options.rural
          ? options.rates.ruralCents
          : options.rates.urbanCents,
  };
}

// Adds an address to the correct customer; it does not change the order's destination.
export async function registerOrderAddress(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  actor: Doc<"operators">,
  address: ClientAddress,
  expectedVersion: number,
) {
  const options = await fulfillmentOptions(ctx, unit, order);
  if (!options.eligible)
    throw new ConvexError("change_fulfillment_unavailable");
  const normalized = Object.fromEntries(
    Object.entries(address).map(([k, v]) => [
      k,
      typeof v === "string" ? v.trim() : v,
    ]),
  ) as ClientAddress;
  if (
    !/^[a-f0-9]{64}$/.test(normalized.id) ||
    !normalized.logradouro ||
    !normalized.numero ||
    !normalized.bairro ||
    Object.values(normalized).some(
      (v) => typeof v === "string" && v.length > 500,
    )
  )
    throw new ConvexError("invalid_customer_data");
  const fact = {
    kind: "operator" as const,
    id: actor.operatorId,
    baseRole: actor.role,
  };
  let profile: Doc<"clientRegistrations"> | null = null;
  if (order.kind === "catalog") {
    const row = (await ctx.db.get(order.requestId))!;
    const context = await ctx.db.get(row.contextId);
    if (!context || context.revokedAt !== undefined)
      throw new ConvexError("change_unavailable");
    const prior = context.addresses.find((a) => a.id === normalized.id);
    const publicAddress = {
      id: normalized.id,
      logradouro: normalized.logradouro,
      numero: normalized.numero,
      bairro: normalized.bairro,
      complemento: normalized.complemento,
      referencia: normalized.referencia,
    };
    if (prior) {
      if (
        !Object.entries(publicAddress).every(
          ([key, value]) => prior[key as keyof typeof prior] === value,
        )
      )
        throw new ConvexError("change_conflict");
      return { addressId: normalized.id };
    }
    if (context.version !== expectedVersion)
      throw new ConvexError("change_conflict");
    await ctx.db.patch(context._id, {
      addresses: [...context.addresses, publicAddress],
      version: context.version + 1,
      updatedAt: Date.now(),
    });
    profile = await projectCatalogContext(
      ctx,
      (await ctx.db.get(context._id))!,
    );
    const full = profile.addresses.map((a) =>
      a.id === normalized.id ? normalized : a,
    );
    await ctx.db.patch(profile._id, { addresses: full });
  } else {
    const row = (await ctx.db.get(order.pedidoId))!;
    profile = row.clientRegistrationId
      ? await ctx.db.get(row.clientRegistrationId)
      : null;
    if (profile?.kind === "general") profile = null;
    const prior = profile?.addresses.find((a) => a.id === normalized.id);
    if (prior) {
      if (
        !Object.entries(normalized).every(
          ([key, value]) => prior[key as keyof typeof prior] === value,
        )
      )
        throw new ConvexError("change_conflict");
      return { addressId: normalized.id };
    }
    if ((profile?.version ?? 0) !== expectedVersion)
      throw new ConvexError("change_conflict");
    if (profile)
      await ctx.db.patch(profile._id, {
        addresses: [...profile.addresses, normalized],
        version: profile.version + 1,
        updatedAt: Date.now(),
      });
    else {
      const name = row.clienteNomeSnapshot?.trim(),
        phone = row.clienteTelefoneSnapshot?.trim();
      if (!name || !phone) throw new ConvexError("invalid_customer_data");
      const id = await ctx.db.insert("clientRegistrations", {
        unit,
        kind: "presencial",
        code: await allocateCode(ctx),
        name,
        phone,
        addresses: [normalized],
        cpfAuthorized: false,
        ruralCustomer: getRuralCustomerCondition(false, [normalized]),
        version: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        searchText: normalizeClientSearch(
          `${name} ${phone} ${phone.replace(/\D/g, "")}`,
        ),
      });
      await ctx.db.patch(row._id, { clientRegistrationId: id });
      profile = (await ctx.db.get(id))!;
    }
  }
  const before = profile;
  profile = (await ctx.db.get(profile!._id))!;
  await ctx.db.patch(profile._id, {
    ruralCustomer: getRuralCustomerCondition(
      profile.ruralCustomer,
      profile.addresses,
      profile.ruralOverride,
    ),
  });
  profile = (await ctx.db.get(profile._id))!;
  if (profile.catalogContextId) {
    const context = await ctx.db.get(profile.catalogContextId);
    if (context && context.unit === unit && context.revokedAt === undefined) {
      await ctx.db.patch(context._id, {
        addresses: profile.addresses.map(
          ({ id, logradouro, numero, bairro, complemento, referencia }) => ({
            id,
            logradouro,
            numero,
            bairro,
            complemento,
            referencia,
          }),
        ),
        ruralCustomer: profile.ruralCustomer,
        version: context.version + 1,
        updatedAt: Date.now(),
      });
    }
  }
  await auditClient(
    ctx,
    profile,
    "client_saved",
    fact,
    "Endereço cadastrado durante a alteração de entrega",
    before ?? undefined,
  );
  await refreshAddressIssues(ctx, profile);
  return { addressId: normalized.id };
}
