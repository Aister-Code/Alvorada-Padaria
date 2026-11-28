import { describe, it, expect } from "vitest";
import { api } from "../_generated/api";
import { createSession469 } from "../../.codex/qa/469-session";

describe("DEC469 — retomada pelo mesmo contrato usado no mobile", () => {
  it.each(["gerente", "atendente"])(
    "%s retoma sem confirmar/preparar e sem duplicar na retentativa",
    async (role) => {
      const f = await createSession469(role);
      const order = { kind: "presencial" as const, pedidoId: f.draftId };
      const scope = {
        ...f.scope,
        unit: "matriz" as const,
        mode: "atendimento" as const,
      };
      const before = await f.t.query(api.operations.changes.detail, {
        ...scope,
        order,
      });
      expect(before.canResumeDraft).toBe(true);
      const oldEvents = await f.t.run((ctx) =>
        ctx.db.query("eventosPedido").collect(),
      );
      const payload = {
        ...f.scope,
        pedidoId: f.draftId,
        requestId: "5".repeat(64),
        expectedItems: [],
        items: [
          {
            itemKey: "misto",
            productKey: f.product.documentKey!,
            quantity: 1,
            expectedUnitCents: 900,
            optionKey: null,
            legacySizeIndex: null,
            complements: [],
            upgradeKey: null,
            note: "",
            pizza: null,
          },
        ],
      };
      await f.rpc("mutation", "venda/configuredItems:add", payload);
      await f.rpc("mutation", "venda/configuredItems:add", payload);
      const current = await f.t.query(api.venda.cart.detail, {
        ...f.scope,
        pedidoId: f.draftId,
      });
      expect(current.pedido.status).toBe("aberto");
      expect(current.pedido.numero).toBe("000025");
      expect(current.itens).toHaveLength(1);
      expect(current.itens[0].presencialSentAt).toBeUndefined();
      expect(current.itens[0].statusProducao).toBe("aguardando");
      expect(
        (await f.t.query(api.operations.changes.detail, { ...scope, order }))
          .canResumeDraft,
      ).toBe(false);
      const counter = await f.t.query(api.operations.queueNotices.snapshot, {
        ...f.scope,
        context: "presencial",
        section: "balcao",
      });
      expect(counter.queues.find((q) => q.value === "open")?.count).toBe(4);
      const rows = await f.t.query(api.venda.presencial.list, {
        ...f.scope,
        view: "open",
        paginationOpts: { numItems: 50, cursor: null },
      });
      expect(rows.page.map((p) => p.numero)).toContain("000025");
      expect(rows.page).toHaveLength(4);
      const events = await f.t.run((ctx) =>
        ctx.db.query("eventosPedido").collect(),
      );
      expect(events).toEqual(expect.arrayContaining(oldEvents));
      expect(events.some((e) => e.tipo === "pedido_enviado_producao")).toBe(
        false,
      );
      expect(
        await f.t.run((ctx) => ctx.db.query("orderChanges").collect()),
      ).toEqual([]);
    },
  );
  it("não permite escrita comercial/financeira pela ponte da demonstração", async () => {
    const f = await createSession469();
    await expect(
      f.rpc("mutation", "operations/changes:save", {}),
    ).rejects.toThrow("Escrita bloqueada");
  });
});
