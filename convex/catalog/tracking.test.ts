import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionReturnType,
} from "convex/server";
import type { Id, TableNames } from "../_generated/dataModel";
import { api } from "../_generated/api";
import schema from "../schema";
import type { BagInput } from "./bagContracts";
type GroupedApi = ApiFromModules<{
  overview: typeof import("./operationalOverview");
}>;
const groupedPage = makeFunctionReference(
  "catalog/operationalOverview:page",
) as GroupedApi["overview"]["page"];

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./auth/sessions.ts": () => import("../auth/sessions"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
  "./catalog/bag.ts": () => import("./bag"),
  "./catalog/delivery.ts": () => import("./delivery"),
  "./catalog/requests.ts": () => import("./requests"),
  "./catalog/tracking.ts": () => import("./tracking"),
  "./catalog/attendanceOrders.ts": () => import("./attendanceOrders"),
  "./catalog/preparation.ts": () => import("./preparation"),
  "./catalog/operationalOverview.ts": () => import("./operationalOverview"),
  "./operations/fulfillment.ts": () => import("../operations/fulfillment"),
};
const customer = "a".repeat(64),
  other = "b".repeat(64);
const operatorCredential = "c".repeat(64),
  pinHash = "pin_4826";
const page = { numItems: 2, cursor: null };
const access = {
  credential: operatorCredential,
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const initialData = {
  contact: { name: "Cliente fictício", phone: "69999990000" },
  addresses: [
    {
      id: "address",
      logradouro: "Rua Um",
      numero: "10",
      bairro: "Centro",
      complemento: "",
      referencia: "",
    },
  ],
  selectedAddressId: "address",
};
type Db = ReturnType<typeof convexTest>;
async function releaseConference(
  t: Db,
  requestId: Id<"catalogOrderRequests">,
  sequence: number,
) {
  const order = { kind: "catalog" as const, requestId };
  const current = (await t.query(api.operations.fulfillment.detail, {
    credential: operatorCredential,
    unit: "matriz",
    order,
  }))!;
  await t.mutation(api.operations.fulfillment.change, {
    credential: operatorCredential,
    unit: "matriz",
    order,
    action: "confirm",
    expectedVersion: current.version,
    expectedFingerprint: current.reviewFingerprint,
    operationId: nonce(335000 + sequence * 100),
  });
  const confirmed = (await t.query(api.operations.fulfillment.detail, {
    credential: operatorCredential,
    unit: "matriz",
    order,
  }))!;
  await t.mutation(api.operations.fulfillment.change, {
    credential: operatorCredential,
    unit: "matriz",
    order,
    action: "release",
    expectedVersion: confirmed.version,
    expectedFingerprint: confirmed.reviewFingerprint,
    operationId: nonce(335001 + sequence * 100),
  });
}
async function fixture(role = "atendente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const { operatorId, productId } = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "test-operator",
      name: "Colaborador fictício",
      role,
      units,
      pinHash,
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
      categoryId,
      name: "Misto Quente",
      description: "Pão, presunto e queijo.",
      documentKey: "tracking-misto",
      price: 9,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return { operatorId, productId };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "test-operator",
    pinHash,
    credential: operatorCredential,
  });
  await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData,
  });
  await t.mutation(api.catalog.customerContexts.open, {
    credential: other,
    initialData: {
      ...initialData,
      contact: { ...initialData.contact, name: "Outra pessoa" },
    },
  });
  return { t, operatorId, productId };
}
async function submit(t: Db, n = 1, token = customer, pickup = false) {
  const context = (await t.query(api.catalog.customerContexts.read, {
    credential: token,
  }))!;
  const item: BagInput = {
    itemKey: "misto",
    productKey: "tracking-misto",
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Bem tostado",
    expectedUnitCents: 900,
    pizza: null,
  };
  const projected = (await t.query(api.catalog.bag.preview, {
    credential: token,
    items: [item],
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: token,
    requestId: nonce(n * 10),
    expectedContextVersion: context.version,
    items: [item],
    confirm: true,
    expectedConditionsHash: projected.conditionsHash,
  });
  const fulfillment = pickup ? ("pickup" as const) : ("delivery" as const);
  const addressId = pickup ? null : context.selectedAddressId;
  const destination = (await t.query(api.catalog.delivery.preview, {
    credential: token,
    fulfillment,
    addressId,
  }))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    credential: token,
    requestId: nonce(n * 10 + 1),
    expectedContextVersion: context.version,
    fulfillment,
    addressId,
    confirm: true,
    expectedRatesVersion: destination.ratesVersion,
    expectedAmountCents: destination.amountCents,
  });
  return t.mutation(api.catalog.requests.submit, {
    credential: token,
    operationId: nonce(n * 10 + 2),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
}
async function allRows(t: Db) {
  return t.run(async (ctx) =>
    Object.fromEntries(
      await Promise.all(
        (Object.keys(schema.tables) as TableNames[]).map(async (table) => [
          table,
          await ctx.db.query(table).collect(),
        ]),
      ),
    ),
  );
}
afterEach(() => vi.useRealTimers());

describe("DEC-320: marcos públicos de acompanhamento", () => {
  it.each(["delivery", "pickup"] as const)(
    "%s só conclui conferência, saída e recebimento pelos respectivos fatos",
    async (fulfillment) => {
      const { t, operatorId } = await fixture("gerente");
      const sent = await submit(t, 1, customer, fulfillment === "pickup");
      const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
        ...access,
        requestId: sent.requestId,
        expectedVersion: 1,
      });
      for (const [action, expectedVersion] of [
        ["start", 0],
        ["complete", 1],
      ] as const)
        await t.mutation(api.catalog.preparation.advance, {
          ...access,
          mode: "producao",
          sector: "cozinha",
          orderId: accepted.orderId,
          itemKey: "misto",
          action,
          expectedVersion,
        });
      const read = () =>
        t.query(api.catalog.tracking.customerProgress, {
          credential: customer,
          requestId: sent.requestId,
        });
      const fact = (offset: number) => ({
        at: sent.submittedAt + offset,
        actor: { operatorId, name: "Colaborador fictício", role: "gerente" },
      });
      const conference = await t.run((ctx) =>
        ctx.db.query("orderConferences").unique(),
      );
      expect(conference).not.toBeNull();
      await t.run((ctx) =>
        ctx.db.patch(conference!._id, {
          state: "released",
          released: fact(5000),
        }),
      );
      const ready = (await read())!;
      expect(ready.stage).toBe(
        fulfillment === "pickup" ? "pickup_ready" : "ready",
      );
      expect(
        ready.steps.find((s) => s.kind === "separating")?.completedAt,
      ).toBe(fact(5000).at);
      if (fulfillment === "pickup") {
        await t.run((ctx) =>
          ctx.db.patch(conference!._id, {
            state: "picked_up",
            service: fact(9000),
          }),
        );
        const picked = (await read())!;
        expect(picked.stage).toBe("picked_up");
        expect(picked.steps.at(-1)?.completedAt).toBe(fact(9000).at);
      } else {
        const id = await t.run((ctx) =>
          ctx.db.insert("orderDispatches", {
            order: { kind: "catalog", requestId: sent.requestId },
            orderKey: "catalog:" + sent.requestId,
            unit: "matriz",
            state: "en_route",
            version: 2,
            assignedTo: operatorId,
            assignedName: "Entregador fictício",
            assigned: fact(6000),
            departed: fact(7000),
          }),
        );
        const departed = (await read())!;
        expect(departed.stage).toBe("en_route");
        expect(departed.steps.find((s) => s.kind === "en_route")).toMatchObject(
          { startedAt: fact(7000).at, completedAt: null },
        );
        expect(departed.steps.at(-1)?.completedAt).toBeNull();
        await t.run((ctx) =>
          ctx.db.patch(id, { state: "delivered", delivered: fact(9000) }),
        );
        const delivered = (await read())!;
        expect(delivered.stage).toBe("delivered");
        expect(delivered.steps.every((s) => s.completedAt !== null)).toBe(true);
      }
    },
  );
  it("produtos sem cozinha seguem para separação sem preparo fictício", async () => {
    const { t } = await fixture("gerente");
    const sent = await submit(t);
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...access,
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    await t.run(async (ctx) => {
      const order = (await ctx.db.get(accepted.orderId))!;
      await ctx.db.patch(order._id, {
        routes: order.routes.map((r) => ({
          ...r,
          sector: "atendimento" as const,
        })),
        preparationStartedAt: sent.submittedAt + 1000,
      });
    });
    const result = (await t.query(api.catalog.tracking.customerProgress, {
      credential: customer,
      requestId: sent.requestId,
    }))!;
    expect(result.stage).toBe("separating");
    expect(result.steps.some((s) => s.kind === "preparing")).toBe(false);
    expect(result.steps.find((s) => s.kind === "separating")).toMatchObject({
      startedAt: sent.submittedAt + 1000,
      completedAt: null,
    });
  });
  it("mostra o fluxo completo com horários reais sem concluir fases ausentes", async () => {
    const { t } = await fixture("gerente");
    const sent = await submit(t);
    const before = await allRows(t);
    const progress = (await t.query(api.catalog.tracking.customerProgress, {
      credential: customer,
      requestId: sent.requestId,
    }))!;
    expect(progress.stage).toBe("submitted");
    expect(progress.steps.map((step) => step.kind)).toEqual([
      "submitted",
      "accepted",
      "preparing",
      "separating",
      "ready",
      "en_route",
      "delivered",
    ]);
    expect(progress.steps.filter((step) => step.completedAt !== null)).toEqual([
      { kind: "submitted", startedAt: null, completedAt: sent.submittedAt },
    ]);
    expect(await allRows(t)).toEqual(before);
    expect(JSON.stringify(progress)).not.toMatch(
      /credential|operatorId|actor|contact|routes|69999990000/,
    );
    expect(
      await t.query(api.catalog.tracking.customerProgress, {
        credential: other,
        requestId: sent.requestId,
      }),
    ).toBeNull();
    expect(
      await t.query(api.catalog.tracking.customerProgress, {
        credential: nonce(0),
        requestId: sent.requestId,
      }),
    ).toBeNull();
  });
  it("preparo concluído não significa conferência liberada ou pagamento recebido", async () => {
    const { t } = await fixture("gerente");
    const sent = await submit(t);
    const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...access,
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    for (const [action, expectedVersion] of [
      ["start", 0],
      ["complete", 1],
    ] as const)
      await t.mutation(api.catalog.preparation.advance, {
        ...access,
        mode: "producao",
        sector: "cozinha",
        orderId: accepted.orderId,
        itemKey: "misto",
        action,
        expectedVersion,
      });
    const progress = (await t.query(api.catalog.tracking.customerProgress, {
      credential: customer,
      requestId: sent.requestId,
    }))!;
    expect(progress.stage).toBe("separating");
    expect(
      progress.steps.find((step) => step.kind === "preparing")?.completedAt,
    ).not.toBeNull();
    expect(
      progress.steps.find((step) => step.kind === "separating")?.completedAt,
    ).toBeNull();
    expect(
      progress.steps.find((step) => step.kind === "ready")?.completedAt,
    ).toBeNull();
    expect(
      progress.steps.find((step) => step.kind === "delivered")?.completedAt,
    ).toBeNull();
    expect(JSON.stringify(progress)).not.toContain("paid");
  });
  it("retirada usa seu destino e cancelamento não fabrica conclusão", async () => {
    const { t, operatorId } = await fixture("gerente");
    const sent = await submit(t, 1, customer, true);
    const read = () =>
      t.query(api.catalog.tracking.customerProgress, {
        credential: customer,
        requestId: sent.requestId,
      });
    const progress = (await read())!;
    expect(progress.steps.map((step) => step.kind)).toEqual([
      "submitted",
      "accepted",
      "preparing",
      "separating",
      "pickup_ready",
      "picked_up",
    ]);
    await t.run((ctx) =>
      ctx.db.patch(sent.requestId, {
        cancelled: {
          at: 12345,
          actor: { operatorId, name: "Gerente fictício", role: "gerente" },
        },
      }),
    );
    const cancelled = (await read())!;
    expect(cancelled.stage).toBe("cancelled");
    expect(cancelled.cancelledAt).toBe(12345);
    expect(
      cancelled.steps.filter((step) => step.completedAt !== null),
    ).toHaveLength(1);
    await t.mutation(api.catalog.customerContexts.revoke, {
      credential: customer,
    });
    expect(await read()).toBeNull();
  });
});

