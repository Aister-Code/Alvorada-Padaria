import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { internal } from "../_generated/api";
import { allocateCode, ensureRegistry } from "./registry";
import {
  addressMatchKey,
  defaultClientCep,
  defaultClientCity,
  formatClientCode,
  isValidCpf,
} from "./contracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./clients/registry.ts": () => import("./registry"),
};
describe("DEC-CATALOGO-240: registro e sequência únicos", () => {
  it("mostra quatro dígitos sem truncar a expansão", () => {
    expect(
      [1, 2, 9500, 9999, 10000, 19999, 100000].map(formatClientCode),
    ).toEqual(["0001", "0002", "9500", "9999", "10000", "19999", "100000"]);
  });
  it("valida os dígitos verificadores do CPF", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    for (const value of ["", "11111111111", "52998224724", "529982247"])
      expect(isValidCpf(value)).toBe(false);
  });
  it("reserva apenas 0001 sem recriar o consumidor final", async () => {
    const t = convexTest(schema, modules);
    const [first, second] = await t.run(async (ctx) => [
      await ensureRegistry(ctx),
      await ensureRegistry(ctx),
    ]);
    expect(first).toEqual(second);
    expect(first).toMatchObject({ nextCode: 2, limit: 9999 });
    const clients = await t.run((ctx) =>
      ctx.db.query("clientRegistrations").collect(),
    );
    expect(clients).toHaveLength(1);
    expect(clients[0]).toMatchObject({
      code: 1,
      name: "Consumidor final",
      kind: "general",
      unit: "*",
    });
  });
  it("inicia o alerta em 9500 e atualiza a cada nova alocação", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      const registry = await ensureRegistry(ctx);
      await ctx.db.patch(registry._id, { nextCode: 9499 });
    });
    expect(await t.run(allocateCode)).toBe(9499);
    expect(
      await t.run((ctx) => ctx.db.query("clientIssues").collect()),
    ).toHaveLength(0);
    expect(await t.run(allocateCode)).toBe(9500);
    expect(
      await t.run((ctx) => ctx.db.query("clientIssues").unique()),
    ).toMatchObject({ lastCode: 9500, version: 1, status: "open" });
    expect(await t.run(allocateCode)).toBe(9501);
    expect(
      await t.run((ctx) => ctx.db.query("clientIssues").unique()),
    ).toMatchObject({ lastCode: 9501, version: 2 });
  });
  it("aceita 9999 e bloqueia o seguinte sem consumir código", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      const registry = await ensureRegistry(ctx);
      await ctx.db.patch(registry._id, { nextCode: 9999 });
    });
    expect(await t.run(allocateCode)).toBe(9999);
    await expect(t.run(allocateCode)).rejects.toThrow("client_registry_full");
    expect(
      await t.run((ctx) => ctx.db.query("clientRegistry").unique()),
    ).toMatchObject({ nextCode: 10000, limit: 9999 });
  });
  it("vincula o legado por ID em páginas sem reescrever dados ou duplicar", async () => {
    const t = convexTest(schema, modules);
    const original = await t.run(async (ctx) => {
      for (let index = 0; index < 28; index++)
        await ctx.db.insert("clientes", {
          unit: index % 2 ? "filial-1" : "matriz",
          nome: `Legado ${index}`,
          telefone: "69999990000",
          statusEntidade: "ativo",
        });
      return ctx.db.query("clientes").collect();
    });
    let cursor: string | null = null,
      imported = 0,
      done = false;
    do {
      const page = await t.mutation(
        internal.clients.registry.incorporateExisting,
        { phase: "legacy", cursor },
      );
      imported += page.importedLegacy;
      done = page.isDone;
      cursor = page.continueCursor;
    } while (!done);
    expect(imported).toBe(28);
    expect(await t.run((ctx) => ctx.db.query("clientes").collect())).toEqual(
      original,
    );
    expect(
      (await t.run((ctx) => ctx.db.query("clientRegistrations").collect()))
        .map((client) => client.code)
        .sort((a, b) => a - b),
    ).toEqual(Array.from({ length: 29 }, (_, index) => index + 1));
    expect(
      (
        await t.mutation(internal.clients.registry.incorporateExisting, {
          phase: "legacy",
          cursor: null,
        })
      ).importedLegacy,
    ).toBe(0);
  });
  it("normaliza endereço sem confundir apartamentos diferentes", () => {
    const address = {
      id: "one",
      logradouro: "Rua Eça de Queiroz",
      numero: "10",
      bairro: "Centro",
      complemento: "Casa 1",
      referencia: "",
      cidade: defaultClientCity,
      uf: "RO",
      cep: defaultClientCep,
      locationConfirmed: false,
    };
    expect(addressMatchKey(address)).toBe(
      addressMatchKey({
        ...address,
        logradouro: "RUA ECA DE QUEIROZ",
        complemento: "casa 1",
      }),
    );
    expect(addressMatchKey(address)).not.toBe(
      addressMatchKey({ ...address, complemento: "Casa 2" }),
    );
  });
});
