import { confirmFixtureOrder } from "./testConferenceFlow";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import type { BagInput } from "../catalog/bagContracts";
import { sessionDigest } from "../auth/sessionUtils";
import { enqueuePresencialItems } from "../venda/presencialPreparation";
import { readServiceJourney } from "./serviceJourney";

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
const page = { numItems: 20, cursor: null };
const nonce = (n: number) => n.toString(16).padStart(64, "0");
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
async function command(
  t: Db,
  order: import("./basketContracts").BasketOrder,
  action:
    | "claim"
    | "impediment"
    | "refresh"
    | "number"
    | "prepare"
    | "check"
    | "release"
    | "service"
    | "print",
  extras: {
    key?: string;
    checked?: boolean;
    numbers?: string[];
    note?: string;
    credential?: string;
  } = {},
) {
  const actor = extras.credential ?? credential;
  const fixtureScope = { credential: actor, unit: "matriz", order };
  const detail =
    action === "release"
      ? await confirmFixtureOrder(t, fixtureScope)
      : (await t.query(api.operations.fulfillment.detail, fixtureScope))!;
  const printing =
    action === "print"
      ? await t.query(api.operations.fulfillment.productionPrintContext, {
          credential: actor,
          unit: "matriz",
          order,
        })
      : null;
  return t.mutation(api.operations.fulfillment.change, {
    credential: actor,
    unit: "matriz",
    order,
    expectedVersion: detail.version,
    operationId: crypto.randomUUID().replaceAll("-", "").padEnd(64, "0"),
    action,
    ...(printing ? { printFingerprint: printing.printFingerprint } : {}),
    ...extras,
  });
}
async function prepareAndRelease(
  t: Db,
  order: import("./basketContracts").BasketOrder,
) {
  await command(t, order, "claim");

  const detail = (await t.query(api.operations.fulfillment.detail, {
    credential,
    unit: "matriz",
    order,
  }))!;
  for (const item of detail.items) {
    await command(t, order, "prepare", { key: item.key });
    await command(t, order, "check", { key: item.key, checked: true });
  }
  await command(t, order, "release");
}
describe("DEC-CATALOGO-362 — gerente designa o conferidor", () => {
  it("aplica o padrão aos novos pedidos, limita a assunção e audita substituição", async () => {
    const f = await fixture(),
      targetCredential = nonce(811);
    const target = await f.t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: "CONFERIDOR-362",
        name: "Conferidor fictício",
        role: "atendente",
        units: ["matriz"],
        active: true,
        pinHash: "pin_4826",
      }),
    );
    await f.t.mutation(api.auth.operators.loginOperator, {
      operatorId: "CONFERIDOR-362",
      pinHash: "pin_4826",
      credential: targetCredential,
    });
    const settings = {
      credential,
      unit: "matriz",
      operatorId: target,
      expectedVersion: 0,
      operationId: nonce(812),
    };
    await expect(
      f.t.mutation(api.operations.fulfillment.saveResponsibility, settings),
    ).rejects.toThrow("client_forbidden");
    await f.t.mutation(api.production.stations.save, {
      credential,
      unit: "matriz",
      operatorRef: target,
      stations: ["separacao"],
      expectedVersion: 0,
      requestId: nonce(813),
    });
    expect(
      await f.t.mutation(
        api.operations.fulfillment.saveResponsibility,
        settings,
      ),
    ).toEqual({ version: 1 });
    expect(
      await f.t.mutation(
        api.operations.fulfillment.saveResponsibility,
        settings,
      ),
    ).toEqual({ version: 1 });
    await expect(
      f.t.mutation(api.operations.fulfillment.saveResponsibility, {
        ...settings,
        credential: targetCredential,
        operationId: nonce(814),
      }),
    ).rejects.toThrow("client_forbidden");
    const sent = await submit(f.t);
    await f.t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    const data = (await f.t.query(api.operations.fulfillment.detail, {
      credential: targetCredential,
      unit: "matriz",
      order,
    }))!;
    expect(data.designated?.operatorId).toBe(target);
    expect(data.canAct).toBe(true);
    await command(f.t, order, "claim", { credential: targetCredential });
    const current = (await f.t.query(api.operations.fulfillment.detail, {
      credential,
      unit: "matriz",
      order,
    }))!;
    await f.t.mutation(api.operations.fulfillment.change, {
      credential,
      unit: "matriz",
      order,
      action: "assign",
      assigneeId: f.operatorId,
      expectedVersion: current.version,
      operationId: nonce(815),
    });
    const replaced = (await f.t.query(api.operations.fulfillment.detail, {
      credential,
      unit: "matriz",
      order,
    }))!;
    expect(replaced.owner).toBeNull();
    expect(replaced.designated?.operatorId).toBe(f.operatorId);
    expect(
      replaced.events.some(
        (e) =>
          e.action === "assign" && e.fact.actor.operatorId === f.operatorId,
      ),
    ).toBe(true);
  });
});

