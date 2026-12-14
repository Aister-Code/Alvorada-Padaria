import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { isOwnerRole } from "../auth/rolePermissions";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { resolveProductClass } from "../catalog/productClassContracts";
import { storeDay } from "../operations/deliveryFilterContracts";

const scope = { credential: v.string(), unit: v.string() };
type Scope = { credential: string; unit: string };
type Ctx = QueryCtx | MutationCtx;

async function requireOwner(ctx: Ctx, { credential, unit }: Scope) {
  const access = await resolveOperatorSession(ctx, credential);
  if (!access || access.delegatedBy || !isOwnerRole(access.operator.role) || unit === "*" || !unit ||
      (!access.units.includes(unit) && !access.units.includes("*"))) throw new ConvexError("client_forbidden");
  return access.operator;
}

async function readiness(ctx: Ctx, unit: string) {
  const matriz = unit === "matriz";
  const day = storeDay(Date.now());
  const [company, checkout, delivery, receiving, printer, terminal, operators, schedules, courierPeriods,
    products, prices, recipes, costs, margin, commission, stock] = await Promise.all([
    ctx.db.query("businessProfiles").withIndex("by_unit", q => q.eq("unit", unit)).unique(),
    matriz ? ctx.db.query("catalogCheckoutSettings").withIndex("by_unit", q => q.eq("unit", unit)).unique() : null,
    matriz ? ctx.db.query("catalogDeliverySettings").withIndex("by_unit", q => q.eq("unit", "matriz")).unique() : null,
    ctx.db.query("receivingSetup").withIndex("by_unit", q => q.eq("unit", unit)).unique(),
    ctx.db.query("cashPrintStations").withIndex("by_unit", q => q.eq("unit", unit)).first(),
    ctx.db.query("paymentTerminals").withIndex("by_unit", q => q.eq("unit", unit)).filter(q => q.eq(q.field("active"), true)).first(),
    ctx.db.query("operators").filter(q => q.eq(q.field("active"), true)).collect(),
    ctx.db.query("staffScheduleChanges").withIndex("by_unit_date", q => q.eq("unit", unit).gte("date", day)).take(30),
    ctx.db.query("deliveryCourierPeriods").withIndex("by_unit_end", q => q.eq("unit", unit).gte("endAt", Date.now())).first(),
    ctx.db.query("products").withIndex("by_active", q => q.eq("active", true)).collect(),
    ctx.db.query("productUnitSalePrices").withIndex("by_unit_product", q => q.eq("unit", unit)).collect(),
    ctx.db.query("productUnitRecipes").withIndex("by_unit_product_measure", q => q.eq("unit", unit)).collect(),
    ctx.db.query("unitFixedCosts").withIndex("by_period", q => q.eq("unit", unit).eq("month", day.slice(0, 7)))
      .filter(q => q.eq(q.field("active"), true)).first(),
    ctx.db.query("unitMarginPolicies").withIndex("by_unit", q => q.eq("unit", unit)).unique(),
    ctx.db.query("commercialCommissionRules").withIndex("by_target", q => q.eq("unit", unit)).first(),
    ctx.db.query("stockControls").withIndex("by_unit", q => q.eq("unit", unit)).unique(),
  ]);
  const methods = new Set(receiving?.channels.flatMap(channel => channel.methods));
  const salePrices = new Map(prices.map(row => [row.productId, row]));
  const priced = products.filter(product => {
    const kind = resolveProductClass(product);
    if (!kind || kind === "supply") return false;
    const row = salePrices.get(product._id);
    return row
      ? Boolean((row.basePrice ?? 0) > 0 || row.options.some(option => option.price > 0) || row.legacySizes?.some(size => size.extraPrice > 0))
      : matriz && (product.basePrice ?? product.price ?? 0) > 0;
  });
  const own = priced.filter(product => resolveProductClass(product) === "own");
  return {
    company: Boolean(company?.identity.legalName && company.identity.address.street),
    catalog: !matriz || Boolean(checkout?.hours?.length && delivery),
    payments: methods.size > 0 && (!methods.has("pix") || Boolean(receiving?.bank?.pixKey ||
      receiving?.services.some(item => item.service === "pix" && item.state !== "paused"))),
    equipment: (!methods.has("credit") && !methods.has("debit") || Boolean(terminal)) && (!matriz || Boolean(printer?.enabled)),
    team: operators.some(operator => !isOwnerRole(operator.role) && operator.pinHash &&
      (operator.units.includes(unit) || operator.units.includes("*"))),
    schedule: Boolean(courierPeriods || schedules.some(change => change.after.length)),
    prices: priced.length > 0,
    recipe: !own.length || own.some(product => recipes.some(recipe => recipe.productId === product._id && recipe.components.length > 0)),
    costs: Boolean(costs && margin),
    commissions: Boolean(commission),
    inventory: stock?.openedAt !== undefined,
  };
}

export const read = query({
  args: scope,
  handler: async (ctx, args) => {
    await requireOwner(ctx, args);
    const [checks, rehearsal] = await Promise.all([
      readiness(ctx, args.unit),
      ctx.db.query("firstSaleRehearsals").withIndex("by_unit", q => q.eq("unit", args.unit)).unique(),
    ]);
    return { checks, rehearsalAt: rehearsal?.completed.at ?? null };
  },
});

export const complete = mutation({
  args: scope,
  handler: async (ctx, args) => {
    const owner = await requireOwner(ctx, args);
    const prior = await ctx.db.query("firstSaleRehearsals").withIndex("by_unit", q => q.eq("unit", args.unit)).unique();
    if (prior) return prior.completed.at;
    const checks = await readiness(ctx, args.unit);
    if (Object.values(checks).some(done => !done)) throw new ConvexError("first_sale_setup_pending");
    const at = Date.now();
    await ctx.db.insert("firstSaleRehearsals", {
      unit: args.unit, completed: { at, actor: { operatorId: owner._id, name: owner.name, role: owner.role } },
    });
    return at;
  },
});
