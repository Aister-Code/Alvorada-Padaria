import { internalMutation, mutation } from "../_generated/server";
import { ConvexError, v } from "convex/values";
import { isStoredPin, readPin, storePin, verifyPin } from "./pins";
import { allStations } from "../production/contracts";
import {
  createOperatorSession,
  operatorState,
  recordAccessEvent,
  sessionDigest,
} from "./sessionUtils";

const loginFailureLimit = 5;
const loginPauseDurationMs = 5 * 60 * 1000;

// DEC-CATALOGO-388: explicitly invoked deployment configuration, never automatic startup.
export const configureDemoOperators388 = internalMutation({
  args: { pinHashes: v.array(v.string()) },
  handler: async (ctx, args) => {
    // Precompute the verifiers in the private deployment command: local mutations have a 1s limit.
    // This internal-only configuration is never the public login/create/reset wire contract.
    if (
      args.pinHashes.length !== 10 ||
      args.pinHashes.some((hash) => !isStoredPin(hash)) ||
      new Set(args.pinHashes.map((hash) => hash.split("$")[2])).size !== 10
    )
      throw new ConvexError("demo_configuration_invalid");
    const marker = "DEC-CATALOGO-388";
    const templates = [
      { name: "Proprietário fictício", role: "proprietario" },
      { name: "Gerente fictício", role: "gerente" },
      { name: "Caixa fictício", role: "caixa" },
      { name: "Atendente fictício", role: "atendente" },
      { name: "Produção fictícia", role: "producao" },
      { name: "Separação fictícia", role: "separacao" },
      { name: "Estoque fictício", role: "estoque" },
      { name: "Financeiro fictício", role: "financeiro" },
      { name: "Entregador fictício 01", role: "delivery" },
      { name: "Entregador fictício 02", role: "delivery" },
    ] as const;
    const operators = await ctx.db.query("operators").collect();
    const existing = operators.filter(
      (operator) => operator.createdBy === marker,
    );
    const publicPeople = (people: typeof operators) =>
      people.map((person) => ({
        code: person.operatorId,
        name: person.name,
        role: person.role,
        units: person.units,
      }));
    if (existing.length) {
      if (existing.length !== templates.length)
        throw new ConvexError("demo_configuration_conflict");
      return { created: 0, people: publicPeople(existing) };
    }
    const maximum = operators
      .map((operator) => Number(operator.operatorId))
      .filter((code) => Number.isSafeInteger(code) && code >= 0 && code < 700)
      .reduce((highest, code) => Math.max(highest, code), 0);
    if (maximum + templates.length >= 700)
      throw new ConvexError("demo_configuration_conflict");
    const actor = {
      kind: "system" as const,
      id: marker,
      baseRole: "configuration",
    };
    const now = Date.now();
    const people: typeof operators = [];
    for (const [index, template] of templates.entries()) {
      const id = await ctx.db.insert("operators", {
        operatorId: String(maximum + index + 1).padStart(3, "0"),
        name: template.name,
        role: template.role,
        units: ["matriz"],
        active: true,
        pinHash: args.pinHashes[index],
        createdBy: marker,
        createdAt: new Date(now).toISOString(),
        updatedAt: new Date(now).toISOString(),
      });
      const person = await ctx.db.get(id);
      if (!person) throw new Error("operator_created_missing");
      people.push(person);
      await recordAccessEvent(
        ctx,
        actor,
        "operator_created",
        person.operatorId,
        "matriz",
        undefined,
        operatorState(person),
      );
      if (template.role === "producao" || template.role === "separacao") {
        const stations =
          template.role === "separacao"
            ? ["separacao" as const]
            : allStations.filter((station) => station !== "separacao");
        await ctx.db.insert("productionAssignments", {
          unit: "matriz",
          operatorRef: id,
          stations,
          functions: [template.role],
          shareCatalog: false,
          whatsappAttendance: false,
          removeOrderItems: false,
          version: 0,
          updatedBy: id,
          updatedAt: now,
        });
        await recordAccessEvent(
          ctx,
          actor,
          "operator_demo_station_configured",
          person.operatorId,
          "matriz",
          undefined,
          operatorState(person),
        );
      }
    }
    return { created: people.length, people: publicPeople(people) };
  },
});

