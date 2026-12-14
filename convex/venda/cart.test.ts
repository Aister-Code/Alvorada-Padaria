import { inputForItem } from "./cart";
import { cartItemRevision, stableCartValue } from "./cartContracts";
import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { resolveOperationalItem } from "../catalog/bagResolver";
import { ensureRegistry } from "../clients/registry";
import type { BagInput } from "../catalog/bagContracts";
const modules = {
  "./venda/cart.ts": () => import("./cart"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/alvoradaMigration.ts": () =>
    import("../catalog/alvoradaMigration"),
  "./venda/pedidos.ts": () => import("./pedidos"),
  "./venda/configuredItems.ts": () => import("./configuredItems"),
  "./venda/mesas.ts": () => import("./mesas"),
  "./venda/presencial.ts": () => import("./presencial"),
  "./venda/presencialPreparation.ts": () => import("./presencialPreparation"),
};
const credential = "a".repeat(64),
  scope = { credential, unit: "matriz" };
let count = 1;
const requestId = () => (count++).toString(16).padStart(64, "0");
async function fixture(role = "gerente", units = ["matriz", "filial-1"]) {
  const t = convexTest(schema, modules);
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const { actor, generalId } = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "TEST-259",
      name: "Equipe de teste",
      role,
      units,
      pinHash: "test",
      active: true,
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef: actor,
      baseRole: role,
      units,
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    return { actor, generalId: (await ensureRegistry(ctx)).generalId };
  });
  const products = await t.run((ctx) => ctx.db.query("products").collect());
  const product = products.find((p) => p.documentalId === "ART-001")!;
  const input: BagInput = {
    itemKey: "burger",
    productKey: product.documentKey!,
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Bem passado",
    expectedUnitCents: Math.round(product.basePrice! * 100),
    pizza: null,
  };
  // The isolated fixture seeds a draft so denied-role tests reach the target action.
  const pedidoId = await t.run((ctx) =>
    ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000001",
      canalOrigem: "balcao",
      modalidadeAtendimento: "consumo_local",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Equipe de teste",
      totalBruto: 0,
      totalLiquido: 0,
      dataAbertura: new Date().toISOString(),
    }),
  );
  const order = { pedidoId, numero: "000001" };
  const rows = () =>
    t.run((ctx) =>
      ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order.pedidoId))
        .collect(),
    );
  const add = (
    items = [input],
    expectedItems: {
      id: import("../_generated/dataModel").Id<"itensPedido">;
      quantity: number;
    }[] = [],
    id = requestId(),
  ) =>
    t.mutation(api.venda.configuredItems.add, {
      ...scope,
      pedidoId: order.pedidoId,
      expectedItems,
      items,
      requestId: id,
    });
  return { t, actor, product, products, input, order, rows, add, generalId };
}

