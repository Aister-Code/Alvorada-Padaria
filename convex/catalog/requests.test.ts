import { describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type FunctionArgs } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import type { Id, TableNames } from "../_generated/dataModel";
import { openAt } from "../business/catalogCheckout";
import { sessionDigest } from "../auth/sessionUtils";
import type { BagInput } from "./bagContracts";
import type { CatalogCustomerSnapshot } from "./customerContextContracts";
import type { RequestPaymentInput } from "./requestContracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
  "./catalog/alvoradaMigration.ts": () => import("./alvoradaMigration"),
  "./catalog/bag.ts": () => import("./bag"),
  "./catalog/delivery.ts": () => import("./delivery"),
  "./catalog/requests.ts": () => import("./requests"),
  "./catalog/checkoutOnline.ts": () => import("./checkoutOnline"),
  "./operations/deliveryPixProvider.ts": () => import("../operations/deliveryPixProvider"),
  "./operations/deliveryEstimatesCart.ts": () => import("../operations/deliveryEstimatesCart"),
  "./business/catalogCheckout.ts": () => import("../business/catalogCheckout"),
};
const customer = "a".repeat(64),
  other = "b".repeat(64);
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const credit: RequestPaymentInput = {
  method: "credit",
  cashChange: null,
  cashTenderCents: null,
};
const address = {
  id: "urban",
  logradouro: "Rua Um",
  numero: "10",
  bairro: "Centro",
  complemento: "Casa",
  referencia: "Portão azul",
};
const rural = { ...address, id: "rural", logradouro: "Linha 12" };
type TestDb = ReturnType<typeof convexTest>;
async function fixture() {
  const t = convexTest(schema, modules);
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const context = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
      contact: { name: "Cliente teste", phone: "69999990000" },
      addresses: [address, rural],
      selectedAddressId: address.id,
    },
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
  return { t, context, products, product, input };
}
async function quotes(
  t: TestDb,
  context: CatalogCustomerSnapshot,
  input: BagInput,
  n = 1,
  fulfillment: "delivery" | "pickup" = "delivery",
  credential = customer,
) {
  const shown = (await t.query(api.catalog.bag.preview, {
    credential,
    items: [input],
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential,
    requestId: nonce(n * 10 + 1),
    expectedContextVersion: context.version,
    items: [input],
    confirm: true,
    expectedConditionsHash: shown.conditionsHash,
  });
  const destination =
    fulfillment === "delivery" ? context.selectedAddressId : null;
  const projected = (await t.query(api.catalog.delivery.preview, {
    credential,
    fulfillment,
    addressId: destination,
  }))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    credential,
    requestId: nonce(n * 10 + 2),
    expectedContextVersion: context.version,
    fulfillment,
    addressId: destination,
    confirm: true,
    expectedRatesVersion: projected.ratesVersion,
    expectedAmountCents: projected.amountCents,
  });
  return { bag, delivery };
}
function submission(
  context: CatalogCustomerSnapshot,
  q: Awaited<ReturnType<typeof quotes>>,
  n = 100,
  payment = credit,
): FunctionArgs<typeof api.catalog.requests.submit> {
  return {
    credential: customer,
    operationId: nonce(n),
    expectedContextVersion: context.version,
    bagQuoteId: q.bag.quoteId,
    deliveryQuoteId: q.delivery.quoteId,
    expectedTotalCents: q.bag.subtotalCents! + q.delivery.amountCents,
    payment,
  };
}
async function counts(t: TestDb) {
  return t.run(async (ctx) => ({
    requests: (await ctx.db.query("catalogOrderRequests").collect()).length,
    operations: (await ctx.db.query("catalogRequestOperations").collect())
      .length,
    events: (await ctx.db.query("catalogOrderRequestEvents").collect()).length,
  }));
}

