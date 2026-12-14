import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { businessErrors, normalizeBusiness, validCnpj } from "./contracts";
const modules = {
  "./_generated/api.js": () => import("../_generated/api"),
  "./_generated/server.js": () => import("../_generated/server"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./business/profile.ts": () => import("./profile"),
};
const identity = {
  legalName: "Empresa fictícia Ltda",
  tradeName: "Padaria fictícia",
  cnpj: "11.222.333/0001-81",
  stateRegistration: "",
  address: {
    street: "Rua fictícia",
    number: "10",
    complement: "",
    neighborhood: "Centro",
    city: "Cidade fictícia",
    state: "ro",
    postalCode: "76900-000",
  },
};
async function fixture(role = "gerente", units = ["matriz"]) {
  const t = convexTest(schema, modules),
    credential = "a".repeat(64);
  await t.run((ctx) =>
    ctx.db.insert("operators", {
      operatorId: "TEST",
      name: "Gestor fictício",
      role,
      units,
      active: true,
      pinHash: "pin_4826",
    }),
  );
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST",
    pinHash: "pin_4826",
    credential,
  });
  return {
    t,
    scope: { credential, unit: "matriz" },
    save: {
      credential,
      unit: "matriz",
      identity,
      expectedVersion: 0,
      requestId: "request-001",
    },
  };
}
describe("DEC-322 — cadastro empresarial", () => {
  it("valida CNPJ numérico e alfanumérico e os dados de impressão", () => {
    expect(validCnpj("11222333000181")).toBe(true);
    expect(validCnpj("12ABC34501DE35")).toBe(true);
    expect(validCnpj("00000000E08G12")).toBe(true);
    expect(validCnpj("11222333000180")).toBe(false);
    expect(validCnpj("00000000000000")).toBe(false);
    expect(businessErrors(identity)).toEqual({});
    expect(normalizeBusiness(identity).address.state).toBe("RO");
    expect(
      businessErrors({
        ...identity,
        cnpj: "???",
        address: { ...identity.address, street: "", postalCode: "123" },
      }),
    ).toHaveProperty("address.postalCode");
  });
  it("começa pendente, salva dados normalizados e registra autoria e versão", async () => {
    const f = await fixture();
    expect(
      (await f.t.query(api.business.profile.read, f.scope)).identity,
    ).toBeNull();
    await f.t.mutation(api.business.profile.save, f.save);
    const data = await f.t.query(api.business.profile.read, f.scope);
    expect(data.version).toBe(1);
    expect(data.identity?.cnpj).toBe("11222333000181");
    const audit = await f.t.query(api.business.profile.history, f.scope);
    expect(audit).toHaveLength(1);
    expect(audit[0].before).toBeNull();
    expect(audit[0].fact.actor.name).toBe("Gestor fictício");
  });
  it("retry não duplica; alteração concorrente e reuso conflitante não sobrescrevem", async () => {
    const f = await fixture();
    const first = await f.t.mutation(api.business.profile.save, f.save);
    expect(await f.t.mutation(api.business.profile.save, f.save)).toEqual(
      first,
    );
    await expect(
      f.t.mutation(api.business.profile.save, {
        ...f.save,
        identity: { ...identity, tradeName: "Outra empresa" },
      }),
    ).rejects.toThrow("business_request_conflict");
    await expect(
      f.t.mutation(api.business.profile.save, {
        ...f.save,
        requestId: "request-002",
      }),
    ).rejects.toThrow("business_conflict");
    expect(await f.t.query(api.business.profile.history, f.scope)).toHaveLength(
      1,
    );
  });
  it("caixa consulta, mas somente gerente edita ou consulta histórico", async () => {
    const f = await fixture("caixa");
    expect((await f.t.query(api.business.profile.read, f.scope)).manager).toBe(
      false,
    );
    await expect(
      f.t.mutation(api.business.profile.save, f.save),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.business.profile.history, f.scope),
    ).rejects.toThrow("client_forbidden");
  });
  it.each(["atendente", "producao", "delivery"])(
    "%s não acessa o cadastro",
    async (role) => {
      const f = await fixture(role);
      await expect(
        f.t.query(api.business.profile.read, f.scope),
      ).rejects.toThrow("client_forbidden");
    },
  );
  it("não permite outra unidade, sessão falsa nem dados inválidos", async () => {
    const f = await fixture("gerente", ["filial-1"]);
    await expect(f.t.query(api.business.profile.read, f.scope)).rejects.toThrow(
      "client_forbidden",
    );
    const g = await fixture();
    await expect(
      g.t.query(api.business.profile.read, {
        ...g.scope,
        credential: "b".repeat(64),
      }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      g.t.mutation(api.business.profile.save, {
        ...g.save,
        identity: { ...identity, cnpj: "0" },
      }),
    ).rejects.toThrow("business_invalid");
    expect(
      await g.t.run((ctx) => ctx.db.query("businessProfiles").collect()),
    ).toEqual([]);
  });
});
