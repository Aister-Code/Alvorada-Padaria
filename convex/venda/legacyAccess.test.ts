import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type { Doc } from "../_generated/dataModel";
import type { LegacyScope } from "./legacyAccess";

const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./venda/pedidos.ts": () => import("./pedidos"),
  "./venda/delivery.ts": () => import("./delivery"),
};
const credential = "a".repeat(64),
  now = "2026-10-07T10:00:00.000Z";
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(now));
});
afterEach(() => vi.useRealTimers());
async function fixture(role = "gerente", units = ["matriz", "filial-1"]) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "isolated",
      name: "Autor real fictício",
      role,
      units,
      active: true,
      pinHash: "isolated",
    });
    const another = await ctx.db.insert("operators", {
      operatorId: "other",
      name: "Outra pessoa fictícia",
      role: "gerente",
      units,
      active: true,
      pinHash: "isolated",
    });
    const session = await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef: actor,
      baseRole: role,
      units,
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    const category = await ctx.db.insert("categories", {
      name: "Legado fictício",
      slug: "teste",
      icon: "food",
      active: true,
      order: 1,
    });
    const product = await ctx.db.insert("products", {
      categoryId: category,
      name: "Produto fictício",
      active: true,
      featured: false,
      price: 10,
    });
    const order = await ctx.db.insert("pedidos", {
      unit: "filial-1",
      numero: "000001",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: another,
      operadorAberturaNomeSnapshot: "Abertura anterior",
      totalBruto: 10,
      totalLiquido: 10,
      dataAbertura: now,
      clienteCpfSnapshot: "PRIVATE-CPF",
      clienteTelefoneSnapshot: "PRIVATE-PHONE",
      clienteNomeSnapshot: "Cliente fictício",
    });
    const item = await ctx.db.insert("itensPedido", {
      pedidoId: order,
      unit: "filial-1",
      produtoId: product,
      categoriaProdutoSnapshot: "Legado fictício",
      nomeProdutoSnapshot: "Produto fictício",
      precoProdutoSnapshot: 10,
      quantidade: 1,
      subtotal: 10,
      statusProducao: "pendente",
      statusEntidade: "ativo",
      dataAdicionado: now,
    });
    await ctx.db.insert("eventosPedido", {
      pedidoId: order,
      unit: "filial-1",
      tipo: "pedido_criado",
      categoria: "operacional",
      operadorId: another,
      operadorNomeSnapshot: "Outro",
      timestamp: now,
      payload: "PRIVATE-AUDIT",
    });
    return { actor, another, session, category, product, order, item };
  });
  const scope = { credential, unit: "filial-1" };
  const snapshot = () =>
    t.run(async (ctx) => ({
      orders: await ctx.db.query("pedidos").collect(),
      items: await ctx.db.query("itensPedido").collect(),
      events: await ctx.db.query("eventosPedido").collect(),
      sales: await ctx.db.query("vendas").collect(),
      finance: await ctx.db.query("orderFinancialRecords").collect(),
      baskets: await ctx.db.query("orderBasketControls").collect(),
      dispatch: await ctx.db.query("orderDispatches").collect(),
    }));
  const patch = (
    extra: Partial<Omit<Doc<"pedidos">, "_id" | "_creationTime">>,
  ) => t.run((ctx) => ctx.db.patch(ids.order, extra));
  return { t, ...ids, scope, snapshot, patch };
}
type Fixture = Awaited<ReturnType<typeof fixture>>;
const destination = {
  cep: "",
  logradouro: "Rua fictícia",
  numero: "1",
  bairro: "Centro",
  cidade: "Alvorada do Oeste",
  uf: "RO",
};
function calls(f: Fixture, scope = f.scope, claimedActor = f.actor) {
  const args = { ...scope, pedidoId: f.order, operadorId: claimedActor };
  return [
    {
      name: "create",
      write: true,
      run: () =>
        f.t.mutation(api.venda.pedidos.criarPedido, {
          ...scope,
          canalOrigem: "balcao",
          modalidadeAtendimento: "retirada",
          operadorAberturaId: claimedActor,
        }),
    },
    {
      name: "add",
      write: true,
      run: () =>
        f.t.mutation(api.venda.pedidos.adicionarItem, {
          ...args,
          produtoId: f.product,
          quantidade: 1,
        }),
    },
    {
      name: "remove",
      write: true,
      run: () =>
        f.t.mutation(api.venda.pedidos.removerItem, {
          ...scope,
          operadorId: claimedActor,
          itemId: f.item,
        }),
    },
    {
      name: "quantity",
      write: true,
      run: () =>
        f.t.mutation(api.venda.pedidos.atualizarQuantidadeItem, {
          ...scope,
          operadorId: claimedActor,
          itemId: f.item,
          novaQuantidade: 2,
        }),
    },
    {
      name: "confirm",
      write: true,
      run: () => f.t.mutation(api.venda.pedidos.confirmarPedido, args),
    },
    {
      name: "cancel",
      write: true,
      run: () =>
        f.t.mutation(api.venda.pedidos.cancelarPedido, {
          ...args,
          motivoCancelamento: "Teste isolado",
        }),
    },
    {
      name: "reopen",
      write: true,
      run: () =>
        f.t.mutation(api.venda.pedidos.reabrirPedido, {
          ...args,
          motivoReabertura: "Teste isolado",
        }),
    },
    {
      name: "serve",
      write: true,
      run: () => f.t.mutation(api.venda.pedidos.marcarEntregue, args),
    },
    {
      name: "advance",
      write: true,
      run: () => f.t.mutation(api.venda.pedidos.avancarStatus, args),
    },
    {
      name: "address",
      write: true,
      run: () =>
        f.t.mutation(api.venda.delivery.atualizarDadosDelivery, {
          ...args,
          clienteNomeSnapshot: "Cliente fictício",
          clienteTelefoneSnapshot: "69999990000",
          enderecoEntrega: destination,
        }),
    },
    {
      name: "depart",
      write: true,
      run: () => f.t.mutation(api.venda.delivery.registrarSaidaMotoboy, args),
    },
    {
      name: "deliver",
      write: true,
      run: () =>
        f.t.mutation(api.venda.delivery.confirmarEntregaDelivery, args),
    },
    {
      name: "active",
      write: false,
      run: () => f.t.query(api.venda.pedidos.listarPedidosEmAndamento, scope),
    },
    {
      name: "open",
      write: false,
      run: () => f.t.query(api.venda.pedidos.listarPedidosAbertos, scope),
    },
    {
      name: "day",
      write: false,
      run: () => f.t.query(api.venda.pedidos.listarPedidosDoDia, scope),
    },
    {
      name: "detail",
      write: false,
      run: () =>
        f.t.query(api.venda.pedidos.getPedidoDetalhe, {
          ...scope,
          pedidoId: f.order,
        }),
    },
    {
      name: "deliveryQueue",
      write: false,
      run: () => f.t.query(api.venda.delivery.listarFilaDelivery, scope),
    },
    {
      name: "summary",
      write: false,
      run: () => f.t.query(api.venda.delivery.resumoDashboard, scope),
    },
  ];
}
async function denied(f: Fixture, scope: LegacyScope, error?: string) {
  const before = await f.snapshot();
  for (const call of calls(f, scope)) {
    if (error) await expect(call.run(), call.name).rejects.toThrow(error);
    else await expect(call.run(), call.name).rejects.toThrow();
  }
  expect(await f.snapshot()).toEqual(before);
}
describe("DEC-CATALOGO-283 — PDV/Delivery autenticados", () => {
  it.each([undefined, "", "x", "b".repeat(64)])(
    "todas as 18 entradas recusam credencial %s sem gravar",
    async (invalid) => {
      const f = await fixture();
      await denied(f, { ...f.scope, credential: invalid as unknown as string });
    },
  );
  it.each([
    "producao",
    "delivery",
    "estoque",
    "financeiro",
    "admin",
    "superadmin",
  ])("perfil %s não consulta nem opera a fila antiga", async (role) => {
    const f = await fixture(role);
    await denied(f, f.scope, "client_forbidden");
  });
  it.each(["revoked", "expired", "inactive", "role", "version", "units"])(
    "revalida sessão após %s em todas as entradas",
    async (kind) => {
      const f = await fixture();
      await f.t.run(async (ctx) => {
        if (kind === "revoked")
          await ctx.db.patch(f.session, { revokedAt: Date.now() });
        if (kind === "expired")
          await ctx.db.patch(f.session, { expiresAt: Date.now() });
        if (kind === "inactive") await ctx.db.patch(f.actor, { active: false });
        if (kind === "role") await ctx.db.patch(f.actor, { role: "producao" });
        if (kind === "version") await ctx.db.patch(f.actor, { authVersion: 1 });
        if (kind === "units") await ctx.db.patch(f.actor, { units: [] });
      });
      await denied(f, f.scope, "client_unauthenticated");
    },
  );
  it.each(["", "*", "outra"])(
    "recusa unidade %s sem alteração",
    async (unit) => {
      const f = await fixture();
      await denied(f, { ...f.scope, unit }, "client_forbidden");
    },
  );
  it("mesmo com duas unidades autorizadas não aceita pedido/item da outra unidade", async () => {
    const f = await fixture(),
      before = await f.snapshot();
    for (const call of calls(f, { ...f.scope, unit: "matriz" }).filter(
      (call) =>
        (call.write && call.name !== "create") || call.name === "detail",
    ))
      await expect(call.run(), call.name).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) => ctx.db.patch(f.item, { unit: "matriz" }));
    await expect(
      f.t.mutation(api.venda.pedidos.removerItem, {
        ...f.scope,
        itemId: f.item,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) => ctx.db.patch(f.item, { unit: "filial-1" }));
    expect(await f.snapshot()).toEqual(before);
  });
  it("IDs de outra pessoa não substituem autoria em nenhuma escrita", async () => {
    const f = await fixture(),
      before = await f.snapshot();
    for (const call of calls(f, f.scope, f.another).filter(
      (call) => call.write,
    ))
      await expect(call.run(), call.name).rejects.toThrow("client_forbidden");
    expect(await f.snapshot()).toEqual(before);
  });
  it.each(["gerente", "proprietaria", "proprietario", "atendente", "caixa"])(
    "%s opera rascunho e recebe apenas dados operacionais",
    async (role) => {
      const f = await fixture(role);
      const opened = await f.t.mutation(api.venda.pedidos.criarPedido, {
        ...f.scope,
        canalOrigem: "balcao",
        modalidadeAtendimento: "retirada",
      });
      expect(
        (await f.t.run((ctx) => ctx.db.get(opened.pedidoId)))
          ?.operadorAberturaId,
      ).toBe(f.actor);
      const added = await f.t.mutation(api.venda.pedidos.adicionarItem, {
        ...f.scope,
        pedidoId: opened.pedidoId,
        produtoId: f.product,
        quantidade: 1,
      });
      await f.t.mutation(api.venda.pedidos.atualizarQuantidadeItem, {
        ...f.scope,
        itemId: added,
        novaQuantidade: 2,
      });
      expect(
        (await f.t.run((ctx) => ctx.db.get(opened.pedidoId)))?.totalLiquido,
      ).toBe(20);
      await f.t.mutation(api.venda.pedidos.removerItem, {
        ...f.scope,
        itemId: added,
      });
      await f.t.mutation(api.venda.pedidos.cancelarPedido, {
        ...f.scope,
        pedidoId: opened.pedidoId,
        motivoCancelamento: "Rascunho descartado",
      });
      const detail = await f.t.query(api.venda.pedidos.getPedidoDetalhe, {
        ...f.scope,
        pedidoId: f.order,
      });
      expect(JSON.stringify(detail)).not.toContain("PRIVATE-CPF");
      expect(JSON.stringify(detail)).not.toContain("PRIVATE-AUDIT");
      expect(detail?.itens[0].nomeProdutoSnapshot).toBe("Produto fictício");
      for (const call of calls(f).filter((call) => !call.write))
        expect(JSON.stringify(await call.run())).not.toMatch(
          /PRIVATE-CPF|PRIVATE-AUDIT/,
        );
    },
  );
  it("preserva confirmação, estados, entrega e autoria da Filial sem criar venda", async () => {
    const f = await fixture();
    await f.t.mutation(api.venda.delivery.atualizarDadosDelivery, {
      ...f.scope,
      pedidoId: f.order,
      clienteNomeSnapshot: "Cliente atualizado",
      clienteTelefoneSnapshot: "69999990000",
      enderecoEntrega: destination,
    });
    await f.t.mutation(api.venda.pedidos.confirmarPedido, {
      ...f.scope,
      pedidoId: f.order,
    });
    expect(
      await f.t.mutation(api.venda.pedidos.avancarStatus, {
        ...f.scope,
        pedidoId: f.order,
      }),
    ).toEqual({ novoStatus: "em_producao" });
    await f.t.mutation(api.venda.pedidos.avancarStatus, {
      ...f.scope,
      pedidoId: f.order,
    });
    const queue = await f.t.query(
      api.venda.delivery.listarFilaDelivery,
      f.scope,
    );
    expect(queue[0].clienteNomeSnapshot).toBe("Cliente atualizado");
    expect(JSON.stringify(queue)).not.toContain("PRIVATE-CPF");
    await f.t.mutation(api.venda.delivery.registrarSaidaMotoboy, {
      ...f.scope,
      pedidoId: f.order,
    });
    await f.t.mutation(api.venda.delivery.confirmarEntregaDelivery, {
      ...f.scope,
      pedidoId: f.order,
    });
    const after = await f.snapshot();
    expect(after.orders[0].status).toBe("entregue");
    expect(after.orders[0].operadorEntregaId).toBe(f.actor);
    expect(
      after.events
        .slice(1)
        .every(
          (event) =>
            event.operadorId === f.actor &&
            event.operadorNomeSnapshot === "Autor real fictício",
        ),
    ).toBe(true);
    expect(after.sales).toEqual([]);
    expect(after.finance).toEqual([]);
  });
  it("reabertura e entrega forçada são gerenciais", async () => {
    const f = await fixture();
    await f.t.mutation(api.venda.pedidos.cancelarPedido, {
      ...f.scope,
      pedidoId: f.order,
      motivoCancelamento: "Correção fictícia",
    });
    await f.t.mutation(api.venda.pedidos.reabrirPedido, {
      ...f.scope,
      pedidoId: f.order,
      motivoReabertura: "Revisão fictícia",
    });
    expect((await f.snapshot()).orders[0].status).toBe("aberto");
    await f.patch({
      modalidadeAtendimento: "retirada",
      status: "enviado_producao",
    });
    await f.t.mutation(api.venda.pedidos.marcarEntregue, {
      ...f.scope,
      pedidoId: f.order,
      forcar: true,
    });
    expect((await f.snapshot()).orders[0].status).toBe("entregue");
  });
  it.each(["atendente", "caixa"])(
    "%s não reabre, força ou substitui entregador no legado",
    async (role) => {
      const f = await fixture(role),
        before = await f.snapshot();
      for (const call of calls(f).filter((call) =>
        ["reopen", "depart", "deliver"].includes(call.name),
      ))
        await expect(call.run()).rejects.toThrow("client_forbidden");
      await expect(
        f.t.mutation(api.venda.pedidos.marcarEntregue, {
          ...f.scope,
          pedidoId: f.order,
          forcar: true,
        }),
      ).rejects.toThrow("client_forbidden");
      expect(await f.snapshot()).toEqual(before);
    },
  );
  it("saída/entrega da Matriz não contornam atribuição e conferência atuais", async () => {
    const f = await fixture();
    await f.patch({ unit: "matriz", status: "pronto" });
    await f.t.run((ctx) => ctx.db.patch(f.item, { unit: "matriz" }));
    const before = await f.snapshot();
    for (const call of calls(f, { ...f.scope, unit: "matriz" }).filter((call) =>
      ["depart", "deliver", "serve", "advance"].includes(call.name),
    ))
      await expect(call.run()).rejects.toThrow("dispatch_unavailable");
    expect(await f.snapshot()).toEqual(before);
  });
  it.each(["sent", "financial", "basket", "dispatch"])(
    "controles %s impedem edição e transição pelo atalho antigo",
    async (kind) => {
      const f = await fixture();
      await f.t.run(async (ctx) => {
        if (kind === "sent")
          await ctx.db.patch(f.item, { presencialSentAt: Date.now() });
        else if (kind === "financial")
          await ctx.db.insert("orderFinancialRecords", {
            unit: f.scope.unit,
            order: { kind: "presencial", pedidoId: f.order },
            orderKey: `presencial:${f.order}`,
            state: "settled",
            version: 1,
            updatedAt: Date.now(),
          });
        else {
          const fact = {
            actor: {
              operatorId: f.actor,
              name: "Autor real fictício",
              role: "gerente",
            },
            at: Date.now(),
          };
          const common = {
            unit: f.scope.unit,
            order: { kind: "presencial" as const, pedidoId: f.order },
            orderKey: `presencial:${f.order}`,
            version: 1,
          };
          if (kind === "dispatch")
            await ctx.db.insert("orderDispatches", {
              ...common,
              state: "assigned",
              assignedTo: f.actor,
              assignedName: "Autor real fictício",
              assigned: fact,
            });
          else
            await ctx.db.insert("orderBasketControls", {
              ...common,
              state: "in_use",
              issued: fact,
              updatedAt: Date.now(),
            });
        }
      });
      const before = await f.snapshot();
      for (const call of calls(f).filter(
        (call) =>
          call.write &&
          call.name !== "create" &&
          !(kind === "sent" && call.name === "confirm"),
      ))
        await expect(call.run()).rejects.toThrow(
          kind === "sent"
            ? "mesas_registered"
            : "change_authorization_required",
        );
      expect(await f.snapshot()).toEqual(before);
    },
  );
});
