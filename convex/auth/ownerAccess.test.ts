import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import {
  hasOperationalRole,
  isManagerRole,
  ownerRoles,
  operationalRoles,
} from "./rolePermissions";
import { getModulesForRole } from "../../src/pages/dashboard/_lib/modules";

const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(
    ([path, load]) => [path.replace("/convex/", "./"), load],
  ),
);
const tokens = ["a".repeat(64), "b".repeat(64)];
const pinHash = "pin_4826";
const paginationOpts = { numItems: 20, cursor: null };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1800000000000);
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});
async function fixture() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    for (const [operatorId, name, role, units] of [
      ["001", "Ruth", "gerente", ["matriz", "filial-1"]],
      ["002", "Jailson", "caixa", ["matriz"]],
      ["003", "Atendente", "atendente", ["matriz"]],
      ["700", "Admin", "superadmin", ["*"]],
    ] as const)
      await ctx.db.insert("operators", {
        operatorId,
        name,
        role,
        units: [...units],
        active: true,
        pinHash,
        authVersion: 3,
        phone: "test-phone",
      });
  });
  for (const [index, operatorId] of ["001", "002"].entries())
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId,
      pinHash,
      credential: tokens[index],
    });
  return t;
}

it("DEC-CATALOGO-606 impede o gerente de atribuir ou administrar o perfil proprietário", async () => {
  const t = await fixture();
  await t.run(async (ctx) => {
    const owner = await ctx.db
      .query("operators")
      .withIndex("by_operatorId", (q) => q.eq("operatorId", "002"))
      .unique();
    await ctx.db.patch(owner!._id, { role: "proprietario" });
  });
  const scope = { credential: tokens[0], unit: "matriz" };
  const forbidden = /Apenas proprietários/;
  await expect(
    t.mutation(api.operators.manage.createOperator, {
      ...scope, name: "Novo proprietário", role: "proprietario", pinHash,
    }),
  ).rejects.toThrow(forbidden);
  await expect(
    t.mutation(api.operators.manage.updateOperator, {
      ...scope, operatorId: "003", name: "Atendente", role: "proprietaria",
    }),
  ).rejects.toThrow(forbidden);
  await expect(
    t.mutation(api.operators.manage.updateOperator, {
      ...scope, operatorId: "002", name: "Jailson", role: "caixa",
    }),
  ).rejects.toThrow(forbidden);
  await expect(
    t.mutation(api.operators.manage.setOperatorActive, {
      ...scope, operatorId: "002", active: false,
    }),
  ).rejects.toThrow(forbidden);
  await expect(
    t.mutation(api.operators.manage.resetOperatorPin, {
      ...scope, operatorId: "002", newPinHash: pinHash,
    }),
  ).rejects.toThrow(forbidden);
});

