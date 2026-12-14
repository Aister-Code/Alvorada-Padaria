import { confirmFixtureOrder } from "./testConferenceFlow";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import type { BagInput } from "../catalog/bagContracts";
import { sessionDigest } from "../auth/sessionUtils";
import { readServiceJourney } from "./serviceJourney";
import { enqueueConference } from "./fulfillment";
import { correctionOrder } from "./correctionTasks";

const modules = {
  "./operations/fulfillment.ts": () => import("./fulfillment"),
  "./operations/dispatch.ts": () => import("./dispatch"),
  "./operations/baskets.ts": () => import("./baskets"),
  "./operations/finance.ts": () => import("./finance"),
  "./production/stations.ts": () => import("../production/stations"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation"),
  "./administration/central.ts": () => import("../administration/central"),
  "./catalog/preparation.ts": () => import("../catalog/preparation"),
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./catalog/bag.ts": () => import("../catalog/bag"),
  "./catalog/delivery.ts": () => import("../catalog/delivery"),
  "./catalog/requests.ts": () => import("../catalog/requests"),
  "./catalog/tracking.ts": () => import("../catalog/tracking"),
  "./catalog/attendanceOrders.ts": () => import("../catalog/attendanceOrders"),
  "./catalog/alvoradaMigration.ts": () =>
    import("../catalog/alvoradaMigration"),
};
const customer = "a".repeat(64),
  credential = "b".repeat(64);
const access = {
  credential,
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
const data = {
  contact: { name: "Cliente fictício", phone: "69999990000" },
  addresses: [
    {
      id: "home",
      logradouro: "Rua Um",
      numero: "10",
      bairro: "Centro",
      complemento: "",
      referencia: "",
    },
  ],
  selectedAddressId: "home",
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");

it("DEC539 e DEC629 expõem a receita salva na conferência e na correção", async () => {
  const f = await ready();
  const row = (await f.detail())!;
  const expected = {
    size: null,
    sizeLabel: "Tamanho",
    border: null,
    compositions: [{ label: null, description: "Pão, presunto e queijo." }],
    sections: [],
    note: "Bem tostado",
  };
  expect(row.confirmed).toBeTruthy();
  expect(row.items[0].recipe).toEqual(expected);
  const correction = await f.t.run((ctx) =>
    correctionOrder(ctx, "matriz", f.order),
  );
  expect(correction.items[0].recipe).toEqual(expected);
});

describe("DEC389: entregador entre conferência e encaminhamento", () => {
  let serial = 389000;
  type Fixture = Awaited<ReturnType<typeof ready>>;
  async function person(f: Fixture, role = "delivery", units = ["matriz"]) {
    const token = nonce(serial++);
    const id = await f.t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: `D${serial}`,
        name: `Operador fictício ${serial}`,
        role,
        units,
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(token),
        baseRole: role,
        units,
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60000,
      });
      return id;
    });
    return { id, token };
  }
  function assign(
    f: Fixture,
    courierId: Awaited<ReturnType<typeof person>>["id"],
    version = 0,
    credential = access.credential,
  ) {
    return f.t.mutation(api.operations.dispatch.change, {
      ...access,
      credential,
      order: f.order,
      action: "assign",
      courierId,
      expectedVersion: version,
      operationId: nonce(serial++),
    });
  }
  it("DEC533 preserva atribuição e conferência durante a solução e bloqueia liberação com problema ativo", async () => {
    const f = await ready(),
      courier = await person(f);
    await assign(f, courier.id);
    const before = (await f.detail())!;
    await f.t.mutation(api.operations.dispatch.change, {
      ...access,
      order: f.order,
      action: "report_issue",
      note: "Maquineta sem conexão",
      expectedVersion: 1,
      operationId: nonce(serial++),
    });
    const pending = (await f.detail())!;
    expect(pending.courier).toMatchObject({
      name: before.courier!.name,
      assigned: true,
      valid: false,
      version: 2,
    });
    expect(pending.deliveryIssue).toBe("Maquineta sem conexão");
    expect(pending.confirmed).toEqual(before.confirmed);
    for (const expectedCourierVersion of [2, undefined])
      await expect(
        f.t.mutation(api.operations.fulfillment.change, {
          ...f.release,
          expectedCourierVersion,
        }),
      ).rejects.toThrow("dispatch_issue_pending");
    expect((await f.detail())!.released).toBeNull();
    await f.t.mutation(api.operations.dispatch.change, {
      ...access,
      order: f.order,
      action: "resolve_issue",
      note: "Equipamento substituído",
      expectedVersion: 2,
      operationId: nonce(serial++),
    });
    const resolved = (await f.detail())!;
    expect(resolved.deliveryIssue).toBeNull();
    expect(resolved.courier).toMatchObject({
      name: before.courier!.name,
      assigned: true,
      valid: true,
      version: 3,
    });
    expect(resolved.confirmed).toEqual(before.confirmed);
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.release,
      expectedCourierVersion: 3,
    });
    expect((await f.detail())!.released).toBeTruthy();
    const events = await f.t.run((ctx) =>
      ctx.db.query("orderDispatchEvents").collect(),
    );
    expect(events.filter((e) => e.action === "assign")).toHaveLength(1);
    expect(events.some((e) => e.action === "resolve_issue")).toBe(true);
  });
  it.each([false, true])(
    "presencial, encomenda=%s: mantém Prontos até encaminhar com o entregador escolhido",
    async (encomenda) => {
      const f = await ready(),
        courier = await person(f);
      const order = await f.t.run(async (ctx) => {
        const pedidoId = await ctx.db.insert("pedidos", {
          unit: "matriz",
          numero: "389",
          canalOrigem: "balcao",
          modalidadeAtendimento: "delivery",
          status: "pronto",
          statusEntidade: "ativo",
          operadorAberturaId: f.operatorId,
          operadorAberturaNomeSnapshot: "Gerente fictício",
          totalBruto: 9,
          totalLiquido: 9,
          dataAbertura: new Date().toISOString(),
          conferenceRequired: true,
          ...(encomenda
            ? {
                encomenda: {
                  dueAt: Date.now(),
                  version: 1,
                  confirmedAt: Date.now(),
                  startedAt: Date.now(),
                  details: {
                    flavors: "",
                    measure: "",
                    decoration: "",
                    note: "",
                  },
                },
              }
            : {}),
        });
        await ctx.db.insert("itensPedido", {
          unit: "matriz",
          pedidoId,
          produtoId: f.productId,
          nomeProdutoSnapshot: "Misto quente",
          categoriaProdutoSnapshot: "Lanches",
          precoProdutoSnapshot: 9,
          quantidade: 1,
          subtotal: 9,
          statusProducao: "pronto",
          statusEntidade: "ativo",
          dataAdicionado: new Date().toISOString(),
          presencialSentAt: Date.now(),
          presencialWorkSector: "atendimento",
        });
        const order = { kind: "presencial" as const, pedidoId };
        await enqueueConference(
          ctx,
          "matriz",
          order,
          (await ctx.db.get(f.operatorId))!,
        );
        return order;
      });
      const scope = { ...f.scope, order };
      const checked = await confirmFixtureOrder(f.t, scope);
      expect(checked.courierRequired).toBe(true);
      await f.t.mutation(api.operations.dispatch.change, {
        ...access,
        order,
        action: "assign",
        courierId: courier.id,
        expectedVersion: 0,
        operationId: nonce(serial++),
      });
      expect(
        (await f.t.run((ctx) => readServiceJourney(ctx, "matriz", order)))
          ?.stage,
      ).toBe("ready");
      const selected = (await f.t.query(
        api.operations.fulfillment.detail,
        scope,
      ))!;
      expect(selected).toMatchObject({
        confirmed: checked.confirmed,
        released: null,
        courier: { valid: true, version: 1 },
      });
      await f.t.mutation(api.operations.fulfillment.change, {
        ...scope,
        action: "release",
        expectedVersion: selected.version,
        expectedFingerprint: selected.reviewFingerprint,
        expectedCourierVersion: 1,
        operationId: nonce(serial++),
      });
      expect(
        (await f.t.run((ctx) => readServiceJourney(ctx, "matriz", order)))
          ?.stage,
      ).toBe("delivery");
      expect(
        (await f.t.query(api.operations.dispatch.detail, { ...access, order }))
          .dispatch?.assignedTo,
      ).toBe(courier.id);
    },
  );
  it("exige conferência antes da escolha; escolher mantém Prontos e bloqueia recebimento, saída e fundo", async () => {
    const f = await ready(false),
      courier = await person(f);
    await expect(assign(f, courier.id)).rejects.toThrow(
      "dispatch_invalid_state",
    );
    const checked = await confirmFixtureOrder(f.t, f.scope);
    expect(checked).toMatchObject({
      courierRequired: true,
      canAssignCourier: true,
      courier: null,
    });
    const release = {
      ...f.release,
      expectedVersion: checked.version,
      expectedCourierVersion: 0,
    };
    await expect(
      f.t.mutation(api.operations.fulfillment.change, release),
    ).rejects.toThrow("conference_courier_required");
    await assign(f, courier.id);
    const selected = (await f.detail())!;
    expect(selected.confirmed).toEqual(checked.confirmed);
    expect(selected.version).toBe(checked.version);
    expect(selected.released).toBeNull();
    expect(selected.courier).toMatchObject({ valid: true, version: 1 });
    expect(
      (await f.t.run((ctx) => readServiceJourney(ctx, "matriz", f.order)))
        ?.stage,
    ).toBe("ready");
    const query = { ...access, paginationOpts: { numItems: 20, cursor: null } };
    expect(
      (
        await f.t.query(api.operations.dispatch.ready, {
          ...query,
          origin: "catalog",
        })
      ).page,
    ).toHaveLength(1);
    expect(
      (
        await f.t.query(api.operations.dispatch.journey, {
          ...query,
          origin: "catalog",
          stage: "ready",
        })
      ).page,
    ).toHaveLength(1);
    const assignedQueue = await f.t.query(api.operations.dispatch.list, {
      ...query,
      state: "assigned",
    });
    // DEC531 keeps assigned orders visible for conference without allowing departure.
    expect(assignedQueue.page).toHaveLength(1);
    expect(assignedQueue.page[0]).toMatchObject({
      order: f.order,
      ready: false,
    });
    expect(
      (await f.t.query(api.operations.finance.counts, access)).assigned,
    ).toBe(0);
    const courierAccess = {
      ...access,
      credential: courier.token,
      mode: "delivery" as const,
      order: f.order,
    };
    const detail = await f.t.query(
      api.operations.dispatch.detail,
      courierAccess,
    );
    expect(detail.ready).toBe(false);
    await expect(
      receiveFixture(f.t, {
        ...courierAccess,
        expectedVersion: 1,
        expectedFingerprint: detail.handoff.fingerprint,
      }),
    ).rejects.toThrow("dispatch_invalid_state");
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...courierAccess,
        action: "depart",
        expectedVersion: 1,
        operationId: nonce(serial++),
      }),
    ).rejects.toThrow("dispatch_invalid_state");
    await expect(
      f.t.mutation(api.operations.finance.change, {
        ...access,
        mode: "caixa",
        order: f.order,
        action: "fund",
        cashCents: 1000,
        expectedVersion: 0,
        operationId: nonce(serial++),
      }),
    ).rejects.toThrow("finance_invalid_state");
    await f.t.mutation(api.operations.fulfillment.change, {
      ...release,
      expectedCourierVersion: 1,
    });
    const released = (await f.detail())!;
    expect(released.confirmed).toEqual(checked.confirmed);
    expect(released.courier).toEqual(selected.courier);
    expect(
      (
        await f.t.query(api.operations.dispatch.list, {
          ...query,
          state: "assigned",
        })
      ).page,
    ).toHaveLength(1);
    expect(
      (await f.t.query(api.operations.finance.counts, access)).assigned,
    ).toBe(1);
    const after = await f.t.query(
      api.operations.dispatch.detail,
      courierAccess,
    );
    expect(after.ready).toBe(true);
    await receiveFixture(f.t, {
      ...courierAccess,
      expectedVersion: 1,
      expectedFingerprint: after.handoff.fingerprint,
    });
    await f.t.run(async (ctx) => {
      await ctx.db.insert("paymentTerminals", {
        unit: "matriz",
        name: "Sipag teste",
        brand: "Sipag",
        terminalNumber: "TESTE-611",
        active: true,
        version: 2,
        holderId: courier.id,
        holderName: "Entregador de teste",
        issued: released.released!,
        custody: {
          accepted: {
            at: released.released!.at,
            actor: { operatorId: courier.id, name: "Entregador de teste", role: "delivery" },
          },
        },
        updated: released.released!,
      });
    });
    await f.t.mutation(api.operations.dispatch.change, {
      ...courierAccess,
      action: "depart",
      expectedVersion: 1,
      operationId: nonce(serial++),
    });
    expect(
      (await f.t.query(api.operations.dispatch.detail, courierAccess)).dispatch
        ?.state,
    ).toBe("en_route");
  });
  it("valida troca concorrente e elegibilidade do entregador, preservando idempotência", async () => {
    const f = await ready(),
      a = await person(f),
      b = await person(f),
      outside = await person(f, "delivery", ["filial"]);
    await expect(assign(f, outside.id)).rejects.toThrow("dispatch_unavailable");
    await assign(f, a.id);
    await assign(f, b.id, 1);
    const release = { ...f.release, expectedCourierVersion: 1 };
    await expect(
      f.t.mutation(api.operations.fulfillment.change, release),
    ).rejects.toThrow("conference_courier_changed");
    await f.t.run((ctx) => ctx.db.patch(b.id, { active: false }));
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...release,
        expectedCourierVersion: 2,
      }),
    ).rejects.toThrow("conference_courier_required");
    await f.t.run((ctx) => ctx.db.patch(b.id, { active: true }));
    const command = { ...release, expectedCourierVersion: 2 };
    const result = await f.t.mutation(
      api.operations.fulfillment.change,
      command,
    );
    expect(
      await f.t.mutation(api.operations.fulfillment.change, command),
    ).toEqual(result);
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...command,
        expectedCourierVersion: 1,
      }),
    ).rejects.toThrow("conference_conflict");
    expect(
      (
        await f.t.query(api.operations.dispatch.detail, {
          ...access,
          order: f.order,
        })
      ).dispatch?.assignedTo,
    ).toBe(b.id);
  });
  it("Atendente escolhe sem conferir; Separação confere sem receber permissão de escolher", async () => {
    const f = await ready(false),
      packer = await worker(f, serial++),
      attendant = await person(f, "atendente"),
      courier = await person(f);
    let row = (await f.detail())!;
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope,
      action: "assign",
      assigneeId: packer.operator,
      expectedVersion: row.version,
      operationId: nonce(serial++),
    });
    row = await confirmFixtureOrder(f.t, {
      ...f.scope,
      credential: packer.token,
    });
    const forPacker = (await f.t.query(api.operations.fulfillment.detail, {
      ...f.scope,
      credential: packer.token,
    }))!;
    expect(forPacker).toMatchObject({
      canAct: true,
      canAssignCourier: false,
      courierRequired: true,
    });
    await expect(assign(f, courier.id, 0, packer.token)).rejects.toThrow(
      "client_forbidden",
    );
    const forAttendant = (await f.t.query(api.operations.fulfillment.detail, {
      ...f.scope,
      credential: attendant.token,
    }))!;
    expect(forAttendant).toMatchObject({
      canAct: false,
      canAssignCourier: true,
    });
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.release,
        credential: attendant.token,
        expectedVersion: row.version,
        expectedCourierVersion: 0,
      }),
    ).rejects.toThrow("client_forbidden");
    await assign(f, courier.id, 0, attendant.token);
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.release,
      credential: packer.token,
      expectedVersion: row.version,
      expectedCourierVersion: 1,
    });
    expect((await f.detail())!.released?.actor.operatorId).toBe(
      packer.operator,
    );
  });
  it("problema bloqueia escolha e encaminhamento até correção e nova conferência", async () => {
    const f = await ready(),
      courier = await person(f);
    await assign(f, courier.id);
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.release,
      action: "impediment",
      note: "Faltou embalagem",
      operationId: nonce(serial++),
    });
    await expect(assign(f, courier.id, 1)).rejects.toThrow(
      "dispatch_invalid_state",
    );
    let row = (await f.detail())!;
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.release,
        expectedVersion: row.version,
        expectedCourierVersion: 1,
        operationId: nonce(serial++),
      }),
    ).rejects.toThrow("conference_correction_required");
    await correctLegacyIssue(f);
    row = (await f.detail())!;
    await expect(assign(f, courier.id, 1)).rejects.toThrow(
      "dispatch_invalid_state",
    );
    row = await confirmFixtureOrder(f.t, f.scope);
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.release,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      expectedCourierVersion: 1,
      operationId: nonce(serial++),
    });
    expect((await f.detail())!.released).toBeTruthy();
  });
});