describe("DEC-461 edição atômica da revisão", () => {
  async function setup() {
    const f = await fixture();
    await f.add([f.input, { ...f.input, itemKey: "second", note: "Segundo" }]);
    const rows = await f.rows();
    const data = {
      ...scope,
      pedidoId: f.order.pedidoId,
      requestId: requestId(),
      expectedItems: rows.map((item) => ({
        itemId: item._id,
        revision: cartItemRevision(item),
      })),
    };
    return { ...f, originals: rows, data };
  }
  it("preview recompõe a ficha sem gravar pedido, histórico ou operação", async () => {
    const f = await setup(),
      row = f.originals[0];
    const before = await f.t.run(async (ctx) => ({
      events: await ctx.db.query("eventosPedido").collect(),
      operations: await ctx.db.query("presencialOperations").collect(),
    }));
    const projected = await f.t.query(api.venda.cart.previewEdit, {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: cartItemRevision(row),
      input: { ...f.input, quantity: 3, note: "Sem sal" },
    });
    expect(projected.item).toMatchObject({
      _id: row._id,
      quantidade: 3,
      observacaoItem: "Sem sal",
      dataAdicionado: row.dataAdicionado,
    });
    expect(projected.item.subtotal).toBe(row.precoProdutoSnapshot * 3);
    expect(await f.rows()).toEqual(f.originals);
    expect(
      await f.t.run(async (ctx) => ({
        events: await ctx.db.query("eventosPedido").collect(),
        operations: await ctx.db.query("presencialOperations").collect(),
      })),
    ).toEqual(before);
  });
  it("salva configuração e retirada juntas, devolve revisão e repete sem duplicação", async () => {
    const f = await setup(),
      [first, second] = f.originals;
    const data = {
      ...f.data,
      changes: [
        {
          itemId: first._id,
          quantity: 3,
          note: "Sem sal",
          input: { ...f.input, quantity: 3, note: "Sem sal" },
        },
        { itemId: second._id, quantity: 0, note: "Segundo" },
      ],
    };
    const review = await f.t.mutation(api.venda.cart.saveReviewEdits, data);
    expect(review.itens).toHaveLength(1);
    expect(review.itens[0]).toMatchObject({
      _id: first._id,
      quantidade: 3,
      dataAdicionado: first.dataAdicionado,
      configurationSnapshot: { quantity: 3, note: "Sem sal" },
    });
    expect(review.pedido.status).toBe("aberto");
    expect(review.pedido.totalLiquido).toBe(first.precoProdutoSnapshot * 3);
    expect(review.issues).toEqual([]);
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(await f.t.mutation(api.venda.cart.saveReviewEdits, data)).toEqual(
      review,
    );
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toEqual(events);
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, {
        ...data,
        changes: [{ ...data.changes[0], quantity: 4 }],
      }),
    ).rejects.toThrow();
  });
  it("rejeita conjunto desatualizado e não aplica parcialmente uma entrada inválida", async () => {
    const f = await setup(),
      [first, second] = f.originals;
    const changes = [
      { itemId: first._id, quantity: 3, note: "Válido" },
      { itemId: second._id, quantity: 1.5, note: "Inválido" },
    ];
    const before = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, { ...f.data, changes }),
    ).rejects.toThrow("mesas_invalid");
    expect(await f.rows()).toEqual(f.originals);
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toEqual(before);
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, {
        ...f.data,
        changes: [changes[0]],
        expectedItems: [f.data.expectedItems[0]],
      }),
    ).rejects.toThrow("mesas_conflict");
    await f.t.run((ctx) =>
      ctx.db.patch(second._id, { observacaoItem: "Outra aba" }),
    );
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, {
        ...f.data,
        changes: [changes[0]],
      }),
    ).rejects.toThrow("mesas_conflict");
    expect((await f.rows())[0]).toEqual(first);
  });
  it("bloqueia remover todos, repetir IDs e salvar configuração com preço inválido", async () => {
    const f = await setup(),
      [first] = f.originals;
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, {
        ...f.data,
        changes: f.originals.map((row) => ({
          itemId: row._id,
          quantity: 0,
          note: "",
        })),
      }),
    ).rejects.toThrow("bag_invalid_items");
    const change = { itemId: first._id, quantity: 3, note: "" };
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, {
        ...f.data,
        changes: [change, change],
      }),
    ).rejects.toThrow("bag_invalid_items");
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, {
        ...f.data,
        changes: [
          {
            ...change,
            input: { ...f.input, quantity: 3, note: "", expectedUnitCents: 1 },
          },
        ],
      }),
    ).rejects.toThrow();
    expect(await f.rows()).toEqual(f.originals);
  });
  it("aplica autenticação, unidade e bloqueio de linhas já enviadas", async () => {
    const f = await setup(),
      first = f.originals[0];
    const changes = [{ itemId: first._id, quantity: 3, note: "" }];
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, {
        ...f.data,
        credential: "b".repeat(64),
        changes,
      }),
    ).rejects.toThrow();
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, {
        ...f.data,
        unit: "filial-1",
        changes,
      }),
    ).rejects.toThrow("client_unavailable");
    await f.t.run((ctx) =>
      ctx.db.patch(first._id, { presencialSentAt: Date.now() }),
    );
    await expect(
      f.t.mutation(api.venda.cart.saveReviewEdits, { ...f.data, changes }),
    ).rejects.toThrow("mesas_registered");
  });
});

