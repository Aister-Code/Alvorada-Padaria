import { describe, it, expect } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { enqueueConference } from "./fulfillment";
const modules = {
  "./production/stations.ts": () => import("../production/stations"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/reasonMedia.ts": () => import("./reasonMedia"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  let serial = 414000;
  async function actor(
    role: string,
    unit = "matriz",
    station?: "separacao" | "pizzas",
  ) {
    const credential = nonce(++serial);
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: `QA${serial}`,
        name: `QA ${role}`,
        role,
        units: [unit],
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(credential),
        baseRole: role,
        units: [unit],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      });
      if (station)
        await ctx.db.insert("productionAssignments", {
          unit,
          operatorRef: id,
          stations: [station],
          version: 1,
          updatedBy: id,
          updatedAt: Date.now(),
        });
      return id;
    });
    return {
      id,
      scope: {
        credential,
        unit,
        mode:
          role === "delivery"
            ? ("delivery" as const)
            : ("atendimento" as const),
      },
    };
  }
  const manager = await actor("gerente"),
    courier = await actor("delivery"),
    other = await actor("delivery"),
    worker = await actor("atendente", "matriz", "separacao"),
    stranger = await actor("atendente", "matriz", "pizzas");
  const order = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Pães",
      slug: "paes",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      name: "Pão",
      description: "Pão",
      documentKey: "pao",
      categoryId,
      basePrice: 5,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "414",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: manager.id,
      operadorAberturaNomeSnapshot: "Gerente",
      clienteNomeSnapshot: "Cliente",
      totalBruto: 5,
      totalLiquido: 5,
      dataAbertura: new Date().toISOString(),
      conferenceRequired: true,
    });
    await ctx.db.insert("itensPedido", {
      unit: "matriz",
      pedidoId,
      produtoId: productId,
      nomeProdutoSnapshot: "Pão",
      categoriaProdutoSnapshot: "Pães",
      precoProdutoSnapshot: 5,
      quantidade: 1,
      subtotal: 5,
      statusProducao: "pronto",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
      presencialSentAt: Date.now(),
      presencialWorkSector: "atendimento",
      presencialWorkStation: "separacao",
      presencialWorkVersion: 1,
    });
    const order = { kind: "presencial" as const, pedidoId };
    await enqueueConference(
      ctx,
      "matriz",
      order,
      (await ctx.db.get(manager.id))!,
    );
    return order;
  });
  const basic = { credential: manager.scope.credential, unit: "matriz", order };
  const conference = async () =>
    (await t.query(api.operations.fulfillment.detail, basic))!;
  async function confer() {
    const c = await conference();
    await t.mutation(api.operations.fulfillment.change, {
      ...basic,
      action: "confirm",
      expectedVersion: c.version,
      expectedFingerprint: c.reviewFingerprint,
      operationId: nonce(++serial),
    });
  }
  await confer();
  await t.mutation(api.operations.dispatch.change, {
    ...manager.scope,
    order,
    action: "assign",
    courierId: courier.id,
    expectedVersion: 0,
    operationId: nonce(++serial),
  });
  async function release() {
    const c = await conference();
    const d = await t.query(api.operations.dispatch.detail, {
      ...courier.scope,
      order,
    });
    await t.mutation(api.operations.fulfillment.change, {
      ...basic,
      action: "release",
      expectedVersion: c.version,
      expectedFingerprint: c.reviewFingerprint,
      expectedCourierVersion: d.dispatch!.version,
      operationId: nonce(++serial),
    });
  }
  await release();
  const delivery = async () =>
    t.query(api.operations.dispatch.detail, { ...courier.scope, order });
  const receipt = async () => {
    const d = await delivery();
    return {
      ...courier.scope,
      order,
      expectedVersion: d.dispatch!.version,
      expectedFingerprint: d.handoff.fingerprint,
    };
  };
  async function refusal(
    extra: Partial<
      import("convex/server").FunctionArgs<
        typeof api.operations.dispatch.refuseReceipt
      >
    > = {},
  ) {
    const d = await delivery();
    return {
      ...(await receipt()),
      operationId: nonce(++serial),
      conferenceVersion: d.refusalReview!.version,
      reviewFingerprint: d.refusalReview!.fingerprint,
      itemKey: d.refusalReview!.items[0].key,
      target: "separacao" as const,
      requiresReturn: false,
      note: "Embalagem incorreta",
      ...extra,
    };
  }
  return {
    t,
    manager,
    courier,
    other,
    worker,
    stranger,
    actor,
    order,
    basic,
    conference,
    confer,
    release,
    delivery,
    receipt,
    refusal,
    next: () => nonce(++serial),
  };
}
describe("DEC421: destinatário da recusa revalidado no servidor", () => {
  it("novo formulário sem disponibilidade definida não grava recusa nem correção", async () => {
    const f = await fixture();
    await f.t.mutation(api.operations.dispatch.checkReceipt, await f.receipt());
    await expect(
      f.t.mutation(
        api.operations.dispatch.refuseReceipt,
        await f.refusal({ routingVersion: 1 }),
      ),
    ).rejects.toThrow("correction_recipient_unavailable");
    expect((await f.conference()).corrections).toHaveLength(0);
    expect((await f.delivery()).handoff.refused).toBeNull();
  });
  it("substituto explícito fica auditado; os demais operadores do posto não podem marcar Corrigido", async () => {
    const f = await fixture();
    await f.t.mutation(api.production.stations.saveCorrectionCoverage, {
      credential: f.manager.scope.credential,
      unit: "matriz",
      operatorRef: f.manager.id,
      station: "separacao",
      available: false,
      substituteIds: [f.worker.id],
      expectedVersion: 0,
      operationId: f.next(),
    });
    expect(
      (await f.delivery()).refusalReview!.items[0].recipientOptions,
    ).toMatchObject([{ id: f.worker.id, originalId: f.manager.id }]);
    await f.t.mutation(api.operations.dispatch.checkReceipt, await f.receipt());
    await f.t.mutation(
      api.operations.dispatch.refuseReceipt,
      await f.refusal({ routingVersion: 1, recipientId: f.worker.id }),
    );
    const correction = (await f.conference()).corrections[0];
    expect(correction.recipient).toMatchObject({
      operatorId: f.worker.id,
      originalId: f.manager.id,
    });
    const outsider = await f.actor("atendente", "matriz", "separacao");
    const current = await f.conference();
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        credential: outsider.scope.credential,
        unit: "matriz",
        order: f.order,
        action: "correct",
        expectedVersion: current.version,
        expectedFingerprint: current.reviewFingerprint,
        correctionId: correction.id,
        operationId: f.next(),
      }),
    ).rejects.toThrow("client_forbidden");
    expect((await f.delivery()).handoff.confirmed).toBeNull();
    const history = await f.t.run((ctx) =>
      ctx.db.query("orderConferenceEvents").collect(),
    );
    expect(
      history.some(
        (event) =>
          event.action === "correction_reported" &&
          event.note.includes("no lugar de"),
      ),
    ).toBe(true);
  });
  it("vários substitutos exigem escolha mesmo sem o sinalizador do cliente; indisponibilidade entre leitura e envio é recusada", async () => {
    const f = await fixture(),
      second = await f.actor("atendente", "matriz", "separacao");
    const coverage = {
      credential: f.manager.scope.credential,
      unit: "matriz",
      operatorRef: f.manager.id,
      station: "separacao" as const,
      available: false,
      substituteIds: [f.worker.id, second.id],
      expectedVersion: 0,
      operationId: f.next(),
    };
    await f.t.mutation(
      api.production.stations.saveCorrectionCoverage,
      coverage,
    );
    await f.t.mutation(api.operations.dispatch.checkReceipt, await f.receipt());
    await expect(
      f.t.mutation(api.operations.dispatch.refuseReceipt, await f.refusal()),
    ).rejects.toThrow("correction_recipient_required");
    await f.t.run((ctx) => ctx.db.patch(second.id, { active: false }));
    await expect(
      f.t.mutation(
        api.operations.dispatch.refuseReceipt,
        await f.refusal({ routingVersion: 1, recipientId: second.id }),
      ),
    ).rejects.toThrow("correction_recipient_required");
    expect((await f.conference()).corrections).toHaveLength(0);
    await f.t.mutation(
      api.operations.dispatch.refuseReceipt,
      await f.refusal({ routingVersion: 1, recipientId: f.worker.id }),
    );
    expect((await f.conference()).corrections[0].recipient?.operatorId).toBe(
      f.worker.id,
    );
  });
});
describe("DEC414: conferência e recebimento auditados", () => {
  it("DEC643 registra conferência e recebimento juntos, respeita a revisão e aceita repetição", async () => {
    const f = await fixture();
    const args = await f.receipt();
    const mutation = api.operations.dispatch.checkAndConfirmReceipt;
    await expect(f.t.mutation(mutation, { ...args, expectedVersion: args.expectedVersion + 1 }))
      .rejects.toThrow("dispatch_conflict");
    expect(await f.t.run((ctx) => ctx.db.query("orderDispatchConfirmations").collect())).toHaveLength(0);
    const confirmation = await f.t.mutation(mutation, args);
    expect(await f.t.mutation(mutation, args)).toEqual(confirmation);
    expect((await f.delivery()).handoff).toMatchObject({
      checked: { actor: { operatorId: f.courier.id } },
      confirmed: confirmation,
    });
    const facts = await f.t.run((ctx) => ctx.db.query("orderDispatchConfirmations").collect());
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({ outcome: "received", fact: confirmation });
  });
  it("preserva recebimentos históricos sem migrar ou reescrever o fato", async () => {
    const f = await fixture(),
      args = await f.receipt();
    const old = {
      actor: {
        operatorId: f.courier.id,
        name: "QA delivery",
        role: "delivery",
      },
      at: 1,
    };
    const id = await f.t.run(async (ctx) => {
      const dispatch = await ctx.db.query("orderDispatches").unique();
      return ctx.db.insert("orderDispatchConfirmations", {
        unit: "matriz",
        order: f.order,
        dispatchId: dispatch!._id,
        fingerprint: args.expectedFingerprint,
        fact: old,
      });
    });
    const before = await f.t.run((ctx) => ctx.db.get(id));
    expect((await f.delivery()).handoff).toMatchObject({
      checked: old,
      confirmed: old,
    });
    expect(
      await f.t.mutation(api.operations.dispatch.confirmReceipt, args),
    ).toEqual(old);
    expect(await f.t.run((ctx) => ctx.db.get(id))).toEqual(before);
  });
  it("exige conferido sem liberar saída, recebe uma vez e conserva os dois fatos", async () => {
    const f = await fixture(),
      args = await f.receipt();
    await expect(
      f.t.mutation(api.operations.dispatch.confirmReceipt, args),
    ).rejects.toThrow("dispatch_check_required");
    const checked = await f.t.mutation(
      api.operations.dispatch.checkReceipt,
      args,
    );
    expect(
      await f.t.mutation(api.operations.dispatch.checkReceipt, args),
    ).toEqual(checked);
    expect((await f.delivery()).handoff).toMatchObject({
      checked,
      confirmed: null,
    });
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...f.courier.scope,
        order: f.order,
        action: "depart",
        expectedVersion: 1,
        operationId: f.next(),
      }),
    ).rejects.toThrow("dispatch_receipt_required");
    const received = await f.t.mutation(
      api.operations.dispatch.confirmReceipt,
      args,
    );
    await expect(
      f.t.mutation(api.operations.dispatch.refuseReceipt, await f.refusal()),
    ).rejects.toThrow("dispatch_invalid_state");
    expect(
      await f.t.mutation(api.operations.dispatch.confirmReceipt, args),
    ).toEqual(received);
    const d = await f.delivery();
    expect(d.handoff).toMatchObject({ checked, confirmed: received });
    expect(d.historyPrelude.dispatch.map((s) => s.label)).toEqual(
      expect.arrayContaining([
        "Conferido pelo entregador",
        "Recebido pelo entregador",
      ]),
    );
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("orderDispatchConfirmations").collect(),
      ),
    ).toHaveLength(1);
  });
  it("recusa idempotente cria pendência, Corrigido e nova conferência exigem nova decisão", async () => {
    const f = await fixture();
    await f.t.mutation(api.operations.dispatch.checkReceipt, await f.receipt());
    const input = await f.refusal();
    await expect(
      f.t.mutation(api.operations.dispatch.refuseReceipt, {
        ...input,
        unit: "filial",
      }),
    ).rejects.toThrow("client_forbidden");
    const result = await f.t.mutation(
      api.operations.dispatch.refuseReceipt,
      input,
    );
    expect(
      await f.t.mutation(api.operations.dispatch.refuseReceipt, input),
    ).toEqual(result);
    await expect(
      f.t.mutation(api.operations.dispatch.refuseReceipt, {
        ...input,
        note: "Outro motivo",
      }),
    ).rejects.toThrow("dispatch_conflict");
    let c = await f.conference();
    expect(c.corrections).toHaveLength(1);
    expect(c.correctionsPending).toBe(true);
    expect(c.released).toBeNull();
    expect((await f.delivery()).handoff.refused).toBeTruthy();
    await expect(f.confer()).rejects.toThrow("conference_correction_required");
    await f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...f.basic,
      action: "correct",
      correctionId: input.operationId,
      expectedVersion: c.version,
      expectedFingerprint: c.reviewFingerprint,
      operationId: f.next(),
    });
    c = await f.conference();
    expect(c.confirmed).toBeNull();
    expect(c.correctionsPending).toBe(false);
    await f.confer();
    await f.release();
    const d = await f.delivery();
    expect(d.handoff.checked).toBeNull();
    expect(d.handoff.confirmed).toBeNull();
    expect(d.handoff.refused).toBeNull();
    await expect(
      f.t.mutation(api.operations.dispatch.confirmReceipt, await f.receipt()),
    ).rejects.toThrow("dispatch_check_required");
  });
  it("retorno físico aguarda gerência e gerente pode autorizar ao salvar", async () => {
    for (const managerial of [false, true]) {
      const f = await fixture();
      await f.t.mutation(
        api.operations.dispatch.checkReceipt,
        await f.receipt(),
      );
      const input = await f.refusal({
        requiresReturn: true,
        ...(managerial ? { credential: f.manager.scope.credential } : {}),
      });
      await f.t.mutation(api.operations.dispatch.refuseReceipt, input);
      let c = await f.conference();
      const issue = c.corrections[0];
      expect(!!issue.authorized).toBe(managerial);
      if (!managerial) {
        await expect(
          f.t.mutation(api.operations.fulfillment.correctionChange, {
            ...f.basic,
            credential: f.worker.scope.credential,
            action: "correct",
            correctionId: issue.id,
            expectedVersion: c.version,
            expectedFingerprint: c.reviewFingerprint,
            operationId: f.next(),
          }),
        ).rejects.toThrow("correction_not_ready");
        await f.t.mutation(api.operations.fulfillment.correctionChange, {
          ...f.basic,
          action: "authorize",
          correctionId: issue.id,
          expectedVersion: c.version,
          expectedFingerprint: c.reviewFingerprint,
          returnFingerprint: issue.returnFingerprint,
          operationId: f.next(),
        });
        c = await f.conference();
        expect(c.corrections[0].authorized).toBeTruthy();
      }
      expect(
        await f.t.run((ctx) =>
          ctx.db.query("orderSectorReturnEvents").collect(),
        ),
      ).toHaveLength(1);
    }
  });
  it("posse revisão e setor são validados sem pendências parciais", async () => {
    const f = await fixture();
    await f.t.mutation(api.operations.dispatch.checkReceipt, await f.receipt());
    const input = await f.refusal();
    await expect(
      f.t.mutation(api.operations.dispatch.refuseReceipt, {
        ...input,
        credential: f.other.scope.credential,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.dispatch.refuseReceipt, {
        ...input,
        reviewFingerprint: "0".repeat(64),
      }),
    ).rejects.toThrow("conference_conflict");
    await expect(
      f.t.mutation(api.operations.dispatch.refuseReceipt, {
        ...input,
        target: "cozinha",
      }),
    ).rejects.toThrow("conference_invalid");
    expect((await f.conference()).corrections).toHaveLength(0);
    expect((await f.delivery()).handoff.checked).toBeTruthy();
  });
  it.each(["image", "audio"] as const)(
    "valida motivo e dá acesso privado à mídia %s somente ao setor autorizado",
    async (kind) => {
      const f = await fixture();
      await f.t.mutation(
        api.operations.dispatch.checkReceipt,
        await f.receipt(),
      );
      const id = await f.t.run(async (ctx) => {
        const blob = new Blob(["fixture"], {
          type: kind === "audio" ? "audio/webm" : "image/jpeg",
        });
        const storageId = await ctx.storage.store(blob);
        return ctx.db.insert("operationalReasonAttachments", {
          unit: "matriz",
          order: f.order,
          orderKey: `presencial:${f.order.pedidoId}`,
          uploaderId: f.courier.id,
          purpose: "dispatch_issue",
          mode: "delivery",
          kind,
          fileName: "cliente-pedido-414.webm",
          contentType: blob.type,
          expectedSize: blob.size,
          size: blob.size,
          storageId,
          contentHash: "a".repeat(64),
          uploadOperationId: f.next(),
          state: "ready",
          durationMs: kind === "audio" ? 1000 : undefined,
          createdAt: Date.now(),
          expiresAt: Date.now() + 60000,
        });
      });
      const input = await f.refusal({ note: "", attachmentIds: [id] });
      if (kind === "image") {
        await expect(
          f.t.mutation(api.operations.dispatch.refuseReceipt, input),
        ).rejects.toThrow("conference_invalid");
        expect((await f.conference()).corrections).toHaveLength(0);
        return;
      }
      await f.t.mutation(api.operations.dispatch.refuseReceipt, input);
      const request = {
        scope: {
          ...f.worker.scope,
          order: f.order,
          mode: "separacao" as const,
          purpose: "report" as const,
        },
        attachmentId: id,
      };
      expect(
        await f.t.query(
          internal.operations.reasonMedia.readAttachment,
          request,
        ),
      ).toHaveProperty("storageId");
      await expect(
        f.t.query(internal.operations.reasonMedia.readAttachment, {
          ...request,
          scope: { ...request.scope, credential: f.stranger.scope.credential },
        }),
      ).rejects.toThrow("reason_media_unavailable");
    },
  );
});
