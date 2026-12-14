import { ConvexError, v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { internalMutation, mutation, query } from "../_generated/server";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { isOwnerRole } from "../auth/rolePermissions";
import { storePin, verifyPin } from "../auth/pins";
import { sessionDigest } from "../auth/sessionUtils";

type Context = QueryCtx | MutationCtx;
type Admin = Doc<"rondoniaAdmins">;
type Audit = Doc<"rondoniaAdminEvents">;
const credentialArgs = { credential: v.string() };
const credentialFormat = /^[a-f0-9]{64}$/;
const pinFormat = /^[0-9]{4}$/;
const sessionDuration = 2 * 60 * 60 * 1000;
const lockDuration = 5 * 60 * 1000;
const setupDuration = 24 * 60 * 60 * 1000;
const maximumFailures = 5;

function localOnly() {
  if (!/^http:\/\/(?:127\.0\.0\.1|localhost):[0-9]+$/.test(process.env.CONVEX_CLOUD_URL ?? ""))
    throw new ConvexError("local_admin_unavailable");
}

function normalizeEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  return normalized.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : null;
}

function owner(ctx: Context) {
  return ctx.db.query("rondoniaAdmins").withIndex("by_key", q => q.eq("key", "owner")).unique();
}

async function resolve(ctx: Context, credential: string) {
  localOnly();
  if (!credentialFormat.test(credential)) return null;
  const digest = await sessionDigest(credential);
  const session = await ctx.db.query("rondoniaAdminSessions").withIndex("by_credential", q => q.eq("credentialHash", digest)).unique();
  if (!session || session.expiresAt <= Date.now()) return null;
  const admin = await ctx.db.get(session.adminId);
  return admin?.pinHash && admin.version === session.version && admin.key === "owner" ? { admin, session } : null;
}

export async function requireAdmin(ctx: Context, credential: string) {
  const access = await resolve(ctx, credential);
  if (!access) throw new ConvexError("local_admin_unauthorized");
  return access;
}

function audit(ctx: MutationCtx, admin: Admin, event: Pick<Audit, "action" | "operatorCode" | "operatorName" | "unit">) {
  return ctx.db.insert("rondoniaAdminEvents", { ...event, adminId: admin._id, actorEmail: admin.email, at: Date.now() });
}

async function issueSession(ctx: MutationCtx, admin: Admin, credentialHash: string) {
  const now = Date.now();
  const existing = await ctx.db.query("rondoniaAdminSessions").withIndex("by_credential", q => q.eq("credentialHash", credentialHash)).unique();
  if (existing) throw new ConvexError("local_admin_credential_conflict");
  const expired = await ctx.db.query("rondoniaAdminSessions")
    .withIndex("by_admin_expiry", q => q.eq("adminId", admin._id).lte("expiresAt", now)).take(20);
  for (const session of expired) await ctx.db.delete(session._id);
  await ctx.db.insert("rondoniaAdminSessions", { credentialHash, adminId: admin._id, version: admin.version, expiresAt: now + sessionDuration });
}

async function checkPin(ctx: MutationCtx, admin: Admin, pin: string) {
  const now = Date.now();
  if (admin.blockedUntil && admin.blockedUntil > now)
    return { success: false as const, retryAt: admin.blockedUntil };
  if (!admin.pinHash || !(await verifyPin("pin_" + pin, admin.pinHash))) {
    const failures = (admin.blockedUntil ? 0 : admin.failures) + 1;
    const blockedUntil = failures >= maximumFailures ? now + lockDuration : undefined;
    await ctx.db.patch(admin._id, { failures, blockedUntil });
    return { success: false as const, retryAt: blockedUntil ?? null };
  }
  if (admin.failures || admin.blockedUntil) await ctx.db.patch(admin._id, { failures: 0, blockedUntil: undefined });
  return { success: true as const };
}

export const configureOwner = internalMutation({
  args: { email: v.string(), setupHash: v.string() },
  handler: async (ctx, args) => {
    localOnly();
    const email = normalizeEmail(args.email);
    if (!email || !credentialFormat.test(args.setupHash)) throw new ConvexError("local_admin_input");
    const existing = await owner(ctx);
    if (existing?.pinHash) return { status: "activated" as const };
    if (existing && existing.email !== email) throw new ConvexError("local_admin_setup_owner_conflict");
    const setup = { setupHash: args.setupHash, setupExpiresAt: Date.now() + setupDuration };
    if (existing) await ctx.db.patch(existing._id, setup);
    else await ctx.db.insert("rondoniaAdmins", { key: "owner", email, failures: 0, version: 0, ...setup });
    return { status: "pending" as const };
  },
});

export const activate = mutation({
  args: { ...credentialArgs, setupCode: v.string(), pin: v.string(), email: v.string() },
  handler: async (ctx, args) => {
    localOnly();
    if (!credentialFormat.test(args.setupCode) || !credentialFormat.test(args.credential) ||
      args.setupCode === args.credential || !pinFormat.test(args.pin)) return false;
    const admin = await owner(ctx);
    if (!admin || admin.email !== normalizeEmail(args.email) || admin.pinHash || !admin.setupExpiresAt ||
      admin.setupExpiresAt <= Date.now() || admin.setupHash !== await sessionDigest(args.setupCode)) return false;
    await ctx.db.patch(admin._id, { pinHash: await storePin("pin_" + args.pin), setupHash: undefined, setupExpiresAt: undefined });
    await issueSession(ctx, admin, await sessionDigest(args.credential));
    await audit(ctx, admin, { action: "owner_activated" });
    return true;
  },
});

