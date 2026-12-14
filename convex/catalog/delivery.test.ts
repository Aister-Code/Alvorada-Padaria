import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { requireConfirmedDeliveryQuote } from "./delivery";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/delivery.ts": () => import("./delivery"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
};
const manager = "a".repeat(64),
  cashier = "b".repeat(64),
  branch = "c".repeat(64),
  customer = "d".repeat(64),
  other = "e".repeat(64);
const requestId = (n: number) => n.toString(16).padStart(64, "0");
const address = {
  id: "urban",
  logradouro: "Rua Um",
  numero: "10",
  bairro: "Centro",
  complemento: "",
  referencia: "",
};
const rural = { ...address, id: "rural", logradouro: "Chácara 2" };
async function fixture(
  addresses = [address],
  selectedAddressId = addresses[0]?.id ?? null,
) {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    for (const [token, role, unit, id] of [
      [manager, "gerente", "matriz", "10"],
      [cashier, "caixa", "matriz", "11"],
      [branch, "gerente", "filial-1", "12"],
    ]) {
      const ref = await ctx.db.insert("operators", {
        operatorId: id,
        name: `Teste ${id}`,
        role,
        units: [unit],
        active: true,
        pinHash: "pin_4826",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(token),
        operatorRef: ref,
        baseRole: role,
        units: [unit],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 43200000,
      });
    }
  });
  const saved = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
      contact: { name: "Cliente teste", phone: "69999990000" },
      addresses,
      selectedAddressId,
    },
  });
  return { t, saved };
}
const settings = {
  credential: manager,
  unit: "matriz",
  requestId: requestId(1),
  expectedVersion: 1,
  urbanCents: 400,
  ruralCents: 600,
  reason: "Atualização aprovada",
};
const quoteArgs = {
  credential: customer,
  requestId: requestId(2),
  expectedContextVersion: 1,
  fulfillment: "delivery" as const,
  addressId: "urban",
  confirm: true,
  expectedRatesVersion: 1,
  expectedAmountCents: 300,
};

