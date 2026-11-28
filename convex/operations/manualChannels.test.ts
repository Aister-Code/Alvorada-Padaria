import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { publicMenuUrl, businessPhone } from "./manualChannels";
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./operations/manualChannels.ts": () => import("./manualChannels"),
  "./production/stations.ts": () => import("../production/stations"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
};
const credential = "a".repeat(64),
  worker = "b".repeat(64),
  n = (i: number) => i.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const manager = await ctx.db.insert("operators", {
      operatorId: "M311",
      name: "Gerência",
      role: "gerente",
      units: ["matriz", "filial"],
      active: true,
      pinHash: "fixture",
    });
    const person = await ctx.db.insert("operators", {
      operatorId: "P311",
      name: "Colaborador",
      role: "estoque",
      units: ["matriz", "filial"],
      active: true,
      pinHash: "fixture",
    });
    for (const [operatorRef, token, role] of [
      [manager, credential, "gerente"],
      [person, worker, "estoque"],
    ] as const)
      await ctx.db.insert("operatorSessions", {
        operatorRef,
        credentialHash: await sessionDigest(token),
        baseRole: role,
        units: ["matriz", "filial"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60000,
      });
    return { manager, person };
  });
  return { t, ...ids };
}
const input = {
  credential,
  unit: "matriz",
  expectedVersion: 0,
  operationId: n(1),
  catalogUrl: "",
  numbers: [
    { id: n(11), label: "Atendimento", phone: "+55 (69) 99999-1111" },
    { id: n(12), label: "Reserva", phone: "5569999992222" },
  ],
  activeId: n(11),
};
describe("DEC-CATALOGO-311 canais manuais", () => {
  it("aceita link pendente e rejeita endereço local ou credencial na URL", () => {
    expect(publicMenuUrl("")).toBe("");
    expect(publicMenuUrl("https://padaria.example/cardapio")).toBe(
      "https://padaria.example/cardapio",
    );
    for (const url of [
      "http://site.example",
      "https://localhost:5173/cardapio",
      "https://127.0.0.1",
      "https://192.168.1.2",
      "https://10.0.0.1",
      "https://user:secret@site.example",
      "https://site.example?credential=secret",
    ])
      expect(() => publicMenuUrl(url)).toThrow("channel_public_url_required");
    expect(businessPhone(input.numbers[0].phone)).toBe("5569999991111");
    expect(() => businessPhone("abcdef")).toThrow("channel_invalid_phone");
  });
  it("mantém um ativo, separa unidades e preserva idempotência/conflito", async () => {
    const { t } = await fixture();
    expect(await t.mutation(api.operations.manualChannels.save, input)).toEqual(
      { version: 1 },
    );
    expect(await t.mutation(api.operations.manualChannels.save, input)).toEqual(
      { version: 1 },
    );
    const data = await t.query(api.operations.manualChannels.read, {
      credential,
      unit: "matriz",
    });
    expect(data.numbers).toHaveLength(2);
    expect(data.activeId).toBe(n(11));
    expect(
      (
        await t.query(api.operations.manualChannels.read, {
          credential,
          unit: "filial",
        })
      ).numbers,
    ).toHaveLength(0);
    await expect(
      t.mutation(api.operations.manualChannels.save, {
        ...input,
        operationId: n(2),
        activeId: n(12),
      }),
    ).rejects.toThrow("channel_conflict");
    await t.mutation(api.operations.manualChannels.save, {
      ...input,
      expectedVersion: 1,
      operationId: n(3),
      activeId: n(12),
    });
    expect(
      (
        await t.query(api.operations.manualChannels.read, {
          credential,
          unit: "matriz",
        })
      ).activeId,
    ).toBe(n(12));
    await expect(
      t.mutation(api.operations.manualChannels.save, {
        ...input,
        expectedVersion: 2,
        operationId: n(4),
        activeId: n(90),
      }),
    ).rejects.toThrow("channel_invalid");
    expect(
      await t.run((ctx) =>
        ctx.db.query("manualWhatsAppChannelEvents").collect(),
      ),
    ).toHaveLength(2);
  });
  it("compartilhar não autoriza acompanhar mensagens nem configurar; revogação é imediata", async () => {
    const { t, person } = await fixture();
    await t.mutation(api.operations.manualChannels.save, {
      ...input,
      catalogUrl: "https://padaria.example/cardapio",
    });
    const permission = {
      credential,
      unit: "matriz",
      operatorRef: person,
      stations: [],
      functions: [],
      shareCatalog: true,
      whatsappAttendance: false,
      expectedVersion: 0,
      requestId: n(8),
    };
    await t.mutation(api.production.stations.save, permission);
    const shared = await t.query(api.operations.manualChannels.read, {
      credential: worker,
      unit: "matriz",
    });
    expect(shared.share).toBe(true);
    expect(shared.attend).toBe(false);
    expect(shared.numbers).toEqual([]);
    expect(shared.catalogUrl).toBe("https://padaria.example/cardapio");
    await expect(
      t.mutation(api.operations.manualChannels.save, {
        ...input,
        credential: worker,
      }),
    ).rejects.toThrow("Acesso negado");
    await t.mutation(api.production.stations.save, {
      ...permission,
      expectedVersion: 1,
      requestId: n(9),
      shareCatalog: false,
      whatsappAttendance: true,
    });
    const attended = await t.query(api.operations.manualChannels.read, {
      credential: worker,
      unit: "matriz",
    });
    expect(attended.share).toBe(false);
    expect(attended.catalogUrl).toBe("");
    expect(attended.attend).toBe(true);
    expect(attended.numbers).toHaveLength(2);
    expect(
      (
        await t.query(api.operations.manualChannels.read, {
          credential: worker,
          unit: "filial",
        })
      ).attend,
    ).toBe(false);
  });
});
