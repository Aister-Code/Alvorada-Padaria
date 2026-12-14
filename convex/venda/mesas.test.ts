import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import type { Id } from "../_generated/dataModel";
import { api } from "../_generated/api";
import schema from "../schema";
import { ensureRegistry } from "../clients/registry";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./venda/mesas.ts": () => import("./mesas"),
  "./venda/presencial.ts": () => import("./presencial"),
};
const credential = "a".repeat(64),
  scope = { credential, unit: "matriz" };
let sequence = 1;
const requestId = () => (sequence++).toString(16).padStart(64, "0");
async function fixture(role = "gerente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "TEST-254",
      name: "Colaborador fictício",
      role,
      units,
      pinHash: "pin_4826",
      active: true,
    });
    const registry = await ensureRegistry(ctx);
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      order: 1,
      active: true,
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Misto fictício",
      price: 12,
      active: true,
      featured: false,
    });
    return { operatorId, generalId: registry.generalId, categoryId, productId };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST-254",
    pinHash: "pin_4826",
    credential,
  });
  async function configure(
    activeKeys = ["salao:01", "salao:02", "calcada:01"],
    groups: string[][] = [],
    expectedVersion = 0,
  ) {
    return t.mutation(api.venda.mesas.saveSettings, {
      ...scope,
      requestId: requestId(),
      expectedVersion,
      activeKeys,
      groups,
    });
  }
  async function open(
    tableKey = "salao:01",
    clientId = ids.generalId,
    expectedVersion = 1,
  ) {
    const response = await t.mutation(api.venda.mesas.openComanda, {
      ...scope,
      requestId: requestId(),
      expectedVersion,
      tableKey,
      clientId,
    });
    return response.comandaId!;
  }
  const detail = (comandaId: Id<"presencialComandas">) =>
    t.query(api.venda.mesas.detail, { ...scope, comandaId });
  async function add(
    comandaId: Id<"presencialComandas">,
    productId = ids.productId,
    optionId?: Id<"productOptions">,
  ) {
    const current = await detail(comandaId);
    return t.mutation(api.venda.mesas.addItem, {
      ...scope,
      requestId: requestId(),
      comandaId,
      expectedVersion: current.version,
      productId,
      optionId,
    });
  }
  async function register(comandaId: Id<"presencialComandas">) {
    return t.mutation(api.venda.mesas.registerRound, {
      ...scope,
      requestId: requestId(),
      comandaId,
      expectedVersion: (await detail(comandaId)).version,
    });
  }
  async function state(
    comandaId: Id<"presencialComandas">,
    state: "aberta" | "fechamento" | "cancelada",
  ) {
    return t.mutation(api.venda.mesas.changeState, {
      ...scope,
      requestId: requestId(),
      comandaId,
      state,
      expectedVersion: (await detail(comandaId)).version,
    });
  }
  return { t, ...ids, configure, open, detail, add, register, state };
}
afterEach(() => vi.useRealTimers());

describe("DEC-335: pesquisa de comandas conserva a identidade das mesas", () => {
  it("filtra pessoas pelo servidor sem ocultar mesas livres e grupos", async () => {
    const f = await fixture();
    await f.configure();
    const comandaId = await f.open();
    const detail = await f.detail(comandaId);
    await f.t.run((ctx) =>
      ctx.db.patch(detail.pedidoId, {
        clienteNomeSnapshot: "Márcia Souza",
        clienteTelefoneSnapshot: "69999991000",
      }),
    );
    const baseline = await f.t.query(api.venda.mesas.tables, scope);
    const found = await f.t.query(api.venda.mesas.tables, {
      ...scope,
      search: "+55 (69) 99999-1000",
    });
    expect(found.comandas.map((row) => row.id)).toEqual([comandaId]);
    const absent = await f.t.query(api.venda.mesas.tables, {
      ...scope,
      search: "Cliente ausente",
    });
    expect(absent.comandas).toEqual([]);
    expect(absent.tableKeys).toEqual(baseline.tableKeys);
    expect(absent.activeKeys).toEqual(baseline.activeKeys);
    expect(absent.groups).toEqual(baseline.groups);
  });
});