describe("DEC-261 sacola revisada do PDV", () => {
  it("consultas não gravam; edição preserva identidade, autoria e replay sem duplicar", async () => {
    const f = await fixture();
    await f.add();
    const row = (await f.rows())[0];
    const before = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    const draft = await f.t.query(api.venda.cart.draft, {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
    });
    const firstReview = await f.t.query(api.venda.cart.review, {
      ...scope,
      pedidoId: f.order.pedidoId,
    });
    expect(firstReview.issues).toEqual([]);
    expect(draft.input).toMatchObject(f.input);
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toEqual(before);
    const data = {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: draft.revision,
      requestId: requestId(),
      input: { ...draft.input, note: "Sem sal", quantity: 3 },
    };
    const result = await f.t.mutation(api.venda.cart.edit, data);
    expect(await f.t.mutation(api.venda.cart.edit, data)).toEqual(result);
    const updated = (await f.rows())[0];
    expect(updated._id).toBe(row._id);
    expect(updated.dataAdicionado).toBe(row.dataAdicionado);
    expect(updated.configurationSnapshot).toMatchObject({
      quantity: 3,
      note: "Sem sal",
    });
    expect(
      (await f.t.run((ctx) => ctx.db.query("eventosPedido").collect())).length,
    ).toBe(before.length + 1);
    const events = await f.t.run((ctx) =>
      ctx.db.query("presencialOperations").collect(),
    );
    expect(events).toHaveLength(2);
    expect(events[1].actorId).toBe(f.actor);
    expect(events[1].before).toContain("Bem passado");
    expect(events[1].after).toContain("Sem sal");
    await expect(
      f.t.mutation(api.venda.cart.edit, { ...data, requestId: requestId() }),
    ).rejects.toThrow("mesas_conflict");
    expect(await f.rows()).toEqual([updated]);
  });
  it("quantidade, remoção e cancelamento são autenticados, concorrentes e idempotentes", async () => {
    const f = await fixture();
    await f.add();
    let row = (await f.rows())[0];
    const quantity = {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: cartItemRevision(row),
      requestId: requestId(),
      quantity: 4,
    };
    for (const patch of [
      { credential: "b".repeat(64) },
      { unit: "filial-1" },
      { quantity: 1.5 },
    ])
      await expect(
        f.t.mutation(api.venda.cart.quantity, { ...quantity, ...patch }),
      ).rejects.toThrow();
    await f.t.mutation(api.venda.cart.quantity, quantity);
    await f.t.mutation(api.venda.cart.quantity, quantity);
    row = (await f.rows())[0];
    expect(row.configurationSnapshot).toMatchObject({
      quantity: 4,
      totalCents: f.input.expectedUnitCents * 4,
    });
    await expect(
      f.t.mutation(api.venda.cart.remove, {
        ...scope,
        pedidoId: f.order.pedidoId,
        itemId: row._id,
        expectedRevision: quantity.expectedRevision,
        requestId: requestId(),
      }),
    ).rejects.toThrow("mesas_conflict");
    const remove = {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: cartItemRevision(row),
      requestId: requestId(),
    };
    await f.t.mutation(api.venda.cart.remove, remove);
    await f.t.mutation(api.venda.cart.remove, remove);
    expect((await f.rows())[0].statusEntidade).toBe("cancelado");
    const detail = await f.t.query(api.venda.cart.detail, {
      ...scope,
      pedidoId: f.order.pedidoId,
    });
    const cancel = {
      ...scope,
      pedidoId: f.order.pedidoId,
      expectedState: stableCartValue({
        pedido: detail.pedido,
        itens: detail.itens.map(cartItemRevision),
      }),
      reason: "Cancelado pelo operador no atendimento",
      requestId: requestId(),
    };
    await f.t.mutation(api.venda.cart.cancel, cancel);
    await f.t.mutation(api.venda.cart.cancel, cancel);
    expect((await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status).toBe(
      "cancelado",
    );
    expect(await f.rows()).toHaveLength(1);
  });
  it("revisão bloqueia preço alterado e edição resolve novamente no servidor", async () => {
    const f = await fixture();
    await f.add();
    const row = (await f.rows())[0];
    const review = await f.t.query(api.venda.cart.review, {
      ...scope,
      pedidoId: f.order.pedidoId,
    });
    await f.t.run((ctx) =>
      ctx.db.patch(f.product._id, { basePrice: f.product.basePrice! + 2 }),
    );
    await expect(
      f.t.mutation(api.venda.cart.confirm, {
        ...scope,
        pedidoId: f.order.pedidoId,
        expectedReviewHash: review.hash,
        requestId: requestId(),
      }),
    ).rejects.toThrow("bag_review_required");
    expect((await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status).toBe(
      "aberto",
    );
    expect(await f.rows()).toEqual([row]);
    const draft = await f.t.query(api.venda.cart.draft, {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
    });
    const data = {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: draft.revision,
      requestId: requestId(),
      input: draft.input,
    };
    await expect(f.t.mutation(api.venda.cart.edit, data)).rejects.toThrow(
      "bag_review_required",
    );
    const input = {
      ...draft.input,
      expectedUnitCents: draft.input.expectedUnitCents + 200,
    };
    await f.t.mutation(api.venda.cart.edit, {
      ...data,
      requestId: requestId(),
      input,
    });
    expect((await f.rows())[0].precoProdutoSnapshot).toBe(
      input.expectedUnitCents / 100,
    );
    const fresh = await f.t.query(api.venda.cart.review, {
      ...scope,
      pedidoId: f.order.pedidoId,
    });
    expect(fresh.issues).toEqual([]);
  });
  it("confirmar envia presencial direto à cozinha e replay mantém uma só remessa", async () => {
    const f = await fixture();
    await f.add();
    const review = await f.t.query(api.venda.cart.review, {
      ...scope,
      pedidoId: f.order.pedidoId,
    });
    const data = {
      ...scope,
      pedidoId: f.order.pedidoId,
      expectedReviewHash: review.hash,
      requestId: requestId(),
    };
    await f.t.mutation(api.venda.cart.confirm, data);
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    await f.t.mutation(api.venda.cart.confirm, data);
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toEqual(events);
    expect((await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status).toBe(
      "em_producao",
    );
    expect((await f.rows())[0]).toMatchObject({
      presencialWorkSector: "cozinha",
      statusProducao: "em_producao",
    });
    await expect(
      f.t.mutation(api.venda.cart.confirm, { ...data, requestId: requestId() }),
    ).rejects.toThrow();
  });
  it("nova quantidade ou indisponibilidade invalida a revisão sem mudar os itens", async () => {
    const f = await fixture();
    await f.add();
    const first = await f.t.query(api.venda.cart.review, {
      ...scope,
      pedidoId: f.order.pedidoId,
    });
    const row = (await f.rows())[0];
    await f.t.mutation(api.venda.cart.quantity, {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: cartItemRevision(row),
      quantity: 3,
      requestId: requestId(),
    });
    await expect(
      f.t.mutation(api.venda.cart.confirm, {
        ...scope,
        pedidoId: f.order.pedidoId,
        expectedReviewHash: first.hash,
        requestId: requestId(),
      }),
    ).rejects.toThrow("bag_review_required");
    await f.t.run((ctx) => ctx.db.patch(f.product._id, { active: false }));
    const fresh = await f.t.query(api.venda.cart.review, {
      ...scope,
      pedidoId: f.order.pedidoId,
    });
    expect(fresh.issues).toHaveLength(1);
    expect((await f.rows())[0].quantidade).toBe(3);
  });
  it("Delivery exige contato/endereço e conserva seu encaminhamento existente", async () => {
    const f = await fixture();
    await f.add();
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.pedidoId, {
        canalOrigem: "whatsapp",
        modalidadeAtendimento: "delivery",
      }),
    );
    const confirm = async () => {
      const review = await f.t.query(api.venda.cart.review, {
        ...scope,
        pedidoId: f.order.pedidoId,
      });
      return f.t.mutation(api.venda.cart.confirm, {
        ...scope,
        pedidoId: f.order.pedidoId,
        expectedReviewHash: review.hash,
        requestId: requestId(),
      });
    };
    await expect(confirm()).rejects.toThrow("invalid_customer_data");
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.pedidoId, {
        clienteNomeSnapshot: "Cliente",
        clienteTelefoneSnapshot: "69990000000",
        enderecoEntrega: {
          logradouro: "Rua A",
          numero: "1",
          bairro: "Centro",
          cidade: "Alvorada",
          uf: "RO",
          cep: "76930000",
        },
      }),
    );
    await confirm();
    expect((await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.status).toBe(
      "em_producao",
    );
  });
  it("remonta pizza de duas metades preservando todas as retiradas", async () => {
    const f = await fixture();
    const pizzas = f.products
      .filter((p) => p.documentalId?.startsWith("PIZ-S-"))
      .slice(0, 2);
    const removed = await f.t.run(async (ctx) =>
      Promise.all(
        pizzas.map(async (product) => {
          const link = (
            await ctx.db
              .query("productComplementGroups")
              .withIndex("by_product", (q) => q.eq("productId", product._id))
              .collect()
          )[0];
          return (
            await ctx.db
              .query("complementItems")
              .withIndex("by_group_active_order", (q) =>
                q.eq("groupId", link.groupId).eq("active", true),
              )
              .collect()
          )[0].name;
        }),
      ),
    );
    let input: BagInput = {
      ...f.input,
      productKey: pizzas[0].documentKey!,
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: pizzas.map((p) => p.documentKey!),
        borderKey: "none",
        removed: { flavor1: [removed[0]], flavor2: [removed[1]] },
        previewComplements: [],
      },
    };
    input = {
      ...input,
      expectedUnitCents: (
        await f.t.run((ctx) => resolveOperationalItem(ctx, input))
      ).unitCents,
    };
    await f.add([input]);
    const row = (await f.rows())[0];
    const draft = await f.t.query(api.venda.cart.draft, {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
    });
    expect(draft.input.pizza?.removed).toEqual(input.pizza!.removed);
    expect(
      await f.t.run(async (ctx) =>
        resolveOperationalItem(ctx, await inputForItem(ctx, row)),
      ),
    ).toEqual(row.configurationSnapshot);
    await f.t.mutation(api.venda.cart.edit, {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: draft.revision,
      requestId: requestId(),
      input: { ...draft.input, note: "Cortar bem" },
    });
    expect(
      (await f.rows())[0].configurationSnapshot?.pizza?.flavors.map((p) =>
        p.removals.map((r) => r.name),
      ),
    ).toEqual([[removed[0]], [removed[1]]]);
  });
});

