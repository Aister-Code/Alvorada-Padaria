import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { operatorSessionByCredential } from "../auth/sessionUtils";
import { technicalIdentity } from "../auth/technicalAccess";
import { checkoutPixReady } from "../business/catalogCheckout";
import { activeWhatsAppFlow } from "../business/receivingSetup";
import { pushConfiguration } from "../notifications/deliveryPushModel";
import { stationForUnit, stationSummary } from "../operations/printStations";
import { catalogWhatsAppProviderReady } from "../operations/whatsappConfig";
import { deploymentCatalog } from "./deploymentCatalog";
import { requireAdmin } from "./localAccess";

type Context = QueryCtx | MutationCtx;
const access = v.union(
  v.object({ mode: v.literal("provider"), operatorCredential: v.optional(v.string()) }),
  v.object({ mode: v.literal("local"), credential: v.string() }),
);
const unit = v.union(v.literal("matriz"), v.literal("filial-1"));
const args = { access, unit };

async function providerAccess(ctx: Context, operatorCredential?: string): Promise<{
  environment: "production" | "staging"; actor: string; actorLabel: string; expiresAt: number;
} | null> {
  const environment = process.env.RONDONIA_TECHNICAL_ENVIRONMENT;
  if (environment !== "production" && environment !== "staging") return null;
  const identity = await ctx.auth.getUserIdentity();
  const principal = technicalIdentity(identity);
  if (!identity || !principal || (operatorCredential && (!/^[a-f0-9]{64}$/.test(operatorCredential) ||
      (await operatorSessionByCredential(ctx, operatorCredential))?.delegation)))
    return null;
  return { ...principal, environment, actorLabel: identity.name || identity.subject };
}

async function requireAccess(ctx: Context, input: typeof access.type) {
  if (input.mode === "local") {
    const { admin, session } = await requireAdmin(ctx, input.credential);
    return { environment: "local" as const, actor: admin._id, actorLabel: admin.email, expiresAt: session.expiresAt };
  }
  const principal = await providerAccess(ctx, input.operatorCredential);
  if (!principal) throw new ConvexError("technical_access_required");
  return principal;
}

export const capability = query({
  args: { operatorCredential: v.optional(v.string()) },
  handler: async (ctx, { operatorCredential }) => {
    const principal = await providerAccess(ctx, operatorCredential);
    return principal ? { expiresAt: principal.expiresAt } : null;
  },
});

const items = deploymentCatalog.flatMap(phase => phase.items);

export const read = query({
  args,
  handler: async (ctx, input) => {
    const { environment, expiresAt } = await requireAccess(ctx, input.access);
    const [stationRow, pix, whatsapp, checks] = await Promise.all([
      stationForUnit(ctx, input.unit),
      checkoutPixReady(ctx, input.unit),
      activeWhatsAppFlow(ctx, input.unit),
      Promise.all(items.filter(item => item.kind === "manual").map(item =>
        ctx.db.query("rondoniaDeploymentChecks").withIndex("by_requirement", q =>
          q.eq("environment", environment).eq("unit", input.unit).eq("itemId", item.id).eq("revision", item.revision))
          .order("desc").first())),
    ]);
    const station = stationSummary(stationRow);
    const push = pushConfiguration();
    return {
      environment, expiresAt, phases: deploymentCatalog,
      indicators: {
        convex: "Respondendo",
        pix: pix ? "Configurado e ativo" : "A configurar ou ativar",
        whatsapp: whatsapp && catalogWhatsAppProviderReady(input.unit) ? "Jornada configurada e ativa" : "A configurar ou ativar",
        push: push.enabled ? "Configurado e ativo" : push.configured ? "Configurado e desativado" : "A configurar",
        printer: { enabled: station.enabled, ready: station.ready, lastSeenAt: station.lastSeenAt },
      },
      checks: Object.fromEntries(checks.flatMap(check => check ? [[check.itemId, {
        confirmed: check.confirmed, actor: check.actorLabel, at: check.at,
      }] as const] : [])),
    };
  },
});

export const setCheck = mutation({
  args: { ...args, itemId: v.string(), revision: v.number(), confirmed: v.boolean() },
  handler: async (ctx, input) => {
    const principal = await requireAccess(ctx, input.access);
    if (!items.some(item => item.kind === "manual" && item.id === input.itemId && item.revision === input.revision))
      throw new ConvexError("deployment_requirement_invalid");
    const { environment, actor, actorLabel } = principal;
    const { unit, itemId, revision, confirmed } = input;
    const previous = await ctx.db.query("rondoniaDeploymentChecks").withIndex("by_requirement", q =>
      q.eq("environment", environment).eq("unit", unit).eq("itemId", itemId).eq("revision", revision))
      .order("desc").first();
    if ((previous?.confirmed ?? false) !== confirmed) {
      await ctx.db.insert("rondoniaDeploymentChecks", {
        environment, actor, actorLabel, unit, itemId, revision, confirmed, at: Date.now(),
      });
    }
  },
});
