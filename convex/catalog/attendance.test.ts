import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import schema from "../schema";
import { initialMerchandising } from "./merchandisingUtils";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/attendance.ts": () => import("./attendance"),
  "./catalog/merchandisingUtils.ts": () => import("./merchandisingUtils"),
};

async function setup(role = "gerente", active = true) {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    const operatorRef = await ctx.db.insert("operators", {
      operatorId: "manager-test",
      name: "Gerente",
      role,
      active,
      pinHash: "pin_1234",
      units: ["matriz"],
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest("e".repeat(64)),
      operatorRef,
      baseRole: role,
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    });
  });
  return t;
}

const input = {
  credential: "e".repeat(64),
  unit: "matriz",
  operatorId: "manager-test",
  pinHash: "pin_1234",
  contacts: [{ name: "Principal", phone: "+55 69 99272-0689" }],
  activeIndex: 0,
};

describe("DEC-CATALOGO-190: atendimento do catálogo", () => {
  it("usa o número aprovado antes do primeiro salvamento", async () => {
    const t = await setup();
    expect(await t.query(api.catalog.attendance.get, {})).toEqual({
      contacts: [{ name: "Atendimento principal", phone: "5569992720689" }],
      activeIndex: 0,
    });
    expect(await t.query(api.catalog.attendance.supportPhone, {})).toBeNull();
  });
  it("persiste os contatos e alterna o ativo sem duplicar a configuração", async () => {
    const t = await setup();
    await t.mutation(api.catalog.attendance.save, input);
    const contacts = [
      ...input.contacts,
      { name: "Balcão", phone: "+55 69 99922-9111" },
    ];
    await t.mutation(api.catalog.attendance.save, {
      ...input,
      contacts,
      activeIndex: 1,
    });
    expect(await t.query(api.catalog.attendance.get, {})).toEqual({
      contacts: [
        { name: "Principal", phone: "5569992720689" },
        { name: "Balcão", phone: "5569999229111" },
      ],
      activeIndex: 1,
    });
    expect(await t.query(api.catalog.attendance.supportPhone, {})).toBe("5569999229111");
    expect(
      await t.run((ctx) => ctx.db.query("catalogAttendance").collect()),
    ).toHaveLength(1);
  });
  it.each([
    ["atendente", true],
    ["gerente", false],
  ])("recusa perfil %s com ativo=%s", async (role, active) => {
    const t = await setup(role, active);
    await expect(
      t.mutation(api.catalog.attendance.save, input),
    ).rejects.toThrow();
  });
  it("recusa PIN incorreto e operador inexistente", async () => {
    const t = await setup();
    await expect(
      t.mutation(api.catalog.attendance.save, {
        ...input,
        pinHash: "pin_wrong",
      }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.catalog.attendance.save, {
        ...input,
        operatorId: "missing",
      }),
    ).rejects.toThrow();
  });
  it("recusa números inválidos, duplicados, seleção inválida e excesso de contatos", async () => {
    const t = await setup();
    const invalid = [
      { ...input, contacts: [] },
      { ...input, contacts: Array(4).fill(input.contacts[0]) },
      { ...input, contacts: [input.contacts[0], input.contacts[0]] },
      { ...input, activeIndex: 1 },
      { ...input, activeIndex: 0.5 },
      { ...input, contacts: [{ name: "", phone: "5569992720689" }] },
      { ...input, contacts: [{ name: "Principal", phone: "not-a-number" }] },
    ];
    for (const value of invalid)
      await expect(
        t.mutation(api.catalog.attendance.save, value),
      ).rejects.toThrow();
    expect(
      await t.run((ctx) => ctx.db.query("catalogAttendance").collect()),
    ).toHaveLength(0);
  });
});

async function setupMerchandising(role = "gerente", active = true) {
  const t = await setup(role, active);
  await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "hamburger",
      active: true,
      order: 1,
    });
    for (const documentKey of [
      ...initialMerchandising.dayPriorityKeys,
      ...initialMerchandising.nightPriorityKeys,
    ]) {
      await ctx.db.insert("products", {
        categoryId,
        documentKey,
        name: documentKey,
        active: true,
        featured: false,
      });
    }
  });
  return t;
}