describe("DEC-CATALOGO-273: proprietários e preservação dos acessos", () => {
  it("migra somente os dois proprietários e sessões válidas, preservando prazo, PIN, outros campos e eventos anteriores", async () => {
    const t = await fixture();
    const previous = await t.run((ctx) => ctx.db.query("operators").collect());
    const sessions = await t.run((ctx) =>
      ctx.db.query("operatorSessions").collect(),
    );
    const initialEvents = await t.run((ctx) =>
      ctx.db.query("operatorAccessEvents").collect(),
    );
    const invalid = await t.run(async (ctx) => {
      const template = sessions[0];
      const { _id, _creationTime, ...fields } = template;
      void _id;
      void _creationTime;
      const ids = [];
      for (const [index, patch] of [
        { expiresAt: Date.now() },
        { revokedAt: Date.now() },
        { authVersion: 2 },
        { baseRole: "caixa" },
        { units: ["other-unit"] },
      ].entries())
        ids.push(
          await ctx.db.insert("operatorSessions", {
            ...fields,
            credentialHash: `invalid-${index}`,
            ...patch,
          }),
        );
      return Promise.all(ids.map((id) => ctx.db.get(id)));
    });
    expect(
      await t.mutation(internal.auth.operators.configureApprovedOwners, {}),
    ).toEqual({ changed: 2, sessionsUpdated: 2 });
    const after = await t.run((ctx) => ctx.db.query("operators").collect());
    for (const operator of previous) {
      const current = after.find((row) => row._id === operator._id)!;
      if (["001", "002"].includes(operator.operatorId))
        expect(current).toEqual({
          ...operator,
          role: operator.operatorId === "001" ? "proprietaria" : "proprietario",
          units: ["matriz", "filial-1"],
          updatedAt: new Date().toISOString(),
        });
      else expect(current).toEqual(operator);
    }
    const afterSessions = await t.run((ctx) =>
      ctx.db.query("operatorSessions").collect(),
    );
    for (const [index, session] of sessions.entries()) {
      expect(afterSessions.find((row) => row._id === session._id)).toEqual({
        ...session,
        baseRole: ownerRoles[index],
        units: ["matriz", "filial-1"],
      });
      expect(
        await t.query(api.auth.sessions.read, { credential: tokens[index] }),
      ).toMatchObject({
        expiresAt: session.expiresAt,
        operator: { role: ownerRoles[index], units: ["matriz", "filial-1"] },
      });
    }
    for (const session of invalid)
      expect(afterSessions.find((row) => row._id === session!._id)).toEqual(
        session,
      );
    const events = await t.run((ctx) =>
      ctx.db.query("operatorAccessEvents").collect(),
    );
    expect(events.slice(0, initialEvents.length)).toEqual(initialEvents);
    expect(
      events.filter((e) => e.action === "owner_profile_configured"),
    ).toHaveLength(2);
    expect(
      events
        .filter((e) => e.action === "owner_profile_configured")
        .every((e) => e.actor.id === "DEC-CATALOGO-273" && e.before && e.after),
    ).toBe(true);
    expect(JSON.stringify(events)).not.toContain(pinHash);
    expect(
      await t.mutation(internal.auth.operators.configureApprovedOwners, {}),
    ).toEqual({ changed: 0, sessionsUpdated: 0 });
    expect(
      await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect()),
    ).toEqual(events);
    vi.setSystemTime(sessions[0].expiresAt);
    expect(
      await t.query(api.auth.sessions.read, { credential: tokens[0] }),
    ).toBeNull();
  });
  it.each(["missing", "name", "role", "units", "inactive"])(
    "recusa conflito %s antes de modificar os cadastros",
    async (conflict) => {
      const t = await fixture();
      await t.run(async (ctx) => {
        const operator = (await ctx.db
          .query("operators")
          .withIndex("by_operatorId", (q) => q.eq("operatorId", "002"))
          .unique())!;
        if (conflict === "missing") await ctx.db.delete(operator._id);
        else
          await ctx.db.patch(
            operator._id,
            conflict === "name"
              ? { name: "Outro cadastro" }
              : conflict === "role"
                ? { role: "atendente" }
                : conflict === "units"
                  ? { units: ["other-unit"] }
                  : { active: false },
          );
      });
      const before = await t.run(async (ctx) => [
        await ctx.db.query("operators").collect(),
        await ctx.db.query("operatorSessions").collect(),
        await ctx.db.query("operatorAccessEvents").collect(),
      ]);
      await expect(
        t.mutation(internal.auth.operators.configureApprovedOwners, {}),
      ).rejects.toThrow("owner_configuration_conflict");
      expect(
        await t.run(async (ctx) => [
          await ctx.db.query("operators").collect(),
          await ctx.db.query("operatorSessions").collect(),
          await ctx.db.query("operatorAccessEvents").collect(),
        ]),
      ).toEqual(before);
    },
  );
  it("novos bootstraps usam os perfis e unidades aprovados, sem gerente ativo", async () => {
    const t = convexTest(schema, modules);
    await t.mutation(internal.auth.operators.seedOperators, {});
    const ops = await t.run((ctx) => ctx.db.query("operators").collect());
    expect(
      ops
        .filter((op) => ["001", "002"].includes(op.operatorId))
        .map((op) => [op.operatorId, op.role, op.units]),
    ).toEqual([
      ["001", "proprietaria", ["matriz", "filial-1"]],
      ["002", "proprietario", ["matriz", "filial-1"]],
    ]);
    expect(ops.filter((op) => op.active && op.role === "gerente")).toEqual([]);
  });
  it.each(ownerRoles)(
    "%s tem todos os módulos e as permissões existentes, sem alterar os demais perfis",
    (role) => {
      expect(isManagerRole(role)).toBe(true);
      for (const allowed of operationalRoles)
        expect(hasOperationalRole(role, [allowed])).toBe(true);
      expect(getModulesForRole(role)).toEqual(getModulesForRole("gerente"));
      expect(hasOperationalRole("caixa", ["gerente"])).toBe(false);
      expect(hasOperationalRole("delivery", ["atendente"])).toBe(false);
      expect(isManagerRole("superadmin")).toBe(false);
      expect(hasOperationalRole(undefined, ["gerente"])).toBe(false);
    },
  );
  it.each(
    ownerRoles.flatMap((role, index) =>
      ["matriz", "filial-1"].map((unit) => [role, index, unit] as const),
    ),
  )(
    "%s opera %s nas duas unidades sem ultrapassar a autorização",
    async (_role, index, unit) => {
      const t = await fixture();
      await t.mutation(internal.auth.operators.configureApprovedOwners, {});
      const access = { credential: tokens[index], unit };
      await t.query(api.operators.manage.listOperatorsByUnit, access);
      await t.query(api.clients.manage.attentionSummary, access);
      await t.query(api.clients.manage.capacityIssue, access);
      await t.query(api.dashboard.summary.orders, access);
      await t.query(api.dashboard.summary.productionPending, access);
      await t.query(api.venda.presencial.list, {
        ...access,
        view: "balcao",
        paginationOpts,
      });
      await t.query(api.operations.baskets.list, {
        ...access,
        view: "pending",
        paginationOpts,
      });
      await t.query(api.operations.dispatch.ready, {
        ...access,
        mode: "atendimento",
        origin: "pdv",
        paginationOpts,
      });
      for (const sector of ["cozinha", "atendimento"] as const)
        await t.query(api.venda.presencialPreparation.queue, {
          ...access,
          sector,
          paginationOpts,
        });
      await t.mutation(api.venda.mesas.saveSettings, {
        ...access,
        requestId: "1".repeat(64),
        expectedVersion: 0,
        activeKeys: ["salao:01"],
        groups: [],
      });
      expect((await t.query(api.venda.mesas.tables, access)).version).toBe(1);
      await expect(
        t.query(api.operators.manage.listOperatorsByUnit, {
          ...access,
          unit: "other-unit",
        }),
      ).rejects.toThrow();
      await expect(
        t.query(api.operators.manage.listOperatorsByUnit, {
          ...access,
          unit: "*",
        }),
      ).rejects.toThrow();
      await expect(
        t.mutation(api.operators.manage.updateOperator, {
          ...access,
          operatorId: "700",
          name: "Admin",
          role: "proprietario",
        }),
      ).rejects.toThrow();
      if (unit === "matriz") {
        const scope = {
          ...access,
          unit: "matriz" as const,
          mode: "atendimento" as const,
        };
        await t.query(api.catalog.tracking.operatorPendingCount, scope);
        for (const sector of ["cozinha", "atendimento"] as const)
          await t.query(api.catalog.preparation.pendingCount, {
            ...scope,
            sector,
            mode: sector === "cozinha" ? "producao" : "atendimento",
          });
        await expect(
          t.query(api.catalog.preparation.pendingCount, {
            ...scope,
            sector: "cozinha",
          }),
        ).rejects.toThrow("client_forbidden");
      }
    },
  );
  it.each(ownerRoles)(
    "%s aceita e prepara um pedido com autoria real no histórico",
    async (_role) => {
      const index = ownerRoles.indexOf(_role);
      const t = await fixture();
      await t.mutation(internal.auth.operators.configureApprovedOwners, {});
      await t.run(async (ctx) => {
        const categoryId = await ctx.db.insert("categories", {
          name: "Lanches",
          slug: "lanches",
          icon: "food",
          active: true,
          order: 1,
        });
        await ctx.db.insert("products", {
          name: "Misto Quente",
          description: "Pão, presunto e queijo.",
          documentKey: "misto",
          categoryId,
          basePrice: 9,
          priceStatus: "confirmado",
          active: true,
          featured: false,
        });
      });
      const customer = "c".repeat(64);
      const context = await t.mutation(api.catalog.customerContexts.open, {
        credential: customer,
        initialData: {
          contact: { name: "Cliente teste", phone: "69999990000" },
          addresses: [],
          selectedAddressId: null,
        },
      });
      const items = [
        {
          itemKey: "misto",
          productKey: "misto",
          quantity: 1,
          optionKey: null,
          legacySizeIndex: null,
          complements: [],
          upgradeKey: null,
          note: "",
          expectedUnitCents: 900,
          pizza: null,
        },
      ];
      const preview = (await t.query(api.catalog.bag.preview, {
        credential: customer,
        items,
      }))!;
      const bag = await t.mutation(api.catalog.bag.quote, {
        credential: customer,
        requestId: "1".repeat(64),
        expectedContextVersion: context.version,
        items,
        confirm: true,
        expectedConditionsHash: preview.conditionsHash,
      });
      const destination = {
        credential: customer,
        fulfillment: "pickup" as const,
        addressId: null,
      };
      const deliveryPreview = (await t.query(
        api.catalog.delivery.preview,
        destination,
      ))!;
      const delivery = await t.mutation(api.catalog.delivery.quote, {
        ...destination,
        requestId: "2".repeat(64),
        expectedContextVersion: context.version,
        confirm: true,
        expectedRatesVersion: deliveryPreview.ratesVersion,
        expectedAmountCents: 0,
      });
      const request = await t.mutation(api.catalog.requests.submit, {
        credential: customer,
        operationId: "3".repeat(64),
        expectedContextVersion: context.version,
        bagQuoteId: bag.quoteId,
        deliveryQuoteId: delivery.quoteId,
        expectedTotalCents: 900,
        payment: { method: "credit", cashChange: null, cashTenderCents: null },
      });
      const scope = {
        credential: tokens[index],
        unit: "matriz" as const,
        mode: "atendimento" as const,
      };
      const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
        ...scope,
        requestId: request.requestId,
        expectedVersion: 1,
      });
      expect(accepted.acceptedBy.role).toBe(_role);
      const advance = {
        ...scope,
        mode: "producao" as const,
        sector: "cozinha" as const,
        orderId: accepted.orderId,
        itemKey: "misto",
      };
      await t.mutation(api.catalog.preparation.advance, {
        ...advance,
        action: "start",
        expectedVersion: 0,
      });
      await t.mutation(api.catalog.preparation.advance, {
        ...advance,
        action: "complete",
        expectedVersion: 1,
      });
      const detail = await t.query(api.catalog.preparation.detail, {
        ...scope,
        mode: "producao",
        sector: "cozinha",
        orderId: accepted.orderId,
      });
      expect(detail).not.toBeNull();
      const events = await t.run((ctx) =>
        ctx.db.query("catalogPreparationEvents").collect(),
      );
      expect(events.map((e) => [e.action, e.actor.role])).toEqual([
        ["start", _role],
        ["complete", _role],
      ]);
    },
  );
});