export const login = mutation({
  args: { ...credentialArgs, email: v.string(), pin: v.string() },
  handler: async (ctx, args) => {
    localOnly();
    if (!credentialFormat.test(args.credential) || !pinFormat.test(args.pin)) return { success: false as const, retryAt: null };
    const admin = await owner(ctx);
    if (!admin?.pinHash || admin.email !== normalizeEmail(args.email)) return { success: false as const, retryAt: null };
    const result = await checkPin(ctx, admin, args.pin);
    if (!result.success) return result;
    await issueSession(ctx, admin, await sessionDigest(args.credential));
    return result;
  },
});

export const sessionInfo = query({
  args: credentialArgs,
  handler: async (ctx, args) => {
    const access = await resolve(ctx, args.credential);
    return access && { email: access.admin.email, expiresAt: access.session.expiresAt };
  },
});

export const logout = mutation({
  args: credentialArgs,
  handler: async (ctx, args) => {
    const access = await resolve(ctx, args.credential);
    if (access) await ctx.db.delete(access.session._id);
  },
});

export const changeEmail = mutation({
  args: { ...credentialArgs, email: v.string(), pin: v.string() },
  handler: async (ctx, args) => {
    const { admin, session } = await requireAdmin(ctx, args.credential);
    const email = normalizeEmail(args.email);
    if (!email || !pinFormat.test(args.pin)) throw new ConvexError("local_admin_input");
    const result = await checkPin(ctx, admin, args.pin);
    if (!result.success || email === admin.email) return result;
    const version = admin.version + 1;
    await ctx.db.patch(admin._id, { email, version });
    await ctx.db.patch(session._id, { version });
    await audit(ctx, admin, { action: "owner_email_changed" });
    return result;
  },
});

function operatorRows(ctx: Context) {
  return ctx.db.query("operators").collect();
}

function availableUnits(operators: Doc<"operators">[]) {
  return [...new Set(["matriz", ...operators.flatMap(op => op.units).filter(unit => unit !== "*")])];
}

function canChangeMembership(operator: Doc<"operators">) {
  return Number(operator.operatorId) < 700 && !isOwnerRole(operator.role) && operator.role !== "superadmin" && !operator.units.includes("*");
}

export const workspace = query({
  args: credentialArgs,
  handler: async (ctx, args) => {
    const access = await resolve(ctx, args.credential);
    if (!access) return null;
    const { admin } = access;
    const operators = await operatorRows(ctx);
    const events = await ctx.db.query("rondoniaAdminEvents").withIndex("by_admin_time", q => q.eq("adminId", admin._id)).order("desc").take(50);
    return {
      units: availableUnits(operators),
      operators: operators.filter(op => op.role !== "superadmin").map(op => ({
        id: op._id, code: op.operatorId, name: op.name, units: op.units, role: op.role, active: op.active, editable: canChangeMembership(op),
      })).sort((a, b) => a.code.localeCompare(b.code)),
      events: events.map(event => ({
        id: event._id, actorEmail: event.actorEmail, action: event.action, operatorName: event.operatorName, unit: event.unit, at: event.at,
      })),
    };
  },
});

export const setUnitAccess = mutation({
  args: { ...credentialArgs, operatorId: v.id("operators"), unit: v.string(), granted: v.boolean() },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.credential);
    const operator = await ctx.db.get(args.operatorId);
    if (!operator || !operator.active || !canChangeMembership(operator) || !availableUnits(await operatorRows(ctx)).includes(args.unit))
      throw new ConvexError("local_admin_operator");
    if (operator.units.includes(args.unit) === args.granted) return;
    const units = args.granted ? [...operator.units, args.unit] : operator.units.filter(unit => unit !== args.unit);
    await ctx.db.patch(operator._id, { units, updatedAt: new Date().toISOString(), authVersion: (operator.authVersion ?? 0) + 1 });
    await audit(ctx, admin, {
      action: args.granted ? "unit_granted" : "unit_revoked", operatorCode: operator.operatorId, operatorName: operator.name, unit: args.unit,
    });
  },
});

export const resetOperatorPin = mutation({
  args: { ...credentialArgs, operatorId: v.id("operators"), pin: v.string() },
  handler: async (ctx, args) => {
    const { admin } = await requireAdmin(ctx, args.credential);
    const operator = await ctx.db.get(args.operatorId);
    if (!operator || !operator.active || operator.role === "superadmin" || !/^(?:[0-9]{4}|[0-9]{8})$/.test(args.pin))
      throw new ConvexError("local_admin_operator");
    await ctx.db.patch(operator._id, {
      pinHash: await storePin("pin_" + args.pin),
      updatedAt: new Date().toISOString(),
      authVersion: (operator.authVersion ?? 0) + 1,
    });
    await audit(ctx, admin, { action: "operator_pin_reset", operatorCode: operator.operatorId, operatorName: operator.name });
  },
});