describe("DEC-CATALOGO-210: shared merchandising settings", () => {
  const merchandisingInput = {
    credential: input.credential,
    unit: input.unit,
    operatorId: input.operatorId,
    pinHash: input.pinHash,
    merchandising: initialMerchandising,
  };
  it("uses approved defaults for an existing contact configuration", async () => {
    const t = await setup();
    await t.mutation(api.catalog.attendance.save, input);
    expect(await t.query(api.catalog.attendance.getMerchandising, {})).toEqual(
      initialMerchandising,
    );
  });
  it("persists settings across reads, retains contacts, and does not duplicate the record", async () => {
    const t = await setupMerchandising();
    await t.mutation(api.catalog.attendance.save, input);
    await t.mutation(
      api.catalog.attendance.saveMerchandising,
      merchandisingInput,
    );
    const modified = {
      ...initialMerchandising,
      enabled: false,
      nightStartsAt: "17:30",
      dayPriorityKeys: [],
    };
    await t.mutation(api.catalog.attendance.saveMerchandising, {
      ...merchandisingInput,
      merchandising: modified,
    });
    expect(await t.query(api.catalog.attendance.getMerchandising, {})).toEqual(
      modified,
    );
    expect(await t.query(api.catalog.attendance.get, {})).toEqual({
      contacts: [{ name: "Principal", phone: "5569992720689" }],
      activeIndex: 0,
    });
    await t.mutation(api.catalog.attendance.save, {
      ...input,
      contacts: [{ name: "Balcão", phone: "5569999229111" }],
    });
    expect(await t.query(api.catalog.attendance.getMerchandising, {})).toEqual(
      modified,
    );
    expect(
      await t.run((ctx) => ctx.db.query("catalogAttendance").collect()),
    ).toHaveLength(1);
  });
  it("creates settings safely before the first contact save", async () => {
    const t = await setupMerchandising();
    await t.mutation(
      api.catalog.attendance.saveMerchandising,
      merchandisingInput,
    );
    expect(await t.query(api.catalog.attendance.get, {})).toEqual({
      contacts: [{ name: "Atendimento principal", phone: "5569992720689" }],
      activeIndex: 0,
    });
  });
  it.each([
    ["atendente", true],
    ["gerente", false],
  ])("rejects role %s active=%s", async (role, active) => {
    const t = await setupMerchandising(String(role), Boolean(active));
    await expect(
      t.mutation(api.catalog.attendance.saveMerchandising, merchandisingInput),
    ).rejects.toThrow();
    expect(
      await t.run((ctx) => ctx.db.query("catalogAttendance").collect()),
    ).toHaveLength(0);
  });
  it("rejects wrong PIN, invalid settings and products outside the active catalog", async () => {
    const t = await setupMerchandising();
    await expect(
      t.mutation(api.catalog.attendance.saveMerchandising, {
        ...merchandisingInput,
        pinHash: "pin_wrong",
      }),
    ).rejects.toThrow();
    for (const patch of [
      { dayStartsAt: "18:00" },
      { nightStartsAt: "99:00" },
      { dayPriorityKeys: ["missing"] },
      {
        dayPriorityKeys: Array(9).fill(initialMerchandising.dayPriorityKeys[0]),
      },
    ])
      await expect(
        t.mutation(api.catalog.attendance.saveMerchandising, {
          ...merchandisingInput,
          merchandising: { ...initialMerchandising, ...patch },
        }),
      ).rejects.toThrow();
    expect(
      await t.run((ctx) => ctx.db.query("catalogAttendance").collect()),
    ).toHaveLength(0);
  });
  it("rejects a priority from an inactive category", async () => {
    const t = await setupMerchandising();
    await t.run(async (ctx) => {
      const category = await ctx.db.query("categories").first();
      await ctx.db.patch(category!._id, { active: false });
    });
    await expect(
      t.mutation(api.catalog.attendance.saveMerchandising, merchandisingInput),
    ).rejects.toThrow();
    expect(
      await t.run((ctx) => ctx.db.query("catalogAttendance").collect()),
    ).toHaveLength(0);
  });
});