describe("DEC386: correção setorial e nova conferência", () => {
  let serial = 386000;
  type Fixture = Awaited<ReturnType<typeof ready>>;
  async function command(
    f: Fixture,
    action: "report" | "authorize" | "correct",
    extra: Record<string, unknown> = {},
  ) {
    const row = (await f.detail())!;
    return f.t.mutation(api.operations.fulfillment.correctionChange, {
      ...f.scope,
      action,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(serial++),
      ...extra,
    });
  }
  async function report(
    f: Fixture,
    target: "cozinha" | "separacao",
    requiresReturn: boolean,
  ) {
    const row = (await f.detail())!;
    await command(f, "report", {
      itemKey: row.items[0].key,
      target,
      requiresReturn,
      note:
        target === "cozinha" ? "Item precisa de correção" : "Faltou embalagem",
    });
    return (await f.detail())!.corrections.at(-1)!;
  }
  async function kitchen(f: Fixture, n: number) {
    await f.t.run((ctx) =>
      ctx.db.patch(f.productId, { subcategory: "Tradicionais" }),
    );
    const person = await worker(f, n);
    await f.t.run(async (ctx) => {
      const assignment = await ctx.db
        .query("productionAssignments")
        .withIndex("by_unit_operator", (q) =>
          q.eq("unit", "matriz").eq("operatorRef", person.operator),
        )
        .unique();
      await ctx.db.patch(assignment!._id, { stations: ["tradicionais"] });
    });
    return person;
  }
  it("encaminha ao posto sem reabrir; somente gerência autoriza retorno real antes de Corrigido", async () => {
    const f = await ready(false),
      cook = await kitchen(f, 386001),
      other = await worker(f, 386002);
    const issue = await report(f, "cozinha", true);
    expect(issue).toMatchObject({
      station: "tradicionais",
      requiresReturn: true,
      canAuthorize: true,
      ready: false,
      status: "Aguardando autorização da gerência",
    });
    expect((await f.detail())!.items[0].prepared).toBe(true);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderSectorReturnEvents").collect()),
    ).toHaveLength(0);
    const queues = { credential: cook.token, unit: "matriz" };
    const queue = await f.t.query(
      api.operations.fulfillment.corrections,
      queues,
    );
    expect(queue).toHaveLength(1);
    expect(queue[0].corrections[0].canCorrect).toBe(false);
    expect(
      await f.t.query(api.operations.fulfillment.corrections, {
        credential: other.token,
        unit: "matriz",
      }),
    ).toHaveLength(0);
    expect(
      await f.t.query(api.operations.fulfillment.corrections, {
        ...queues,
        station: "pizzas",
      }),
    ).toHaveLength(0);
    const notices = await f.t.query(
      api.administration.central.notificationSnapshot,
      queues,
    );
    expect(
      notices.some(
        (n) => n.source === "correction" && n.order?.kind === "catalog",
      ),
    ).toBe(true);
    await expect(
      command(f, "authorize", {
        credential: cook.token,
        correctionId: issue.id,
        returnFingerprint: issue.returnFingerprint,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      command(f, "correct", { credential: cook.token, correctionId: issue.id }),
    ).rejects.toThrow("correction_not_ready");
    let row = (await f.detail())!;
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.scope,
        action: "confirm",
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(serial++),
      }),
    ).rejects.toThrow("conference_correction_required");
    await command(f, "authorize", {
      correctionId: issue.id,
      returnFingerprint: issue.returnFingerprint,
    });
    row = (await f.detail())!;
    expect(row.items[0].prepared).toBe(false);
    expect(row.corrections[0].authorized?.fact.actor.operatorId).toBe(
      f.operatorId,
    );
    await expect(
      command(f, "correct", { credential: cook.token, correctionId: issue.id }),
    ).rejects.toThrow("correction_not_ready");
    const request = (await f.t.run((ctx) => ctx.db.get(f.sent.requestId)))!,
      work = (await f.t.run((ctx) => ctx.db.get(request.acceptedOrderId!)))!;
    const route = work.routes[0],
      progress = work.workItems!.find((i) => i.itemKey === route.itemKey)!;
    for (const [action, version] of [
      ["start", progress.version],
      ["complete", progress.version + 1],
    ] as const)
      await f.t.mutation(api.catalog.preparation.advance, {
        credential: cook.token,
        unit: "matriz",
        mode: "producao",
        sector: "cozinha",
        orderId: work._id,
        itemKey: route.itemKey,
        action,
        expectedVersion: version,
      });
    await command(f, "correct", {
      credential: cook.token,
      correctionId: issue.id,
    });
    row = (await f.detail())!;
    expect(row.correctionsPending).toBe(false);
    expect(row.needsReconference).toBe(true);
    expect(row.confirmed).toBeNull();
    expect(row.released).toBeNull();
    expect(row.corrections[0].corrected?.fact.actor.operatorId).toBe(
      cook.operator,
    );
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.scope,
        action: "release",
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(serial++),
      }),
    ).rejects.toThrow("conference_confirmation_required");
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope,
      action: "confirm",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(serial++),
    });
    row = (await f.detail())!;
    expect(row.needsReconference).toBe(false);
    expect(row.impediment).toBe("");
    expect(row.confirmed).toBeTruthy();
    expect(row.released).toBeNull();
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope,
      action: "release",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(serial++),
    });
    expect((await f.detail())!.state).toBe("released");
    expect(
      await f.t.run((ctx) => ctx.db.query("orderSectorReturnEvents").collect()),
    ).toHaveLength(1);
    expect(
      await f.t.run((ctx) => ctx.db.query("vendas").collect()),
    ).toHaveLength(0);
  });
  it("vários setores bloqueiam até todas correções; conteúdo alterado invalida Corrigido", async () => {
    const f = await ready(false),
      cook = await kitchen(f, 386003),
      packer = await worker(f, 386004);
    const food = await report(f, "cozinha", false),
      packing = await report(f, "separacao", false);
    await expect(
      command(f, "correct", {
        credential: packer.token,
        correctionId: food.id,
      }),
    ).rejects.toThrow("client_forbidden");
    await command(f, "correct", {
      credential: cook.token,
      correctionId: food.id,
    });
    expect((await f.detail())!.correctionsPending).toBe(true);
    const row = (await f.detail())!,
      request = {
        ...f.scope,
        credential: packer.token,
        action: "correct" as const,
        correctionId: packing.id,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(serial++),
      };
    const once = await f.t.mutation(
      api.operations.fulfillment.correctionChange,
      request,
    );
    expect(
      await f.t.mutation(api.operations.fulfillment.correctionChange, request),
    ).toEqual(once);
    expect((await f.detail())!.correctionsPending).toBe(false);
    await f.t.run(async (ctx) => {
      const request = (await ctx.db.get(f.sent.requestId))!,
        work = (await ctx.db.get(request.acceptedOrderId!))!;
      await ctx.db.patch(work._id, {
        receipt: {
          ...work.receipt,
          bag: {
            ...work.receipt.bag,
            items: work.receipt.bag.items.map((i) => ({
              ...i,
              note: "Conteúdo atualizado",
            })),
          },
        },
      });
    });
    const changed = (await f.detail())!;
    expect(changed.correctionsPending).toBe(true);
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.scope,
        action: "confirm",
        expectedVersion: changed.version,
        expectedFingerprint: changed.reviewFingerprint,
        operationId: nonce(serial++),
      }),
    ).rejects.toThrow("conference_correction_required");
    await command(f, "correct", {
      credential: cook.token,
      correctionId: food.id,
    });
    await command(f, "correct", {
      credential: packer.token,
      correctionId: packing.id,
    });
    expect((await f.detail())!.correctionsPending).toBe(false);
    expect(
      (await f.detail())!.events.filter((e) => e.action === "corrected"),
    ).toHaveLength(4);
  });
  it("retorno conserva bloqueio financeiro e transação falha sem alteração parcial", async () => {
    const f = await ready(false);
    await kitchen(f, 386005);
    await f.t.mutation(api.operations.finance.change, {
      ...access,
      mode: "caixa",
      order: f.order,
      action: "receive",
      expectedVersion: 0,
      operationId: nonce(serial++),
      payment: { method: "pix", amountCents: 1800 },
    });
    const issue = await report(f, "cozinha", true),
      before = (await f.detail())!;
    expect(issue.canAuthorize).toBe(false);
    expect(issue.blockedReturn).toBe("financial_recorded");
    await expect(
      command(f, "authorize", {
        correctionId: issue.id,
        returnFingerprint: issue.returnFingerprint,
      }),
    ).rejects.toThrow("sector_return_unavailable");
    expect(await f.detail()).toEqual(before);
    expect(
      await f.t.run((ctx) => ctx.db.query("orderSectorReturnEvents").collect()),
    ).toHaveLength(0);
  });
  it("item removido por edição exige avaliação gerencial e não libera pedido vazio", async () => {
    const f = await ready(false),
      cook = await kitchen(f, 386007),
      issue = await report(f, "cozinha", true);
    await f.t.run(async (ctx) => {
      const request = (await ctx.db.get(f.sent.requestId))!,
        work = (await ctx.db.get(request.acceptedOrderId!))!;
      await ctx.db.patch(work._id, {
        receipt: { ...work.receipt, bag: { ...work.receipt.bag, items: [] } },
      });
    });
    const missing = (await f.detail())!;
    expect(missing.corrections[0].canCorrect).toBe(true);
    await expect(
      command(f, "correct", { credential: cook.token, correctionId: issue.id }),
    ).rejects.toThrow("client_forbidden");
    await command(f, "correct", { correctionId: issue.id });
    const row = (await f.detail())!;
    expect(row.correctionsPending).toBe(false);
    expect(row.released).toBeNull();
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.scope,
        action: "confirm",
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(serial++),
      }),
    ).rejects.toThrow("conference_incomplete");
  });
  it("sessão, unidade e designação continuam obrigatórias para encaminhar/corrigir", async () => {
    const f = await ready(false),
      packer = await worker(f, 386006),
      row = (await f.detail())!;
    const args = {
      ...f.scope,
      action: "report" as const,
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(serial++),
      itemKey: row.items[0].key,
      target: "separacao" as const,
      requiresReturn: false,
      note: "Embalagem incompleta",
    };
    await expect(
      f.t.mutation(api.operations.fulfillment.correctionChange, {
        ...args,
        credential: packer.token,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.fulfillment.correctionChange, args);
    const issue = (await f.detail())!.corrections[0];
    await expect(
      command(f, "correct", {
        credential: packer.token,
        unit: "filial",
        correctionId: issue.id,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) => ctx.db.patch(packer.operator, { active: false }));
    await expect(
      command(f, "correct", {
        credential: packer.token,
        correctionId: issue.id,
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
});

it("DEC382 encaminhar à entrega usa o único entregador do período sem alterar a conferência", async () => {
  const f = await ready(false);
  const courierId = await f.t.run(async (ctx) => {
    const courierId = await ctx.db.insert("operators", {
      operatorId: "PERIOD382",
      name: "Entregador do período",
      role: "delivery",
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    const fact = {
      actor: { operatorId: f.operatorId, name: "Gerente", role: "gerente" },
      at: Date.now(),
    };
    await ctx.db.insert("deliveryCourierSettings", {
      unit: "matriz",
      version: 1,
      fact,
    });
    await ctx.db.insert("deliveryCourierPeriods", {
      unit: "matriz",
      courierId,
      startAt: Date.now() - 60000,
      endAt: Date.now() + 3600000,
      created: fact,
    });
    return courierId;
  });
  const checked = await confirmFixtureOrder(f.t, f.scope);
  expect(
    await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
  ).toHaveLength(0);
  f.release.expectedVersion = checked.version;
  await f.t.mutation(api.operations.fulfillment.change, f.release);
  const detail = await f.t.query(api.operations.dispatch.detail, {
    ...access,
    order: f.order,
  });
  expect(detail.dispatch?.assignedTo).toBe(courierId);
  expect(detail.conference?.actor.operatorId).toBe(f.operatorId);
  expect(detail.handoff.confirmed).toBeNull();
  await f.t.mutation(api.operations.fulfillment.change, f.release);
  expect(
    await f.t.run((ctx) => ctx.db.query("orderDispatches").collect()),
  ).toHaveLength(1);
});
type Db = ReturnType<typeof convexTest>;
async function fixture(role = "gerente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const seeded = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "TEST-248",
      name: "Atendente fictício",
      role,
      units,
      pinHash: "pin_4826",
      active: true,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      name: "Misto Quente",
      description: "Pão, presunto e queijo.",
      documentKey: "misto",
      categoryId,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return { operatorId, categoryId, productId };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST-248",
    pinHash: "pin_4826",
    credential,
  });
  const context = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: data,
  });
  return { t, context, ...seeded };
}
const simpleInput = (key = "misto", cents = 900): BagInput => ({
  itemKey: key,
  productKey: key,
  quantity: 2,
  optionKey: null,
  legacySizeIndex: null,
  complements: [],
  upgradeKey: null,
  note: "Bem tostado",
  expectedUnitCents: cents,
  pizza: null,
});
async function submit(t: Db, inputs = [simpleInput()], n = 1, pickup = false) {
  const context = (await t.query(api.catalog.customerContexts.read, {
    credential: customer,
  }))!;
  const preview = (await t.query(api.catalog.bag.preview, {
    credential: customer,
    items: inputs,
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: nonce(n * 10),
    expectedContextVersion: context.version,
    items: inputs,
    confirm: true,
    expectedConditionsHash: preview.conditionsHash,
  });
  expect(bag.issues).toEqual([]);
  const fulfillment = pickup ? ("pickup" as const) : ("delivery" as const);
  const destination = {
    credential: customer,
    fulfillment,
    addressId: pickup ? null : context.selectedAddressId,
  };
  const deliveryPreview = (await t.query(
    api.catalog.delivery.preview,
    destination,
  ))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    ...destination,
    requestId: nonce(n * 10 + 1),
    expectedContextVersion: context.version,
    confirm: true,
    expectedRatesVersion: deliveryPreview.ratesVersion,
    expectedAmountCents: deliveryPreview.amountCents,
  });
  return t.mutation(api.catalog.requests.submit, {
    credential: customer,
    operationId: nonce(n * 10 + 2),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
}

const argsFor = (
  requestId: import("../_generated/dataModel").Id<"catalogOrderRequests">,
) => ({ ...access, requestId, expectedVersion: 1 });
afterEach(() => vi.useRealTimers());
async function ready(confirm = true) {
  const f = await fixture(),
    sent = await submit(f.t);
  await f.t.mutation(
    api.catalog.attendanceOrders.accept,
    argsFor(sent.requestId),
  );
  const order = { kind: "catalog" as const, requestId: sent.requestId },
    scope = { credential, unit: "matriz", order };
  const request = (await f.t.run((ctx) => ctx.db.get(sent.requestId)))!;
  const work = (await f.t.run((ctx) => ctx.db.get(request.acceptedOrderId!)))!;
  for (const route of work.routes) {
    const mode =
      route.sector === "cozinha"
        ? ("producao" as const)
        : ("atendimento" as const);
    for (const [action, expectedVersion] of [
      ["start", 0],
      ["complete", 1],
    ] as const)
      await f.t.mutation(api.catalog.preparation.advance, {
        credential,
        unit: "matriz",
        mode,
        sector: route.sector,
        orderId: work._id,
        itemKey: route.itemKey,
        action,
        expectedVersion,
      });
  }
  const detail = () => f.t.query(api.operations.fulfillment.detail, scope);
  const current = confirm
    ? await confirmFixtureOrder(f.t, scope)
    : (await detail())!;
  const release = {
    ...scope,
    action: "release" as const,
    expectedVersion: current.version,
    expectedFingerprint: current.reviewFingerprint,
    operationId: nonce(37101),
  };
  return { ...f, sent, order, scope, detail, release };
}
async function worker(
  f: Awaited<ReturnType<typeof ready>>,
  n: number,
  functions = true,
) {
  const token = nonce(n);
  const operator = await f.t.run(async (ctx) => {
    const id = await ctx.db.insert("operators", {
      operatorId: `W${n}`,
      name: `Conferidor ${n}`,
      role: "producao",
      units: ["matriz"],
      active: true,
      pinHash: "fixture",
    });
    if (functions)
      await ctx.db.insert("productionAssignments", {
        operatorRef: id,
        unit: "matriz",
        stations: ["separacao"],
        functions: ["separacao"],
        version: 1,
        updatedBy: id,
        updatedAt: Date.now(),
      });
    await ctx.db.insert("operatorSessions", {
      operatorRef: id,
      credentialHash: await sessionDigest(token),
      baseRole: "producao",
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60000,
    });
    return id;
  });
  return { operator, token };
}
describe("DEC-CATALOGO-385: conferência e encaminhamento separados", () => {
  it("não libera sem conferência e o primeiro sim não despacha, serve, cobra ou entrega", async () => {
    const f = await ready(false),
      before = (await f.detail())!;
    await expect(
      f.t.mutation(api.operations.fulfillment.change, f.release),
    ).rejects.toThrow("conference_confirmation_required");
    expect(await f.detail()).toEqual(before);
    const command = {
      ...f.release,
      action: "confirm" as const,
      operationId: nonce(38501),
    };
    const result = await f.t.mutation(
      api.operations.fulfillment.change,
      command,
    );
    expect(
      await f.t.mutation(api.operations.fulfillment.change, command),
    ).toEqual(result);
    const checked = (await f.detail())!;
    expect(checked.state).toBe("pending");
    expect(checked.confirmed?.actor.operatorId).toBe(f.operatorId);
    expect(checked.confirmed?.at).toBeGreaterThan(0);
    expect(checked.released).toBeNull();
    expect(checked.service).toBeNull();
    expect(checked.events.filter((e) => e.action === "confirm")).toHaveLength(
      1,
    );
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("orderDispatches").collect()).toHaveLength(0);
      expect(
        await ctx.db.query("orderDispatchConfirmations").collect(),
      ).toHaveLength(0);
      expect(await ctx.db.query("vendas").collect()).toHaveLength(0);
      expect(await ctx.db.query("orderFinancialEvents").collect()).toHaveLength(
        0,
      );
    });
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...command,
        operationId: nonce(38502),
      }),
    ).rejects.toThrow("conference_conflict");
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.release,
      expectedVersion: checked.version,
    });
    const released = (await f.detail())!;
    expect(released.state).toBe("released");
    expect(released.confirmed).toEqual(checked.confirmed);
    expect(released.service).toBeNull();
    expect(released.events.filter((e) => e.action === "release")).toHaveLength(
      1,
    );
  });
  it("não registrar problema nem um motivo vazio liberam; só nova conferência remove o bloqueio", async () => {
    const f = await ready(),
      checked = (await f.detail())!;
    const problem = {
      ...f.release,
      action: "impediment" as const,
      operationId: nonce(38503),
      note: "",
    };
    await expect(
      f.t.mutation(api.operations.fulfillment.change, problem),
    ).rejects.toThrow("conference_invalid");
    expect(await f.detail()).toEqual(checked);
    await f.t.mutation(api.operations.fulfillment.change, {
      ...problem,
      note: "Faltou a bebida",
    });
    const blocked = (await f.detail())!;
    expect(blocked.confirmed).toBeNull();
    expect(blocked.impediment).toBe("Faltou a bebida");
    expect(blocked.released).toBeNull();
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.release,
        expectedVersion: blocked.version,
        operationId: nonce(38504),
      }),
    ).rejects.toThrow("conference_correction_required");
    await correctLegacyIssue(f);
    const corrected = await confirmFixtureOrder(f.t, f.scope);
    expect(corrected.impediment).toBe("");
    expect(corrected.confirmed).toBeTruthy();
    expect(corrected.released).toBeNull();
  });
  it("a primeira confirmação preserva autor distinto de quem encaminha e pedidos antigos continuam válidos", async () => {
    const f = await ready(false),
      a = await worker(f, 38505);
    let row = (await f.detail())!;
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope,
      action: "assign",
      assigneeId: a.operator,
      expectedVersion: row.version,
      operationId: nonce(38506),
    });
    row = (await f.detail())!;
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope,
      credential: a.token,
      action: "confirm",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(38507),
    });
    const checked = (await f.detail())!;
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.release,
      expectedVersion: checked.version,
    });
    const released = (await f.detail())!;
    expect(released.confirmed?.actor.operatorId).toBe(a.operator);
    expect(released.released?.actor.operatorId).toBe(f.operatorId);
    const dispatch = await f.t.query(api.operations.dispatch.detail, {
      ...access,
      order: f.order,
    });
    expect(dispatch.conference?.actor.operatorId).toBe(a.operator);
    await f.t.run(async (ctx) => {
      const stored = await ctx.db.query("orderConferences").first();
      await ctx.db.patch(stored!._id, { confirmation: undefined });
    });
    const legacy = (await f.detail())!;
    expect(legacy.state).toBe("released");
    expect(legacy.changed).toBe(false);
    expect(legacy.confirmed).toEqual(legacy.released);
    expect(legacy.separateConfirmation).toBe(false);
  });
  it("conferir exige a mesma designação e função, sem aceitar sessão revogada ou outra unidade", async () => {
    const f = await ready(false),
      a = await worker(f, 38508),
      noFunction = await worker(f, 38509, false);
    const command = {
      ...f.release,
      action: "confirm" as const,
      operationId: nonce(38510),
    };
    for (const credential of [a.token, noFunction.token])
      await expect(
        f.t.mutation(api.operations.fulfillment.change, {
          ...command,
          credential,
        }),
      ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...command,
        unit: "filial",
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) => ctx.db.patch(f.operatorId, { active: false }));
    await expect(
      f.t.mutation(api.operations.fulfillment.change, command),
    ).rejects.toThrow("client_unauthenticated");
    expect(
      await f.t.run((ctx) =>
        ctx.db
          .query("orderConferenceEvents")
          .filter((q) => q.eq(q.field("action"), "confirm"))
          .collect(),
      ),
    ).toHaveLength(0);
  });
});