describe("DEC-CATALOGO-254 — mesas e comandas por pessoa", () => {
  it("DEC443 fechamento vazio é idempotente e registra ator e horário sem motivo digitado", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open(),
      before = await f.detail(id);
    expect(before.emptyCloseEligible).toBe(true);
    const args = {
      ...scope,
      requestId: requestId(),
      comandaId: id,
      expectedVersion: before.version,
      state: "cancelada" as const,
    };
    const first = await f.t.mutation(api.venda.mesas.changeState, args);
    expect(await f.t.mutation(api.venda.mesas.changeState, args)).toEqual(
      first,
    );
    const events = await f.t.query(api.venda.presencial.events, {
      ...scope,
      pedidoId: before.pedidoId,
      paginationOpts: { numItems: 50, cursor: null },
    });
    const closed = events.page.filter(
      (e) => e.tipo === "comanda_fechada_sem_consumo",
    );
    expect(closed).toHaveLength(1);
    expect(closed[0].colaborador).toBe("Colaborador fictício");
    expect(Number.isFinite(Date.parse(closed[0].horario))).toBe(true);
    const after = await f.detail(id);
    expect(after.emptyCloseEligible).toBe(false);
    expect(after.orderStatus).toBe("cancelado");
    const order = await f.t.run((ctx) => ctx.db.get(before.pedidoId));
    expect(order?.motivoCancelamento).toBe("Comanda sem consumo");
  });
  it("DEC443 fecha apenas a conta vazia e preserva consumo e grupo das outras contas", async () => {
    const f = await fixture();
    await f.configure(["salao:01", "salao:02"], [["salao:01", "salao:02"]]);
    const empty = await f.open(),
      other = await f.open(),
      grouped = await f.open("salao:02");
    await f.add(other);
    await f.add(grouped);
    const beforeOther = await f.detail(other),
      beforeGrouped = await f.detail(grouped);
    await f.state(empty, "cancelada");
    const map = await f.t.query(api.venda.mesas.tables, scope);
    expect(map.comandas.map((c) => c.id).sort()).toEqual(
      [other, grouped].sort(),
    );
    expect(map.groups).toEqual([["salao:01", "salao:02"]]);
    expect(await f.detail(other)).toEqual(beforeOther);
    expect(await f.detail(grouped)).toEqual(beforeGrouped);
  });
  it("DEC443 total zero com item ativo continua bloqueado", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    const detail = await f.detail(id);
    await f.t.run(async (ctx) => {
      await ctx.db.patch(detail.items[0].id, {
        precoProdutoSnapshot: 0,
        subtotal: 0,
      });
      await ctx.db.patch(detail.pedidoId, { totalBruto: 0, totalLiquido: 0 });
    });
    expect((await f.detail(id)).emptyCloseEligible).toBe(false);
    await expect(f.state(id, "cancelada")).rejects.toThrow("mesas_not_empty");
  });
  it.each(["receipt", "sale"])(
    "DEC443 preserva bloqueio financeiro %s",
    async (kind) => {
      const f = await fixture();
      await f.configure();
      const id = await f.open(),
        detail = await f.detail(id);
      await f.t.run(async (ctx) => {
        const order = {
            kind: "presencial" as const,
            pedidoId: detail.pedidoId,
          },
          orderKey = `pdv:${detail.pedidoId}`,
          fact = {
            actor: {
              operatorId: f.operatorId,
              name: "Colaborador fictício",
              role: "gerente",
            },
            at: Date.now(),
          };
        const saleId =
          kind === "sale"
            ? await ctx.db.insert("orderFinancialSales", {
                unit: "matriz",
                order,
                orderKey,
                totalCents: 0,
                method: "cash",
                fact,
              })
            : undefined;
        await ctx.db.insert("orderFinancialRecords", {
          unit: "matriz",
          order,
          orderKey,
          version: 1,
          state: "settled",
          updatedAt: Date.now(),
          ...(saleId
            ? { saleId }
            : {
                receipt: {
                  method: "cash" as const,
                  amountCents: 0,
                  tenderCents: null,
                  changeCents: null,
                  terminal: null,
                  reference: null,
                  fact,
                },
              }),
        });
      });
      expect((await f.detail(id)).emptyCloseEligible).toBe(false);
      await expect(f.state(id, "cancelada")).rejects.toThrow("mesas_closed");
    },
  );
  it("DEC443 inclusão concorrente impede o fechamento da versão vazia anterior", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open(),
      before = await f.detail(id);
    await f.add(id);
    await expect(
      f.t.mutation(api.venda.mesas.changeState, {
        ...scope,
        requestId: requestId(),
        comandaId: id,
        expectedVersion: before.version,
        state: "cancelada",
      }),
    ).rejects.toThrow("mesas_conflict");
    expect((await f.detail(id)).items).toHaveLength(1);
  });
  it("consulta sem gravar ou ativar mesas e distingue Salão 01 de Calçada 01", async () => {
    const { t } = await fixture(),
      data = await t.query(api.venda.mesas.tables, scope);
    expect(data.tableKeys).toHaveLength(70);
    expect(
      data.tableKeys.filter((key) => key.startsWith("salao:")),
    ).toHaveLength(20);
    expect(
      data.tableKeys.filter((key) => key.startsWith("calcada:")),
    ).toHaveLength(50);
    expect(data.activeKeys).toEqual([]);
    expect(data.groups).toEqual([]);
    expect(data.comandas).toEqual([]);
    expect(
      await t.run((ctx) => ctx.db.query("presencialTableSettings").collect()),
    ).toEqual([]);
    expect(
      await t.run((ctx) => ctx.db.query("presencialOperations").collect()),
    ).toEqual([]);
  });
  it.each(["salao:00", "salao:21", "calcada:51", "salao:1", "unknown:01"])(
    "rejeita mesa fora da numeração: %s",
    async (key) => {
      const { configure } = await fixture();
      await expect(configure([key])).rejects.toThrow("mesas_invalid");
    },
  );
  it("configura agrupamento apenas de mesas ativas, sem sobreposição", async () => {
    const { configure } = await fixture();
    await expect(configure(["salao:01", "salao:01"])).rejects.toThrow(
      "mesas_invalid",
    );
    await expect(
      configure(["salao:01"], [["salao:01", "salao:02"]]),
    ).rejects.toThrow("mesas_invalid");
    await expect(configure(["salao:01"], [["salao:01"]])).rejects.toThrow(
      "mesas_invalid",
    );
    await expect(
      configure(undefined, [
        ["salao:01", "salao:02"],
        ["salao:02", "calcada:01"],
      ]),
    ).rejects.toThrow("mesas_invalid");
    await configure(undefined, [["salao:01", "salao:02"]]);
  });
  it("várias pessoas podem usar Consumidor final na mesma mesa sem juntar pedidos", async () => {
    const f = await fixture();
    await f.configure();
    const a = await f.open(),
      b = await f.open(),
      c = await f.open("calcada:01");
    expect(new Set([a, b, c]).size).toBe(3);
    const rows = (await f.t.query(api.venda.mesas.tables, scope)).comandas;
    expect(new Set(rows.map((row) => row.numero)).size).toBe(3);
    expect(rows.filter((row) => row.tableKey === "salao:01")).toHaveLength(2);
    expect(rows.every((row) => row.cliente === "Consumidor final")).toBe(true);
    expect(
      await f.t.run((ctx) => ctx.db.query("clientRegistrations").collect()),
    ).toHaveLength(1);
  });
  it("não duplica abertura após falha de rede e rejeita chave reutilizada com outro conteúdo", async () => {
    const f = await fixture();
    await f.configure();
    const args = {
      ...scope,
      requestId: requestId(),
      expectedVersion: 1,
      tableKey: "salao:01",
      clientId: f.generalId,
    };
    const first = await f.t.mutation(api.venda.mesas.openComanda, args);
    expect(await f.t.mutation(api.venda.mesas.openComanda, args)).toEqual(
      first,
    );
    await expect(
      f.t.mutation(api.venda.mesas.openComanda, {
        ...args,
        tableKey: "calcada:01",
      }),
    ).rejects.toThrow("client_operation_conflict");
    expect(
      await f.t.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toHaveLength(1);
  });
  it("mesa desativada ou configuração alterada não abre comanda", async () => {
    const f = await fixture();
    await f.configure(["salao:01"]);
    await expect(f.open("calcada:01")).rejects.toThrow("mesas_inactive");
    await f.configure(["salao:01", "calcada:01"], [], 1);
    await expect(f.open()).rejects.toThrow("mesas_conflict");
  });
  it("agrupar e separar mesas ocupadas não move nem funde comandas", async () => {
    const f = await fixture();
    await f.configure();
    const a = await f.open(),
      b = await f.open("salao:02");
    await f.add(a);
    await f.add(b);
    const before = [await f.detail(a), await f.detail(b)];
    await f.configure(undefined, [["salao:01", "salao:02"]], 1);
    expect([await f.detail(a), await f.detail(b)]).toEqual(before);
    await expect(f.configure(["salao:01"], [], 2)).rejects.toThrow(
      "mesas_occupied",
    );
    await f.configure(undefined, [], 2);
    expect([await f.detail(a), await f.detail(b)]).toEqual(before);
    const audit = await f.t.query(api.venda.mesas.settingsAudit, {
      ...scope,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(audit.page).toHaveLength(3);
    expect(audit.page[0].actor).toBe("Colaborador fictício");
    expect(audit.page[0].before).toContain("salao:02");
  });
  it("rodadas preservadas não são reenviadas ou alteradas e novos itens pertencem à próxima", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    const args = {
      ...scope,
      requestId: requestId(),
      comandaId: id,
      expectedVersion: 2,
    };
    await f.t.mutation(api.venda.mesas.registerRound, args);
    const first = await f.detail(id);
    await f.t.mutation(api.venda.mesas.registerRound, args);
    expect(await f.detail(id)).toEqual(first);
    await f.add(id);
    const second = await f.detail(id);
    expect(second.items[0]).toEqual(first.items[0]);
    expect(second.items[1].roundId).not.toBe(second.items[0].roundId);
    await expect(
      f.t.mutation(api.venda.mesas.setQuantity, {
        ...scope,
        requestId: requestId(),
        comandaId: id,
        expectedVersion: second.version,
        itemId: second.items[0].id,
        quantity: 2,
      }),
    ).rejects.toThrow("mesas_registered");
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("catalogOperationalOrders").collect(),
      ),
    ).toEqual([]);
    expect((await f.t.run((ctx) => ctx.db.get(second.pedidoId)))?.status).toBe(
      "em_producao",
    );
  });
  it("concorrência impede registrar ou acrescentar consumo com versão desatualizada", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    await expect(
      f.t.mutation(api.venda.mesas.addItem, {
        ...scope,
        requestId: requestId(),
        comandaId: id,
        expectedVersion: 1,
        productId: f.productId,
      }),
    ).rejects.toThrow("mesas_conflict");
    await expect(
      f.t.mutation(api.venda.mesas.registerRound, {
        ...scope,
        requestId: requestId(),
        comandaId: id,
        expectedVersion: 1,
      }),
    ).rejects.toThrow("mesas_conflict");
    expect((await f.detail(id)).items).toHaveLength(1);
  });
  it("editar/remover rascunho recalcula total e preserva evidência do item removido", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    const draft = await f.detail(id);
    const base = { ...scope, comandaId: id, itemId: draft.items[0].id };
    await f.t.mutation(api.venda.mesas.setQuantity, {
      ...base,
      requestId: requestId(),
      expectedVersion: 2,
      quantity: 3,
    });
    expect((await f.detail(id)).total).toBe(36);
    await f.t.mutation(api.venda.mesas.setQuantity, {
      ...base,
      requestId: requestId(),
      expectedVersion: 3,
      quantity: 0,
    });
    expect((await f.detail(id)).items[0].status).toBe("cancelado");
    expect((await f.detail(id)).total).toBe(0);
    await expect(f.register(id)).rejects.toThrow("mesas_empty_round");
  });
  it("fechamento exige rodada registrada, bloqueia consumo e não simula pagamento ou liberação", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    await expect(f.state(id, "fechamento")).rejects.toThrow("mesas_draft");
    await f.register(id);
    await f.state(id, "fechamento");
    expect((await f.detail(id)).state).toBe("fechamento");
    await expect(f.add(id)).rejects.toThrow("mesas_closed");
    expect(
      (await f.t.query(api.venda.mesas.tables, scope)).comandas,
    ).toHaveLength(1);
    expect(await f.t.run((ctx) => ctx.db.query("vendas").collect())).toEqual(
      [],
    );
    await f.state(id, "aberta");
    await f.add(id);
    const events = await f.t.query(api.venda.presencial.events, {
      ...scope,
      pedidoId: (await f.detail(id)).pedidoId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(events.page.map((row) => row.tipo)).toContain("comanda_retomada");
    expect(
      events.page.every((row) => row.colaborador === "Colaborador fictício"),
    ).toBe(true);
  });
  it("cancelamento apenas de comanda vazia preserva pedido e libera a mesa", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.state(id, "cancelada");
    expect((await f.detail(id)).orderStatus).toBe("cancelado");
    expect((await f.t.query(api.venda.mesas.tables, scope)).comandas).toEqual(
      [],
    );
    await f.configure([], [], 1);
    expect(
      await f.t.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toHaveLength(1);
  });
  it("não permite cancelar uma comanda com consumo", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    await expect(f.state(id, "cancelada")).rejects.toThrow("mesas_not_empty");
  });
  it("preço confirmado e opção são resolvidos no servidor e mantidos como snapshot", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    const { productId, optionId } = await f.t.run(async (ctx) => {
      const productId = await ctx.db.insert("products", {
        categoryId: f.categoryId,
        name: "Suco fictício",
        documentKey: "TEST-SUCO",
        active: true,
        featured: false,
      });
      const optionId = await ctx.db.insert("productOptions", {
        productId,
        documentKey: "TEST-SUCO-500",
        code: "500",
        label: "500 ml",
        optionType: "volume",
        price: 15,
        priceStatus: "confirmado",
        active: true,
        sellable: true,
        required: true,
        displayOrder: 1,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      });
      return { productId, optionId };
    });
    await f.add(id, productId, optionId);
    const before = await f.detail(id);
    expect(before.total).toBe(15);
    expect(before.items[0].snapshot?.selectedOption?.label).toBe("500 ml");
    await f.t.run((ctx) => ctx.db.patch(optionId, { price: 19 }));
    expect((await f.detail(id)).items).toEqual(before.items);
  });
  it.each([undefined, -1, Number.NaN])(
    "não transforma preço inválido %s em zero",
    async (price) => {
      const f = await fixture();
      await f.configure();
      const id = await f.open();
      await f.t.run((ctx) => ctx.db.patch(f.productId, { price }));
      await expect(f.add(id)).rejects.toThrow("mesas_price");
      expect((await f.detail(id)).total).toBe(0);
      expect((await f.detail(id)).items).toEqual([]);
    },
  );
  it("não pode acessar comanda, cliente ou item de outra unidade", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    const customer = await f.t.run(async (ctx) => {
      const general = (await ctx.db.get(f.generalId))!;
      const { _id: _unused, _creationTime: _time, ...fields } = general;
      void _unused;
      void _time;
      return ctx.db.insert("clientRegistrations", {
        ...fields,
        code: 2,
        kind: "presencial",
        unit: "filial-1",
        phone: "private",
        name: "Cliente filial",
      });
    });
    await expect(f.open("salao:01", customer)).rejects.toThrow(
      "client_unavailable",
    );
    await expect(
      f.t.query(api.venda.mesas.detail, {
        ...scope,
        unit: "filial-1",
        comandaId: id,
      }),
    ).rejects.toThrow("client_forbidden");
    const dto = JSON.stringify(await f.detail(id));
    expect(dto).not.toContain("private");
    expect(dto).not.toContain("credential");
    await f.t.run((ctx) => ctx.db.patch(id, { unit: "filial-1" }));
    await expect(f.detail(id)).rejects.toThrow("client_unavailable");
  });
  it.each(["atendente", "caixa", "producao", "entregador"])(
    "%s não configura mesas como gerente",
    async (role) => {
      const { configure } = await fixture(role);
      await expect(configure()).rejects.toThrow("client_forbidden");
    },
  );
  it.each(["atendente", "caixa"])(
    "%s pode abrir comanda na unidade autorizada",
    async (role) => {
      const f = await fixture(role);
      await f.t.run((ctx) =>
        ctx.db.insert("presencialTableSettings", {
          unit: "matriz",
          activeKeys: ["salao:01"],
          groups: [],
          version: 1,
          updatedAt: Date.now(),
          updatedBy: f.operatorId,
        }),
      );
      expect(await f.open()).toBeTruthy();
    },
  );
  it.each(["atendente", "caixa"])(
    "%s pode agrupar/separar, mas não ativar/desativar mesas",
    async (role) => {
      const f = await fixture(role);
      const keys = ["salao:01", "salao:02"];
      await f.t.run((ctx) =>
        ctx.db.insert("presencialTableSettings", {
          unit: "matriz",
          activeKeys: keys,
          groups: [],
          version: 1,
          updatedAt: Date.now(),
          updatedBy: f.operatorId,
        }),
      );
      await f.configure(keys, [keys], 1);
      await f.configure(keys, [], 2);
      await expect(f.configure([...keys, "calcada:01"], [], 3)).rejects.toThrow(
        "client_forbidden",
      );
      await expect(f.configure(["salao:01"], [], 3)).rejects.toThrow(
        "client_forbidden",
      );
      expect(
        (
          await f.t.query(api.venda.mesas.settingsAudit, {
            ...scope,
            paginationOpts: { numItems: 20, cursor: null },
          })
        ).page,
      ).toHaveLength(2);
    },
  );
  it("nega credencial fabricada, sessão expirada/revogada e operador desativado", async () => {
    const f = await fixture();
    await f.configure();
    await expect(
      f.t.query(api.venda.mesas.tables, {
        ...scope,
        credential: "b".repeat(64),
      }),
    ).rejects.toThrow("client_unauthenticated");
    const session = await f.t.run((ctx) =>
      ctx.db.query("operatorSessions").first(),
    );
    await f.t.run((ctx) =>
      ctx.db.patch(session!._id, { expiresAt: Date.now() - 1 }),
    );
    await expect(f.open()).rejects.toThrow("client_unauthenticated");
    await f.t.run((ctx) =>
      ctx.db.patch(session!._id, {
        expiresAt: Date.now() + 10000,
        revokedAt: Date.now(),
      }),
    );
    await expect(f.open()).rejects.toThrow("client_unauthenticated");
    await f.t.run(async (ctx) => {
      await ctx.db.patch(session!._id, { revokedAt: undefined });
      await ctx.db.patch(f.operatorId, { active: false });
    });
    await expect(f.open()).rejects.toThrow("client_unauthenticated");
  });
  it("histórico cresce sem truncar as comandas ocupadas ou exibir pagas como ativas", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open(),
      detail = await f.detail(id);
    await f.t.run(async (ctx) => {
      const template = (await ctx.db.get(detail.pedidoId))!;
      const { _id, _creationTime, ...fields } = template;
      void _id;
      void _creationTime;
      for (let i = 0; i < 505; i++)
        await ctx.db.insert("pedidos", {
          ...fields,
          numero: `H${i}`,
          status: "pago",
        });
    });
    expect(
      (await f.t.query(api.venda.mesas.tables, scope)).comandas.map(
        (row) => row.id,
      ),
    ).toEqual([id]);
    await f.t.run((ctx) => ctx.db.patch(detail.pedidoId, { status: "pago" }));
    expect((await f.t.query(api.venda.mesas.tables, scope)).comandas).toEqual(
      [],
    );
    await expect(f.add(id)).rejects.toThrow("mesas_closed");
  });
});

