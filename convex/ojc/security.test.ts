import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { receberMensagemWhatsApp } from "./whatsapp";
const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./ojc/whatsapp.ts": () => import("./whatsapp"),
  "./ojc/catalogo.ts": () => import("./catalogo"),
  "./ojc/transferencias.ts": () => import("./transferencias"),
};
const credential = "a".repeat(64),
  otherCredential = "b".repeat(64),
  now = "2026-10-07T12:00:00.000Z";
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(now));
});
afterEach(() => vi.useRealTimers());
async function fixture(role = "gerente") {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const base = {
      active: true,
      pinHash: "isolated",
      units: ["matriz", "filial-1"],
    };
    const actor = await ctx.db.insert("operators", {
      ...base,
      operatorId: "TEST284",
      name: "Autor real fictício",
      role,
    });
    const another = await ctx.db.insert("operators", {
      ...base,
      operatorId: "OTHER284",
      name: "Outro fictício",
      role: "caixa",
    });
    const foreign = await ctx.db.insert("operators", {
      ...base,
      operatorId: "FOREIGN284",
      name: "Filial fictícia",
      role: "caixa",
      units: ["filial-1"],
    });
    const inactive = await ctx.db.insert("operators", {
      ...base,
      operatorId: "INACTIVE284",
      name: "Inativo fictício",
      role: "caixa",
      active: false,
    });
    const session = await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef: actor,
      baseRole: role,
      units: base.units,
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(otherCredential),
      operatorRef: another,
      baseRole: "caixa",
      units: base.units,
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    const convo = (unit: string) =>
      ctx.db.insert("conversasWhatsApp", {
        unit,
        clienteNomeSnapshot: "Cliente fictício",
        clienteTelefoneSnapshot: "69999999999",
        telefoneNormalizado: "69999999999",
        whatsappChatId: "PRIVATE-CHAT",
        canalOrigem: "whatsapp",
        status: "nova",
        prioridade: "info",
        naoLidas: 1,
        dataCriacao: now,
        dataAtualizacao: now,
      });
    const conversation = await convo("matriz"),
      foreignConversation = await convo("filial-1");
    const order = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "000001",
      canalOrigem: "whatsapp",
      modalidadeAtendimento: "delivery",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Autor",
      totalBruto: 10,
      totalLiquido: 10,
      dataAbertura: now,
      clienteCpfSnapshot: "PRIVATE-CPF",
    });
    const foreignOrder = await ctx.db.insert("pedidos", {
      unit: "filial-1",
      numero: "000002",
      canalOrigem: "whatsapp",
      modalidadeAtendimento: "delivery",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Autor",
      totalBruto: 10,
      totalLiquido: 10,
      dataAbertura: now,
    });
    const cart = (unit: string, conversaWhatsAppId: typeof conversation) =>
      ctx.db.insert("sessoesCatalogo", {
        unit,
        conversaWhatsAppId,
        status: "carrinho",
        prioridade: "info",
        canalOrigem: "catalogo",
        clienteTelefoneSnapshot: "69999999999",
        telefoneNormalizado: "69999999999",
        itensSnapshot: JSON.stringify({
          itens: [{ nome: "Pizza", quantidade: 2 }],
          payload: "PRIVATE-PAYLOAD",
        }),
        enderecoEntregaSnapshot: "PRIVATE-ADDRESS",
        observacoes: "PRIVATE-NOTES",
        ajudaSolicitada: true,
        criadaEm: now,
        atualizadaEm: now,
      });
    const cartId = await cart("matriz", conversation),
      foreignCart = await cart("filial-1", foreignConversation);
    const message = await ctx.db.insert("mensagensWhatsApp", {
      unit: "matriz",
      conversaId: conversation,
      direcao: "entrada",
      tipo: "texto",
      texto: "Mensagem fictícia",
      payload: "PRIVATE-PAYLOAD",
      mediaUrl: "PRIVATE-MEDIA",
      status: "recebida",
      timestamp: now,
    });
    const transfer = await ctx.db.insert("transferenciasTrabalho", {
      unit: "matriz",
      origemTipo: "conversa",
      origemId: conversation,
      dePerfil: role,
      deOperadorId: actor,
      paraPerfil: "caixa",
      paraOperadorId: another,
      motivo: "Teste",
      acaoEsperada: "Conferir",
      contexto: "Briefing fictício",
      prioridade: "info",
      status: "pendente",
      criadaEm: now,
    });
    return {
      actor,
      another,
      foreign,
      inactive,
      session,
      conversation,
      foreignConversation,
      order,
      foreignOrder,
      cartId,
      foreignCart,
      message,
      transfer,
    };
  });
  const scope = { credential, unit: "matriz" };
  const snapshot = () =>
    t.run(async (ctx) => ({
      conversations: await ctx.db.query("conversasWhatsApp").collect(),
      messages: await ctx.db.query("mensagensWhatsApp").collect(),
      carts: await ctx.db.query("sessoesCatalogo").collect(),
      transfers: await ctx.db.query("transferenciasTrabalho").collect(),
      orders: await ctx.db.query("pedidos").collect(),
    }));
  return { t, ids, scope, snapshot };
}
function calls(
  ids: Awaited<ReturnType<typeof fixture>>["ids"],
): Array<["query" | "mutation", string, Record<string, unknown>]> {
  const c = { conversaId: ids.conversation },
    s = { sessaoId: ids.cartId },
    p = { pedidoId: ids.order },
    tr = { transferenciaId: ids.transfer };
  return [
    [
      "mutation",
      "ojc/whatsapp:enviarMensagemWhatsApp",
      { ...c, texto: "Teste" },
    ],
    ["mutation", "ojc/whatsapp:assumirConversa", c],
    ["mutation", "ojc/whatsapp:marcarConversaLida", c],
    ["mutation", "ojc/whatsapp:vincularPedido", { ...c, ...p }],
    ["mutation", "ojc/whatsapp:encerrarConversa", c],
    ["query", "ojc/whatsapp:listarConversasAbertas", {}],
    ["query", "ojc/whatsapp:getConversa", c],
    ["query", "ojc/whatsapp:listarMensagens", c],
    [
      "query",
      "ojc/whatsapp:buscarConversaPorTelefone",
      { telefone: "69999999999" },
    ],
    ["query", "ojc/whatsapp:getConversaPorPedido", p],
    [
      "mutation",
      "ojc/catalogo:criarSessaoCatalogo",
      { canalOrigem: "catalogo" },
    ],
    ["mutation", "ojc/catalogo:registrarInteracaoCatalogo", s],
    [
      "mutation",
      "ojc/catalogo:atualizarCarrinhoSessao",
      { ...s, itensSnapshot: "{}", quantidadeItens: 0, valorEstimado: 0 },
    ],
    ["mutation", "ojc/catalogo:solicitarAjuda", s],
    ["mutation", "ojc/catalogo:assumirSessao", s],
    [
      "mutation",
      "ojc/catalogo:vincularConversa",
      { ...s, conversaWhatsAppId: ids.conversation },
    ],
    ["mutation", "ojc/catalogo:converterSessaoEmPedido", { ...s, ...p }],
    ["mutation", "ojc/catalogo:encerrarSessao", s],
    ["mutation", "ojc/catalogo:marcarAbandonada", s],
    ["query", "ojc/catalogo:listarSessoesAbertas", {}],
    ["query", "ojc/catalogo:listarSessoesComAjuda", {}],
    ["query", "ojc/catalogo:getSessaoCatalogo", s],
    [
      "query",
      "ojc/catalogo:listarPorConversa",
      { conversaWhatsAppId: ids.conversation },
    ],
    ["query", "ojc/catalogo:getSessaoPorPedido", p],
    [
      "query",
      "ojc/catalogo:buscarSessoesPorTelefone",
      { telefone: "69999999999" },
    ],
    ["query", "ojc/catalogo:listarMinhasSessoes", {}],
    [
      "mutation",
      "ojc/transferencias:criarTransferencia",
      {
        origemTipo: "conversa",
        origemId: ids.conversation,
        paraPerfil: "caixa",
        motivo: "Teste",
        acaoEsperada: "Conferir",
        contexto: "Briefing",
        prioridade: "info",
      },
    ],
    ["mutation", "ojc/transferencias:aceitarTransferencia", tr],
    ["mutation", "ojc/transferencias:concluirTransferencia", tr],
    ["mutation", "ojc/transferencias:cancelarTransferencia", tr],
    [
      "query",
      "ojc/transferencias:listarPendentesPorPerfil",
      { perfil: "gerente" },
    ],
    ["query", "ojc/transferencias:listarMinhasTransferencias", {}],
    [
      "query",
      "ojc/transferencias:listarPorOrigem",
      { origemTipo: "conversa", origemId: ids.conversation },
    ],
  ];
}
describe("DEC-284 — entradas OJC privadas", () => {
  it.each(Array.from({ length: 33 }, (_, i) => i))(
    "recusa ausência de sessão na entrada %i sem gravar",
    async (index) => {
      const { t, ids, scope, snapshot } = await fixture();
      const before = await snapshot();
      const [type, name, data] = calls(ids)[index];
      const args = { ...scope, ...data, credential: "" };
      await expect(
        type === "query"
          ? t.query(makeFunctionReference<"query">(name), args)
          : t.mutation(makeFunctionReference<"mutation">(name), args),
      ).rejects.toThrow(/UNAUTHENTICATED/);
      expect(await snapshot()).toEqual(before);
    },
  );
  it.each(["expired", "revoked", "inactive", "role", "version", "units"])(
    "revalida sessão %s",
    async (state) => {
      const { t, ids, scope } = await fixture();
      await t.run(async (ctx) => {
        if (state === "expired")
          await ctx.db.patch(ids.session, { expiresAt: Date.now() });
        if (state === "revoked")
          await ctx.db.patch(ids.session, { revokedAt: Date.now() });
        if (state === "inactive")
          await ctx.db.patch(ids.actor, { active: false });
        if (state === "role")
          await ctx.db.patch(ids.actor, { role: "atendente" });
        if (state === "version")
          await ctx.db.patch(ids.actor, { authVersion: 1 });
        if (state === "units")
          await ctx.db.patch(ids.actor, { units: ["outra"] });
      });
      await expect(
        t.query(api.ojc.whatsapp.listarConversasAbertas, scope),
      ).rejects.toThrow(/unauthenticated/);
    },
  );
  it.each([
    "admin",
    "superadmin",
    "producao",
    "delivery",
    "estoque",
    "financeiro",
  ])("%s não ganha lista global de contatos", async (role) => {
    const { t, scope, ids } = await fixture(role);
    await expect(
      t.query(api.ojc.whatsapp.listarConversasAbertas, scope),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.query(api.ojc.catalogo.getSessaoCatalogo, {
        ...scope,
        sessaoId: ids.cartId,
      }),
    ).rejects.toThrow(/forbidden/);
  });
  it.each(["gerente", "proprietaria", "proprietario", "atendente"])(
    "%s consulta dados mínimos e usa autoria real",
    async (role) => {
      const { t, ids, scope } = await fixture(role);
      const conv = await t.query(api.ojc.whatsapp.getConversa, {
        ...scope,
        conversaId: ids.conversation,
      });
      expect(conv).not.toHaveProperty("whatsappChatId");
      const messages = await t.query(api.ojc.whatsapp.listarMensagens, {
        ...scope,
        conversaId: ids.conversation,
      });
      expect(messages[0]).not.toHaveProperty("payload");
      expect(messages[0]).not.toHaveProperty("mediaUrl");
      await t.mutation(api.ojc.whatsapp.assumirConversa, {
        ...scope,
        conversaId: ids.conversation,
      });
      await t.mutation(api.ojc.whatsapp.enviarMensagemWhatsApp, {
        ...scope,
        conversaId: ids.conversation,
        texto: "Resposta fictícia",
      });
      await t.mutation(api.ojc.catalogo.assumirSessao, {
        ...scope,
        sessaoId: ids.cartId,
      });
      const raw = await t.run((ctx) => ctx.db.get(ids.conversation));
      expect(raw?.operadorResponsavelId).toBe(ids.actor);
      const sent = await t.run((ctx) =>
        ctx.db
          .query("mensagensWhatsApp")
          .filter((q) => q.eq(q.field("direcao"), "saida"))
          .first(),
      );
      expect(sent?.operadorId).toBe(ids.actor);
      expect(sent?.operadorNomeSnapshot).toBe("Autor real fictício");
      const cart = await t.query(api.ojc.catalogo.getSessaoCatalogo, {
        ...scope,
        sessaoId: ids.cartId,
      });
      expect(cart).not.toHaveProperty("enderecoEntregaSnapshot");
      expect(cart).not.toHaveProperty("clienteTelefoneSnapshot");
    expect(cart.itensSnapshot).not.toContain("PRIVATE-PAYLOAD");
    },
  );
  it("Caixa consulta apenas contexto aceito e não conduz atendimento", async () => {
    const { t, ids, scope } = await fixture();
    const cashier = { ...scope, credential: otherCredential };
    expect(
      await t.query(api.ojc.whatsapp.listarConversasAbertas, cashier),
    ).toEqual([]);
    await expect(
      t.query(api.ojc.whatsapp.getConversa, {
        ...cashier,
        conversaId: ids.conversation,
      }),
    ).rejects.toThrow(/forbidden/);
    await t.mutation(api.ojc.transferencias.aceitarTransferencia, {
      ...cashier,
      transferenciaId: ids.transfer,
    });
    expect(
      await t.query(api.ojc.whatsapp.listarConversasAbertas, cashier),
    ).toHaveLength(1);
    expect(
      await t.query(api.ojc.catalogo.listarPorConversa, {
        ...cashier,
        conversaWhatsAppId: ids.conversation,
      }),
    ).toHaveLength(1);
    await expect(
      t.mutation(api.ojc.whatsapp.assumirConversa, {
        ...cashier,
        conversaId: ids.conversation,
      }),
    ).rejects.toThrow(/forbidden/);
    await t.mutation(api.ojc.transferencias.concluirTransferencia, {
      ...cashier,
      transferenciaId: ids.transfer,
    });
    expect(
      await t.query(api.ojc.whatsapp.listarConversasAbertas, cashier),
    ).toEqual([]);
  });
  it("recusa IDs, unidade curinga e ator forjado sem alteração", async () => {
    const { t, ids, scope, snapshot } = await fixture();
    const before = await snapshot();
    await expect(
      t.query(api.ojc.whatsapp.listarConversasAbertas, { ...scope, unit: "*" }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.ojc.whatsapp.assumirConversa, {
        ...scope,
        conversaId: ids.foreignConversation,
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.ojc.catalogo.assumirSessao, {
        ...scope,
        sessaoId: ids.foreignCart,
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.ojc.whatsapp.vincularPedido, {
        ...scope,
        conversaId: ids.conversation,
        pedidoId: ids.foreignOrder,
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.ojc.whatsapp.assumirConversa, {
        ...scope,
        conversaId: ids.conversation,
        operadorId: ids.another,
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.query(api.ojc.catalogo.listarMinhasSessoes, {
        ...scope,
        operadorId: ids.another,
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.query(api.ojc.transferencias.listarMinhasTransferencias, {
        ...scope,
        operadorId: ids.another,
      }),
    ).rejects.toThrow(/forbidden/);
    expect(await snapshot()).toEqual(before);
  });
  it("inbound interno separa chat/deduplicação por unidade sem expor rotina pública", async () => {
    expect(receberMensagemWhatsApp.isInternal).toBe(true);
    const { t, scope, snapshot } = await fixture();
    const before = await snapshot();
    const input = {
      unit: scope.unit,
      whatsappChatId: "shared-chat",
      whatsappMessageId: "shared-message",
      clienteTelefoneSnapshot: "69999999999",
      texto: "Exclusivo",
    };
    const first = await t.mutation(
      internal.ojc.whatsapp.receberMensagemWhatsApp,
      input,
    );
    const again = await t.mutation(
      internal.ojc.whatsapp.receberMensagemWhatsApp,
      input,
    );
    expect(again).toEqual(first);
    const foreign = await t.mutation(
      internal.ojc.whatsapp.receberMensagemWhatsApp,
      { ...input, unit: "filial-1" },
    );
    expect(foreign.conversaId).not.toBe(first.conversaId);
    expect((await snapshot()).orders).toEqual(before.orders);
  });
  it("transferência verifica destino ativo/unidade/origem/perfil e autoria", async () => {
    const { t, ids, scope, snapshot } = await fixture();
    const input = {
      ...scope,
      origemTipo: "conversa",
      origemId: ids.conversation,
      paraPerfil: "caixa",
      motivo: "Conferir",
      acaoEsperada: "Conferir",
      contexto: "Briefing",
      prioridade: "info" as const,
    };
    const before = await snapshot();
    for (const paraOperadorId of [ids.foreign, ids.inactive])
      await expect(
        t.mutation(api.ojc.transferencias.criarTransferencia, {
          ...input,
          paraOperadorId,
        }),
      ).rejects.toThrow();
    await expect(
      t.mutation(api.ojc.transferencias.criarTransferencia, {
        ...input,
        origemId: ids.foreignConversation,
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.ojc.transferencias.criarTransferencia, {
        ...input,
        origemTipo: "arbitraria",
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.ojc.transferencias.criarTransferencia, {
        ...input,
        deOperadorId: ids.another,
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.ojc.transferencias.criarTransferencia, {
        ...input,
        paraPerfil: "superadmin",
      }),
    ).rejects.toThrow(/forbidden/);
    expect(await snapshot()).toEqual(before);
    const id = await t.mutation(api.ojc.transferencias.criarTransferencia, {
      ...input,
      paraOperadorId: ids.another,
    });
    expect((await t.run((ctx) => ctx.db.get(id)))?.deOperadorId).toBe(
      ids.actor,
    );
  });
  it("lista e aceite não permitem assumir transferência destinada a outro", async () => {
    const { t, ids, scope } = await fixture("caixa");
    expect(
      await t.query(api.ojc.transferencias.listarPendentesPorPerfil, {
        ...scope,
        perfil: "caixa",
      }),
    ).toEqual([]);
    await expect(
      t.query(api.ojc.transferencias.listarPendentesPorPerfil, {
        ...scope,
        perfil: "gerente",
      }),
    ).rejects.toThrow(/forbidden/);
    await expect(
      t.mutation(api.ojc.transferencias.aceitarTransferencia, {
        ...scope,
        transferenciaId: ids.transfer,
      }),
    ).rejects.toThrow(/FORBIDDEN/);
  });
});