describe("DEC-CATALOGO-311 encaminhamento e conferência", () => {
  it("Assumir e informar impedimento pela Central alteram a conferência real", async () => {
    const { t } = await fixture();
    const sent = await submit(t, undefined, 1, true);
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    const scope = { credential, unit: "matriz" };
    const list = () =>
      t.query(api.administration.central.list, {
        ...scope,
        view: "received",
        unitScope: false,
        search: "",
        offset: 0,
      });
    let entry = (await list()).page.find((e) => e.source === "fulfillment")!;
    await t.mutation(api.administration.central.respond, {
      ...scope,
      key: entry.key,
      fingerprint: entry.fingerprint,
      action: "assume",
      reason: "",
    });
    expect(
      (await t.query(api.operations.fulfillment.detail, { ...scope, order }))!
        .state,
    ).toBe("claimed");
    entry = (await list()).page.find((e) => e.source === "fulfillment")!;
    await t.mutation(api.administration.central.respond, {
      ...scope,
      key: entry.key,
      fingerprint: entry.fingerprint,
      action: "return",
      reason: "Produto indisponível",
    });
    expect(
      (await t.query(api.operations.fulfillment.detail, { ...scope, order }))!,
    ).toMatchObject({
      state: "pending",
      owner: null,
      impediment: "Produto indisponível",
    });
    expect(
      (await list()).page.some(
        (e) => e.source === "result" && e.note === "Produto indisponível",
      ),
    ).toBe(true);
  });
  it("serviço confirmado no financeiro também registra retirada na conferência e no acompanhamento público", async () => {
    const { t } = await fixture(),
      sent = await submit(t, undefined, 1, true);
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    await expect(
      t.mutation(api.operations.finance.change, {
        ...access,
        order,
        action: "serve",
        expectedVersion: 0,
        operationId: nonce(900001),
      }),
    ).rejects.toThrow("finance_invalid_state");
    await prepareAndRelease(t, order);
    await t.mutation(api.operations.finance.change, {
      ...access,
      order,
      action: "serve",
      expectedVersion: 0,
      operationId: nonce(900002),
    });
    expect(
      (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!.state,
    ).toBe("picked_up");
    expect(
      (await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: page,
      }))!.page[0].stage,
    ).toBe("picked_up");
  });
  it("aceite encaminha; imprimir não prepara; liberar exige preparo e conferência única; retirada é fato separado", async () => {
    const { t } = await fixture(),
      sent = await submit(t, undefined, 1, true);
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    expect(
      (
        await t.query(api.operations.fulfillment.queue, {
          credential,
          unit: "matriz",
        })
      )[0],
    ).toMatchObject({ state: "pending", checkedKeys: [], numbers: [] });
    const summary = await t.query(api.administration.central.summary, {
      credential,
      unit: "matriz",
    });
    expect(summary.count).toBeGreaterThan(0);
    await command(t, order, "claim");
    await command(t, order, "print");
    expect(
      (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!.items[0].prepared,
    ).toBe(false);
    await expect(command(t, order, "release")).rejects.toThrow(
      "conference_incomplete",
    );

    await command(t, order, "prepare", { key: "misto" });
    expect(
      (await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: page,
      }))!.page[0].stage,
    ).toBe("separating");
    await command(t, order, "check", { key: "misto", checked: true });
    await command(t, order, "release");
    expect(
      (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!.numbers,
    ).toEqual([]);
    expect(
      (await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: page,
      }))!.page[0].stage,
    ).toBe("pickup_ready");
    await command(t, order, "service");
    expect(
      (await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: page,
      }))!.page[0].stage,
    ).toBe("picked_up");
    const facts = await t.query(api.catalog.tracking.operatorTimeline, {
      ...access,
      requestId: sent.requestId,
      paginationOpts: page,
    });
    expect(
      facts!.page.some(
        (e) => e.kind === "conference" && e.itemName?.includes("Cestinhas"),
      ),
    ).toBe(false);
  });
  it("conteúdo alterado invalida liberação; numeração de cestinhas está desativada", async () => {
    const { t } = await fixture();
    const first = await submit(t, undefined, 1, true);
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(first.requestId),
    );
    const order = { kind: "catalog" as const, requestId: first.requestId };
    await prepareAndRelease(t, order);
    const second = await submit(t, undefined, 2, true);
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(second.requestId),
    );
    const other = { kind: "catalog" as const, requestId: second.requestId };
    await command(t, other, "claim");
    await expect(
      command(t, other, "number", { numbers: ["12"] }),
    ).rejects.toThrow("conference_baskets_retired");
    await t.run(async (ctx) => {
      const request = (await ctx.db.get(first.requestId))!,
        accepted = (await ctx.db.get(request.acceptedOrderId!))!;
      await ctx.db.patch(accepted._id, {
        receipt: {
          ...accepted.receipt,
          bag: {
            ...accepted.receipt.bag,
            items: accepted.receipt.bag.items.map((i) => ({
              ...i,
              note: "Sem tostar",
            })),
          },
        },
      });
    });
    expect(
      (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!.changed,
    ).toBe(true);
    await expect(command(t, order, "service")).rejects.toThrow(
      "conference_review_required",
    );
    await command(t, order, "refresh");
    expect(
      (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!.checkedKeys,
    ).toEqual([]);
  });
  it("duas pessoas não assumem juntas; impedimento devolve à fila com motivo e sem conceder outra unidade", async () => {
    const { t } = await fixture(),
      sent = await submit(t, undefined, 1, true);
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const worker = "d".repeat(64);
    await t.run(async (ctx) => {
      const operatorRef = await ctx.db.insert("operators", {
        operatorId: "SEP311",
        name: "Conferente",
        role: "producao",
        units: ["matriz"],
        pinHash: "fixture",
        active: true,
      });
      await ctx.db.insert("productionAssignments", {
        operatorRef,
        unit: "matriz",
        stations: ["separacao"],
        functions: ["separacao"],
        version: 1,
        updatedBy: operatorRef,
        updatedAt: Date.now(),
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef,
        credentialHash: await sessionDigest(worker),
        baseRole: "producao",
        units: ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60000,
      });
    });
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    const outcomes = await Promise.allSettled([
      command(t, order, "claim"),
      command(t, order, "claim", { credential: worker }),
    ]);
    expect(outcomes.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const detail = (await t.query(api.operations.fulfillment.detail, {
      credential,
      unit: "matriz",
      order,
    }))!;
    const ownerToken =
      detail.owner?.actor.name === "Conferente" ? worker : credential;
    await command(t, order, "impediment", {
      credential: ownerToken,
      note: "Faltou embalagem",
    });
    const returned = (await t.query(api.operations.fulfillment.detail, {
      credential,
      unit: "matriz",
      order,
    }))!;
    expect(returned.state).toBe("pending");
    expect(returned.owner).toBeNull();
    expect(returned.impediment).toBe("Faltou embalagem");
    await expect(
      t.query(api.operations.fulfillment.queue, {
        credential: worker,
        unit: "filial",
      }),
    ).rejects.toThrow("client_forbidden");
    const workerId = await t.run(
      async (ctx) =>
        (await ctx.db
          .query("operators")
          .filter((q) => q.eq(q.field("operatorId"), "SEP311"))
          .unique())!._id,
    );
    await t.mutation(api.operations.fulfillment.change, {
      credential,
      unit: "matriz",
      order,
      action: "assign",
      assigneeId: workerId,
      expectedVersion: returned.version,
      operationId: nonce(818),
    });
    await command(t, order, "claim", { credential: worker });
  });
  it("entregador recebe somente pedido liberado; conferir não registra entrega", async () => {
    const { t } = await fixture(),
      sent = await submit(t);
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    const deliveryScope = {
      credential,
      unit: "matriz",
      mode: "atendimento" as const,
      origin: "catalog" as const,
      paginationOpts: page,
    };
    expect(
      (await t.query(api.operations.dispatch.ready, deliveryScope)).page,
    ).toHaveLength(0);
    await prepareAndRelease(t, order);
    expect(
      (await t.query(api.operations.dispatch.ready, deliveryScope)).page,
    ).toHaveLength(1);
    expect(
      await t.run((ctx) => ctx.db.query("orderDispatches").collect()),
    ).toHaveLength(0);
    expect(
      await t.run((ctx) => ctx.db.query("orderFinancialRecords").collect()),
    ).toHaveLength(0);
    await expect(command(t, order, "service")).rejects.toThrow(
      "conference_not_released",
    );
  });
  it.each(["mesa", "retirada"])(
    "presencial %s usa preparo físico e serviço separado",
    async (modalidade) => {
      const { t, operatorId, productId } = await fixture();
      const pedidoId = await t.run(async (ctx) => {
        const pedidoId = await ctx.db.insert("pedidos", {
          unit: "matriz",
          numero: "311",
          canalOrigem: "balcao",
          modalidadeAtendimento: modalidade,
          status: "aberto",
          statusEntidade: "ativo",
          operadorAberturaId: operatorId,
          operadorAberturaNomeSnapshot: "Gerente",
          totalBruto: 9,
          totalLiquido: 9,
          dataAbertura: new Date().toISOString(),
        });
        const itemId = await ctx.db.insert("itensPedido", {
          unit: "matriz",
          pedidoId,
          produtoId: productId,
          nomeProdutoSnapshot: "Misto",
          precoProdutoSnapshot: 9,
          categoriaProdutoSnapshot: "Lanches",
          quantidade: 1,
          subtotal: 9,
          statusProducao: "pendente",
          statusEntidade: "ativo",
          dataAdicionado: new Date().toISOString(),
        });
        await enqueuePresencialItems(
          ctx,
          (await ctx.db.get(pedidoId))!,
          (await ctx.db.get(operatorId))!,
          [itemId],
        );
        return pedidoId;
      });
      const order = { kind: "presencial" as const, pedidoId };
      const stage = () =>
        t.run(
          async (ctx) =>
            (await readServiceJourney(ctx, "matriz", order))?.stage,
        );
      expect(await stage()).toBe("preparing");
      // DEC386: presencial traverses the same correction/return/reconference protocol.
      await t.run((ctx) =>
        ctx.db.patch(productId, { subcategory: "Tradicionais" }),
      );
      await command(t, order, "claim");
      let row = (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!;
      for (const item of row.items) {
        if (!item.prepared)
          await command(t, order, "prepare", { key: item.key });
        await command(t, order, "check", { key: item.key, checked: true });
      }
      row = (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!;
      await t.mutation(api.operations.fulfillment.correctionChange, {
        credential,
        unit: "matriz",
        order,
        action: "report",
        itemKey: row.items[0].key,
        target: "cozinha",
        requiresReturn: true,
        note: "Revisar preparo",
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(386801),
      });
      row = (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!;
      expect(row.corrections[0].station).toBe("tradicionais");
      if (row.corrections[0].requiresReturn && !row.corrections[0].authorized)
        await t.mutation(api.operations.fulfillment.correctionChange, {
          credential,
          unit: "matriz",
          order,
          action: "authorize",
          correctionId: row.corrections[0].id,
          returnFingerprint: row.corrections[0].returnFingerprint,
          expectedVersion: row.version,
          expectedFingerprint: row.reviewFingerprint,
          operationId: nonce(386802),
        });
      expect(row.corrections[0].requiresReturn).toBe(false);
      expect(await stage()).toBe("ready");
      await command(t, order, "claim");
      row = (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!;
      for (const item of row.items) {
        if (!item.prepared)
          await command(t, order, "prepare", { key: item.key });
        await command(t, order, "check", { key: item.key, checked: true });
      }
      row = (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!;
      await t.mutation(api.operations.fulfillment.correctionChange, {
        credential,
        unit: "matriz",
        order,
        action: "correct",
        correctionId: row.corrections[0].id,
        expectedVersion: row.version,
        expectedFingerprint: row.reviewFingerprint,
        operationId: nonce(386803),
      });
      row = (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!;
      expect(row.needsReconference).toBe(true);
      expect(row.released).toBeNull();
      await command(t, order, "release");
      expect(await stage()).toBe("ready");
      await command(t, order, "service");
      expect(
        (await t.query(api.operations.fulfillment.detail, {
          credential,
          unit: "matriz",
          order,
        }))!.state,
      ).toBe(modalidade === "mesa" ? "served" : "picked_up");
      expect(await stage()).toBe(
        modalidade === "mesa" ? "served" : "delivered",
      );
      if (modalidade === "mesa") {
        await t.run(async (ctx) => {
          const itemId = await ctx.db.insert("itensPedido", {
            unit: "matriz",
            pedidoId,
            produtoId: productId,
            nomeProdutoSnapshot: "Nova rodada",
            precoProdutoSnapshot: 9,
            categoriaProdutoSnapshot: "Lanches",
            quantidade: 1,
            subtotal: 9,
            statusProducao: "pendente",
            statusEntidade: "ativo",
            dataAdicionado: new Date().toISOString(),
          });
          await ctx.db.patch(pedidoId, { totalBruto: 18, totalLiquido: 18 });
          await enqueuePresencialItems(
            ctx,
            (await ctx.db.get(pedidoId))!,
            (await ctx.db.get(operatorId))!,
            [itemId],
          );
        });
        expect(await stage()).toBe("preparing");
        await command(t, order, "refresh");
        const detail = (await t.query(api.operations.fulfillment.detail, {
          credential,
          unit: "matriz",
          order,
        }))!;
        for (const item of detail.items) {
          if (!item.prepared)
            await command(t, order, "prepare", { key: item.key });
          await command(t, order, "check", { key: item.key, checked: true });
        }
        await command(t, order, "release");
        expect(await stage()).toBe("ready");
        await command(t, order, "service");
        const served = (await t.query(api.operations.fulfillment.detail, {
          credential,
          unit: "matriz",
          order,
        }))!;
        expect(
          served.events.filter((e) => e.action === "service"),
        ).toHaveLength(2);
      }
      const financeScope = {
        credential,
        unit: "matriz",
        mode: "caixa" as const,
        order,
      };
      let payment = await t.query(api.operations.finance.detail, financeScope);
      await t.mutation(api.operations.finance.change, {
        ...financeScope,
        action: "receive",
        expectedVersion: payment.record?.version ?? 0,
        operationId: nonce(36291),
        payment: { method: "pix", amountCents: payment.totalCents },
      });
      payment = await t.query(api.operations.finance.detail, financeScope);
      await t.mutation(api.operations.finance.change, {
        ...financeScope,
        action: "check",
        expectedVersion: payment.record!.version,
        operationId: nonce(36292),
        cashCents: 0,
      });
      expect(await stage()).toBe("completed");
    },
  );
});

describe("DEC-CATALOGO-341 — ficha após aceite, independente da conferência", () => {
  async function accepted(role = "gerente") {
    const seeded = await fixture(role);
    const sent = await submit(seeded.t);
    await seeded.t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    return {
      ...seeded,
      order: { kind: "catalog" as const, requestId: sent.requestId },
    };
  }
  async function printArgs(
    t: Db,
    order: import("./basketContracts").BasketOrder,
    id = nonce(341001),
    token = credential,
  ) {
    const context = (await t.query(
      api.operations.fulfillment.productionPrintContext,
      { credential: token, unit: "matriz", order },
    ))!;
    return {
      credential: token,
      unit: "matriz",
      order,
      action: "print" as const,
      expectedVersion: context.version,
      printFingerprint: context.printFingerprint,
      operationId: id,
    };
  }
  it("atendente imprime após aceite sem ganhar Separação, assumir ou alterar fatos físicos; consulta é sem escrita", async () => {
    const { t, order } = await accepted("atendente");
    const scope = { credential, unit: "matriz", order };
    const before = (await t.query(api.operations.fulfillment.detail, scope))!;
    const storedBefore = await t.run((ctx) =>
      ctx.db.query("orderConferences").collect(),
    );
    const args = await printArgs(t, order);
    const afterRead = (await t.query(
      api.operations.fulfillment.detail,
      scope,
    ))!;
    expect(afterRead).toEqual(before);
    const result = await t.mutation(api.operations.fulfillment.change, args);
    expect(result.printDocument).toMatchObject({
      version: before.version,
      printedBy: "Atendente fictício",
      items: [
        {
          quantity: 2,
          name: "Misto Quente",
          details: expect.arrayContaining(["Bem tostado"]),
        },
      ],
    });
    const after = (await t.query(api.operations.fulfillment.detail, scope))!;
    expect(after).toMatchObject({
      state: "pending",
      owner: null,
      checkedKeys: [],
      numbers: [],
      released: null,
      service: null,
    });
    expect(after.items).toEqual(before.items);
    expect(after.changed).toBe(false);
    expect(result.version).toBe(before.version);
    expect(after.version).toBe(before.version);
    expect(
      await t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toEqual(storedBefore);
    expect(
      after.events.filter((event) => event.action === "print"),
    ).toHaveLength(1);
    expect(
      after.events.find((event) => event.action === "print")!.fingerprint,
    ).toBe(JSON.stringify([before.events[0].fingerprint, args.operationId]));
    await expect(
      t.query(api.operations.fulfillment.queue, { credential, unit: "matriz" }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.mutation(api.operations.fulfillment.change, {
        ...args,
        action: "claim",
        expectedVersion: after.version,
        operationId: nonce(341002),
      }),
    ).rejects.toThrow("client_forbidden");
    const replay = await t.mutation(api.operations.fulfillment.change, args);
    expect(replay).toEqual(result);
    const last = (await t.query(api.operations.fulfillment.detail, scope))!;
    expect(last.version).toBe(after.version);
    expect(
      last.events.filter((event) => event.action === "print"),
    ).toHaveLength(1);
    expect(
      (await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: page,
      }))!.page[0].stage,
    ).toBe("preparing");
  });
  it("valida versão e conteúdo atuais, imprime revisão alterada sem concluir a revisão física", async () => {
    const { t, order } = await accepted();
    const oldArgs = await printArgs(t, order);
    const before = await t.run(
      async (ctx) => (await ctx.db.query("orderConferences").collect())[0],
    );
    await t.run(async (ctx) => {
      const request = (await ctx.db.get(order.requestId))!;
      const operational = (await ctx.db.get(request.acceptedOrderId!))!;
      await ctx.db.patch(operational._id, {
        version: operational.version + 1,
        receipt: {
          ...operational.receipt,
          bag: {
            ...operational.receipt.bag,
            items: operational.receipt.bag.items.map((item) => ({
              ...item,
              note: "Observação atual autorizada",
            })),
          },
        },
      });
    });
    await expect(
      t.mutation(api.operations.fulfillment.change, oldArgs),
    ).rejects.toThrow("conference_review_required");
    const fresh = await printArgs(t, order, nonce(341003));
    expect(fresh.printFingerprint).not.toBe(oldArgs.printFingerprint);
    const result = await t.mutation(api.operations.fulfillment.change, fresh);
    expect(result.printDocument?.items[0].details).toContain(
      "Observação atual autorizada",
    );
    const after = await t.run(
      async (ctx) => (await ctx.db.query("orderConferences").collect())[0],
    );
    expect(after.fingerprint).toBe(before.fingerprint);
    expect(after.owner).toBeUndefined();
    expect(after.state).toBe("pending");
    expect(after.checkedKeys).toEqual(before.checkedKeys);
    expect(
      (await t.query(api.operations.fulfillment.detail, {
        credential,
        unit: "matriz",
        order,
      }))!.changed,
    ).toBe(true);
    await expect(command(t, order, "claim")).rejects.toThrow(
      "conference_review_required",
    );
  });
  it("mudança de versão entre consulta e print falha sem acrescentar evento", async () => {
    const { t, order } = await accepted();
    const args = await printArgs(t, order);
    await command(t, order, "claim");
    await expect(
      t.mutation(api.operations.fulfillment.change, args),
    ).rejects.toThrow("conference_conflict");
    const row = (await t.query(api.operations.fulfillment.detail, {
      credential,
      unit: "matriz",
      order,
    }))!;
    expect(row.state).toBe("claimed");
    expect(row.events.some((event) => event.action === "print")).toBe(false);
  });
  it("reimpressão preserva responsável, checklist, fingerprint e cestinhas já registrados", async () => {
    const { t, order } = await accepted();
    await command(t, order, "claim");

    await command(t, order, "prepare", { key: "misto" });
    await command(t, order, "check", { key: "misto", checked: true });
    const scope = { credential, unit: "matriz", order };
    const before = (await t.query(api.operations.fulfillment.detail, scope))!;
    const stored = await t.run(
      async (ctx) => (await ctx.db.query("orderConferences").collect())[0],
    );
    const args = await printArgs(t, order, nonce(341009));
    const result = await t.mutation(api.operations.fulfillment.change, args);
    const after = (await t.query(api.operations.fulfillment.detail, scope))!;
    expect(after.state).toBe(before.state);
    expect(after.owner).toEqual(before.owner);
    expect(after.checkedKeys).toEqual(before.checkedKeys);
    expect(after.numbers).toEqual(before.numbers);
    expect(after.items).toEqual(before.items);
    expect(result.printDocument?.numbers).toEqual([]);
    expect(
      await t.run(
        async (ctx) => (await ctx.db.query("orderConferences").collect())[0],
      ),
    ).toEqual(stored);
  });
  it("duas impressões compartilham a versão funcional sem assumir ou preparar; cada replay recupera o seu próprio recibo", async () => {
    const { t, order } = await accepted("atendente");
    const snapshot = () =>
      t.run(async (ctx) => ({
        conferences: await ctx.db.query("orderConferences").collect(),
        baskets: await ctx.db.query("orderBasketControls").collect(),
        orders: await ctx.db.query("catalogOperationalOrders").collect(),
        operators: await ctx.db.query("operators").collect(),
      }));
    const before = await snapshot();
    const first = await printArgs(t, order, nonce(341010));
    const firstReceipt = await t.mutation(
      api.operations.fulfillment.change,
      first,
    );
    const second = await printArgs(t, order, nonce(341011));
    expect(second.expectedVersion).toBe(first.expectedVersion);
    const secondReceipt = await t.mutation(
      api.operations.fulfillment.change,
      second,
    );
    expect(firstReceipt.version).toBe(first.expectedVersion);
    expect(secondReceipt.version).toBe(first.expectedVersion);
    expect(await snapshot()).toEqual(before);
    expect(await t.mutation(api.operations.fulfillment.change, first)).toEqual(
      firstReceipt,
    );
    expect(await t.mutation(api.operations.fulfillment.change, second)).toEqual(
      secondReceipt,
    );
    const audit = await t.run(async (ctx) => ({
      events: (await ctx.db.query("orderConferenceEvents").collect()).filter(
        (event) => event.action === "print",
      ),
      operations: await ctx.db.query("orderConferenceOperations").collect(),
    }));
    expect(audit.events).toHaveLength(2);
    expect(audit.operations).toHaveLength(2);
    expect(audit.events.map((event) => event.version)).toEqual([
      first.expectedVersion,
      first.expectedVersion,
    ]);
    expect(new Set(audit.events.map((event) => event.fingerprint)).size).toBe(
      2,
    );
    expect(await snapshot()).toEqual(before);
  });
  it("replay do primeiro formato 341 exige o ticket validado; recibo 336 sem ticket não fabrica a ficha antiga", async () => {
    const { t, order } = await accepted();
    const args = await printArgs(t, order, nonce(341012));
    const receipt = await t.mutation(api.operations.fulfillment.change, args);
    const legacyVersion = args.expectedVersion + 1;
    await t.run(async (ctx) => {
      const row = (await ctx.db.query("orderConferences").collect())[0];
      const event = (
        await ctx.db.query("orderConferenceEvents").collect()
      ).find((item) => item.action === "print")!;
      const operation = (
        await ctx.db.query("orderConferenceOperations").collect()
      )[0];
      await ctx.db.patch(event._id, {
        version: legacyVersion,
        fingerprint: JSON.parse(args.printFingerprint)[0] as string,
      });
      await ctx.db.patch(operation._id, { version: legacyVersion });
      await ctx.db.patch(row._id, {
        version: legacyVersion,
        updatedAt: event.fact.at,
      });
    });
    const beforeReplay = await t.run((ctx) =>
      ctx.db.query("orderConferences").collect(),
    );
    const replay = await t.mutation(api.operations.fulfillment.change, args);
    expect(replay).toEqual({ ...receipt, version: legacyVersion });
    expect(
      await t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toEqual(beforeReplay);
    await t.run(async (ctx) => {
      const operation = (
        await ctx.db.query("orderConferenceOperations").collect()
      )[0];
      await ctx.db.patch(operation._id, {
        fingerprint: JSON.stringify(
          (JSON.parse(operation.fingerprint) as unknown[]).slice(0, 7),
        ),
      });
    });
    await expect(
      t.mutation(api.operations.fulfillment.change, args),
    ).rejects.toThrow("conference_conflict");
    await expect(
      t.mutation(api.operations.fulfillment.change, {
        ...args,
        printFingerprint: undefined,
      }),
    ).rejects.toThrow("conference_review_required");
    expect(
      await t.run((ctx) => ctx.db.query("orderConferenceOperations").collect()),
    ).toHaveLength(1);
  });
  it("não aceito não cria conferência nem auditoria fictícia; cancelado não emite ficha", async () => {
    const { t, operatorId } = await fixture();
    const sent = await submit(t);
    const order = { kind: "catalog" as const, requestId: sent.requestId };
    expect(
      await t.query(api.operations.fulfillment.productionPrintContext, {
        credential,
        unit: "matriz",
        order,
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.operations.fulfillment.change, {
        credential,
        unit: "matriz",
        order,
        action: "print",
        expectedVersion: 0,
        printFingerprint: "unaccepted",
        operationId: nonce(341004),
      }),
    ).rejects.toThrow("conference_unavailable");
    expect(
      await t.run((ctx) => ctx.db.query("orderConferences").collect()),
    ).toEqual([]);
    await t.mutation(
      api.catalog.attendanceOrders.accept,
      argsFor(sent.requestId),
    );
    const args = await printArgs(t, order, nonce(341005));
    await t.run((ctx) =>
      ctx.db.patch(sent.requestId, {
        cancelled: {
          actor: { operatorId, name: "Atendente fictício", role: "gerente" },
          at: Date.now(),
        },
      }),
    );
    expect(
      await t.query(api.operations.fulfillment.productionPrintContext, {
        credential,
        unit: "matriz",
        order,
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.operations.fulfillment.change, args),
    ).rejects.toThrow("conference_unavailable");
    expect(
      await t.run((ctx) => ctx.db.query("orderConferenceOperations").collect()),
    ).toEqual([]);
  });
  it("unidade incorreta e entregador sem autorização não leem nem registram impressão", async () => {
    const { t, order } = await accepted();
    const args = await printArgs(t, order, nonce(341006));
    await expect(
      t.query(api.operations.fulfillment.productionPrintContext, {
        credential,
        unit: "filial-1",
        order,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.mutation(api.operations.fulfillment.change, {
        ...args,
        unit: "filial-1",
      }),
    ).rejects.toThrow("client_forbidden");
    await t.run((ctx) =>
      ctx.db.insert("operators", {
        operatorId: "PRINT-DELIVERY",
        name: "Entregador fictício",
        role: "delivery",
        units: ["matriz"],
        pinHash: "pin_1235",
        active: true,
      }),
    );
    const token = nonce(341007);
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: "PRINT-DELIVERY",
      pinHash: "pin_1235",
      credential: token,
    });
    expect(
      await t.query(api.operations.fulfillment.productionPrintContext, {
        credential: token,
        unit: "matriz",
        order,
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.operations.fulfillment.change, {
        ...args,
        credential: token,
      }),
    ).rejects.toThrow("client_forbidden");
    expect(
      await t.run((ctx) => ctx.db.query("orderConferenceOperations").collect()),
    ).toEqual([]);
  });
  it("revogação entre leitura e registro bloqueia print, inclusive replay", async () => {
    const { t, order } = await accepted();
    const args = await printArgs(t, order, nonce(341008));
    await t.mutation(api.operations.fulfillment.change, args);
    await t.run(async (ctx) => {
      const hash = await sessionDigest(credential);
      const session = await ctx.db
        .query("operatorSessions")
        .withIndex("by_credential", (q) => q.eq("credentialHash", hash))
        .first();
      await ctx.db.patch(session!._id, { revokedAt: Date.now() });
    });
    await expect(
      t.mutation(api.operations.fulfillment.change, args),
    ).rejects.toThrow("client_unauthenticated");
    expect(
      await t.run((ctx) => ctx.db.query("orderConferenceOperations").collect()),
    ).toHaveLength(1);
  });
});