describe("DEC-261 restauração de adicionais por metade", () => {
  it.each(["global", "flavor1"])(
    "preserva o escopo %s segundo a configuração canônica",
    async (kind) => {
      const f = await fixture(),
        pizzas = f.products
          .filter((p) => p.documentalId?.startsWith("PIZ-S-"))
          .slice(0, 2);
      await f.t.run(async (ctx) => {
        const groupId = await ctx.db.insert("complementGroups", {
          documentKey: "test-add",
          name: "Adicionais",
          minSelections: 0,
          maxSelections: 3,
          required: false,
          active: true,
          displayOrder: 100,
          createdAt: "test",
          updatedAt: "test",
          version: "1",
        });
        await ctx.db.insert("productComplementGroups", {
          productId: pizzas[0]._id,
          groupId,
          active: true,
          displayOrder: 100,
          rules: { pizzaAddonScope: "global" },
          createdAt: "test",
          updatedAt: "test",
          version: "1",
        });
        await ctx.db.insert("complementItems", {
          groupId,
          documentKey: "test-bacon",
          name: "Bacon",
          price: 6,
          priceStatus: "confirmado",
          active: true,
          sellable: true,
          maxQuantity: 3,
          displayOrder: 1,
          metadata:
            kind === "flavor1" ? { pizzaAddonScope: "flavor1" } : undefined,
          createdAt: "test",
          updatedAt: "test",
          version: "1",
        });
      });
      let input: BagInput = {
        ...f.input,
        productKey: pizzas[0].documentKey!,
        complements:
          kind === "global"
            ? [
                { key: "flavor1:test-bacon", quantity: 1 },
                { key: "flavor2:test-bacon", quantity: 2 },
              ]
            : [{ key: "test-bacon", quantity: 1 }],
        pizza: {
          mode: "double",
          size: "G",
          flavorKeys: pizzas.map((p) => p.documentKey!),
          borderKey: "none",
          removed: { flavor1: [], flavor2: [] },
          previewComplements: [],
        },
      };
      input = {
        ...input,
        expectedUnitCents: (
          await f.t.run((ctx) => resolveOperationalItem(ctx, input))
        ).unitCents,
      };
      await f.add([input]);
      const row = (await f.rows())[0];
      const reconstructed = await f.t.run((ctx) => inputForItem(ctx, row));
      expect(reconstructed.complements).toEqual(input.complements);
      expect(
        await f.t.run((ctx) => resolveOperationalItem(ctx, reconstructed)),
      ).toEqual(row.configurationSnapshot);
    },
  );
});