export const loginOperator = mutation({
  args: { operatorId: v.string(), pinHash: v.string(), credential: v.string() },
  handler: async (ctx, args) => {
    // Malformed credentials fail before checking whether a PIN is correct.
    await sessionDigest(args.credential);
    const operator = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", args.operatorId))
      .unique();
    if (!operator?.active)
      return { success: false, reason: "invalid_credentials" as const };
    const attempts = await ctx.db
      .query("operatorLoginAttempts")
      .withIndex("by_operator", (q) => q.eq("operatorRef", operator._id))
      .unique();
    const now = Date.now();
    if (attempts?.blockedUntil !== undefined && attempts.blockedUntil > now)
      return {
        success: false,
        reason: "rate_limited" as const,
        retryAfterMs: attempts.blockedUntil - now,
      };
    if (!(await verifyPin(args.pinHash, operator.pinHash))) {
      // Returning the refusal commits the counter; throwing would roll it back.
      const failures =
        (attempts?.blockedUntil !== undefined ? 0 : (attempts?.failures ?? 0)) +
        1;
      const blockedUntil =
        failures >= loginFailureLimit ? now + loginPauseDurationMs : undefined;
      const state = { failures, blockedUntil, updatedAt: now };
      if (attempts) await ctx.db.patch(attempts._id, state);
      else
        await ctx.db.insert("operatorLoginAttempts", {
          operatorRef: operator._id,
          ...state,
        });
      if (blockedUntil !== undefined) {
        await recordAccessEvent(
          ctx,
          { kind: "system", id: "login-attempt-limit", baseRole: "system" },
          "login_paused",
          operator.operatorId,
        );
        return {
          success: false,
          reason: "rate_limited" as const,
          retryAfterMs: loginPauseDurationMs,
        };
      }
      return { success: false, reason: "invalid_credentials" as const };
    }
    if (!isStoredPin(operator.pinHash))
      await ctx.db.patch(operator._id, {
        pinHash: await storePin(args.pinHash),
      });
    const session = await createOperatorSession(ctx, operator, args.credential);
    if (attempts) await ctx.db.delete(attempts._id);
    return {
      success: true,
      session,
    };
  },
});

export const seedOperators = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("operators").collect();
    if (existing.length > 0) return null;
    const ops = [
      {
        operatorId: "001",
        name: "Ruth",
        role: "proprietaria",
        pinHash: await storePin("pin_1234"),
        units: ["matriz", "filial-1"],
        active: true,
      },
      {
        operatorId: "002",
        name: "Jailson",
        role: "proprietario",
        pinHash: await storePin("pin_5678"),
        units: ["matriz", "filial-1"],
        active: true,
      },
      {
        operatorId: "003",
        name: "Atendente",
        role: "atendente",
        pinHash: await storePin("pin_0000"),
        units: ["matriz"],
        active: true,
      },
    ];
    for (const op of ops) {
      await ctx.db.insert("operators", op);
    }
    return true;
  },
});

export const ensureSystemOperators = internalMutation({
  args: {},
  handler: async (ctx) => {
    const systemOps = [
      {
        operatorId: "700",
        name: "Admin",
        role: "superadmin",
        pinHash: await storePin("pin_1234"),
        units: ["*"],
        active: true,
      },
    ];
    for (const op of systemOps) {
      const existing = await ctx.db
        .query("operators")
        .withIndex("by_operatorId", (q) => q.eq("operatorId", op.operatorId))
        .unique();
      if (!existing) {
        await ctx.db.insert("operators", op);
      }
    }
    return true;
  },
});

// DEC-CATALOGO-264: deployment-admin-only configuration; no public rename API.
export const renameApprovedOperators = internalMutation({
  args: {},
  handler: async (ctx) => {
    const targets = [
      { code: "001", previous: "Gerente", name: "Ruth", role: "gerente" },
      { code: "002", previous: "Caixa", name: "Jailson", role: "caixa" },
      {
        code: "700",
        previous: "RondônIA Dev",
        name: "Admin",
        role: "superadmin",
      },
    ];
    const rows = await Promise.all(
      targets.map(async (target) => {
        const operator = await ctx.db
          .query("operators")
          .withIndex("by_operatorId", (q) => q.eq("operatorId", target.code))
          .unique();
        if (
          !operator ||
          operator.role !== target.role ||
          ![target.previous, target.name].includes(operator.name)
        )
          throw new ConvexError("operator_configuration_conflict");
        return { target, operator };
      }),
    );
    let changed = 0;
    for (const { target, operator } of rows) {
      if (operator.name === target.name) continue;
      const updatedAt = nowISO();
      await ctx.db.patch(operator._id, { name: target.name, updatedAt });
      await recordAccessEvent(
        ctx,
        { kind: "system", id: "DEC-CATALOGO-264", baseRole: "configuration" },
        "operator_name_configured",
        operator.operatorId,
        undefined,
        operatorState(operator),
        { ...operatorState(operator), name: target.name },
      );
      changed++;
    }
    return { changed };
  },
});