describe("DEC-CATALOGO-245: leitura privada do acompanhamento e atendimento", () => {
  it("histórico distingue contexto inexistente de contexto ativo sem pedidos", async () => {
    const { t } = await fixture();
    expect(
      await t.query(api.catalog.tracking.customerHistory, {
        credential: "0".repeat(64),
        paginationOpts: page,
      }),
    ).toBeNull();
    expect(
      await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: page,
      }),
    ).toMatchObject({ page: [], isDone: true });
  });
  it("histórico não compartilha pedidos por telefone, nem expõe estados internos", async () => {
    const { t } = await fixture(),
      saved = await submit(t);
    const result = (await t.query(api.catalog.tracking.customerHistory, {
      credential: customer,
      paginationOpts: page,
    }))!;
    expect(result.page).toEqual([
      {
        requestId: saved.requestId,
        protocol: saved.protocol,
        submittedAt: saved.submittedAt,
        fulfillment: "delivery",
        totalCents: 2100,
        quantity: 2,
        stage: "submitted",
      },
    ]);
    expect(
      (
        await t.query(api.catalog.tracking.customerHistory, {
          credential: other,
          paginationOpts: page,
        })
      )?.page,
    ).toEqual([]);
    expect(JSON.stringify(result)).not.toMatch(
      /aguardando|credential|cpf|contextId|fingerprint|registrationId|69999990000/,
    );
  });
  it("paginação mantém todos os pedidos e ordena o histórico sem truncamento", async () => {
    const { t } = await fixture();
    const sent = [];
    for (let n = 1; n <= 5; n++) {
      const r = await submit(t, n);
      await t.run((ctx) => ctx.db.patch(r.requestId, { submittedAt: n * 100 }));
      sent.push(r.requestId);
    }
    const seen: string[] = [];
    let cursor: string | null = null,
      done = false;
    while (!done) {
      const result: NonNullable<
        FunctionReturnType<typeof api.catalog.tracking.customerHistory>
      > = (await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: { ...page, cursor },
      }))!;
      seen.push(...result.page.map((r) => r.requestId));
      cursor = result.continueCursor;
      done = result.isDone;
    }
    expect(seen).toEqual(sent.reverse());
    expect(new Set(seen).size).toBe(5);
  });
  it("histórico e recibo conservam valores e contato após cadastro e preço mudarem", async () => {
    const { t, productId } = await fixture(),
      saved = await submit(t);
    const current = (await t.query(api.catalog.customerContexts.read, {
      credential: customer,
    }))!;
    await t.mutation(api.catalog.customerContexts.save, {
      credential: customer,
      expectedVersion: current.version,
      data: {
        ...initialData,
        contact: { name: "Contato atualizado", phone: "69888880000" },
      },
    });
    await t.run((ctx) => ctx.db.patch(productId, { price: 20, basePrice: 20 }));
    expect(
      (
        await t.query(api.catalog.tracking.customerHistory, {
          credential: customer,
          paginationOpts: page,
        })
      )?.page[0].totalCents,
    ).toBe(2100);
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: saved.requestId,
      }),
    ).toEqual(saved);
  });
  it("linha do tempo contém somente evento efetivo com horário/versão, sem ator privado", async () => {
    const { t } = await fixture(),
      saved = await submit(t);
    const result = await t.query(api.catalog.tracking.customerEvents, {
      credential: customer,
      requestId: saved.requestId,
      paginationOpts: page,
    });
    expect(result?.page).toEqual([
      { kind: "submitted", version: 1, timestamp: saved.submittedAt },
    ]);
    expect(JSON.stringify(result)).not.toMatch(
      /aguardando|actor|contextId|previousStatus|nextStatus|preparing|ready|paid/,
    );
  });
  it("eventos de outro contexto não são acessíveis pelo ID/protocolo conhecido", async () => {
    const { t } = await fixture(),
      saved = await submit(t);
    expect(
      await t.query(api.catalog.tracking.customerEvents, {
        credential: other,
        requestId: saved.requestId,
        paginationOpts: page,
      }),
    ).toBeNull();
    expect(
      await t.query(api.catalog.requests.read, {
        credential: other,
        requestId: saved.requestId,
      }),
    ).toBeNull();
  });
  it("evento ausente não é inventado a partir do tempo/status do pedido", async () => {
    const { t } = await fixture(),
      saved = await submit(t);
    await t.run(async (ctx) => {
      for (const e of await ctx.db.query("catalogOrderRequestEvents").collect())
        await ctx.db.delete(e._id);
    });
    expect(
      (
        await t.query(api.catalog.tracking.customerEvents, {
          credential: customer,
          requestId: saved.requestId,
          paginationOpts: page,
        })
      )?.page,
    ).toEqual([]);
  });
  it("eventos também usam cursores, sem limitar silenciosamente o histórico", async () => {
    const { t } = await fixture(),
      saved = await submit(t);
    await t.run(async (ctx) => {
      const original = (await ctx.db
        .query("catalogOrderRequestEvents")
        .first())!;
      const { _id, _creationTime, ...data } = original;
      void _id;
      void _creationTime;
      for (let n = 2; n <= 3; n++)
        await ctx.db.insert("catalogOrderRequestEvents", {
          ...data,
          version: n,
          timestamp: saved.submittedAt + n,
        });
    });
    const seen: number[] = [];
    let cursor: string | null = null,
      done = false;
    while (!done) {
      const result: NonNullable<
        FunctionReturnType<typeof api.catalog.tracking.customerEvents>
      > = (await t.query(api.catalog.tracking.customerEvents, {
        credential: customer,
        requestId: saved.requestId,
        paginationOpts: { numItems: 1, cursor },
      }))!;
      seen.push(...result.page.map((e) => e.version));
      cursor = result.continueCursor;
      done = result.isDone;
    }
    expect(seen).toEqual([1, 2, 3]);
  });
  it("pedido legado sem protocolo numérico conserva a identidade técnica", async () => {
    const { t } = await fixture(),
      saved = await submit(t);
    await t.run((ctx) =>
      ctx.db.patch(saved.requestId, { protocolNumber: undefined }),
    );
    expect(
      (
        await t.query(api.catalog.tracking.customerHistory, {
          credential: customer,
          paginationOpts: page,
        })
      )?.page[0].protocol,
    ).toBe(String(saved.requestId));
  });
  it("Sair encerra acesso do cliente sem apagar a solicitação na fila do atendente", async () => {
    const { t } = await fixture(),
      saved = await submit(t);
    await t.mutation(api.catalog.customerContexts.revoke, {
      credential: customer,
    });
    expect(
      await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: page,
      }),
    ).toBeNull();
    expect(
      await t.query(api.catalog.tracking.customerEvents, {
        credential: customer,
        requestId: saved.requestId,
        paginationOpts: page,
      }),
    ).toBeNull();
    expect(
      (
        await t.query(api.catalog.tracking.operatorQueue, {
          ...access,
          paginationOpts: page,
        })
      ).page[0].requestId,
    ).toBe(saved.requestId);
    expect(
      (
        await t.query(api.catalog.tracking.operatorDetail, {
          ...access,
          requestId: saved.requestId,
        })
      )?.receipt,
    ).toEqual(saved);
  });
  it.each(["atendente", "gerente"])(
    "%s autorizado consulta fila, recibo e eventos no modo Atendimento",
    async (role) => {
      const { t } = await fixture(role),
        saved = await submit(t);
      const queue = await t.query(api.catalog.tracking.operatorQueue, {
        ...access,
        paginationOpts: page,
      });
      expect(queue.page).toHaveLength(1);
      expect(queue.page[0]).toMatchObject({
        requestId: saved.requestId,
        contactName: initialData.contact.name,
        internalStatus: "aguardando_atendente",
      });
      // DEC342/356: authenticated summaries intentionally show phone/payment.
      expect(
        JSON.stringify(
          queue.page.map(({ cardSummary, ...row }) => {
            void cardSummary;
            return row;
          }),
        ),
      ).not.toMatch(
        /phone|cpf|addresses|destination|credential|contextId|fingerprint/,
      );
      expect(queue.page[0].cardSummary?.phone).toBe(initialData.contact.phone);
      expect(
        JSON.stringify(queue.page.map((row) => row.cardSummary)),
      ).not.toMatch(
        /cpf|addresses|destination|credential|contextId|fingerprint|receipt|record/,
      );
      expect(
        (
          await t.query(api.catalog.tracking.operatorDetail, {
            ...access,
            requestId: saved.requestId,
          })
        )?.receipt,
      ).toEqual(saved);
      expect(
        (
          await t.query(api.catalog.tracking.operatorEvents, {
            ...access,
            requestId: saved.requestId,
            paginationOpts: page,
          })
        )?.page[0].timestamp,
      ).toBe(saved.submittedAt);
    },
  );
  it.each(["caixa", "cozinha", "producao", "delivery", "superadmin"])(
    "perfil %s não herda acesso do Atendimento",
    async (role) => {
      const { t } = await fixture(role),
        saved = await submit(t);
      await expect(
        t.query(api.catalog.tracking.operatorQueue, {
          ...access,
          paginationOpts: page,
        }),
      ).rejects.toThrow("client_forbidden");
      await expect(
        t.query(api.catalog.tracking.operatorDetail, {
          ...access,
          requestId: saved.requestId,
        }),
      ).rejects.toThrow("client_forbidden");
      await expect(
        t.query(api.catalog.tracking.operatorEvents, {
          ...access,
          requestId: saved.requestId,
          paginationOpts: page,
        }),
      ).rejects.toThrow("client_forbidden");
    },
  );
  it("unidade Filial não autoriza consultar solicitações da Matriz", async () => {
    const { t } = await fixture("atendente", ["filial-1"]);
    await expect(
      t.query(api.catalog.tracking.operatorQueue, {
        ...access,
        paginationOpts: page,
      }),
    ).rejects.toThrow("client_forbidden");
  });
  it("gerente com unidades autorizadas * precisa indicar Matriz e modo Atendimento", async () => {
    const { t } = await fixture("gerente", ["*"]);
    expect(
      (
        await t.query(api.catalog.tracking.operatorQueue, {
          ...access,
          paginationOpts: page,
        })
      ).page,
    ).toEqual([]);
    await expect(
      t.query(api.catalog.tracking.operatorQueue, {
        ...access,
        unit: "filial-1" as "matriz",
        paginationOpts: page,
      }),
    ).rejects.toThrow();
    await expect(
      t.query(api.catalog.tracking.operatorQueue, {
        ...access,
        mode: "caixa" as "atendimento",
        paginationOpts: page,
      }),
    ).rejects.toThrow();
  });
  it.each(["revoked", "expired", "inactive", "version", "role", "units"])(
    "sessão %s perde acesso às três consultas operacionais",
    async (change) => {
      const { t, operatorId } = await fixture(),
        saved = await submit(t);
      await t.run(async (ctx) => {
        const session = (await ctx.db.query("operatorSessions").first())!;
        if (change === "revoked")
          await ctx.db.patch(session._id, { revokedAt: Date.now() });
        if (change === "expired")
          await ctx.db.patch(session._id, { expiresAt: Date.now() - 1 });
        if (change === "inactive")
          await ctx.db.patch(operatorId, { active: false });
        if (change === "version")
          await ctx.db.patch(operatorId, { authVersion: 1 });
        if (change === "role")
          await ctx.db.patch(operatorId, { role: "caixa" });
        if (change === "units")
          await ctx.db.patch(operatorId, { units: ["filial-1"] });
      });
      await expect(
        t.query(api.catalog.tracking.operatorQueue, {
          ...access,
          paginationOpts: page,
        }),
      ).rejects.toThrow("client_unauthenticated");
      await expect(
        t.query(api.catalog.tracking.operatorDetail, {
          ...access,
          requestId: saved.requestId,
        }),
      ).rejects.toThrow("client_unauthenticated");
      await expect(
        t.query(api.catalog.tracking.operatorEvents, {
          ...access,
          requestId: saved.requestId,
          paginationOpts: page,
        }),
      ).rejects.toThrow("client_unauthenticated");
    },
  );
  it("credenciais falsas e identidade acrescentada pelo navegador não autorizam leitura", async () => {
    const { t } = await fixture();
    await expect(
      t.query(api.catalog.tracking.operatorQueue, {
        ...access,
        credential: "0".repeat(64),
        paginationOpts: page,
      }),
    ).rejects.toThrow();
    const forged = {
      ...access,
      credential: customer,
      paginationOpts: page,
      role: "atendente",
      operatorId: "test-operator",
    };
    await expect(
      t.query(api.catalog.tracking.operatorQueue, forged),
    ).rejects.toThrow();
  });
  it("fila paginada mantém ordem de chegada e retirada mantém entrega zero", async () => {
    const { t } = await fixture();
    const ids = [];
    for (let n = 1; n <= 3; n++) {
      const saved = await submit(t, n, customer, n === 2);
      await t.run((ctx) =>
        ctx.db.patch(saved.requestId, { submittedAt: n * 100 }),
      );
      ids.push(saved.requestId);
    }
    const a = await t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      paginationOpts: page,
    });
    const b = await t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      paginationOpts: { ...page, cursor: a.continueCursor },
    });
    expect([...a.page, ...b.page].map((r) => r.requestId)).toEqual(ids);
    expect(a.page[1]).toMatchObject({
      fulfillment: "pickup",
      totalCents: 1800,
    });
    expect(
      (
        await t.query(api.catalog.tracking.operatorDetail, {
          ...access,
          requestId: ids[1],
        })
      )?.receipt.deliveryCents,
    ).toBe(0);
  });
  it("vínculo de cadastro aparece só no detalhe operacional, sem CPF em respostas", async () => {
    const { t } = await fixture(),
      saved = await submit(t);
    const result = (await t.query(api.catalog.tracking.operatorDetail, {
      ...access,
      requestId: saved.requestId,
    }))!;
    expect(result.registrationId).toBeTruthy();
    expect(result.receipt).toEqual(saved);
    expect(JSON.stringify(result)).not.toMatch(
      /cpf|credential|credentialHash|fingerprint|contextId|operationId/,
    );
  });
  it.each([0, -1, 1.5, 101])(
    "tamanho técnico inválido %s não cria limite comercial nem permite leitura sem paginação",
    async (numItems) => {
      const { t } = await fixture();
      await expect(
        t.query(api.catalog.tracking.customerHistory, {
          credential: customer,
          paginationOpts: { numItems, cursor: null },
        }),
      ).rejects.toThrow("tracking_invalid_pagination");
      await expect(
        t.query(api.catalog.tracking.operatorQueue, {
          ...access,
          paginationOpts: { numItems, cursor: null },
        }),
      ).rejects.toThrow("tracking_invalid_pagination");
    },
  );
  it("todas as consultas preservam integralmente tabelas, contador e auditoria", async () => {
    const { t } = await fixture(),
      saved = await submit(t),
      before = await allRows(t);
    await t.query(api.catalog.tracking.customerHistory, {
      credential: customer,
      paginationOpts: page,
    });
    await t.query(api.catalog.tracking.customerEvents, {
      credential: customer,
      requestId: saved.requestId,
      paginationOpts: page,
    });
    await t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      paginationOpts: page,
    });
    await t.query(api.catalog.tracking.operatorDetail, {
      ...access,
      requestId: saved.requestId,
    });
    await t.query(api.catalog.tracking.operatorEvents, {
      ...access,
      requestId: saved.requestId,
      paginationOpts: page,
    });
    expect(await allRows(t)).toEqual(before);
    expect(before.pedidos).toEqual([]);
    expect(before.vendas).toEqual([]);
  });
});