describe("DEC-301: venda por peso no PDV", () => {
  it("inclui, agrupa, edita peso e confirma com centavos e replay preservados", async () => {
    const f = await fixture();
    const product = f.products.find((p) => p.documentalId === "CON-052")!;
    const input = {
      ...f.input,
      itemKey: "frios",
      productKey: product.documentKey!,
      quantity: 0.1,
      expectedUnitCents: 100,
      note: "",
    };
    await f.add([input]);
    let row = (await f.rows())[0];
    expect(row.configurationSnapshot).toMatchObject({
      saleUnit: "kg",
      quantity: 0.1,
      totalCents: 10,
    });
    await f.add(
      [{ ...input, quantity: 0.2 }],
      [{ id: row._id, quantity: row.quantidade }],
    );
    row = (await f.rows())[0];
    expect(row.quantidade).toBe(0.3);
    expect(row.subtotal).toBe(0.3);
    const quantity = {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: cartItemRevision(row),
      requestId: requestId(),
      quantity: 0.333,
    };
    await f.t.mutation(api.venda.cart.quantity, quantity);
    await f.t.mutation(api.venda.cart.quantity, quantity);
    row = (await f.rows())[0];
    expect(row.configurationSnapshot).toMatchObject({
      saleUnit: "kg",
      quantity: 0.333,
      totalCents: 33,
    });
    expect(row.subtotal).toBe(0.33);
    for (const value of [0, -1, 0.0001, 0.3333])
      await expect(
        f.t.mutation(api.venda.cart.quantity, {
          ...quantity,
          expectedRevision: cartItemRevision(row),
          requestId: requestId(),
          quantity: value,
        }),
      ).rejects.toThrow("bag_invalid_quantity");
    const draft = await f.t.query(api.venda.cart.draft, {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
    });
    expect(draft.input.quantity).toBe(0.333);
    await f.t.mutation(api.venda.cart.edit, {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: row._id,
      expectedRevision: draft.revision,
      requestId: requestId(),
      input: { ...draft.input, quantity: 0.25 },
    });
    row = (await f.rows())[0];
    expect(row.configurationSnapshot).toMatchObject({
      quantity: 0.25,
      saleUnit: "kg",
      totalCents: 25,
    });
    const review = await f.t.query(api.venda.cart.review, {
      ...scope,
      pedidoId: f.order.pedidoId,
    });
    expect(review.issues).toEqual([]);
    const confirm = {
      ...scope,
      pedidoId: f.order.pedidoId,
      expectedReviewHash: review.hash,
      requestId: requestId(),
    };
    await f.t.mutation(api.venda.cart.confirm, confirm);
    await f.t.mutation(api.venda.cart.confirm, confirm);
    const order = await f.t.run((ctx) => ctx.db.get(f.order.pedidoId));
    expect(order?.totalLiquido).toBe(0.25);
    expect((await f.rows())[0].configurationSnapshot?.saleUnit).toBe("kg");
  });
  it("rejeita fracionamento por unidade e recalcula preco no servidor", async () => {
    const f = await fixture();
    await expect(f.add([{ ...f.input, quantity: 0.25 }])).rejects.toThrow(
      "bag_invalid_quantity",
    );
    const product = f.products.find((p) => p.documentalId === "CON-053")!;
    const input = {
      ...f.input,
      itemKey: "queijo",
      productKey: product.documentKey!,
      quantity: 0.25,
      expectedUnitCents: 1,
    };
    await expect(f.add([input])).rejects.toThrow("bag_review_required");
    expect(await f.rows()).toHaveLength(0);
  });
});

