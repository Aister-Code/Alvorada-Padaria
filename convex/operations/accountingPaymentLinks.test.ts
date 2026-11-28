import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { paymentAccount, pixAccounts } from "./accountingPaymentLinks";

async function fixture() {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("../_generated/server.js"),
  });
  const ids = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "TEST-628",
      name: "Teste",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "test",
    });
    const fact = {
      at: Date.now(),
      actor: { operatorId: actor, name: "Teste", role: "gerente" },
    };
    const add = (
      name: string,
      code: string,
      kind: "movement" | "revenue",
      defaultKey?: string,
    ) =>
      ctx.db.insert("financialAccounts", {
        name,
        code,
        reservedCodes: [code],
        kind,
        active: true,
        version: 1,
        created: fact,
        updated: fact,
        ...(defaultKey ? { defaultKey } : {}),
      });
    return {
      bb: await add("Banco do Brasil — Conta Pix", "009", "movement"),
      sicoob: await add("Sicoob", "006", "movement", "sicoob"),
      cash: await add("Dinheiro", "005", "movement", "cash"),
      card: await add("A receber — Sipag", "007", "movement", "sipag"),
      sales: await add("Receitas", "001", "revenue", "sales"),
    };
  });
  return { t, ...ids };
}

describe("DEC-628 — conta real do recebimento", () => {
  it("não presume Sicoob: Pix sem escolha permanece pendente e a lista exclui receita, dinheiro e adquirente", async () => {
    const f = await fixture();
    expect(
      await f.t.run((ctx) => paymentAccount(ctx, { method: "pix" })),
    ).toBeNull();
    expect((await f.t.run((ctx) => pixAccounts(ctx))).map((r) => r.id)).toEqual(
      [f.sicoob, f.bb],
    );
  });
  it("congela Banco do Brasil escolhido, versão e identidade, sem depender de renomeação posterior", async () => {
    const f = await fixture();
    const snapshot = await f.t.run((ctx) =>
      paymentAccount(ctx, {
        method: "pix",
        accountId: f.bb,
        accountVersion: 1,
      }),
    );
    await f.t.run((ctx) =>
      ctx.db.patch(f.bb, { name: "Outro apelido", version: 2 }),
    );
    expect(snapshot).toMatchObject({
      id: f.bb,
      name: "Banco do Brasil — Conta Pix",
      version: 1,
    });
    await expect(
      f.t.run((ctx) =>
        paymentAccount(ctx, {
          method: "pix",
          accountId: f.bb,
          accountVersion: 1,
        }),
      ),
    ).rejects.toThrow("finance_account_unavailable");
  });
  it("rejeita conta inativa, natureza errada, adquirente usada como banco e escolha em dinheiro", async () => {
    const f = await fixture();
    await f.t.run((ctx) => ctx.db.patch(f.bb, { active: false }));
    for (const accountId of [f.bb, f.sales, f.card, f.cash])
      await expect(
        f.t.run((ctx) =>
          paymentAccount(ctx, { method: "pix", accountId, accountVersion: 1 }),
        ),
      ).rejects.toThrow("finance_account_unavailable");
    await expect(
      f.t.run((ctx) =>
        paymentAccount(ctx, {
          method: "cash",
          accountId: f.sicoob,
          accountVersion: 1,
        }),
      ),
    ).rejects.toThrow("finance_account_unavailable");
  });
  it("vincula dinheiro e a adquirente registrada sem presumir crédito bancário", async () => {
    const f = await fixture();
    expect(
      await f.t.run((ctx) => paymentAccount(ctx, { method: "cash" })),
    ).toMatchObject({ id: f.cash });
    expect(
      await f.t.run((ctx) =>
        paymentAccount(ctx, { method: "credit", terminal: "Sipag" }),
      ),
    ).toMatchObject({ id: f.card });
    expect(
      await f.t.run((ctx) => paymentAccount(ctx, { method: "credit" })),
    ).toBeNull();
  });
});