describe("DEC-CATALOGO-250: contador privado de solicitações pendentes", () => {
  it("conta a fila completa além da primeira página, sem alterar registros", async () => {
    const { t } = await fixture();
    expect(
      await t.query(api.catalog.tracking.operatorPendingCount, access),
    ).toBe(0);
    for (let n = 1; n <= 23; n++) await submit(t, n);
    const before = await allRows(t);
    expect(
      await t.query(api.catalog.tracking.operatorPendingCount, access),
    ).toBe(23);
    expect(await allRows(t)).toEqual(before);
  });
  it("aceite real remove uma solicitação do contador sem apagar seu histórico", async () => {
    const { t } = await fixture("gerente");
    const first = await submit(t, 1),
      second = await submit(t, 2);
    expect(
      await t.query(api.catalog.tracking.operatorPendingCount, access),
    ).toBe(2);
    await t.mutation(api.catalog.attendanceOrders.accept, {
      ...access,
      requestId: first.requestId,
      expectedVersion: 1,
    });
    const before = await allRows(t);
    expect(
      await t.query(api.catalog.tracking.operatorPendingCount, access),
    ).toBe(1);
    expect(
      (
        await t.query(api.catalog.tracking.operatorQueue, {
          ...access,
          paginationOpts: page,
        })
      ).page.map((row) => row.requestId),
    ).toEqual([second.requestId]);
    expect(await allRows(t)).toEqual(before);
    expect(
      (
        await t.query(api.catalog.tracking.operatorDetail, {
          ...access,
          requestId: first.requestId,
        })
      )?.attendance.accepted,
    ).toBeTruthy();
  });
  it.each([
    "caixa",
    "producao",
    "estoque",
    "financeiro",
    "delivery",
    "superadmin",
  ])("perfil %s não recebe contagem", async (role) => {
    const { t } = await fixture(role);
    await expect(
      t.query(api.catalog.tracking.operatorPendingCount, access),
    ).rejects.toThrow("client_forbidden");
  });
  it("gerente da Filial e credencial inexistente não recebem contagem", async () => {
    const { t } = await fixture("gerente", ["filial-1"]);
    await expect(
      t.query(api.catalog.tracking.operatorPendingCount, access),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.query(api.catalog.tracking.operatorPendingCount, {
        ...access,
        credential: "0".repeat(64),
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("revogação, expiração e inativação bloqueiam leituras posteriores", async () => {
    const { t, operatorId } = await fixture();
    await submit(t);
    await t.mutation(api.auth.sessions.revoke, {
      credential: operatorCredential,
    });
    await expect(
      t.query(api.catalog.tracking.operatorPendingCount, access),
    ).rejects.toThrow("client_unauthenticated");
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: "test-operator",
      pinHash,
      credential: "d".repeat(64),
    });
    await t.run((ctx) => ctx.db.patch(operatorId, { active: false }));
    await expect(
      t.query(api.catalog.tracking.operatorPendingCount, {
        ...access,
        credential: "d".repeat(64),
      }),
    ).rejects.toThrow("client_unauthenticated");
    await t.run((ctx) => ctx.db.patch(operatorId, { active: true }));
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 13 * 60 * 60 * 1000);
    await expect(
      t.query(api.catalog.tracking.operatorPendingCount, {
        ...access,
        credential: "d".repeat(64),
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("unidade ou modo forjados não são aceitos pelo contrato", async () => {
    const { t } = await fixture("gerente");
    for (const invalid of [
      { ...access, unit: "filial-1" },
      { ...access, mode: "gerencia" },
    ])
      await expect(
        t.query(
          api.catalog.tracking.operatorPendingCount,
          invalid as typeof access,
        ),
      ).rejects.toThrow();
  });
});

describe("DEC-CATALOGO-251: visões reais de Delivery", () => {
  const overview = (
    t: Db,
    view: "preparing" | "ready" | "delivery" | "history",
    cursor: string | null = null,
    numItems = 20,
  ) =>
    t.query(api.catalog.tracking.operatorOverview, {
      ...access,
      view,
      paginationOpts: { numItems, cursor },
    });
  it("aceite e preparo movem o mesmo pedido entre visões, sem duplicar vendas ou antecipar comunicação", async () => {
    const { t } = await fixture("gerente");
    const delivery = await submit(t, 1),
      pickup = await submit(t, 2, customer, true);
    expect((await overview(t, "history")).page).toHaveLength(2);
    expect((await overview(t, "preparing")).page).toEqual([]);
    const orders: FunctionReturnType<
      typeof api.catalog.attendanceOrders.accept
    >[] = [];
    for (const saved of [delivery, pickup])
      orders.push(
        await t.mutation(api.catalog.attendanceOrders.accept, {
          ...access,
          requestId: saved.requestId,
          expectedVersion: 1,
        }),
      );
    expect(
      (await overview(t, "preparing")).page.map((row) => row.workState),
    ).toEqual(["preparing", "preparing"]);
    expect(
      (await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts: { numItems: 20, cursor: null },
      }))!.page.every((row) => row.stage === "preparing"),
    ).toBe(true);
    for (const order of orders) {
      const args = {
        credential: operatorCredential,
        unit: "matriz" as const,
        mode: "producao" as const,
        sector: "cozinha" as const,
        orderId: order.orderId,
        itemKey: "misto",
      };
      expect(
        (await overview(t, "preparing")).page.find(
          (row) =>
            row.requestId ===
            [delivery, pickup][orders.indexOf(order)].requestId,
        )?.workState,
      ).toBe("preparing");
      await t.mutation(api.catalog.preparation.advance, {
        ...args,
        action: "complete",
        expectedVersion: 1,
      });
      await releaseConference(
        t,
        [delivery, pickup][orders.indexOf(order)].requestId,
        orders.indexOf(order) + 1,
      );
    }
    expect((await overview(t, "preparing")).page).toEqual([]);
    expect((await overview(t, "ready")).page.map((row) => row.stage)).toEqual([
      "pickup_ready",
    ]);
    expect(
      (await overview(t, "delivery")).page.map((row) => row.requestId),
    ).toEqual([delivery.requestId]);
    const before = await allRows(t);
    for (const view of ["preparing", "ready", "delivery", "history"] as const)
      await overview(t, view);
    expect(await allRows(t)).toEqual(before);
    expect(before.catalogOperationalOrders).toHaveLength(2);
    expect(before.catalogOrderRequests).toHaveLength(2);
    expect(before.pedidos).toEqual([]);
    expect(before.vendas).toEqual([]);
    expect(
      (
        await t.query(api.catalog.tracking.operatorDetail, {
          ...access,
          requestId: delivery.requestId,
        })
      )?.receipt,
    ).toEqual(delivery);
    expect(
      JSON.stringify(
        (await overview(t, "history")).page.map(({ cardSummary, ...row }) => {
          void cardSummary;
          return row;
        }),
      ),
    ).not.toMatch(/credential|contextId|cpf|payment|acceptedBy|Saiu|Entregue/);
  });
  it("paginação filtrada continua após página vazia e histórico mantém ordem recente", async () => {
    const { t } = await fixture("gerente");
    const ids = [];
    for (let n = 1; n <= 3; n++) {
      const saved = await submit(t, n);
      await t.run((ctx) =>
        ctx.db.patch(saved.requestId, { submittedAt: n * 100 }),
      );
      const order = await t.mutation(api.catalog.attendanceOrders.accept, {
        ...access,
        requestId: saved.requestId,
        expectedVersion: 1,
      });
      ids.push(saved.requestId);
      if (n === 3) {
        for (const [action, expectedVersion] of [
          ["start", 0],
          ["complete", 1],
        ] as const)
          await t.mutation(api.catalog.preparation.advance, {
            credential: operatorCredential,
            unit: "matriz",
            mode: "producao",
            sector: "cozinha",
            orderId: order.orderId,
            itemKey: "misto",
            action,
            expectedVersion,
          });
        await releaseConference(t, saved.requestId, n);
      }
    }
    const first = await overview(t, "delivery", null, 2);
    expect(first.page).toEqual([]);
    expect(first.isDone).toBe(false);
    const next = await overview(t, "delivery", first.continueCursor, 2);
    expect(next.page.map((row) => row.requestId)).toEqual([ids[2]]);
    const recent = await overview(t, "history", null, 2);
    const older = await overview(t, "history", recent.continueCursor, 2);
    expect([...recent.page, ...older.page].map((row) => row.requestId)).toEqual(
      ids.reverse(),
    );
  });
  it.each(["caixa", "producao", "estoque", "financeiro", "delivery"])(
    "%s não recebe as novas visões privadas",
    async (role) => {
      const { t } = await fixture(role);
      await expect(overview(t, "history")).rejects.toThrow("client_forbidden");
    },
  );
  it("Filial, credencial falsa e sessão revogada continuam bloqueadas", async () => {
    const foreign = await fixture("gerente", ["filial-1"]);
    await expect(overview(foreign.t, "history")).rejects.toThrow(
      "client_forbidden",
    );
    const { t } = await fixture("gerente");
    await expect(
      t.query(api.catalog.tracking.operatorOverview, {
        ...access,
        credential: "0".repeat(64),
        view: "history",
        paginationOpts: page,
      }),
    ).rejects.toThrow("client_unauthenticated");
    await t.mutation(api.auth.sessions.revoke, {
      credential: operatorCredential,
    });
    await expect(overview(t, "history")).rejects.toThrow(
      "client_unauthenticated",
    );
  });
  it.each([0, -1, 1.5, 101])(
    "paginação inválida %s é rejeitada",
    async (numItems) => {
      const { t } = await fixture();
      await expect(overview(t, "history", null, numItems)).rejects.toThrow(
        "tracking_invalid_pagination",
      );
    },
  );
});

describe("DEC-CATALOGO-262: contadores e linha do tempo privados", () => {
  it("conta além da primeira página, sem gravar ou expor dados de clientes", async () => {
    const { t } = await fixture("gerente");
    for (let n = 1; n <= 23; n++) await submit(t, n);
    const before = await allRows(t);
    const counts = await t.query(
      api.catalog.tracking.operatorDashboard,
      access,
    );
    expect(counts).toMatchObject({
      received: 23,
      preparing: 0,
      ready: 0,
      delivery: 0,
      separation: 0,
    });
    expect(
      (
        await t.query(api.catalog.tracking.operatorQueue, {
          ...access,
          paginationOpts: page,
        })
      ).page,
    ).toHaveLength(2);
    expect(JSON.stringify(counts)).not.toMatch(
      /6999999|Cliente fictício|credential|payment|cpf|pinHash/,
    );
    expect(await allRows(t)).toEqual(before);
  });
  it("aceite e preparo movem contadores; retirada pronta não duplica Entregas", async () => {
    const { t } = await fixture("gerente");
    const sent = await submit(t, 1),
      pickup = await submit(t, 2, customer, true);
    const orders = [];
    for (const receipt of [sent, pickup])
      orders.push(
        await t.mutation(api.catalog.attendanceOrders.accept, {
          ...access,
          requestId: receipt.requestId,
          expectedVersion: 1,
        }),
      );
    expect(
      await t.query(api.catalog.tracking.operatorDashboard, access),
    ).toMatchObject({ received: 0, preparing: 2, ready: 0, delivery: 0 });
    expect(
      await t.query(api.catalog.preparation.pendingCount, {
        ...access,
        mode: "producao",
        sector: "cozinha",
      }),
    ).toBe(2);
    for (const order of orders)
      for (const [action, expectedVersion] of [
        ["start", 0],
        ["complete", 1],
      ] as const)
        await t.mutation(api.catalog.preparation.advance, {
          ...access,
          mode: "producao",
          sector: "cozinha",
          orderId: order.orderId,
          itemKey: "misto",
          action,
          expectedVersion,
        });
    expect(
      await t.query(api.catalog.tracking.operatorDashboard, access),
    ).toMatchObject({ received: 0, preparing: 0, ready: 2, delivery: 0 });
    expect(
      await t.query(api.catalog.preparation.pendingCount, {
        ...access,
        mode: "producao",
        sector: "cozinha",
      }),
    ).toBe(0);
    const detail = await t.query(api.catalog.tracking.operatorDetail, {
      ...access,
      requestId: sent.requestId,
    });
    expect(detail?.progress).toMatchObject({
      workState: "ready",
      sectors: [
        {
          sector: "cozinha",
          state: "complete",
          completedItems: 1,
          totalItems: 1,
        },
      ],
    });
    const before = await allRows(t);
    const first = await t.query(api.catalog.tracking.operatorTimeline, {
      ...access,
      requestId: sent.requestId,
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(first?.page.map((event) => event.kind)).toEqual(
      expect.arrayContaining([
        "received",
        "accepted",
        "complete",
        "ready",
        "conference",
      ]),
    );
    expect(first?.page.map((event) => event.timestamp)).toEqual(
      first?.page.map((event) => event.timestamp).sort((a, b) => b - a),
    );
    expect(first?.page.some((event) => event.kind === "start")).toBe(false);
    const next = await t.query(api.catalog.tracking.operatorTimeline, {
      ...access,
      requestId: sent.requestId,
      paginationOpts: { numItems: 1, cursor: first!.continueCursor },
    });
    expect(next?.page.map((event) => event.kind)).toEqual(["start"]);
    const keys = [...first!.page, ...next!.page].map((event) => event.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(
      first?.page.find((event) => event.kind === "accepted")?.actorName,
    ).toBe("Colaborador fictício");
    expect(
      first?.page.find((event) => event.kind === "complete")?.itemName,
    ).toBe("Misto Quente");
    expect(
      (
        await t.query(api.catalog.tracking.customerEvents, {
          credential: customer,
          requestId: sent.requestId,
          paginationOpts: { numItems: 20, cursor: null },
        })
      )?.page.map((event) => event.kind),
    ).toEqual(["submitted", "accepted", "preparing"]);
    expect(await allRows(t)).toEqual(before);
  });
  it.each(["caixa", "producao", "delivery", "estoque"])(
    "%s não recebe contadores globais",
    async (role) => {
      const { t } = await fixture(role);
      await expect(
        t.query(api.catalog.tracking.operatorDashboard, access),
      ).rejects.toThrow("client_forbidden");
    },
  );
  it("sessão inexistente/revogada, outra unidade e vínculo quebrado não retornam zero", async () => {
    const { t } = await fixture("gerente");
    const sent = await submit(t);
    await expect(
      t.query(api.catalog.tracking.operatorDashboard, {
        ...access,
        credential: nonce(0),
      }),
    ).rejects.toThrow("client_unauthenticated");
    const foreign = await fixture("gerente", ["filial-1"]);
    await expect(
      foreign.t.query(api.catalog.tracking.operatorDashboard, access),
    ).rejects.toThrow("client_forbidden");
    const order = await t.mutation(api.catalog.attendanceOrders.accept, {
      ...access,
      requestId: sent.requestId,
      expectedVersion: 1,
    });
    await t.run((ctx) => ctx.db.delete(order.orderId));
    await expect(
      t.query(api.catalog.tracking.operatorDashboard, access),
    ).rejects.toThrow("attendance_inconsistent_link");
    await expect(
      t.query(api.catalog.tracking.operatorTimeline, {
        ...access,
        requestId: sent.requestId,
        paginationOpts: page,
      }),
    ).rejects.toThrow("attendance_inconsistent_link");
    await t.run((ctx) =>
      ctx.db.patch(sent.requestId, { acceptedOrderId: undefined }),
    );
    await expect(
      t.query(api.catalog.tracking.operatorTimeline, {
        ...access,
        requestId: sent.requestId,
        paginationOpts: page,
      }),
    ).rejects.toThrow("attendance_inconsistent_link");
    await t.mutation(api.auth.sessions.revoke, {
      credential: operatorCredential,
    });
    await expect(
      t.query(api.catalog.tracking.operatorDashboard, access),
    ).rejects.toThrow("client_unauthenticated");
  });
});

describe("DEC-CATALOGO-263: acesso privado à situação exata", () => {
  it("Aceitos e início real permanecem distintos através das páginas", async () => {
    const { t } = await fixture("gerente");
    const first = await submit(t, 1),
      second = await submit(t, 2);
    const accepted = [];
    for (const sent of [first, second])
      accepted.push(
        await t.mutation(api.catalog.attendanceOrders.accept, {
          ...access,
          requestId: sent.requestId,
          expectedVersion: 1,
        }),
      );
    // Preserve a historical accepted order that predates automatic preparation.
    await t.run(async (ctx) => {
      const legacy = await ctx.db.get(accepted[0].orderId);
      if (!legacy) throw Error("Missing historical order fixture");
      await ctx.db.patch(legacy._id, {
        preparationStartedAt: undefined,
        workVersion: 0,
        workItems: legacy.routes.map(({ itemKey }) => ({
          itemKey, state: "pending", version: 0,
        })),
      });
      const starts = await ctx.db.query("catalogPreparationEvents").collect();
      for (const event of starts) {
        if (event.orderId === legacy._id && event.action === "start")
          await ctx.db.delete(event._id);
      }
    });
    const before = await allRows(t);
    const pending = await t.query(api.catalog.tracking.operatorOverview, {
      ...access,
      view: "accepted",
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(pending.page.map((row) => row.requestId)).toEqual([first.requestId]);
    const page1 = await t.query(api.catalog.tracking.operatorOverview, {
      ...access,
      view: "started",
      paginationOpts: { numItems: 1, cursor: null },
    });
    expect(page1.page).toEqual([]);
    expect(page1.isDone).toBe(false);
    const page2 = await t.query(api.catalog.tracking.operatorOverview, {
      ...access,
      view: "started",
      paginationOpts: { numItems: 1, cursor: page1.continueCursor },
    });
    expect(page2.page.map((row) => row.requestId)).toEqual([second.requestId]);
    expect(await allRows(t)).toEqual(before);
  });
});

describe("DEC-321 — progresso interno sem escrita", () => {
  it("atendente autorizado recebe a mesma projeção dos fatos sem alterar o banco", async () => {
    const { t } = await fixture();
    const sent = await submit(t);
    const before = await allRows(t);
    expect(
      await t.query(api.catalog.tracking.operatorProgress, {
        ...access,
        requestId: sent.requestId,
      }),
    ).toEqual(
      await t.query(api.catalog.tracking.customerProgress, {
        credential: customer,
        requestId: sent.requestId,
      }),
    );
    expect(await allRows(t)).toEqual(before);
  });
  it("sessão falsa e setor não autorizado não recebem o progresso", async () => {
    const { t } = await fixture("delivery");
    const sent = await submit(t);
    await expect(
      t.query(api.catalog.tracking.operatorProgress, {
        ...access,
        requestId: sent.requestId,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.query(api.catalog.tracking.operatorProgress, {
        ...access,
        credential: nonce(999),
        requestId: sent.requestId,
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
});

describe("DEC-335: pesquisa completa e aceite compacto sem atalhos", () => {
  it("encontra nome/celular/pedido após a primeira página e preserva cursor, unidade e dados", async () => {
    const f = await fixture(),
      sent = await submit(f.t);
    const targets = await f.t.run(async (ctx) => {
      const original = (await ctx.db.get(sent.requestId))!;
      const { _id, _creationTime, ...copy } = original;
      void _id;
      void _creationTime;
      const ids = [];
      for (let i = 0; i < 29; i++) {
        const matching = i >= 26;
        const id = await ctx.db.insert("catalogOrderRequests", {
          ...copy,
          protocolNumber: 335000 + i,
          submittedAt: sent.submittedAt + i + 1,
          contact: {
            name: matching ? "Márcia Souza" : "Cliente sem correspondência",
            phone: matching ? "69888991234" : "69999990000",
          },
        });
        if (matching) ids.push(id);
      }
      return ids;
    });
    const before = await allRows(f.t);
    const result = await f.t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      search: "marcia",
      paginationOpts: { numItems: 2, cursor: null },
    });
    expect(result.page.map((row) => row.requestId)).toEqual(
      targets.slice(0, 2),
    );
    const next = await f.t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      search: "marcia",
      paginationOpts: { numItems: 2, cursor: result.continueCursor },
    });
    expect(next.page.map((row) => row.requestId)).toEqual(targets.slice(2));
    expect(next.isDone).toBe(true);
    const phone = await f.t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      search: "+55 (69) 88899-1234",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(phone.page.map((row) => row.requestId)).toEqual(targets);
    const group = await f.t.query(groupedPage, {
      ...access,
      sector: "atendimento",
      search: "marcia",
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(group.page.map((row) => row.requestId)).toEqual(targets);
    expect(result.page[0].cardSummary).toMatchObject({
      itemSummary: "02 un. Misto Quente",
      basketNumbers: [],
      customerName: "Márcia Souza",
      totalCents: 2100,
    });
    expect(result.page[0].acceptance).toEqual({ version: 1, canAccept: true });
    await expect(
      f.t.query(api.catalog.tracking.operatorQueue, {
        ...access,
        credential: "e".repeat(64),
        search: "marcia",
        paginationOpts: { numItems: 10, cursor: null },
      }),
    ).rejects.toThrow("client_unauthenticated");
    expect(
      JSON.stringify(
        result.page.map(({ cardSummary, ...row }) => {
          void cardSummary;
          return row;
        }),
      ),
    ).not.toMatch(/6988899|addresses|pinHash|credentialHash/);
    expect(
      result.page.every((row) => row.cardSummary?.phone === "69888991234"),
    ).toBe(true);
    expect(
      JSON.stringify(result.page.map((row) => row.cardSummary)),
    ).not.toMatch(/addresses|pinHash|credentialHash|contextId|receipt|record/);
    expect(await allRows(f.t)).toEqual(before);
  });
  it("indisponibilidade e preço alterado continuam bloqueando o aceite resumido", async () => {
    const f = await fixture(),
      sent = await submit(f.t);
    await f.t.run((ctx) =>
      ctx.db.patch(f.productId, { basePrice: 20, price: 20 }),
    );
    const result = await f.t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(result.page[0].acceptance).toEqual({ version: 1, canAccept: false });
    const before = await allRows(f.t);
    await expect(
      f.t.mutation(api.catalog.attendanceOrders.accept, {
        ...access,
        requestId: sent.requestId,
        expectedVersion: 1,
      }),
    ).rejects.toThrow("attendance_review_required");
    expect(await allRows(f.t)).toEqual(before);
  });
});