describe("DEC-CATALOGO-241: entrega confirmada e auditável", () => {
  it("publica apenas valores padrão sem escrever ou expor histórico", async () => {
    const { t } = await fixture();
    expect(await t.query(api.catalog.delivery.getRates)).toEqual({
      version: 1,
      urbanCents: 300,
      ruralCents: 500,
    });
    expect(
      await t.run((ctx) => ctx.db.query("catalogDeliverySettings").collect()),
    ).toEqual([]);
  });
  it("gerente da Matriz edita com autoria e motivo e retry não duplica", async () => {
    const { t } = await fixture();
    const result = await t.mutation(api.catalog.delivery.saveRates, settings);
    expect(result).toEqual({ version: 2, urbanCents: 400, ruralCents: 600 });
    expect(await t.mutation(api.catalog.delivery.saveRates, settings)).toEqual(
      result,
    );
    const history = await t.query(api.catalog.delivery.history, {
      credential: manager,
      unit: "matriz",
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(history.page).toHaveLength(1);
    expect(history.page[0]).toMatchObject({
      actorId: "10",
      actorName: "Teste 10",
      reason: settings.reason,
      before: { version: 1, urbanCents: 300 },
      after: result,
    });
    expect(JSON.stringify(history)).not.toContain(manager);
    expect(history.page[0]).not.toHaveProperty("requestId");
    await expect(
      t.mutation(api.catalog.delivery.saveRates, {
        ...settings,
        reason: "Outro motivo",
      }),
    ).rejects.toThrow("delivery_invalid_request");
  });
  it("recusa perfil falso, visitante, caixa, Filial e sessão expirada/revogada", async () => {
    const { t } = await fixture();
    for (const token of [other, cashier, branch]) {
      await expect(
        t.mutation(api.catalog.delivery.saveRates, {
          ...settings,
          credential: token,
        }),
      ).rejects.toThrow();
      await expect(
        t.query(api.catalog.delivery.history, {
          credential: token,
          unit: "matriz",
          paginationOpts: { numItems: 20, cursor: null },
        }),
      ).rejects.toThrow();
    }
    await expect(
      t.mutation(api.catalog.delivery.saveRates, {
        ...settings,
        credential: branch,
        unit: "filial-1",
      }),
    ).rejects.toThrow("delivery_forbidden");
    const session = await t.run((ctx) =>
      ctx.db
        .query("operatorSessions")
        .withIndex("by_credential", (q) => q.eq("credentialHash", ""))
        .collect(),
    );
    expect(session).toEqual([]);
    await t.run(async (ctx) => {
      const hash = await sessionDigest(manager);
      const row = await ctx.db
        .query("operatorSessions")
        .withIndex("by_credential", (q) => q.eq("credentialHash", hash))
        .unique();
      if (row) await ctx.db.patch(row._id, { expiresAt: Date.now() - 1 });
    });
    await expect(
      t.mutation(api.catalog.delivery.saveRates, settings),
    ).rejects.toThrow();
  });
  it("valida centavos motivo versão e concorrência sem sobrescrever", async () => {
    const { t } = await fixture();
    for (const urbanCents of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1])
      await expect(
        t.mutation(api.catalog.delivery.saveRates, { ...settings, urbanCents }),
      ).rejects.toThrow("delivery_invalid_amount");
    await expect(
      t.mutation(api.catalog.delivery.saveRates, { ...settings, reason: " " }),
    ).rejects.toThrow("delivery_reason_required");
    await t.mutation(api.catalog.delivery.saveRates, settings);
    await expect(
      t.mutation(api.catalog.delivery.saveRates, {
        ...settings,
        requestId: requestId(3),
      }),
    ).rejects.toThrow("delivery_settings_conflict");
    expect(await t.query(api.catalog.delivery.getRates)).toEqual({
      version: 2,
      urbanCents: 400,
      ruralCents: 600,
    });
  });
  it("urbano guarda destino regra versões horário e confirmação imutável", async () => {
    const { t, saved } = await fixture();
    const quoted = await t.mutation(api.catalog.delivery.quote, quoteArgs);
    expect(quoted).toMatchObject({
      unit: "matriz",
      destination: address,
      contextVersion: saved.version,
      ratesVersion: 1,
      rule: "urban",
      ruleSource: "customer_condition",
      amountCents: 300,
      confirmedAt: expect.any(Number),
    });
    expect(
      await t.run((ctx) =>
        requireConfirmedDeliveryQuote(ctx, customer, quoted.quoteId),
      ),
    ).toEqual(quoted);
    expect(await t.mutation(api.catalog.delivery.quote, quoteArgs)).toEqual(
      quoted,
    );
    expect(
      await t.run((ctx) => ctx.db.query("catalogDeliveryQuotes").collect()),
    ).toHaveLength(1);
    await t.mutation(api.catalog.delivery.saveRates, settings);
    await expect(
      t.run((ctx) =>
        requireConfirmedDeliveryQuote(ctx, customer, quoted.quoteId),
      ),
    ).rejects.toThrow("delivery_review_required");
    const row = await t.run((ctx) => ctx.db.get(quoted.quoteId));
    expect(row).toMatchObject({
      amountCents: 300,
      destination: address,
      confirmedAt: quoted.confirmedAt,
    });
    expect(JSON.stringify(row)).not.toContain(customer);
    expect(JSON.stringify(row)).not.toContain("cpf");
    expect(await t.run((ctx) => ctx.db.query("pedidos").collect())).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("vendas").collect())).toEqual([]);
  });
  it("rural usa tarifa configurada em todos os endereços do cliente", async () => {
    const { t } = await fixture([address, rural]);
    await t.mutation(api.catalog.delivery.saveRates, settings);
    const quoted = await t.mutation(api.catalog.delivery.quote, {
      ...quoteArgs,
      expectedRatesVersion: 2,
      expectedAmountCents: 600,
    });
    expect(quoted).toMatchObject({
      amountCents: 600,
      rule: "rural",
      destination: address,
    });
  });
  it.each([false, true])(
    "escolha rural %s do gerente prevalece",
    async (ruralOverride) => {
      const { t, saved } = await fixture([address, rural]);
      await t.run((ctx) =>
        ctx.db.patch(saved.contextId, { ruralOverride, version: 2 }),
      );
      const quoted = await t.mutation(api.catalog.delivery.quote, {
        ...quoteArgs,
        expectedContextVersion: 2,
        expectedAmountCents: ruralOverride ? 500 : 300,
      });
      expect(quoted).toMatchObject({
        ruleSource: "manager",
        amountCents: ruralOverride ? 500 : 300,
      });
    },
  );
  it("retirada sem endereço tem taxa zero e não inclui endereço ou contato", async () => {
    const { t } = await fixture([]);
    const quoted = await t.mutation(api.catalog.delivery.quote, {
      ...quoteArgs,
      fulfillment: "pickup",
      addressId: null,
      expectedAmountCents: 0,
    });
    expect(quoted).toMatchObject({
      amountCents: 0,
      destination: null,
      rule: "pickup",
      ruleSource: "pickup",
    });
    expect(JSON.stringify(quoted)).not.toContain("69999990000");
    expect(
      await t.run((ctx) =>
        requireConfirmedDeliveryQuote(ctx, customer, quoted.quoteId),
      ),
    ).toEqual(quoted);
  });
  it("mudança da configuração ou valor adulterado exige nova confirmação", async () => {
    const { t } = await fixture();
    await t.mutation(api.catalog.delivery.saveRates, settings);
    const changed = await t.mutation(api.catalog.delivery.quote, quoteArgs);
    expect(changed).toMatchObject({
      amountCents: 400,
      ratesVersion: 2,
      confirmedAt: null,
    });
    await expect(
      t.run((ctx) =>
        requireConfirmedDeliveryQuote(ctx, customer, changed.quoteId),
      ),
    ).rejects.toThrow("delivery_review_required");
    const confirmed = await t.mutation(api.catalog.delivery.quote, {
      ...quoteArgs,
      requestId: requestId(3),
      expectedRatesVersion: 2,
      expectedAmountCents: 400,
    });
    expect(confirmed.confirmedAt).not.toBeNull();
    const tampered = await t.mutation(api.catalog.delivery.quote, {
      ...quoteArgs,
      requestId: requestId(4),
      expectedRatesVersion: 2,
      expectedAmountCents: 0,
    });
    expect(tampered).toMatchObject({ amountCents: 400, confirmedAt: null });
  });
  it("não confirma destino inexistente não selecionado contexto antigo ou revogado", async () => {
    const { t, saved } = await fixture([address, rural]);
    await expect(
      t.mutation(api.catalog.delivery.quote, {
        ...quoteArgs,
        addressId: "rural",
      }),
    ).rejects.toThrow("invalid_customer_data");
    await expect(
      t.mutation(api.catalog.delivery.quote, {
        ...quoteArgs,
        addressId: "unknown",
      }),
    ).rejects.toThrow("invalid_customer_data");
    const quoted = await t.mutation(api.catalog.delivery.quote, {
      ...quoteArgs,
      expectedAmountCents: 500,
    });
    await t.run((ctx) =>
      ctx.db.patch(saved.contextId, { version: 2, selectedAddressId: "rural" }),
    );
    expect(
      await t.query(api.catalog.delivery.preview, {
        credential: customer,
        fulfillment: "delivery",
        addressId: "urban",
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.catalog.delivery.quote, {
        ...quoteArgs,
        requestId: requestId(9),
      }),
    ).rejects.toThrow("customer_context_conflict");
    await expect(
      t.run((ctx) =>
        requireConfirmedDeliveryQuote(ctx, customer, quoted.quoteId),
      ),
    ).rejects.toThrow();
    await t.mutation(api.catalog.customerContexts.revoke, {
      credential: customer,
    });
    expect(
      await t.query(api.catalog.delivery.preview, {
        credential: customer,
        fulfillment: "pickup",
        addressId: null,
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.catalog.delivery.quote, {
        ...quoteArgs,
        requestId: requestId(10),
        expectedContextVersion: 3,
      }),
    ).rejects.toThrow("customer_context_unavailable");
  });
  it("isola visitante desconhecido e outro cliente inclusive ID de cotação conhecido", async () => {
    const { t } = await fixture();
    const quoted = await t.mutation(api.catalog.delivery.quote, quoteArgs);
    expect(
      await t.query(api.catalog.delivery.preview, {
        credential: other,
        fulfillment: "delivery",
        addressId: "urban",
      }),
    ).toBeNull();
    await t.mutation(api.catalog.customerContexts.open, {
      credential: other,
      initialData: {
        contact: { name: "Outro", phone: "69999990000" },
        addresses: [address],
        selectedAddressId: address.id,
      },
    });
    await expect(
      t.run((ctx) => requireConfirmedDeliveryQuote(ctx, other, quoted.quoteId)),
    ).rejects.toThrow("delivery_review_required");
    await expect(
      t.mutation(api.catalog.delivery.quote, {
        ...quoteArgs,
        expectedAmountCents: 500,
      }),
    ).rejects.toThrow("delivery_invalid_request");
  });
  it("cotação inicial não autoriza envio e configuração não altera dados da Filial", async () => {
    const { t } = await fixture();
    const legacy = await t.run((ctx) =>
      ctx.db.insert("clientes", {
        unit: "filial-1",
        nome: "Preservar",
        telefone: "69999990000",
        statusEntidade: "ativo",
      }),
    );
    const before = await t.run((ctx) => ctx.db.get(legacy));
    const quoted = await t.mutation(api.catalog.delivery.quote, {
      ...quoteArgs,
      confirm: false,
    });
    await expect(
      t.run((ctx) =>
        requireConfirmedDeliveryQuote(ctx, customer, quoted.quoteId),
      ),
    ).rejects.toThrow("delivery_review_required");
    await t.mutation(api.catalog.delivery.saveRates, settings);
    expect(await t.run((ctx) => ctx.db.get(legacy))).toEqual(before);
  });
});