it("DEC-CATALOGO-710 — previsão pública respeita a chave, o produto e a fila real da cozinha", async () => {
  const { t, context, input, product, products } = await fixture();
  const q = await quotes(t, context, input);
  const receipt = await t.mutation(api.catalog.requests.submit, submission(context, q));
  const read = makeFunctionReference<"query", { productKeys: string[]; minute: number }>("operations/deliveryEstimatesCart:read");
  const save = makeFunctionReference<"mutation", {
    credential: string; unit: string; expectedVersion: number; onlineOnly: boolean;
    hours: null; showCartEstimate: boolean;
  }>("business/catalogCheckout:save");
  const credential = nonce(710);
  const credentialHash = await sessionDigest(credential);
  const args = { productKeys: [input.productKey], minute: 1 };
  const now = vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-06T19:40:00-04:00"));
  try {
    const { policy, acceptedBy } = await t.run(async ctx => {
      const operatorId = await ctx.db.insert("operators", {
        operatorId: "CAT-710", active: true, name: "Operadora teste", role: "gerente", units: ["matriz"], pinHash: "pin_1234",
      });
      const acceptedBy = { operatorId, name: "Operadora teste", role: "gerente" };
      await ctx.db.insert("operatorSessions", {
        credentialHash, operatorRef: operatorId, baseRole: "gerente", units: ["matriz"], authVersion: 0,
        createdAt: Date.now(), expiresAt: Date.now() + 60_000,
      });
      const policy = await ctx.db.insert("catalogCheckoutSettings", {
        unit: "matriz", version: 1, onlineOnly: false, updated: { at: Date.now(), actor: acceptedBy },
      });
      await ctx.db.insert("deliveryEstimateSettings", {
        unit: "matriz", version: 1, updatedAt: Date.now(), updatedBy: operatorId,
        periods: [{ id: "night", startMinute: 1080, endMinute: 120, confirmationMinutes: 4,
          preparationMinutes: 20, conferenceMinutes: 5, travelMinMinutes: 5, travelMaxMinutes: 15 }],
        rules: { categories: [{ id: product.categoryId, minutes: 14 }],
          products: [{ id: product._id, minutes: 10 }], minutesPerQueuedOrder: 3 },
      });
      return { policy, acceptedBy };
    });
    expect(await t.query(read, args)).toBeNull();
    const config = { credential, unit: "matriz", expectedVersion: 1, onlineOnly: false, hours: null, showCartEstimate: true } as const;
    await expect(t.mutation(save, { ...config, onlineOnly: true })).rejects.toThrow("client_forbidden");
    await t.mutation(save, config);
    expect(await t.query(read, args)).toEqual({ minMinutes: 24, maxMinutes: 34, extraMinutes: 0 });
    const sibling = products.find(row => row.categoryId === product.categoryId && row._id !== product._id && row.active)!;
    expect(await t.query(read, { ...args, productKeys: [sibling._id] }))
      .toEqual({ minMinutes: 28, maxMinutes: 38, extraMinutes: 0 });
    const work = await t.run(async ctx => ctx.db.insert("catalogOperationalOrders", {
      requestId: receipt.requestId, receipt, unit: "matriz", mode: "atendimento", version: 1,
      sourceVersion: receipt.version, state: "aceito", acceptedAt: Date.now(), acceptedBy, kitchenActive: true,
      routes: [{ itemKey: "burger", name: product.name, quantity: 2, sector: "cozinha" }],
    }));
    expect(await t.query(read, args)).toEqual({ minMinutes: 27, maxMinutes: 37, extraMinutes: 3 });
    await t.run(ctx => ctx.db.patch(work, { kitchenActive: false }));
    expect(await t.query(read, args)).toEqual({ minMinutes: 24, maxMinutes: 34, extraMinutes: 0 });
    await t.run(ctx => ctx.db.patch(policy, { hours: [] }));
    expect(await t.query(read, args)).toBeNull();
  } finally {
    now.mockRestore();
  }
});
describe("DEC-CATALOGO-708 — pagamento e funcionamento do catálogo", () => {
  async function seedCatalogSettings(t: TestDb, onlineOnly: boolean, hours?: {
    days: number[]; startMinute: number; endMinute: number;
  }[]) {
    await t.run(async (ctx) => {
      const operatorId = await ctx.db.insert("operators", {
        operatorId: "CAT-708", active: true, name: "Proprietária de teste",
        role: "proprietario", units: ["matriz"], pinHash: "pin_1234",
      });
      const updated = { at: Date.now(), actor: { operatorId, name: "Proprietária de teste", role: "proprietario" } };
      await ctx.db.insert("catalogCheckoutSettings", { unit: "matriz", version: 1, onlineOnly, hours, updated });
      await ctx.db.insert("receivingSetup", { unit: "matriz", version: 1, channels: [],
        bank: { bank: "Teste", holder: "Teste", document: "00000000000000", agency: "1", account: "1",
          pixKey: "sandbox-key", sipag: "", cielo: "" },
        services: [{ service: "pix", state: "active", evidence: "Teste de integração", fact: updated }],
      });
    });
  }

  it("bloqueia Pix presencial e a confirmação presencial quando o catálogo exige online", async () => {
    const { t, context, input } = await fixture();
    const q = await quotes(t, context, input);
    await expect(t.mutation(api.catalog.requests.submit,
      submission(context, q, 100, { ...credit, method: "pix" }))).rejects.toThrow("catalog_pix_online_required");
    await seedCatalogSettings(t, true);
    await expect(t.mutation(api.catalog.requests.submit, submission(context, q, 101))).rejects.toThrow("catalog_checkout_online_required");
    expect((await counts(t)).requests).toBe(0);
  });

  it("bloqueia novos pedidos fora de horário e respeita a faixa que atravessa a meia-noite", async () => {
    const { t, context, input } = await fixture();
    const q = await quotes(t, context, input);
    await seedCatalogSettings(t, false, []);
    await expect(t.mutation(api.catalog.requests.submit, submission(context, q))).rejects.toThrow("catalog_checkout_closed");
    const friday = [{ days: [5], startMinute: 1080, endMinute: 120 }];
    expect(openAt(friday, Date.parse("2026-12-04T17:59:00-04:00"))).toBe(false);
    expect(openAt(friday, Date.parse("2026-12-04T18:00:00-04:00"))).toBe(true);
    expect(openAt(friday, Date.parse("2026-12-05T01:59:00-04:00"))).toBe(true);
    expect(openAt(friday, Date.parse("2026-12-05T02:00:00-04:00"))).toBe(false);
  });

  it("libera só após o Pix confirmado e recupera o mesmo pedido sob toque duplo e reenvio", async () => {
    vi.useFakeTimers();
    for (const key of ["CLIENT_ID", "CERT_B64", "KEY_B64", "ACCOUNT_LABEL", "API_URL", "RECEIVER_KEY"])
      vi.stubEnv("DELIVERY_PIX_" + key, "sandbox-key");
    try {
      const { t, context, input } = await fixture();
      const q = await quotes(t, context, input);
      await seedCatalogSettings(t, true);
      type PixId = Id<"catalogCheckoutPayments">;
      const start = makeFunctionReference<"mutation", FunctionArgs<typeof api.catalog.requests.submit>, PixId>("catalog/checkoutOnline:startPix");
      const observe = makeFunctionReference<"mutation", { id: PixId; kind: "paid" | "pending";
        endToEndId?: string; paidAt?: number; payload?: string; expiresAt?: number }>("catalog/checkoutOnline:observe");
      const args = submission(context, q, 100, { ...credit, method: "pix" });
      const id = await t.mutation(start, args);
      expect(await t.mutation(start, { ...args, operationId: nonce(101) })).toBe(id);
      await t.mutation(observe, { id, kind: "pending", payload: "000201teste", expiresAt: Date.now() + 60_000 });
      expect(await counts(t)).toEqual({ requests: 0, operations: 0, events: 0 });
      const verified = { id, kind: "paid" as const, endToEndId: "E" + "b".repeat(31), paidAt: Date.now() };
      await t.mutation(observe, verified);
      await t.mutation(observe, verified);
      expect(await counts(t)).toEqual({ requests: 1, operations: 1, events: 1 });
      const saved = await t.query(api.catalog.requests.recover, { credential: customer, operationId: args.operationId });
      expect(saved?.payment).toMatchObject({ method: "pix", onlinePaidAt: verified.paidAt });
      expect(await t.mutation(start, args)).toBe(id);
      await expect(t.mutation(start, { ...args, operationId: nonce(102) })).rejects.toThrow("request_review_required");
    } finally {
      vi.unstubAllEnvs();
      vi.useRealTimers();
    }
  });
});

