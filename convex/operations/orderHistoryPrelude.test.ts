import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
async function fixture(status = "aberto") {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("../_generated/server.js"),
    "./operations/orderHistoryPrelude.ts": () =>
      import("./orderHistoryPrelude"),
  });
  const id = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "demo",
      name: "Ruth fictícia",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000004",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status,
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Ruth fictícia",
      dataAbertura: "2026-10-15T10:00:00.000Z",
      totalBruto: 27,
      totalLiquido: 27,
      clienteCpfSnapshot: "PRIVATE-CPF",
      clienteTelefoneSnapshot: "PRIVATE-PHONE",
    });
    await ctx.db.insert("eventosPedido", {
      pedidoId,
      unit: "matriz",
      tipo: "pedido_enviado_producao",
      categoria: "operacional",
      operadorId: actor,
      operadorNomeSnapshot: "Ruth fictícia",
      timestamp: "2026-10-15T10:05:00.000Z",
    });
    return pedidoId;
  });
  return { t, id };
}
describe("DEC369: marcos anteriores somente de leitura", () => {
  it("começa na abertura e usa o envio registrado sem inventar pronto, ator ou dados privados", async () => {
    const { t, id } = await fixture();
    const before = await t.run((ctx) => ctx.db.query("pedidos").collect());
    const history = await t.run((ctx) =>
      readOrderHistoryPrelude(ctx, "matriz", {
        kind: "presencial",
        pedidoId: id,
      }),
    );
    expect(history!.initial.map((s) => s.label)).toEqual([
      "Pedido aberto",
      "Em preparo",
    ]);
    expect(history!.initial.map((s) => s.at)).toEqual([
      Date.parse("2026-10-15T10:00:00Z"),
      Date.parse("2026-10-15T10:05:00Z"),
    ]);
    expect(history!.initial[0].actor).toBe("Ruth fictícia");
    expect(history!.conference).toEqual([]);
    expect(history!.dispatch).toEqual([]);
    expect(JSON.stringify(history)).not.toMatch(/PRIVATE-CPF|PRIVATE-PHONE/);
    expect(await t.run((ctx) => ctx.db.query("pedidos").collect())).toEqual(
      before,
    );
    expect(
      await t.run((ctx) =>
        readOrderHistoryPrelude(ctx, "filial-1", {
          kind: "presencial",
          pedidoId: id,
        }),
      ),
    ).toBeNull();
  });
  it("pedido legado pronto não recebe data fabricada de conclusão", async () => {
    const { t, id } = await fixture("pronto");
    const history = await t.run((ctx) =>
      readOrderHistoryPrelude(ctx, "matriz", {
        kind: "presencial",
        pedidoId: id,
      }),
    );
    expect(history!.initial.at(-1)).toMatchObject({
      label: "Pronto",
      at: null,
      actor: null,
    });
    await t.run((ctx) => ctx.db.patch(id, { dataAbertura: "" }));
    const legacy = await t.run((ctx) =>
      readOrderHistoryPrelude(ctx, "matriz", {
        kind: "presencial",
        pedidoId: id,
      }),
    );
    expect(legacy!.initial[0]).toMatchObject({
      label: "Pedido aberto",
      at: null,
    });
  });
  it("preserva desmarcação da conferência como evento, sem chamá-la de item conferido", async () => {
    const { t, id } = await fixture();
    await t.run(async (ctx) => {
      const order = await ctx.db.get(id);
      const actor = {
        operatorId: order!.operadorAberturaId,
        name: "Ruth fictícia",
        role: "gerente",
      };
      const fact = { actor, at: 1000 };
      const conferenceId = await ctx.db.insert("orderConferences", {
        unit: "matriz",
        order: { kind: "presencial", pedidoId: id },
        orderKey: `presencial:${id}`,
        version: 1,
        state: "claimed",
        fingerprint: "f",
        checkedKeys: [],
        sender: fact,
        owner: fact,
        updatedAt: 1000,
      });
      await ctx.db.insert("orderConferenceEvents", {
        unit: "matriz",
        orderKey: `presencial:${id}`,
        conferenceId,
        version: 1,
        action: "check",
        fact,
        note: "Conferência desmarcada: 1x Lanche",
        fingerprint: "f",
      });
    });
    const history = await t.run((ctx) =>
      readOrderHistoryPrelude(ctx, "matriz", {
        kind: "presencial",
        pedidoId: id,
      }),
    );
    expect(history!.conference[0].label).toBe(
      "Conferência desmarcada: 1x Lanche",
    );
    expect(history!.conference.some((s) => s.label === "Item conferido")).toBe(
      false,
    );
  });
});