describe("DEC445 atomic compact line edits", () => {
  it("edits quantity and note once, recalculates totals and rejects stale revision", async () => {
    const f = await fixture();
    await f.add();
    const item = (await f.rows())[0];
    const args = {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: item._id,
      expectedRevision: cartItemRevision(item),
      quantity: 15,
      note: "Sem alface",
      requestId: requestId(),
    };
    await f.t.mutation(api.venda.cart.updateLine, args);
    await f.t.mutation(api.venda.cart.updateLine, args);
    const after = (await f.rows())[0];
    expect(after.quantidade).toBe(15);
    const timeline = await f.t.query(api.venda.presencial.events, {
      ...scope,
      pedidoId: f.order.pedidoId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(
      timeline.page.find((event) => event.tipo === "item_alterado"),
    ).toMatchObject({
      tela: "PDV",
      colaborador: "Equipe de teste",
      valorAntes: Math.round(item.subtotal * 100),
      valorDepois: Math.round(after.subtotal * 100),
    });
    expect(
      timeline.page.find((event) => event.tipo === "item_alterado")?.resumo,
    ).toContain("02 un. → 15 un.");
    expect(after.observacaoItem).toBe("Sem alface");
    expect(after.configurationSnapshot?.quantity).toBe(15);
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.order.pedidoId)))?.totalLiquido,
    ).toBe(after.subtotal);
    await expect(
      f.t.mutation(api.venda.cart.updateLine, {
        ...args,
        requestId: requestId(),
        quantity: 8,
      }),
    ).rejects.toThrow("mesas_conflict");
    await f.t.mutation(api.venda.cart.updateLine, {
      ...args,
      requestId: requestId(),
      expectedRevision: cartItemRevision(after),
      quantity: 0,
      note: "",
    });
    expect((await f.rows())[0]).toMatchObject({
      statusEntidade: "cancelado",
      quantidade: 15,
    });
    const removedHistory = await f.t.query(api.venda.presencial.events, {
      ...scope,
      pedidoId: f.order.pedidoId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(
      removedHistory.page.find((event) => event.tipo === "item_removido"),
    ).toMatchObject({
      tela: "PDV",
      valorAntes: Math.round(after.subtotal * 100),
      valorDepois: 0,
    });
    expect(
      removedHistory.page.find((event) => event.tipo === "item_removido")
        ?.resumo,
    ).toContain("Retirou 15 un.");
  });
  it("refuses sent work and unauthorized units without touching values", async () => {
    const f = await fixture();
    await f.add();
    const item = (await f.rows())[0];
    const args = {
      ...scope,
      pedidoId: f.order.pedidoId,
      itemId: item._id,
      expectedRevision: cartItemRevision(item),
      quantity: 8,
      note: "",
      requestId: requestId(),
    };
    await expect(
      f.t.mutation(api.venda.cart.updateLine, { ...args, unit: "filial-1" }),
    ).rejects.toThrow();
    await f.t.run((ctx) =>
      ctx.db.patch(item._id, { presencialSentAt: Date.now() }),
    );
    await expect(
      f.t.mutation(api.venda.cart.updateLine, {
        ...args,
        requestId: requestId(),
      }),
    ).rejects.toThrow("mesas_registered");
    expect((await f.rows())[0].quantidade).toBe(item.quantidade);
  });
});