// DEC-CATALOGO-273: only deployment administration may apply this configuration.
export const configureApprovedOwners = internalMutation({
  args: {},
  handler: async (ctx) => {
    const targets = [
      {
        code: "001",
        name: "Ruth",
        previousRole: "gerente",
        role: "proprietaria",
        previousUnits: ["matriz", "filial-1"],
      },
      {
        code: "002",
        name: "Jailson",
        previousRole: "caixa",
        role: "proprietario",
        previousUnits: ["matriz"],
      },
    ];
    const units = ["matriz", "filial-1"];
    const rows = await Promise.all(
      targets.map(async (target) => {
        const operator = await ctx.db
          .query("operators")
          .withIndex("by_operatorId", (q) => q.eq("operatorId", target.code))
          .unique();
        const expectedUnits =
          operator?.role === target.role ? units : target.previousUnits;
        if (
          !operator ||
          !operator.active ||
          operator.name !== target.name ||
          ![target.previousRole, target.role].includes(operator.role) ||
          JSON.stringify([...operator.units].sort()) !==
            JSON.stringify([...expectedUnits].sort())
        )
          throw new ConvexError("owner_configuration_conflict");
        return { target, operator };
      }),
    );
    let changed = 0,
      sessionsUpdated = 0;
    for (const { target, operator } of rows) {
      if (operator.role === target.role) continue;
      const validSessions = (
        await ctx.db
          .query("operatorSessions")
          .filter((q) => q.eq(q.field("operatorRef"), operator._id))
          .collect()
      ).filter(
        (session) =>
          session.revokedAt === undefined &&
          session.expiresAt > Date.now() &&
          session.baseRole === operator.role &&
          session.authVersion === (operator.authVersion ?? 0) &&
          session.units.some((unit) => operator.units.includes(unit)),
      );
      await ctx.db.patch(operator._id, {
        role: target.role,
        units,
        updatedAt: nowISO(),
      });
      for (const session of validSessions) {
        // Preserve credential, authVersion, creation and expiration. Invalid sessions stay invalid.
        await ctx.db.patch(session._id, { baseRole: target.role, units });
        sessionsUpdated++;
      }
      await recordAccessEvent(
        ctx,
        { kind: "system", id: "DEC-CATALOGO-273", baseRole: "configuration" },
        "owner_profile_configured",
        operator.operatorId,
        undefined,
        operatorState(operator),
        { ...operatorState(operator), role: target.role, units },
      );
      changed++;
    }
    return { changed, sessionsUpdated };
  },
});

function nowISO(): string {
  return new Date().toISOString();
}

// Deployment administration only. Same PIN, role, units, authVersion and sessions.
export const migratePinStorage = internalMutation({
  args: { apply: v.boolean() },
  handler: async (ctx, { apply }) => {
    const operators = await ctx.db.query("operators").collect();
    const resets = await ctx.db.query("pinResets").collect();
    if (
      [
        ...operators.map((row) => row.pinHash),
        ...resets.map((row) => row.newPinHash),
      ].some((hash) => !isStoredPin(hash) && readPin(hash) === null)
    )
      throw new ConvexError("pin_storage_configuration_conflict");
    const pendingOperators = operators.filter(
      (row) => !isStoredPin(row.pinHash),
    );
    const pendingResets = resets.filter((reset) => {
      const operator = operators.find(
        (row) => row.operatorId === reset.operatorId,
      );
      return (
        !isStoredPin(reset.newPinHash) ||
        (reset.status === "pending" &&
          reset.authVersion === undefined &&
          operator !== undefined)
      );
    });
    if (!apply) {
      // Prove support without writing. Each invocation stays within the mutation runtime limit.
      const proof = await storePin("pin_4826");
      if (!(await verifyPin("pin_4826", proof)))
        throw Error("pin_storage_verification_failed");
      return {
        apply,
        operatorsChanged: pendingOperators.length,
        resetsChanged: pendingResets.length,
      };
    }
    const operator = pendingOperators[0];
    if (operator) {
      const pinHash = await storePin(operator.pinHash);
      if (!(await verifyPin(operator.pinHash, pinHash)))
        throw Error("pin_storage_verification_failed");
      await ctx.db.patch(operator._id, { pinHash });
      await recordAccessEvent(
        ctx,
        { kind: "system", id: "DEC-CATALOGO-285", baseRole: "configuration" },
        "pin_storage_upgraded",
        operator.operatorId,
      );
      return { apply, operatorsChanged: 1, resetsChanged: 0 };
    }
    const reset = pendingResets[0];
    if (reset) {
      const target = operators.find(
        (row) => row.operatorId === reset.operatorId,
      );
      const newPinHash = isStoredPin(reset.newPinHash)
        ? reset.newPinHash
        : await storePin(reset.newPinHash);
      if (
        !isStoredPin(reset.newPinHash) &&
        !(await verifyPin(reset.newPinHash, newPinHash))
      )
        throw Error("pin_storage_verification_failed");
      await ctx.db.patch(reset._id, {
        newPinHash,
        ...(reset.status === "pending" &&
        reset.authVersion === undefined &&
        target
          ? { authVersion: target.authVersion ?? 0 }
          : {}),
      });
      return { apply, operatorsChanged: 0, resetsChanged: 1 };
    }
    return { apply, operatorsChanged: 0, resetsChanged: 0 };
  },
});
