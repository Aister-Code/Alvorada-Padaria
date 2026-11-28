import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type * as ContactApi from "./manualOrderContacts";

type Api = ApiFromModules<{ contacts: typeof ContactApi }>["contacts"];
const read = makeFunctionReference<
  "query",
  Api["read"]["_args"],
  Api["read"]["_returnType"]
>("operations/manualOrderContacts:read");
const pending = makeFunctionReference<
  "query",
  Api["pending"]["_args"],
  Api["pending"]["_returnType"]
>("operations/manualOrderContacts:pending");
const change = makeFunctionReference<
  "mutation",
  Api["change"]["_args"],
  Api["change"]["_returnType"]
>("operations/manualOrderContacts:change");
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./operations/manualOrderContacts.ts": () => import("./manualOrderContacts"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const roles = ["gerente", "atendente", "atendente", "delivery"];
    const people = [];
    for (let i = 0; i < roles.length; i++) {
      const id = await ctx.db.insert("operators", {
        operatorId: `F335-${i}`,
        name: `Pessoa ${i}`,
        role: roles[i],
        units: ["matriz"],
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(nonce(i + 1)),
        baseRole: roles[i],
        units: ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60000,
      });
      if (i > 0)
        await ctx.db.insert("productionAssignments", {
          unit: "matriz",
          operatorRef: id,
          stations: [],
          functions: [],
          whatsappAttendance: i !== 2,
          shareCatalog: true,
          version: 1,
          updatedBy: id,
          updatedAt: Date.now(),
        });
      people.push(id);
    }
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "335001",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: people[0],
      operadorAberturaNomeSnapshot: "Pessoa 0",
      clienteNomeSnapshot: "Ana",
      clienteTelefoneSnapshot: "(69) 99999-1000",
      clienteCpfSnapshot: "PRIVADO",
      totalBruto: 53,
      totalLiquido: 53,
      dataAbertura: new Date().toISOString(),
    });
    await ctx.db.insert("manualWhatsAppChannels", {
      unit: "matriz",
      numbers: [
        { id: nonce(50), label: "Atendimento", phone: "5569999992000" },
      ],
      activeId: nonce(50),
      catalogUrl: "",
      version: 1,
      updatedBy: people[0],
      updatedAt: Date.now(),
    });
    return { people, pedidoId };
  });
  const scope = { credential: nonce(1), unit: "matriz" };
  const order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
  const set = (
    status: "pending" | "active" | "done",
    version: number,
    n: number,
    credential = scope.credential,
  ) =>
    t.mutation(change, {
      ...scope,
      credential,
      order,
      status,
      expectedVersion: version,
      operationId: nonce(n),
    });
  return { t, ...ids, scope, order, set };
}
describe("DEC-335 conversa manual autorizada e persistente", () => {
  it("não cria alertas ao consultar/abrir e não expõe recibo/endereço", async () => {
    const f = await fixture();
    const result = await f.t.query(read, { ...f.scope, order: f.order });
    expect(result).toMatchObject({
      phone: "69999991000",
      status: null,
      version: 0,
    });
    expect(Object.keys(result!)).toEqual(["phone", "status", "version"]);
    expect(await f.t.query(pending, f.scope)).toEqual({ orders: [] });
    expect(
      await f.t.run((ctx) => ctx.db.query("manualOrderContacts").collect()),
    ).toEqual([]);
  });
  it("permissão de compartilhar não autoriza contato; unidade e sessão são verificadas", async () => {
    const f = await fixture();
    expect(
      await f.t.query(read, {
        ...f.scope,
        credential: nonce(3),
        order: f.order,
      }),
    ).toBeNull();
    await expect(f.set("pending", 0, 100, nonce(3))).rejects.toThrow(
      "client_forbidden",
    );
    await expect(
      f.t.query(read, { ...f.scope, unit: "filial", order: f.order }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(read, { ...f.scope, credential: nonce(999), order: f.order }),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("segue A responder/Em atendimento/Atendido sem efeitos comerciais", async () => {
    const f = await fixture(),
      before = await f.t.run((ctx) => ctx.db.get(f.pedidoId));
    await f.set("pending", 0, 100);
    await f.set("active", 1, 101, nonce(2));
    expect(await f.t.query(read, { ...f.scope, order: f.order })).toMatchObject(
      { status: "active", version: 2, responsibleName: "Pessoa 1" },
    );
    await f.set("done", 2, 102, nonce(2));
    expect(await f.t.query(pending, f.scope)).toEqual({ orders: [] });
    expect(await f.t.run((ctx) => ctx.db.get(f.pedidoId))).toEqual(before);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(0);
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("manualOrderContactEvents").collect(),
      ),
    ).toHaveLength(3);
  });
  it("leitura e troca de etapa não encerram uma pendência", async () => {
    const f = await fixture();
    await f.set("pending", 0, 100);
    await f.t.query(read, { ...f.scope, order: f.order });
    await f.t.run((ctx) => ctx.db.patch(f.pedidoId, { status: "entregue" }));
    expect((await f.t.query(pending, f.scope)).orders).toHaveLength(1);
    expect(
      (await f.t.query(read, { ...f.scope, order: f.order }))?.status,
    ).toBe("pending");
  });
  it("repete a operação idempotente mas rejeita mudança do conteúdo e versão antiga", async () => {
    const f = await fixture();
    expect(await f.set("pending", 0, 100)).toEqual(
      await f.set("pending", 0, 100),
    );
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("manualOrderContactEvents").collect(),
      ),
    ).toHaveLength(1);
    await expect(f.set("active", 0, 100)).rejects.toThrow("contact_conflict");
    await expect(f.set("active", 0, 101)).rejects.toThrow("contact_conflict");
  });
  it("responsável ou gerente resolve; nova pendência não é apagada por atendimento antigo", async () => {
    const f = await fixture();
    await f.set("pending", 0, 100);
    await f.set("active", 1, 101, nonce(2));
    // Grant only the existing manual attendance permission to the other attendant.
    await f.t.run(async (ctx) => {
      const row = await ctx.db
        .query("productionAssignments")
        .withIndex("by_operator", (q) => q.eq("operatorRef", f.people[2]))
        .unique();
      await ctx.db.patch(row!._id, { whatsappAttendance: true });
    });
    await expect(f.set("done", 2, 102, nonce(3))).rejects.toThrow(
      "contact_owned",
    );
    await f.set("pending", 2, 103);
    await expect(f.set("done", 2, 104, nonce(2))).rejects.toThrow(
      "contact_conflict",
    );
    await f.set("done", 3, 105);
    await f.set("pending", 4, 106);
    expect(
      (await f.t.query(read, { ...f.scope, order: f.order }))?.status,
    ).toBe("pending");
  });
  it("entregador com WhatsApp vê somente a própria designação", async () => {
    const f = await fixture();
    await f.set("pending", 0, 100);
    expect(
      await f.t.query(read, {
        ...f.scope,
        credential: nonce(4),
        order: f.order,
      }),
    ).toBeNull();
    expect(
      (await f.t.query(pending, { ...f.scope, credential: nonce(4) })).orders,
    ).toHaveLength(0);
    await f.t.run((ctx) =>
      ctx.db.insert("orderDispatches", {
        unit: "matriz",
        order: f.order,
        orderKey: `pdv:${f.pedidoId}`,
        state: "assigned",
        version: 1,
        assignedTo: f.people[3],
        assignedName: "Pessoa 3",
        assigned: {
          actor: { operatorId: f.people[0], name: "Pessoa 0", role: "gerente" },
          at: Date.now(),
        },
      }),
    );
    expect(
      (
        await f.t.query(read, {
          ...f.scope,
          credential: nonce(4),
          order: f.order,
        })
      )?.status,
    ).toBe("pending");
    expect(
      (await f.t.query(pending, { ...f.scope, credential: nonce(4) })).orders,
    ).toHaveLength(1);
  });
  it("sem número ativo esconde acesso sem apagar pendência existente", async () => {
    const f = await fixture();
    await f.set("pending", 0, 100);
    await f.t.run(async (ctx) => {
      const row = await ctx.db.query("manualWhatsAppChannels").first();
      await ctx.db.patch(row!._id, { activeId: null });
    });
    expect(await f.t.query(read, { ...f.scope, order: f.order })).toBeNull();
    expect(
      await f.t.run((ctx) => ctx.db.query("manualOrderContacts").collect()),
    ).toHaveLength(1);
    await expect(f.set("active", 1, 101)).rejects.toThrow("client_forbidden");
  });
});
