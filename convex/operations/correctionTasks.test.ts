import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { enqueueConference, conferenceReleased } from "./fulfillment";
import type { BagInput } from "../catalog/bagContracts";
import type { Id } from "../_generated/dataModel";
const modules = {
  "./_generated/server.js": () => import("../_generated/server"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/changes.ts": () => import("./changes"),
  "./operations/reasonMedia.ts": () => import("./reasonMedia"),
  "./administration/central.ts": () => import("../administration/central"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  let n = 4360;
  const person = async (
    name: string,
    role: string,
    stations: ("separacao" | "tradicionais")[],
    units = ["matriz"],
  ) => {
    const credential = nonce(++n),
      hash = await sessionDigest(credential);
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: String(++n),
        name,
        role,
        units,
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: hash,
        operatorRef: id,
        baseRole: role,
        units,
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      });
      await ctx.db.insert("productionAssignments", {
        unit: units[0],
        operatorRef: id,
        stations,
        version: 1,
        updatedBy: id,
        updatedAt: Date.now(),
      });
      for (const station of stations)
        await ctx.db.insert("productionCorrectionCoverage", {
          unit: units[0],
          operatorRef: id,
          station,
          available: true,
          substituteIds: [],
          version: 1,
          updatedBy: id,
          updatedAt: Date.now(),
        });
      return id;
    });
    return { id, scope: { credential, unit: units[0] } };
  };
  const ana = await person("Ana", "atendente", ["separacao"]),
    bruno = await person("Bruno", "producao", ["tradicionais"]),
    joao = await person("João", "atendente", ["separacao"]),
    owner = await person("Ruth", "proprietaria", ["tradicionais", "separacao"]),
    other = await person("Filial", "atendente", ["separacao"], ["filial"]);
  const ids = await t.run(async (ctx) => {
    const drinks = await ctx.db.insert("categories", {
        name: "Bebidas",
        slug: "bebidas",
        icon: "cup",
        active: true,
        order: 1,
      }),
      food = await ctx.db.insert("categories", {
        name: "Lanches",
        slug: "lanches",
        icon: "food",
        active: true,
        order: 2,
      });
    const coca = await ctx.db.insert("products", {
        name: "Coca-Cola",
        categoryId: drinks,
        price: 7,
        origin: "revendido",
        productionSector: "atendimento",
        active: true,
        featured: false,
      }),
      fanta = await ctx.db.insert("products", {
        name: "Fanta",
        categoryId: drinks,
        price: 6,
        origin: "revendido",
        productionSector: "atendimento",
        active: true,
        featured: false,
      }),
      burger = await ctx.db.insert("products", {
        name: "Alvorada Burguer",
        categoryId: food,
        subcategory: "Tradicionais",
        price: 23,
        origin: "produzido",
        productionSector: "cozinha",
        active: true,
        featured: false,
      });
    const pedidoId = await ctx.db.insert("pedidos", {
      numero: "000001",
      unit: "matriz",
      canalOrigem: "garcom",
      modalidadeAtendimento: "mesa",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: ana.id,
      operadorAberturaNomeSnapshot: "Ana",
      clienteNomeSnapshot: "Aister",
      mesaNumeroSnapshot: 12,
      totalBruto: 30,
      totalLiquido: 30,
      dataAbertura: new Date().toISOString(),
    });
    const comanda = await ctx.db.insert("presencialComandas", {
      unit: "matriz",
      tableKey: "salao:12",
      pedidoId,
      state: "aberta",
      currentRound: 1,
      version: 1,
    });
    await ctx.db.patch(pedidoId, { presencialComandaId: comanda });
    const round = await ctx.db.insert("presencialRounds", {
      unit: "matriz",
      comandaId: comanda,
      number: 1,
      registeredAt: Date.now(),
      registeredBy: ana.id,
    });
    const add = async (
      produtoId: Id<"products">,
      name: string,
      price: number,
      sector: "cozinha" | "atendimento",
      station: "tradicionais" | "separacao",
      by: Id<"operators">,
    ) =>
      ctx.db.insert("itensPedido", {
        unit: "matriz",
        pedidoId,
        produtoId,
        nomeProdutoSnapshot: name,
        precoProdutoSnapshot: price,
        categoriaProdutoSnapshot: sector === "cozinha" ? "Lanches" : "Bebidas",
        quantidade: 1,
        subtotal: price,
        statusProducao: "pronto",
        statusEntidade: "ativo",
        dataAdicionado: new Date().toISOString(),
        presencialWorkSector: sector,
        presencialWorkStation: station,
        presencialWorkVersion: 2,
        presencialSentAt: Date.now(),
        presencialSentBy: ana.id,
        presencialCompletedAt: Date.now(),
        presencialCompletedBy: by,
        presencialRoundId: round,
      });
    const cocaItem = await add(
        coca,
        "Coca-Cola",
        7,
        "atendimento",
        "separacao",
        ana.id,
      ),
      burgerItem = await add(
        burger,
        "Alvorada Burguer",
        23,
        "cozinha",
        "tradicionais",
        bruno.id,
      );
    return { coca, fanta, burger, pedidoId, comanda, cocaItem, burgerItem };
  });
  const order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
  const replacement: BagInput = {
    itemKey: "fanta-troca",
    productKey: ids.fanta,
    quantity: 1,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "",
    expectedUnitCents: 600,
    pizza: null,
  };
  const scope = {
    ...ana.scope,
    unit: "matriz" as const,
    mode: "atendimento" as const,
    order,
  };
  const selection = {
    ...scope,
    itemKey: ids.cocaItem,
    replacement,
    quantity: 1,
  };
  async function exchange(
    extra: Partial<{
      deliver: boolean;
      recipientId: Id<"operators">;
      destination: "sender" | "table";
    }> = {},
  ) {
    const quote = await t.query(
      api.operations.changes.exchangePreview,
      selection,
    );
    const payload = {
      ...selection,
      expectedFingerprint: quote.fingerprint,
      reason: "Troca solicitada pelo cliente",
      deliver: true,
      operationId: nonce(++n),
      ...extra,
    };
    return {
      saved: await t.mutation(api.operations.changes.exchange, payload),
      payload,
      quote,
    };
  }
  async function task(as = ana) {
    return (
      await t.query(api.operations.fulfillment.correctionTaskList, {
        ...as.scope,
        order,
      })
    ).page[0];
  }
  async function action(
    as: typeof ana,
    kind: "authorize" | "correct" | "receive" | "deliver" | "reopen",
    extra = {},
  ) {
    const row = await task(as);
    return t.mutation(api.operations.fulfillment.correctionTaskChange, {
      ...as.scope,
      id: row._id,
      action: kind,
      expectedVersion: row.version,
      expectedFingerprint: row.fingerprint,
      ...(row.exchangePreview
        ? { expectedExchangeFingerprint: row.exchangePreview.fingerprint }
        : {}),
      operationId: nonce(++n),
      ...extra,
    });
  }
  async function report(as = ana, destination: "sender" | "table" = "sender") {
    const context = await t.query(
        api.operations.fulfillment.correctionTaskContext,
        { ...as.scope, order },
      ),
      item = context.items.find((i) => i.key === ids.burgerItem)!;
    return t.mutation(api.operations.fulfillment.correctionTaskReport, {
      ...as.scope,
      order,
      itemKey: item.key,
      recipientId: bruno.id,
      destination,
      reason: "Ponto do produto",
      expectedFingerprint: item.fingerprint,
      operationId: nonce(++n),
    });
  }
  return {
    t,
    ana,
    bruno,
    joao,
    owner,
    other,
    ids,
    order,
    scope,
    selection,
    replacement,
    exchange,
    task,
    action,
    report,
    next: () => nonce(++n),
  };
}
describe("DEC436 fluxo de correção, troca e entrega", () => {
  it("DEC444 conserva fatos antigos de autorização sem bloquear uma correção operacional", async () => {
    const f = await fixture(),
      created = await f.report();
    await f.t.run((ctx) =>
      ctx.db.patch(created.id, { requiresAuthorization: true }),
    );
    const row = await f.task(f.bruno);
    expect(row.requiresAuthorization).toBe(false);
    expect(row.canCorrect).toBe(true);
    expect(
      (await f.t.run((ctx) => ctx.db.get(created.id)))?.requiresAuthorization,
    ).toBe(true);
    await f.action(f.bruno, "correct");
    const handoff = await f.task();
    expect(handoff.status).toBe("A entregar");
    expect(handoff.canDeliver).toBe(true);
    await f.action(f.ana, "deliver");
    expect(
      (await f.t.run((ctx) => ctx.db.get(created.id)))?.authorized,
    ).toBeUndefined();
  });
  it("impede encaminhamento e serviço enquanto a correção ainda está aberta", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const owner = (await ctx.db.get(f.owner.id))!;
      await enqueueConference(ctx, "matriz", f.order, owner);
      const row = (await ctx.db.query("orderConferences").collect())[0];
      await ctx.db.patch(row._id, {
        state: "released",
        released: {
          actor: { operatorId: owner._id, name: owner.name, role: owner.role },
          at: Date.now(),
        },
      });
    });
    expect(
      await f.t.run((ctx) => conferenceReleased(ctx, "matriz", f.order)),
    ).toBe(true);
    await f.report(f.owner);
    expect(
      await f.t.run((ctx) => conferenceReleased(ctx, "matriz", f.order)),
    ).toBe(false);
    const detail = await f.t.query(api.operations.fulfillment.detail, {
      ...f.owner.scope,
      order: f.order,
    });
    expect(detail?.correctionsPending).toBe(true);
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.owner.scope,
        order: f.order,
        action: "service",
        expectedVersion: detail!.version,
        operationId: f.next(),
      }),
    ).rejects.toThrow("conference_not_released");
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.owner.scope,
        order: f.order,
        action: "confirm",
        expectedVersion: detail!.version,
        expectedFingerprint: detail!.reviewFingerprint,
        operationId: f.next(),
      }),
    ).rejects.toThrow("conference_correction_required");
    await f.action(f.bruno, "correct");
    await f.action(f.owner, "receive");
    expect(
      await f.t.run((ctx) => conferenceReleased(ctx, "matriz", f.order)),
    ).toBe(false);
    await f.action(f.owner, "deliver");
    expect(
      await f.t.run((ctx) => conferenceReleased(ctx, "matriz", f.order)),
    ).toBe(true);
  });
  it("devolve uma troca já executada para ajuste sem trocar ou cobrar o item novamente", async () => {
    const f = await fixture();
    await f.exchange({
      recipientId: f.joao.id,
      deliver: false,
      destination: "sender",
    });
    await f.action(f.joao, "correct");
    await f.action(f.ana, "reopen", { reason: "Entregar a bebida gelada" });
    await f.action(f.joao, "correct");
    await f.action(f.ana, "receive");
    await f.action(f.ana, "deliver");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderChanges").collect()),
    ).toHaveLength(1);
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId)))?.totalLiquido,
    ).toBe(29);
    expect(
      (
        await f.t.run((ctx) =>
          ctx.db.query("orderCorrectionTaskEvents").collect(),
        )
      ).filter((e) => e.action === "correct"),
    ).toHaveLength(2);
  });
  it("encerra no recebimento quando a correção não tem entrega à mesa", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.ids.pedidoId, {
        modalidadeAtendimento: "retirada",
        canalOrigem: "balcao",
        mesaNumeroSnapshot: undefined,
      }),
    );
    const result = await f.report(f.owner);
    await f.action(f.bruno, "correct");
    await f.action(f.owner, "receive");
    expect(
      (
        await f.t.query(api.operations.fulfillment.correctionTaskList, {
          ...f.owner.scope,
          order: f.order,
        })
      ).page,
    ).toHaveLength(0);
    const closed = (
      await f.t.query(api.operations.fulfillment.correctionTaskList, {
        ...f.owner.scope,
        order: f.order,
        includeClosed: true,
      })
    ).page[0];
    expect(closed._id).toBe(result.id);
    expect(closed.status).toBe("Concluída");
    expect(closed.canDeliver).toBe(false);
    expect(closed.delivered).toBeUndefined();
    expect(closed.received?.actor.name).toBe("Ruth");
  });
  it("preserva a correção anterior e conclui seu preparo e execução em uma ação idempotente", async () => {
    const f = await fixture();
    const drink = await f.t.run((ctx) => ctx.db.get(f.ids.cocaItem));
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.ids.burgerItem, {
        statusProducao: "em_producao",
        presencialCompletedAt: undefined,
        presencialCompletedBy: undefined,
      });
      const sender = (await ctx.db.get(f.ana.id))!;
      await enqueueConference(ctx, "matriz", f.order, sender);
      const conference = (await ctx.db.query("orderConferences").collect())[0];
      await ctx.db.patch(conference._id, {
        corrections: [
          {
            id: "legacy-436",
            itemKey: f.ids.burgerItem,
            itemName: "Alvorada Burguer",
            target: "cozinha",
            station: "tradicionais",
            reason: "Ponto do produto",
            reported: {
              actor: {
                operatorId: sender._id,
                name: sender.name,
                role: sender.role,
              },
              at: Date.now(),
            },
            recipient: {
              operatorId: f.bruno.id,
              name: "Bruno",
              role: "producao",
              originalId: f.bruno.id,
              originalName: "Bruno",
            },
            requiresReturn: false,
          },
        ],
      });
    });
    const row = (
      await f.t.query(api.operations.fulfillment.corrections, {
        ...f.bruno.scope,
        order: f.order,
      })
    )[0];
    const payload = {
      ...f.bruno.scope,
      order: f.order,
      correctionId: "legacy-436",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: f.next(),
    };
    const result = await f.t.mutation(
      api.operations.fulfillment.correctionTaskLegacyComplete,
      payload,
    );
    expect(
      await f.t.mutation(
        api.operations.fulfillment.correctionTaskLegacyComplete,
        payload,
      ),
    ).toEqual(result);
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.burgerItem)))?.statusProducao,
    ).toBe("pronto");
    expect(await f.t.run((ctx) => ctx.db.get(f.ids.cocaItem))).toEqual(drink);
    const current = (
      await f.t.query(api.operations.fulfillment.corrections, {
        ...f.bruno.scope,
        order: f.order,
      })
    )[0];
    expect(current.corrections[0].ready).toBe(true);
    expect(current.corrections[0].verified).toBeUndefined();
    expect(
      (
        await f.t.run((ctx) => ctx.db.query("orderConferenceEvents").collect())
      ).filter((e) => e.action === "corrected"),
    ).toHaveLength(1);
  });
  it("troca só a quantidade escolhida e conserva o restante da bebida", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.ids.cocaItem, { quantidade: 3, subtotal: 21 });
      await ctx.db.patch(f.ids.pedidoId, { totalBruto: 44, totalLiquido: 44 });
    });
    const result = await f.exchange();
    expect(result.quote.totalCents).toBe(4300);
    const items = await f.t.run((ctx) =>
      ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", f.ids.pedidoId))
        .collect(),
    );
    const active = items.filter((i) => i.statusEntidade === "ativo");
    expect(active.find((i) => i.produtoId === f.ids.coca)?.quantidade).toBe(2);
    expect(active.find((i) => i.produtoId === f.ids.fanta)?.quantidade).toBe(1);
    expect(active.find((i) => i.produtoId === f.ids.burger)?.quantidade).toBe(
      1,
    );
  });
  it("impede uma segunda troca no item com pendência ativa", async () => {
    const f = await fixture();
    await f.exchange({ recipientId: f.joao.id, deliver: false });
    await expect(f.exchange()).rejects.toThrow("change_conflict");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderCorrectionTasks").collect()),
    ).toHaveLength(1);
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId)))?.totalLiquido,
    ).toBe(30);
  });
  it("conclui o preparo afetado de rodada anterior sem mexer nos outros itens", async () => {
    const f = await fixture();
    const drink = await f.t.run((ctx) => ctx.db.get(f.ids.cocaItem));
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.ids.burgerItem, {
        statusProducao: "em_producao",
        presencialCompletedAt: undefined,
        presencialCompletedBy: undefined,
      });
      await ctx.db.insert("presencialRounds", {
        unit: "matriz",
        comandaId: f.ids.comanda,
        number: 2,
        registeredAt: Date.now(),
        registeredBy: f.ana.id,
      });
      await ctx.db.patch(f.ids.comanda, { currentRound: 2 });
    });
    await f.report();
    expect((await f.task(f.bruno)).canCorrect).toBe(true);
    await f.action(f.bruno, "correct");
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.burgerItem)))?.statusProducao,
    ).toBe("pronto");
    expect(await f.t.run((ctx) => ctx.db.get(f.ids.cocaItem))).toEqual(drink);
  });
  it("foto exige motivo e só fica acessível aos participantes após o salvamento", async () => {
    const f = await fixture();
    const attachmentId = await f.t.run(async (ctx) => {
      const blob = new Blob(
        [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])],
        { type: "image/png" },
      );
      const storageId = await ctx.storage.store(blob);
      return ctx.db.insert("operationalReasonAttachments", {
        unit: "matriz",
        order: f.order,
        orderKey: `presencial:${f.ids.pedidoId}`,
        uploaderId: f.ana.id,
        purpose: "correction_task",
        mode: "atendimento",
        kind: "image",
        fileName: "aister-000001-correcao.png",
        contentType: "image/png",
        expectedSize: blob.size,
        size: blob.size,
        storageId,
        contentHash: "b".repeat(64),
        uploadOperationId: f.next(),
        state: "ready",
        createdAt: Date.now(),
        expiresAt: Date.now() + 60000,
      });
    });
    const quote = await f.t.query(
      api.operations.changes.exchangePreview,
      f.selection,
    );
    const payload = {
      ...f.selection,
      expectedFingerprint: quote.fingerprint,
      reason: "",
      attachmentIds: [attachmentId],
      deliver: true,
      operationId: f.next(),
    };
    await expect(
      f.t.mutation(api.operations.changes.exchange, payload),
    ).rejects.toThrow("change_note_required");
    expect((await f.t.run((ctx) => ctx.db.get(attachmentId)))?.state).toBe(
      "ready",
    );
    await f.t.mutation(api.operations.changes.exchange, {
      ...payload,
      reason: "Bebida incorreta",
    });
    const read = {
      scope: {
        ...f.ana.scope,
        order: f.order,
        purpose: "correction_task" as const,
        mode: "atendimento" as const,
      },
      attachmentId,
    };
    expect(
      await f.t.query(internal.operations.reasonMedia.readAttachment, read),
    ).toBeTruthy();
    await expect(
      f.t.query(internal.operations.reasonMedia.readAttachment, {
        ...read,
        scope: { ...read.scope, credential: f.joao.scope.credential },
      }),
    ).rejects.toThrow();
  });
  it("troca própria usa preço oficial, registra entrega e preserva os demais itens e rodadas", async () => {
    const f = await fixture(),
      unchanged = await f.t.run((ctx) => ctx.db.get(f.ids.burgerItem)),
      round = await f.t.run((ctx) => ctx.db.get(f.ids.comanda));
    const result = await f.exchange();
    expect(result.quote.totalCents).toBe(2900);
    expect(result.saved.state).toBe("delivered");
    expect(await f.t.run((ctx) => ctx.db.get(f.ids.burgerItem))).toEqual(
      unchanged,
    );
    expect(await f.t.run((ctx) => ctx.db.get(f.ids.comanda))).toEqual(round);
    const task = await f.t.run((ctx) => ctx.db.get(result.saved.id));
    expect(task?.delivered?.actor.operatorId).toBe(f.ana.id);
    expect(task?.reported.actor.operatorId).toBe(f.ana.id);
    expect(task?.previousTotalCents).toBe(3000);
    expect(task?.totalCents).toBe(2900);
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId)))?.totalLiquido,
    ).toBe(29);
    expect(
      (
        await f.t.run((ctx) =>
          ctx.db.get(task!.replacementItemKey as Id<"itensPedido">),
        )
      )?.statusProducao,
    ).toBe("pronto");
    expect(
      await f.t.mutation(api.operations.changes.exchange, result.payload),
    ).toEqual(result.saved);
    expect(
      (await f.t.run((ctx) => ctx.db.query("orderChanges").collect())).length,
    ).toBe(1);
    const operations = await f.t.run((ctx) =>
      ctx.db.query("orderCorrectionTaskOperations").collect(),
    );
    expect(JSON.stringify(operations)).not.toContain(f.ana.scope.credential);
  });
  it("salvar para entregar depois não inventa entrega nem recebimento futuro", async () => {
    const f = await fixture(),
      result = await f.exchange({ deliver: false });
    expect(result.saved.state).toBe("received");
    const row = await f.task();
    expect(row.delivered).toBeUndefined();
    expect(row.canDeliver).toBe(true);
    await f.action(f.ana, "deliver");
    expect(
      (await f.t.run((ctx) => ctx.db.get(result.saved.id)))?.delivered?.actor
        .name,
    ).toBe("Ana");
  });
  it("não aceita preço manual e recalcula a diferença positiva", async () => {
    const f = await fixture();
    await f.t.run((ctx) => ctx.db.patch(f.ids.fanta, { price: 9 }));
    const forged = {
      ...f.selection,
      replacement: { ...f.replacement, expectedUnitCents: 1 },
    };
    const quote = await f.t.query(
      api.operations.changes.exchangePreview,
      forged,
    );
    expect(quote.unitCents).toBe(900);
    expect(quote.totalCents).toBe(3200);
    await f.t.mutation(api.operations.changes.exchange, {
      ...forged,
      expectedFingerprint: quote.fingerprint,
      reason: "Troca de bebida",
      deliver: true,
      operationId: f.next(),
    });
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId)))?.totalLiquido,
    ).toBe(32);
  });
  it("recusa snapshot antigo e mantém pedido e histórico intactos", async () => {
    const f = await fixture(),
      quote = await f.t.query(
        api.operations.changes.exchangePreview,
        f.selection,
      );
    await f.t.run((ctx) =>
      ctx.db.patch(f.ids.pedidoId, { observacoes: "Alterado em outra tela" }),
    );
    await expect(
      f.t.mutation(api.operations.changes.exchange, {
        ...f.selection,
        expectedFingerprint: quote.fingerprint,
        reason: "Troca de bebida",
        deliver: true,
        operationId: f.next(),
      }),
    ).rejects.toThrow("change_conflict");
    expect(
      (await f.t.run((ctx) => ctx.db.query("orderChanges").collect())).length,
    ).toBe(0);
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId)))?.totalLiquido,
    ).toBe(30);
  });
  it("preserva a autorização quando já existe pagamento e impede troca de outro setor", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.insert("orderFinancialRecords", {
        unit: "matriz",
        order: f.order,
        orderKey: `pdv:${f.ids.pedidoId}`,
        version: 1,
        state: "pending",
        updatedAt: Date.now(),
        receipt: {
          method: "cash",
          amountCents: 3000,
          tenderCents: 3000,
          changeCents: 0,
          terminal: null,
          reference: null,
          fact: {
            actor: { operatorId: f.ana.id, name: "Ana", role: "atendente" },
            at: Date.now(),
          },
        },
      }),
    );
    await expect(
      f.t.query(api.operations.changes.exchangePreview, f.selection),
    ).rejects.toThrow("change_authorization_required");
    const fresh = await fixture();
    await expect(
      fresh.t.query(api.operations.changes.exchangePreview, {
        ...fresh.selection,
        itemKey: fresh.ids.burgerItem,
      }),
    ).rejects.toThrow("change_invalid");
  });
  it("delega a troca e atualiza o pedido somente quando a pessoa escolhida executa", async () => {
    const f = await fixture(),
      r = await f.exchange({
        deliver: false,
        recipientId: f.joao.id,
        destination: "sender",
      });
    expect(r.saved.state).toBe("pending");
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId)))?.totalLiquido,
    ).toBe(30);
    const worker = await f.task(f.joao);
    expect(worker.canCorrect).toBe(true);
    expect(worker.exchangePreview?.totalCents).toBe(2900);
    await f.action(f.joao, "correct");
    expect(
      (await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId)))?.totalLiquido,
    ).toBe(29);
    await f.action(f.ana, "receive");
    await f.action(f.ana, "deliver");
    expect((await f.t.run((ctx) => ctx.db.get(r.saved.id)))?.state).toBe(
      "delivered",
    );
  });
  it("DEC444 retorna diretamente ao preparo e entrega sem autorização intermediária", async () => {
    const f = await fixture(),
      created = await f.report();
    let row = await f.task(f.bruno);
    expect(row.station).toBe("tradicionais");
    expect(row.canCorrect).toBe(true);
    expect(row.requiresAuthorization).toBe(false);
    await expect(f.action(f.bruno, "authorize")).rejects.toThrow(
      "client_forbidden",
    );
    row = await f.task(f.bruno);
    expect(row.canCorrect).toBe(true);
    await f.action(f.bruno, "correct");
    expect((await f.task()).canReceive).toBe(true);
    await f.action(f.ana, "reopen", {
      reason: "Ainda precisa ajustar o ponto",
    });
    expect((await f.task(f.bruno)).reason).toBe(
      "Ainda precisa ajustar o ponto",
    );
    await f.action(f.bruno, "correct");
    await f.action(f.ana, "receive");
    await f.action(f.ana, "deliver");
    expect((await f.t.run((ctx) => ctx.db.get(created.id)))?.state).toBe(
      "delivered",
    );
    const events = await f.t.run((ctx) =>
      ctx.db.query("orderCorrectionTaskEvents").collect(),
    );
    expect(events.some((e) => e.action === "reopen")).toBe(true);
    expect(events.filter((e) => e.action === "correct")).toHaveLength(2);
  });
  it("restringe executor, entrega e leitura por unidade, mantendo a consulta sem gravações", async () => {
    const f = await fixture();
    await f.report(f.owner);
    const row = await f.task(f.bruno);
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionTaskChange, {
        ...f.joao.scope,
        id: row._id,
        action: "correct",
        expectedVersion: row.version,
        expectedFingerprint: row.fingerprint,
        operationId: f.next(),
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.operations.fulfillment.correctionTaskList, {
        ...f.other.scope,
        unit: "matriz",
      }),
    ).rejects.toThrow("client_forbidden");
    const before = await f.t.run((ctx) =>
      ctx.db.query("orderCorrectionTaskEvents").collect(),
    );
    await f.t.query(api.operations.fulfillment.correctionTaskHistory, {
      ...f.bruno.scope,
      paginationOpts: { numItems: 30, cursor: null },
    });
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("orderCorrectionTaskEvents").collect(),
      ),
    ).toEqual(before);
    expect(
      (
        await f.t.query(
          api.operations.fulfillment.correctionTaskList,
          f.joao.scope,
        )
      ).page,
    ).toEqual([]);
  });
  it("pesquisa por colaborador, pedido, item, data, canal e situação sem apagar registros", async () => {
    const f = await fixture();
    await f.exchange();
    const args = {
      ...f.ana.scope,
      collaborator: "ana",
      number: "000001",
      item: "Fanta",
      from: Date.now() - 60000,
      to: Date.now() + 60000,
      table: "12",
      channel: "Mesas",
      state: "delivered",
      kind: "exchange",
      paginationOpts: { numItems: 30, cursor: null },
    };
    const found = await f.t.query(
      api.operations.fulfillment.correctionTaskHistory,
      args,
    );
    expect(found.page).toHaveLength(1);
    expect(found.page[0].fact.actor.name).toBe("Ana");
    expect(
      (
        await f.t.query(api.operations.fulfillment.correctionTaskHistory, {
          ...args,
          collaborator: "Bruno",
        })
      ).page,
    ).toEqual([]);
  });
});
