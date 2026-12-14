import { describe, expect, it } from "vitest";
import { api } from "../_generated/api";
import { cartItemRevision, stableCartValue } from "./cartContracts";
import { createSession471 } from "../../.codex/qa/471-session";
const nonce = (value: number) => value.toString(16).padStart(64, "0");
function item(productKey: string) {
  return {
    itemKey: "misto",
    productKey,
    quantity: 1,
    expectedUnitCents: 900,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "",
    pizza: null,
  };
}
describe("DEC471 — retomada e encerramento do mesmo rascunho", () => {
  it.each(["gerente", "atendente", "caixa"])(
    "%s lê a origem sem gravar e encerra PDV com histórico e idempotência",
    async (role) => {
      const f = await createSession471("pdv", role),
        args = { ...f.scope, pedidoId: f.draftId };
      const before = await f.t.run((ctx) =>
        ctx.db.query("eventosPedido").collect(),
      );
      expect(await f.t.query(api.venda.cart.resumeTarget, args)).toMatchObject({
        kind: "pdv",
        pedidoId: f.draftId,
        numero: "000025",
      });
      expect(
        await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
      ).toEqual(before);
      const current = await f.t.query(api.venda.cart.detail, args);
      const cancel = {
        ...args,
        requestId: nonce(101),
        expectedState: stableCartValue({
          pedido: current.pedido,
          itens: current.itens.map(cartItemRevision),
        }),
        reason: "Cancelado pelo operador no atendimento",
      };
      await f.rpc("mutation", "venda/cart:cancel", cancel);
      await f.rpc("mutation", "venda/cart:cancel", cancel);
      const order = await f.t.run((ctx) => ctx.db.get(f.draftId));
      expect(order).toMatchObject({
        status: "cancelado",
        numero: "000025",
        clienteNomeSnapshot: "Aister",
      });
      const events = await f.t.run((ctx) =>
        ctx.db.query("eventosPedido").collect(),
      );
      expect(events).toEqual(expect.arrayContaining(before));
      expect(
        events.filter(
          (e) => e.pedidoId === f.draftId && e.tipo === "pedido_cancelado",
        ),
      ).toHaveLength(1);
      await expect(
        f.t.query(api.venda.cart.resumeTarget, args),
      ).rejects.toThrow();
      const history = await f.t.query(api.venda.presencial.list, {
        ...f.scope,
        view: "history",
        paginationOpts: { numItems: 50, cursor: null },
      });
      expect(history.page.find((row) => row.id === f.draftId)).toMatchObject({
        draft: false,
        status: "cancelado",
        paymentAvailable: false,
      });
    },
  );
  it("não encerra PDV com snapshot anterior à chegada de um item", async () => {
    const f = await createSession471(),
      args = { ...f.scope, pedidoId: f.draftId };
    const current = await f.t.query(api.venda.cart.detail, args);
    const expectedState = stableCartValue({
      pedido: current.pedido,
      itens: current.itens.map(cartItemRevision),
    });
    await f.rpc("mutation", "venda/configuredItems:add", {
      ...args,
      requestId: nonce(102),
      expectedItems: [],
      items: [item(f.product.documentKey!)],
    });
    await expect(
      f.rpc("mutation", "venda/cart:cancel", {
        ...args,
        requestId: nonce(103),
        expectedState,
        reason: "Cancelado pelo operador no atendimento",
      }),
    ).rejects.toThrow();
    const after = await f.t.query(api.venda.cart.detail, args);
    expect(after.pedido.status).toBe("aberto");
    expect(after.itens).toHaveLength(1);
    expect(after.itens[0].presencialSentAt).toBeUndefined();
    await expect(
      f.t.query(api.venda.cart.resumeTarget, args),
    ).rejects.toThrow();
    const open = await f.t.query(api.venda.presencial.list, {
      ...f.scope,
      view: "open",
      paginationOpts: { numItems: 50, cursor: null },
    });
    expect(open.page).toHaveLength(4);
  });
  it.each(["pago", "cancelado", "em_producao"])(
    "não retoma pedido %s nem cruza unidade",
    async (status) => {
      const f = await createSession471();
      await f.t.run((ctx) =>
        ctx.db.patch(f.draftId, { status: status as "pago" }),
      );
      await expect(
        f.t.query(api.venda.cart.resumeTarget, {
          ...f.scope,
          pedidoId: f.draftId,
        }),
      ).rejects.toThrow();
      await expect(
        f.t.query(api.venda.cart.resumeTarget, {
          ...f.scope,
          unit: "outra",
          pedidoId: f.draftId,
        }),
      ).rejects.toThrow();
    },
  );
  it("localiza a comanda original e protege sua versão antes de fechar", async () => {
    const f = await createSession471("table"),
      args = { ...f.scope, pedidoId: f.draftId };
    expect(await f.t.query(api.venda.cart.resumeTarget, args)).toMatchObject({
      kind: "table",
      pedidoId: f.draftId,
      comandaId: f.comandaId,
      tableKey: "salao:01",
    });
    await f.rpc("mutation", "venda/mesas:addConfiguredItems", {
      ...f.scope,
      requestId: nonce(104),
      comandaId: f.comandaId!,
      expectedVersion: 1,
      items: [item(f.product.documentKey!)],
    });
    await expect(
      f.rpc("mutation", "venda/mesas:changeState", {
        ...f.scope,
        requestId: nonce(105),
        comandaId: f.comandaId!,
        expectedVersion: 1,
        state: "cancelada",
      }),
    ).rejects.toThrow();
    expect((await f.t.run((ctx) => ctx.db.get(f.draftId)))?.status).toBe(
      "aberto",
    );
    expect(
      (
        await f.t.query(api.venda.mesas.detail, {
          ...f.scope,
          comandaId: f.comandaId!,
        })
      ).items,
    ).toHaveLength(1);
  });
  it("fecha somente a comanda vazia preservando evento e versão idempotente", async () => {
    const f = await createSession471("table");
    const before = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    const args = {
      ...f.scope,
      requestId: nonce(106),
      comandaId: f.comandaId!,
      expectedVersion: 1,
      state: "cancelada" as const,
    };
    await f.rpc("mutation", "venda/mesas:changeState", args);
    await f.rpc("mutation", "venda/mesas:changeState", args);
    expect(await f.t.run((ctx) => ctx.db.get(f.comandaId!))).toMatchObject({
      state: "cancelada",
      version: 2,
    });
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toEqual(expect.arrayContaining(before));
    expect(await f.t.run((ctx) => ctx.db.get(f.draftId))).toMatchObject({
      status: "cancelado",
      numero: "000025",
    });
  });
});
