import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { correctionTaskRecipients } from "../operations/correctionRouting";
const modules = {
  "./production/stations.ts": () => import("./stations"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  let serial = 421000;
  async function person(
    role: string,
    unit = "matriz",
    station: "pizzas" | "separacao" = "pizzas",
  ) {
    const credential = nonce(++serial);
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: `QA421-${serial}`,
        name: `QA421 ${role} ${serial}`,
        role,
        units: [unit],
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(credential),
        baseRole: role,
        units: [unit],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      });
      await ctx.db.insert("productionAssignments", {
        unit,
        operatorRef: id,
        stations: [station],
        version: 1,
        updatedBy: id,
        updatedAt: Date.now(),
      });
      return id;
    });
    return { id, credential, unit };
  }
  const manager = await person("gerente"),
    original = await person("producao"),
    first = await person("producao"),
    second = await person("producao"),
    foreign = await person("producao", "filial");
  const save = (
    extra: Partial<
      import("convex/server").FunctionArgs<
        typeof api.production.stations.saveCorrectionCoverage
      >
    > = {},
  ) =>
    t.mutation(api.production.stations.saveCorrectionCoverage, {
      credential: manager.credential,
      unit: "matriz",
      operatorRef: original.id,
      station: "pizzas",
      available: true,
      substituteIds: [],
      expectedVersion: 0,
      operationId: nonce(++serial),
      ...extra,
    });
  const source = {
    catalogOrder: {
      unit: "matriz",
      workItems: [
        {
          itemKey: "pizza",
          state: "complete",
          completedBy: {
            operatorId: original.id,
            name: "Autor do preparo",
            role: "producao",
          },
        },
      ],
      acceptedBy: {
        operatorId: manager.id,
        name: "Atendimento",
        role: "gerente",
      },
    },
    presencialOrder: null,
    items: [{ key: "pizza", sector: "cozinha" }],
  } as never;
  const options = () =>
    t.run((ctx) =>
      correctionTaskRecipients(ctx, source, null, "pizza", "cozinha", "pizzas"),
    );
  return {
    t,
    manager,
    original,
    first,
    second,
    foreign,
    save,
    options,
    nonce: () => nonce(++serial),
  };
}
describe("DEC421: disponibilidade gerencial e autoria factual", () => {
  it("não usa cadastro ativo ou sessão como presença; disponível retorna ao autor do preparo, não ao remetente", async () => {
    const f = await fixture();
    expect(await f.options()).toEqual([]);
    await f.save();
    expect(await f.options()).toMatchObject([
      {
        id: f.original.id,
        originalId: f.original.id,
        target: "cozinha",
        station: "pizzas",
        requiresReturn: true,
      },
    ]);
  });
  it("oferece apenas substitutos configurados e habilitados, respeitando indisponibilidade e perda de acesso atual", async () => {
    const f = await fixture();
    await f.save({
      available: false,
      substituteIds: [f.first.id, f.second.id],
    });
    expect((await f.options()).map((option) => option.id)).toEqual([
      f.first.id,
      f.second.id,
    ]);
    await f.save({
      operatorRef: f.first.id,
      available: false,
      substituteIds: [],
    });
    expect((await f.options()).map((option) => option.id)).toEqual([
      f.second.id,
    ]);
    await f.t.run((ctx) => ctx.db.patch(f.second.id, { active: false }));
    expect(await f.options()).toEqual([]);
  });
  it("exige gerência e escopo; recusa substituto estrangeiro, próprio, duplicado ou sem o posto", async () => {
    const f = await fixture();
    await expect(
      f.save({ credential: f.original.credential }),
    ).rejects.toThrow();
    await expect(
      f.t.query(api.production.stations.correctionCoverage, {
        credential: f.original.credential,
        unit: "matriz",
      }),
    ).rejects.toThrow();
    for (const substituteIds of [
      [f.foreign.id],
      [f.original.id],
      [f.first.id, f.first.id],
    ])
      await expect(f.save({ substituteIds })).rejects.toThrow();
    await f.t.run(async (ctx) => {
      const row = await ctx.db
        .query("productionAssignments")
        .withIndex("by_unit_operator", (q) =>
          q.eq("unit", "matriz").eq("operatorRef", f.first.id),
        )
        .unique();
      await ctx.db.patch(row!._id, { stations: ["separacao"] });
    });
    await expect(f.save({ substituteIds: [f.first.id] })).rejects.toThrow();
  });
  it("audita antes/depois com versão e repetição segura; conflitos não sobrescrevem o cadastro", async () => {
    const f = await fixture(),
      operationId = f.nonce();
    await f.save({ operationId });
    await f.save({ operationId });
    await expect(f.save({ operationId, available: false })).rejects.toThrow(
      "production_conflict",
    );
    await expect(f.save({ available: false })).rejects.toThrow(
      "production_conflict",
    );
    const events = await f.t.run((ctx) =>
      ctx.db.query("productionCorrectionCoverageEvents").collect(),
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      version: 1,
      actor: { actor: { operatorId: f.manager.id } },
      before: "null",
    });
    await f.t.run((ctx) => ctx.db.patch(f.original.id, { active: false }));
    await f.save({
      available: false,
      substituteIds: [f.first.id],
      expectedVersion: 1,
    });
    expect((await f.options()).map((option) => option.id)).toEqual([
      f.first.id,
    ]);
  });
});