describe("DEC-CATALOGO-371: autorização e recebimento físico preservados", () => {
  it("libera após conferência registrada e mantém idempotência sem claim/check/number ou cestinha", async () => {
    const f = await ready(),
      before = (await f.detail())!;
    expect(before).toMatchObject({
      state: "pending",
      checkedKeys: [],
      owner: { actor: { operatorId: f.operatorId } },
      numbers: [],
    });
    expect(before.reviewFingerprint).toMatch(/^[a-f0-9]{64}$/);
    const result = await f.t.mutation(
      api.operations.fulfillment.change,
      f.release,
    );
    expect(
      await f.t.mutation(api.operations.fulfillment.change, f.release),
    ).toEqual(result);
    const after = (await f.detail())!;
    expect(after).toMatchObject({
      state: "released",
      released: {
        actor: { operatorId: f.operatorId, name: "Atendente fictício" },
      },
      owner: { actor: { operatorId: f.operatorId } },
      numbers: [],
    });
    expect(after.released!.at).toBeGreaterThan(0);
    expect(
      after.events.filter((e) =>
        ["claim", "check", "number"].includes(e.action),
      ),
    ).toEqual([]);
    expect(after.events.filter((e) => e.action === "release")).toHaveLength(1);
    await f.t.run(async (ctx) => {
      expect(await ctx.db.query("orderBasketControls").collect()).toEqual([]);
      expect(await ctx.db.query("orderBasketEvents").collect()).toEqual([]);
      expect(await ctx.db.query("vendas").collect()).toEqual([]);
      expect(
        await ctx.db.query("orderDispatchConfirmations").collect(),
      ).toEqual([]);
    });
  });
  it("recusa preparo incompleto e conserva os fatos", async () => {
    const f = await fixture(),
      sent = await submit(f.t);
    await f.t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const order = { kind: "catalog" as const, requestId: sent.requestId },
      scope = { credential, unit: "matriz", order };
    const row = (await f.t.query(api.operations.fulfillment.detail, scope))!;
    for (const action of ["confirm", "release"] as const)
      await expect(
        f.t.mutation(api.operations.fulfillment.change, {
          ...scope,
          action,
          expectedVersion: row.version,
          expectedFingerprint: row.reviewFingerprint,
          operationId: nonce(37102),
        }),
      ).rejects.toThrow("conference_incomplete");
    expect(await f.t.query(api.operations.fulfillment.detail, scope)).toEqual(
      row,
    );
  });
  it("exige designação e função existentes; revogação, outra unidade ou sessão não concedem liberação", async () => {
    const f = await ready(),
      a = await worker(f, 37103),
      b = await worker(f, 37104),
      unassigned = await worker(f, 37105, false);
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.release,
        credential: a.token,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope,
      action: "assign",
      assigneeId: a.operator,
      expectedVersion: f.release.expectedVersion,
      operationId: nonce(37106),
    });
    const row = (await f.detail())!,
      args = {
        ...f.release,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        credential: a.token,
      };
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...args,
        credential: b.token,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...args,
        credential: unassigned.token,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...args,
        unit: "filial",
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...args,
        credential: nonce(99999),
      }),
    ).rejects.toThrow("client_unauthenticated");
    const checked = await confirmFixtureOrder(f.t, {
      ...f.scope,
      credential: a.token,
    });
    args.expectedVersion = checked.version;
    await f.t.mutation(api.operations.fulfillment.change, args);
    expect((await f.detail())!.released!.actor.operatorId).toBe(a.operator);
    await f.t.run((ctx) => ctx.db.patch(a.operator, { active: false }));
    await expect(
      f.t.mutation(api.operations.fulfillment.change, args),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("versão ou revisão obsoleta não liberam; revisão atual explícita dispensa refresh intermediário", async () => {
    const f = await ready();
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.release,
        expectedVersion: f.release.expectedVersion - 1,
      }),
    ).rejects.toThrow("conference_conflict");
    await f.t.run(async (ctx) => {
      const request = (await ctx.db.get(f.sent.requestId))!,
        work = (await ctx.db.get(request.acceptedOrderId!))!;
      await ctx.db.patch(work._id, {
        receipt: {
          ...work.receipt,
          bag: {
            ...work.receipt.bag,
            items: work.receipt.bag.items.map((i) => ({
              ...i,
              note: "Nova observação",
            })),
          },
        },
      });
    });
    await expect(
      f.t.mutation(api.operations.fulfillment.change, f.release),
    ).rejects.toThrow("conference_review_required");
    const current = (await f.detail())!;
    expect(current.changed).toBe(true);
    await expect(
      f.t.mutation(api.operations.fulfillment.change, {
        ...f.release,
        expectedFingerprint: current.reviewFingerprint,
      }),
    ).rejects.toThrow("conference_confirmation_required");
    const checked = await confirmFixtureOrder(f.t, f.scope);
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.release,
      expectedVersion: checked.version,
      expectedFingerprint: checked.reviewFingerprint,
    });
    expect((await f.detail())!.changed).toBe(false);
  });
  it("entregador recebe somente depois de liberado, não parte antes e a mudança do conteúdo invalida o recebimento", async () => {
    const f = await ready();
    await f.t.mutation(api.operations.fulfillment.change, f.release);
    const courier = await f.t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: "D371",
        name: "Entregador fictício",
        role: "delivery",
        units: ["matriz"],
        active: true,
        pinHash: "pin_4826",
      }),
    );
    const token = nonce(37110);
    await f.t.mutation(api.auth.operators.loginOperator, {
      operatorId: "D371",
      pinHash: "pin_4826",
      credential: token,
    });
    await f.t.mutation(api.operations.dispatch.change, {
      ...f.scope,
      mode: "atendimento",
      action: "assign",
      courierId: courier,
      expectedVersion: 0,
      operationId: nonce(37111),
    });
    const delivery = {
        ...f.scope,
        credential: token,
        mode: "delivery" as const,
      },
      d = await f.t.query(api.operations.dispatch.detail, delivery);
    expect(d.conference?.actor.operatorId).toBe(f.operatorId);
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...delivery,
        action: "depart",
        expectedVersion: 1,
        operationId: nonce(37112),
      }),
    ).rejects.toThrow("dispatch_receipt_required");
    await receiveFixture(f.t, {
      ...delivery,
      expectedVersion: 1,
      expectedFingerprint: d.handoff.fingerprint,
    });
    const received = await f.t.query(api.operations.dispatch.detail, delivery);
    expect(received.handoff.confirmed?.actor.operatorId).toBe(courier);
    expect(received.dispatch?.departed).toBeNull();
    await f.t.run(async (ctx) => {
      const request = (await ctx.db.get(f.sent.requestId))!,
        work = (await ctx.db.get(request.acceptedOrderId!))!;
      await ctx.db.patch(work._id, {
        receipt: {
          ...work.receipt,
          bag: {
            ...work.receipt.bag,
            items: work.receipt.bag.items.map((i) => ({
              ...i,
              note: "Revisar novamente",
            })),
          },
        },
      });
    });
    await expect(
      f.t.mutation(api.operations.dispatch.change, {
        ...delivery,
        action: "depart",
        expectedVersion: 1,
        operationId: nonce(37113),
      }),
    ).rejects.toThrow();
    const changed = (await f.detail())!;
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope,
      action: "impediment",
      note: "Embalagem incorreta",
      expectedVersion: changed.version,
      expectedFingerprint: changed.reviewFingerprint,
      operationId: nonce(38520),
    });
    expect((await f.detail())!.released).toBeNull();
    await correctLegacyIssue(f);
    const current = await confirmFixtureOrder(f.t, f.scope);
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.release,
      expectedVersion: current.version,
      expectedFingerprint: current.reviewFingerprint,
      operationId: nonce(37114),
    });
    const revised = await f.t.query(api.operations.dispatch.detail, delivery);
    expect(revised.handoff.confirmed).toBeNull();
  });
});

async function correctLegacyIssue(f: Awaited<ReturnType<typeof ready>>) {
  let row = (await f.detail())!;
  await f.t.mutation(api.operations.fulfillment.correctionChange, {
    ...f.scope,
    action: "report",
    expectedVersion: row.version,
    expectedFingerprint: row.reviewFingerprint,
    operationId: nonce(386900 + row.version),
    itemKey: row.items[0].key,
    target: "separacao",
    requiresReturn: false,
    note: row.impediment || "Revisar embalagem",
  });
  row = (await f.detail())!;
  await f.t.mutation(api.operations.fulfillment.correctionChange, {
    ...f.scope,
    action: "correct",
    correctionId: row.corrections.at(-1)!.id,
    expectedVersion: row.version,
    expectedFingerprint: row.reviewFingerprint,
    operationId: nonce(386950 + row.version),
  });
}

async function receiveFixture(
  t: import("convex-test").TestConvex<typeof schema>,
  args: import("convex/server").FunctionArgs<
    typeof api.operations.dispatch.confirmReceipt
  >,
) {
  await t.mutation(api.operations.dispatch.checkReceipt, args);
  return t.mutation(api.operations.dispatch.confirmReceipt, args);
}