it("DEC445 concurrent financial receipt blocks draft edits and removal even before order status refresh", async () => {
  const f = await fixture();
  await f.add();
  const item = (await f.rows())[0];
  await f.t.run((ctx) =>
    ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order: { kind: "presencial", pedidoId: f.order.pedidoId },
      orderKey: "pdv:" + f.order.pedidoId,
      version: 1,
      state: "settled",
      updatedAt: Date.now(),
      receipt: {
        method: "cash",
        amountCents: Math.round(item.subtotal * 100),
        tenderCents: null,
        changeCents: null,
        terminal: null,
        reference: null,
        fact: {
          actor: { operatorId: f.actor, name: "Caixa teste", role: "caixa" },
          at: Date.now(),
        },
      },
    }),
  );
  const args = {
    ...scope,
    pedidoId: f.order.pedidoId,
    itemId: item._id,
    expectedRevision: cartItemRevision(item),
    requestId: requestId(),
  };
  await expect(
    f.t.mutation(api.venda.cart.updateLine, {
      ...args,
      quantity: 15,
      note: "",
    }),
  ).rejects.toThrow("mesas_closed");
  await expect(
    f.t.mutation(api.venda.cart.remove, { ...args, requestId: requestId() }),
  ).rejects.toThrow("mesas_closed");
  await expect(
    f.t.mutation(api.venda.cart.saveReviewEdits, {
      ...scope,
      pedidoId: f.order.pedidoId,
      requestId: requestId(),
      expectedItems: [{ itemId: item._id, revision: cartItemRevision(item) }],
      changes: [{ itemId: item._id, quantity: 3, note: "" }],
    }),
  ).rejects.toThrow("mesas_closed");
  expect((await f.rows())[0]).toEqual(item);
});