describe("DEC445 typed quantities and removal", () => {
  it("updates a draft atomically, retains other accounts, and replays only once", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    const before = await f.detail(id),
      item = before.items[0];
    const args = {
      ...scope,
      comandaId: id,
      expectedVersion: before.version,
      itemId: item.id,
      quantity: 15,
      note: "Sem alface",
      requestId: requestId(),
    };
    const saved = await f.t.mutation(api.venda.mesas.updateLine, args);
    expect(await f.t.mutation(api.venda.mesas.updateLine, args)).toEqual(saved);
    const after = await f.detail(id);
    expect(after.items[0]).toMatchObject({
      quantidade: 15,
      subtotal: 180,
      observacao: "Sem alface",
    });
    expect(after.version).toBe(before.version + 1);
    expect(after.total).toBe(180);
    await expect(
      f.t.mutation(api.venda.mesas.updateLine, {
        ...args,
        requestId: requestId(),
        quantity: 8,
      }),
    ).rejects.toThrow("mesas_conflict");
    await f.t.mutation(api.venda.mesas.updateLine, {
      ...args,
      requestId: requestId(),
      expectedVersion: after.version,
      quantity: 0,
    });
    const removed = await f.detail(id);
    expect(removed.total).toBe(0);
    expect(removed.items[0]).toMatchObject({
      status: "cancelado",
      quantidade: 15,
    });
    expect(removed.emptyCloseEligible).toBe(true);
  });
  it("does not edit sent items through the draft endpoint", async () => {
    const f = await fixture();
    await f.configure();
    const id = await f.open();
    await f.add(id);
    await f.register(id);
    const before = await f.detail(id);
    await expect(
      f.t.mutation(api.venda.mesas.updateLine, {
        ...scope,
        requestId: requestId(),
        comandaId: id,
        expectedVersion: before.version,
        itemId: before.items[0].id,
        quantity: 8,
        note: "",
      }),
    ).rejects.toThrow("mesas_registered");
    expect((await f.detail(id)).total).toBe(before.total);
  });
});