describe("DEC-CATALOGO-243 — solicitação privada e protocolo", () => {
  it("DEC-CATALOGO-244: falha não consome número e repetição conserva o contador", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input);
    await expect(
      t.mutation(api.catalog.requests.submit, {
        ...submission(context, q),
        expectedTotalCents: 0,
      }),
    ).rejects.toThrow("request_review_required");
    expect(
      await t.run((ctx) => ctx.db.query("catalogRequestSequences").collect()),
    ).toEqual([]);
    const first = await t.mutation(
      api.catalog.requests.submit,
      submission(context, q),
    );
    const retry = await t.mutation(api.catalog.requests.submit, {
      ...submission(context, q),
      operationId: nonce(101),
    });
    expect(retry.protocol).toBe(first.protocol);
    expect(
      (
        await t.run((ctx) => ctx.db.query("catalogRequestSequences").collect())
      )[0].nextNumber,
    ).toBe(2);
  });
  it("DEC-CATALOGO-244: expansão de dígitos conserva sequência sem truncar ou reiniciar", async () => {
    const { t, context, input } = await fixture(),
      q1 = await quotes(t, context, input),
      q2 = await quotes(t, context, input, 2);
    await t.run((ctx) =>
      ctx.db.insert("catalogRequestSequences", {
        unit: "matriz",
        nextNumber: 999999,
        updatedAt: Date.now(),
      }),
    );
    expect(
      (await t.mutation(api.catalog.requests.submit, submission(context, q1)))
        .protocol,
    ).toBe("#999999");
    expect(
      (
        await t.mutation(
          api.catalog.requests.submit,
          submission(context, q2, 101),
        )
      ).protocol,
    ).toBe("#1000000");
  });
  it("DEC-CATALOGO-244: solicitação legada sem número conserva identidade técnica", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input);
    const saved = await t.mutation(
      api.catalog.requests.submit,
      submission(context, q),
    );
    await t.run((ctx) =>
      ctx.db.patch(saved.requestId, { protocolNumber: undefined }),
    );
    expect(
      (
        await t.query(api.catalog.requests.read, {
          credential: customer,
          requestId: saved.requestId,
        })
      )?.protocol,
    ).toBe(String(saved.requestId));
  });
  it("grava snapshot integral com autoria e protocolo sem tocar tabelas anteriores", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input);
    const oldTables = Object.keys(schema.tables).filter(
      (name) =>
        ![
          "catalogOrderRequests",
          "catalogRequestOperations",
          "catalogOrderRequestEvents",
          "catalogRequestSequences",
        ].includes(name),
    ) as TableNames[];
    const state = () =>
      t.run(async (ctx) =>
        Object.fromEntries(
          await Promise.all(
            oldTables.map(async (table) => [
              table,
              await ctx.db.query(table).collect(),
            ]),
          ),
        ),
      );
    const before = await state(),
      saved = await t.mutation(
        api.catalog.requests.submit,
        submission(context, q),
      );
    expect(saved).toMatchObject({
      version: 1,
      unit: "matriz",
      status: "aguardando_atendente",
      contextVersion: context.version,
      contact: context.contact,
      bag: q.bag,
      delivery: q.delivery,
      subtotalCents: q.bag.subtotalCents,
      deliveryCents: q.delivery.amountCents,
      totalCents: q.bag.subtotalCents! + q.delivery.amountCents,
      origin: "catalog",
      payment: { ...credit, collectionAt: "delivery", changeCents: null },
    });
    expect(saved.protocol).toBe("#000001");
    expect(saved.submittedAt).toBeGreaterThan(0);
    expect(await state()).toEqual(before);
    const events = await t.run((ctx) =>
      ctx.db.query("catalogOrderRequestEvents").collect(),
    );
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      requestId: saved.requestId,
      actor: { kind: "customer_context", contextId: context.contextId },
      version: 1,
      timestamp: saved.submittedAt,
      previousStatus: null,
      nextStatus: "aguardando_atendente",
    });
    expect(await counts(t)).toEqual({ requests: 1, operations: 1, events: 1 });
  });
  it.each(["credit", "debit"] as const)(
    "%s é preferência presencial, inclusive para retirada",
    async (method) => {
      const { t, context, input } = await fixture(),
        q = await quotes(t, context, input, 1, "pickup");
      const saved = await t.mutation(
        api.catalog.requests.submit,
        submission(context, q, 100, { ...credit, method }),
      );
      expect(saved.delivery.destination).toBeNull();
      expect(saved.deliveryCents).toBe(0);
      expect(saved.totalCents).toBe(saved.subtotalCents);
      expect(saved.payment).toEqual({
        method,
        cashChange: null,
        cashTenderCents: null,
        collectionAt: "counter",
        changeCents: null,
      });
      expect(
        (
          await t.query(api.catalog.customerContexts.read, {
            credential: customer,
          })
        )?.addresses,
      ).toEqual(context.addresses);
    },
  );
  it("dinheiro com troco guarda a previsão sem transformar cédulas em total devido", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input);
    const saved = await t.mutation(
      api.catalog.requests.submit,
      submission(context, q, 100, {
        method: "cash",
        cashChange: "change",
        cashTenderCents: 10000,
      }),
    );
    expect(saved.payment.changeCents).toBe(10000 - saved.totalCents);
    expect(saved.totalCents).toBe(
      q.bag.subtotalCents! + q.delivery.amountCents,
    );
  });
  it("dinheiro exato aceita cadastro sem CPF e mantém o vínculo privado da lista de clientes", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input);
    const saved = await t.mutation(
      api.catalog.requests.submit,
      submission(context, q, 100, {
        method: "cash",
        cashChange: "exact",
        cashTenderCents: null,
      }),
    );
    const contextRow = (await t.run((ctx) => ctx.db.get(context.contextId)))!;
    const requestRow = (await t.run((ctx) => ctx.db.get(saved.requestId)))!;
    expect(requestRow.registrationId).toBe(contextRow.registrationId);
    expect(saved.payment.changeCents).toBe(0);
  });
  it.each([
    { method: "cash", cashChange: null, cashTenderCents: null },
    { method: "cash", cashChange: "exact", cashTenderCents: 10000 },
    { method: "cash", cashChange: "change", cashTenderCents: null },
    { method: "cash", cashChange: "change", cashTenderCents: 1 },
    { method: "cash", cashChange: "change", cashTenderCents: 10000.1 },
    {
      method: "cash",
      cashChange: "change",
      cashTenderCents: Number.MAX_SAFE_INTEGER + 1,
    },
    { method: "credit", cashChange: "change", cashTenderCents: 10000 },
    { method: "pix", cashChange: null, cashTenderCents: 10000 },
  ] satisfies RequestPaymentInput[])(
    "recusa preferência/troco inválidos sem registro parcial: %j",
    async (payment) => {
      const { t, context, input } = await fixture(),
        q = await quotes(t, context, input);
      await expect(
        t.mutation(
          api.catalog.requests.submit,
          submission(context, q, 100, payment),
        ),
      ).rejects.toThrow("request_payment_invalid");
      expect(await counts(t)).toEqual({
        requests: 0,
        operations: 0,
        events: 0,
      });
    },
  );
  it("recusa total adulterado e chave inválida sem solicitação ou evento", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q);
    await expect(
      t.mutation(api.catalog.requests.submit, {
        ...args,
        expectedTotalCents: 1,
      }),
    ).rejects.toThrow("request_review_required");
    await expect(
      t.mutation(api.catalog.requests.submit, {
        ...args,
        operationId: "curta",
      }),
    ).rejects.toThrow("request_invalid_operation");
    expect(await counts(t)).toEqual({ requests: 0, operations: 0, events: 0 });
  });
  it.each(["bag", "delivery"] as const)(
    "exige confirmação da cotação de %s",
    async (field) => {
      const { t, context, input } = await fixture(),
        q = await quotes(t, context, input);
      await t.run((ctx) =>
        ctx.db.patch(field === "bag" ? q.bag.quoteId : q.delivery.quoteId, {
          confirmedAt: undefined,
        }),
      );
      await expect(
        t.mutation(api.catalog.requests.submit, submission(context, q)),
      ).rejects.toThrow(
        field === "bag" ? "bag_review_required" : "delivery_review_required",
      );
      expect(await counts(t)).toEqual({
        requests: 0,
        operations: 0,
        events: 0,
      });
    },
  );
  it("mudança de preço ou composição antes de enviar exige revisão", async () => {
    const { t, context, input, product } = await fixture(),
      q = await quotes(t, context, input);
    await t.run((ctx) =>
      ctx.db.patch(product._id, {
        description: "Composição atualizada",
        basePrice: product.basePrice! + 1,
      }),
    );
    await expect(
      t.mutation(api.catalog.requests.submit, submission(context, q)),
    ).rejects.toThrow("bag_review_required");
    expect(await counts(t)).toEqual({ requests: 0, operations: 0, events: 0 });
  });
  it("bloqueio de disponibilidade entre revisão e gravação impede envio", async () => {
    const { t, context, input, product } = await fixture(),
      q = await quotes(t, context, input);
    await t.run((ctx) =>
      ctx.db.insert("productUnitAvailability", {
        productId: product._id,
        unit: "matriz",
        active: true,
        available: false,
        temporarilyUnavailable: false,
        version: "blocked",
        createdAt: "test",
        updatedAt: "test",
      }),
    );
    await expect(
      t.mutation(api.catalog.requests.submit, submission(context, q)),
    ).rejects.toThrow("bag_review_required");
    expect(await counts(t)).toEqual({ requests: 0, operations: 0, events: 0 });
  });
  it("nova configuração de entrega exige reconfirmação mesmo com a mesma sacola", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input);
    await t.run((ctx) =>
      ctx.db.insert("catalogDeliverySettings", {
        unit: "matriz",
        version: 2,
        urbanCents: 400,
        ruralCents: 600,
        updatedAt: Date.now(),
      }),
    );
    await expect(
      t.mutation(api.catalog.requests.submit, submission(context, q)),
    ).rejects.toThrow("delivery_review_required");
    expect(await counts(t)).toEqual({ requests: 0, operations: 0, events: 0 });
  });
  it("cadastro alterado impede envio antigo e exige novas cotações", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input);
    const updated = await t.mutation(api.catalog.customerContexts.save, {
      credential: customer,
      expectedVersion: context.version,
      data: {
        contact: { ...context.contact, name: "Outro nome" },
        addresses: context.addresses,
        selectedAddressId: context.selectedAddressId,
      },
    });
    await expect(
      t.mutation(api.catalog.requests.submit, submission(context, q)),
    ).rejects.toThrow("customer_context_conflict");
    await expect(
      t.mutation(api.catalog.requests.submit, {
        ...submission(context, q),
        expectedContextVersion: updated.version,
      }),
    ).rejects.toThrow("bag_review_required");
    expect(await counts(t)).toEqual({ requests: 0, operations: 0, events: 0 });
  });
  it("resposta perdida recupera protocolo e snapshot após mudanças de cadastro e preços", async () => {
    const { t, context, input, product } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q);
    const saved = await t.mutation(api.catalog.requests.submit, args);
    await t.mutation(api.catalog.customerContexts.save, {
      credential: customer,
      expectedVersion: context.version,
      data: {
        contact: { ...context.contact, name: "Nome novo" },
        addresses: [{ ...address, logradouro: "Rua nova" }, rural],
        selectedAddressId: address.id,
      },
    });
    await t.run((ctx) =>
      ctx.db.patch(product._id, { basePrice: 90, description: "Nova receita" }),
    );
    expect(await t.mutation(api.catalog.requests.submit, args)).toEqual(saved);
    expect(
      await t.query(api.catalog.requests.recover, {
        credential: customer,
        operationId: args.operationId,
      }),
    ).toEqual(saved);
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: saved.requestId,
      }),
    ).toEqual(saved);
    expect(saved.delivery.destination).toEqual(address);
    expect(await counts(t)).toEqual({ requests: 1, operations: 1, events: 1 });
  });
  it("mesma chave com conteúdo diferente é conflito e não sobrescreve snapshot", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q);
    const saved = await t.mutation(api.catalog.requests.submit, args);
    await expect(
      t.mutation(api.catalog.requests.submit, {
        ...args,
        payment: { ...credit, method: "debit" },
      }),
    ).rejects.toThrow("request_operation_conflict");
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: saved.requestId,
      }),
    ).toEqual(saved);
    expect(await counts(t)).toEqual({ requests: 1, operations: 1, events: 1 });
  });
  it("valores não finitos não se confundem com null no recibo da operação", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q);
    const saved = await t.mutation(api.catalog.requests.submit, args);
    for (const value of [NaN, Infinity, -Infinity])
      await expect(
        t.mutation(api.catalog.requests.submit, {
          ...args,
          payment: { ...credit, cashTenderCents: value },
        }),
      ).rejects.toThrow("request_operation_conflict");
    expect(await t.mutation(api.catalog.requests.submit, args)).toEqual(saved);
    expect(await counts(t)).toEqual({ requests: 1, operations: 1, events: 1 });
  });
  it("outra chave para a mesma revisão recupera a solicitação e reserva o recibo sem duplicar evento", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q);
    const saved = await t.mutation(api.catalog.requests.submit, args),
      retry = { ...args, operationId: nonce(101) };
    expect(await t.mutation(api.catalog.requests.submit, retry)).toEqual(saved);
    expect(await t.mutation(api.catalog.requests.submit, retry)).toEqual(saved);
    await expect(
      t.mutation(api.catalog.requests.submit, {
        ...retry,
        expectedTotalCents: 1,
      }),
    ).rejects.toThrow("request_operation_conflict");
    await expect(
      t.mutation(api.catalog.requests.submit, {
        ...args,
        operationId: nonce(102),
        payment: { ...credit, method: "debit" },
      }),
    ).rejects.toThrow("request_review_required");
    expect(await counts(t)).toEqual({ requests: 1, operations: 2, events: 1 });
  });
  it("tentativas concorrentes da mesma revisão não criam duas solicitações", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q);
    const results = await Promise.all([
      t.mutation(api.catalog.requests.submit, args),
      t.mutation(api.catalog.requests.submit, {
        ...args,
        operationId: nonce(101),
      }),
      t.mutation(api.catalog.requests.submit, args),
    ]);
    expect(
      results.every((result) => result.requestId === results[0].requestId),
    ).toBe(true);
    expect(await counts(t)).toEqual({ requests: 1, operations: 2, events: 1 });
  });
  it("nova compra com novas cotações pode criar nova solicitação com os mesmos produtos", async () => {
    const { t, context, input } = await fixture(),
      q1 = await quotes(t, context, input),
      q2 = await quotes(t, context, input, 2);
    const first = await t.mutation(
        api.catalog.requests.submit,
        submission(context, q1, 100),
      ),
      second = await t.mutation(
        api.catalog.requests.submit,
        submission(context, q2, 101),
      );
    expect(second.protocol).not.toBe(first.protocol);
    expect([first.protocol, second.protocol]).toEqual(["#000001", "#000002"]);
    expect(await counts(t)).toEqual({ requests: 2, operations: 2, events: 2 });
  });
  it("outro contexto com o mesmo telefone não lê ou recupera a solicitação nem usa cotações alheias", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q),
      saved = await t.mutation(api.catalog.requests.submit, args);
    await t.mutation(api.catalog.customerContexts.open, {
      credential: other,
      initialData: {
        contact: context.contact,
        addresses: context.addresses,
        selectedAddressId: context.selectedAddressId,
      },
    });
    expect(
      await t.query(api.catalog.requests.read, {
        credential: other,
        requestId: saved.requestId,
      }),
    ).toBeNull();
    expect(
      await t.query(api.catalog.requests.recover, {
        credential: other,
        operationId: args.operationId,
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.catalog.requests.submit, { ...args, credential: other }),
    ).rejects.toThrow("bag_review_required");
    expect(await counts(t)).toEqual({ requests: 1, operations: 1, events: 1 });
  });
  it("contexto ausente ou revogado não envia, lê ou recupera; registros anteriores permanecem", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q);
    await expect(
      t.mutation(api.catalog.requests.submit, { ...args, credential: other }),
    ).rejects.toThrow("customer_context_unavailable");
    const saved = await t.mutation(api.catalog.requests.submit, args);
    await t.mutation(api.catalog.customerContexts.revoke, {
      credential: customer,
    });
    await expect(t.mutation(api.catalog.requests.submit, args)).rejects.toThrow(
      "customer_context_unavailable",
    );
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: saved.requestId,
      }),
    ).toBeNull();
    expect(
      await t.query(api.catalog.requests.recover, {
        credential: customer,
        operationId: args.operationId,
      }),
    ).toBeNull();
    expect(await counts(t)).toEqual({ requests: 1, operations: 1, events: 1 });
  });
  it("recusa vínculo cadastral de outro cliente e não expõe CPF ou credenciais no recibo/evento", async () => {
    const { t, context, input } = await fixture(),
      q = await quotes(t, context, input),
      args = submission(context, q);
    const ctxRow = (await t.run((ctx) => ctx.db.get(context.contextId)))!;
    await t.run((ctx) =>
      ctx.db.patch(ctxRow.registrationId!, { cpf: "52998224725" }),
    );
    const saved = await t.mutation(api.catalog.requests.submit, args);
    const events = await t.run((ctx) =>
      ctx.db.query("catalogOrderRequestEvents").collect(),
    );
    const publicData = JSON.stringify([saved, events]);
    expect(publicData).not.toContain("52998224725");
    expect(publicData).not.toContain(customer);
    for (const key of [
      "contextId",
      "registrationId",
      "fingerprint",
      "credentialHash",
      "operationId",
    ])
      expect(saved).not.toHaveProperty(key);
    await t.run((ctx) =>
      ctx.db.patch(ctxRow.registrationId!, { catalogContextId: undefined }),
    );
    const next = await quotes(t, context, input, 2);
    await expect(
      t.mutation(api.catalog.requests.submit, submission(context, next, 101)),
    ).rejects.toThrow("request_invalid_registration");
    expect(await counts(t)).toEqual({ requests: 1, operations: 1, events: 1 });
  });
  it("preserva metades, retiradas, borda e observação da pizza no snapshot enviado", async () => {
    const { t, context, products, input } = await fixture();
    const configs = await t.run((ctx) =>
      ctx.db.query("pizzaConfigurations").collect(),
    );
    const flavors = products.filter((p) =>
      configs.some((c) => c.productId === p._id && c.pizzaKind === "salgada"),
    );
    expect(flavors.length).toBeGreaterThan(1);
    const links = await t.run((ctx) =>
      ctx.db
        .query("productComplementGroups")
        .withIndex("by_product_active_order", (q) =>
          q.eq("productId", flavors[0]._id).eq("active", true),
        )
        .collect(),
    );
    const removalLink = links.find(
      (link) => link.rules?.interactionType === "removal",
    )!;
    const removable = await t.run((ctx) =>
      ctx.db
        .query("complementItems")
        .withIndex("by_group_active_order", (q) =>
          q.eq("groupId", removalLink.groupId).eq("active", true),
        )
        .collect(),
    );
    await t.run(async (ctx) => {
      const fields = {
        active: true,
        displayOrder: 0,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      };
      const border = await ctx.db.insert("commercialUpgrades", {
        ...fields,
        documentKey: "test-border",
        name: "Borda Catupiry",
        price: 8,
        priceStatus: "confirmado",
        operationalStatus: "ativo",
      });
      await ctx.db.insert("productUpgrades", {
        ...fields,
        productId: flavors[0]._id,
        upgradeId: border,
      });
      const group = await ctx.db.insert("complementGroups", {
        ...fields,
        documentKey: "test-pizza-extras",
        name: "Adicionais",
        minSelections: 0,
        maxSelections: 2,
        required: false,
      });
      await ctx.db.insert("productComplementGroups", {
        ...fields,
        productId: flavors[0]._id,
        groupId: group,
        rules: { pizzaAddonScope: "global" },
      });
      await ctx.db.insert("complementItems", {
        ...fields,
        groupId: group,
        documentKey: "test-bacon",
        name: "Bacon",
        price: 6,
        priceStatus: "confirmado",
        sellable: true,
        maxQuantity: 2,
      });
    });
    const pizzaInput: BagInput = {
      ...input,
      productKey: flavors[0].documentKey!,
      itemKey: "pizza",
      quantity: 1,
      expectedUnitCents: -1,
      note: "Cortar em oito",
      complements: [
        { key: "flavor1:test-bacon", quantity: 1 },
        { key: "flavor2:test-bacon", quantity: 2 },
      ],
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: [flavors[0].documentKey!, flavors[1].documentKey!],
        borderKey: "test-border",
        removed: { flavor1: [removable[0].name], flavor2: [] },
        previewComplements: [],
      },
    };
    const q = await quotes(t, context, pizzaInput),
      saved = await t.mutation(
        api.catalog.requests.submit,
        submission(context, q),
      );
    expect(saved.bag).toEqual(q.bag);
    expect(saved.bag.items[0].pizza?.flavors[0].removals[0].name).toBe(
      removable[0].name,
    );
    expect(saved.bag.items[0].pizza?.flavors[1].removals).toEqual([]);
    expect(saved.bag.items[0].pizza?.border).toMatchObject({
      name: "Borda Catupiry",
      amountCents: 800,
    });
    expect(saved.bag.items[0].complements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: "flavor1",
          name: "Bacon",
          quantity: 1,
        }),
        expect.objectContaining({
          scope: "flavor2",
          name: "Bacon",
          quantity: 2,
        }),
      ]),
    );
    expect(saved.bag.items[0].note).toBe("Cortar em oito");
  });
});
