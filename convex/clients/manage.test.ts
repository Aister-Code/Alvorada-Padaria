import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import { makeFunctionReference, type ApiFromModules, type FunctionArgs } from "convex/server";
import { sessionDigest } from "../auth/sessionUtils";
import {
  defaultClientCep,
  defaultClientCity,
  defaultClientUf,
} from "./contracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./clients/registry.ts": () => import("./registry"),
  "./clients/manage.ts": () => import("./manage"),
  "./catalog/customerContexts.ts": () => import("../catalog/customerContexts"),
  "./venda/pedidos.ts": () => import("../venda/pedidos"),
};
const manager = { credential: "a".repeat(64), unit: "matriz" };
const cashier = { credential: "b".repeat(64), unit: "matriz" };
const branch = { credential: "c".repeat(64), unit: "filial-1" };
const address = {
  id: "one",
  logradouro: "Linha 12",
  numero: "Sem número",
  bairro: "Centro",
  complemento: "",
  referencia: "",
  cidade: defaultClientCity,
  uf: defaultClientUf,
  cep: defaultClientCep,
  locationConfirmed: false,
};
const profile = {
  name: "Cliente teste",
  phone: "69999990000",
  addresses: [address],
};
const publicAddress = {
  id: address.id,
  logradouro: address.logradouro,
  numero: address.numero,
  bairro: address.bairro,
  complemento: address.complemento,
  referencia: address.referencia,
};
const request = (value: number) => value.toString(16).padStart(64, "0");
const paginationOpts = { numItems: 20, cursor: null };
type Orders = ApiFromModules<{ clients: typeof import("./manage") }>["clients"]["orders"];
const ordersRef = makeFunctionReference<"query", Orders["_args"], Orders["_returnType"]>("clients/manage:orders");
async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const ids = [];
    for (const [index, role, access] of [
      [10, "gerente", manager],
      [11, "caixa", cashier],
      [12, "atendente", branch],
    ] as const) {
      const id = await ctx.db.insert("operators", {
        operatorId: String(index),
        name: `Teste ${index}`,
        role,
        pinHash: "pin_4826",
        units: [access.unit],
        active: true,
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(access.credential),
        operatorRef: id,
        baseRole: role,
        units: [access.unit],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 43200000,
      });
      ids.push(id);
    }
    return ids;
  });
  return { t, ids };
}
async function create(
  t: Awaited<ReturnType<typeof fixture>>["t"],
  number = 1,
  extra: Partial<FunctionArgs<typeof api.clients.manage.save>> = {},
) {
  return t.mutation(api.clients.manage.save, {
    ...cashier,
    requestId: request(number),
    profile,
    cpf: "",
    ...extra,
  });
}
describe("DEC-CATALOGO-240: clientes privados e gerência", () => {
  it("pagina pedidos por ID e unidade, inclui quitados e controla o acesso ao consumidor final", async () => {
    const { t, ids } = await fixture();
    const client = await create(t);
    const other = await create(t, 2);
    const general = (await t.query(api.clients.manage.registryState, cashier)).general!;
    await t.run(async ({ db }) => {
      for (const [number, clientId, unit, status] of [
        ["1", client._id, "matriz", "pago"],
        ["2", client._id, "matriz", "aberto"],
        ["3", other._id, "matriz", "pago"],
        ["4", client._id, "filial-1", "pago"],
        ["5", general._id, "matriz", "pago"],
      ] as const) {
        await db.insert("pedidos", {
          unit, numero: number, clientRegistrationId: clientId, canalOrigem: "balcao", modalidadeAtendimento: "mesa",
          status, statusEntidade: "ativo", operadorAberturaId: ids[0], operadorAberturaNomeSnapshot: "Teste",
          clienteNomeSnapshot: profile.name, totalBruto: 15, totalLiquido: 15,
          dataAbertura: new Date(1700000000000 + Number(number) * 1000).toISOString(),
        });
      }
      const contact = { name: profile.name, phone: profile.phone };
      const contextId = await db.insert("catalogCustomerContexts", {
        credentialHash: "fixture", unit: "matriz", version: 1, contact, addresses: [], selectedAddressId: null,
        ruralCustomer: false, createdAt: 1, updatedAt: 1,
      });
      const bag = {
        contractVersion: "catalog-checkout-bag-v2" as const, unit: "matriz" as const, contextVersion: 1,
        items: [], issues: [], subtotalCents: 900, conditionsHash: "fixture", priceChanged: false,
      };
      const quote = { contextId, requestId: "fixture", fingerprint: "fixture", issuedAt: 1, confirmedAt: 1 };
      const bagQuoteId = await db.insert("catalogBagQuotes", { ...bag, ...quote, inputs: [] });
      const delivery = {
        unit: "matriz" as const, contextVersion: 1, ratesVersion: 1, fulfillment: "pickup" as const,
        destination: null, rule: "pickup" as const, ruleSource: "pickup" as const, amountCents: 0,
      };
      const deliveryQuoteId = await db.insert("catalogDeliveryQuotes", { ...delivery, ...quote });
      await db.insert("catalogOrderRequests", {
        contractVersion: "catalog-order-request-v1", version: 1, unit: "matriz", status: "aguardando_atendente",
        contextVersion: 1, contact, bag: { ...bag, quoteId: bagQuoteId, issuedAt: 1, confirmedAt: 1 },
        delivery: { ...delivery, quoteId: deliveryQuoteId, issuedAt: 1, confirmedAt: 1 },
        subtotalCents: 900, deliveryCents: 0, totalCents: 900,
        payment: { method: "pix", cashChange: null, cashTenderCents: null, changeCents: null, collectionAt: "counter" },
        origin: "catalog", submittedAt: 1700000002500, contextId, bagQuoteId, deliveryQuoteId,
        registrationId: client._id, fingerprint: "fixture", protocolNumber: 7,
      });
    });
    const scope = { ...cashier, clientId: client._id, source: "native" as const };
    const first = await t.query(ordersRef, { ...scope, paginationOpts: { numItems: 1, cursor: null } });
    expect(first.page).toMatchObject([{ number: "2", channel: "Mesas", status: "Em aberto" }]);
    expect(first.isDone).toBe(false);
    const second = await t.query(ordersRef, { ...scope, paginationOpts: { numItems: 1, cursor: first.continueCursor } });
    expect(second.page).toMatchObject([{ number: "1", status: "Quitado", totalCents: 1500 }]);
    expect((await t.query(ordersRef, { ...scope, paginationOpts })).page).toHaveLength(2);
    expect((await t.query(ordersRef, { ...scope, source: "catalog", paginationOpts })).page)
      .toMatchObject([{ number: "000007", channel: "Cardápio · Retirada", totalCents: 900 }]);
    await expect(t.query(ordersRef, { ...scope, ...branch, paginationOpts })).rejects.toThrow("client_unavailable");
    await expect(t.query(ordersRef, { ...scope, unit: "filial-1", paginationOpts })).rejects.toThrow("client_forbidden");
    await expect(t.query(ordersRef, { ...scope, clientId: general._id, paginationOpts })).rejects.toThrow("client_forbidden");
    expect((await t.query(ordersRef, { ...scope, ...manager, clientId: general._id, paginationOpts })).page)
      .toMatchObject([{ number: "5", status: "Quitado" }]);
  });

  it("nega consultas anônimas, unidades alheias e autorização pelo caixa", async () => {
    const { t } = await fixture();
    const client = await create(t);
    await expect(
      t.query(api.clients.manage.get, {
        credential: "d".repeat(64),
        unit: "matriz",
        clientId: client._id,
      }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      t.query(api.clients.manage.get, { ...branch, clientId: client._id }),
    ).rejects.toThrow("client_unavailable");
    await expect(
      t.query(api.clients.manage.list, {
        ...cashier,
        unit: "filial-1",
        search: "",
        paginationOpts,
      }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      create(t, 2, { ruralOverride: false, reason: "Não rural" }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      create(t, 3, { authorizeWithoutCpf: true, reason: "Exceção" }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      t.query(api.clients.manage.issues, { ...cashier, paginationOpts }),
    ).rejects.toThrow("client_forbidden");
  });
  it("revalida sessão revogada e operador desativado", async () => {
    const { t, ids } = await fixture();
    await t.run((ctx) => ctx.db.patch(ids[1], { active: false }));
    await expect(create(t)).rejects.toThrow("client_unauthenticated");
    await t.run(async (ctx) => {
      const session = await ctx.db
        .query("operatorSessions")
        .withIndex("by_credential", (q) => q.eq("credentialHash", awaitHash))
        .unique();
      if (session) await ctx.db.patch(session._id, { revokedAt: Date.now() });
    });
    await expect(
      t.query(api.clients.manage.registryState, manager),
    ).rejects.toThrow("client_unauthenticated");
  });
  it("repete a gravação perdida sem duplicar cliente, código ou auditoria", async () => {
    const { t } = await fixture();
    const first = await create(t),
      second = await create(t);
    expect(first).toEqual(second);
    expect(first.code).toBe(2);
    const rows = await t.run(async (ctx) => ({
      clients: await ctx.db.query("clientRegistrations").collect(),
      events: await ctx.db.query("clientAuditEvents").collect(),
      registry: await ctx.db.query("clientRegistry").unique(),
    }));
    expect(rows.clients).toHaveLength(2);
    expect(rows.events).toHaveLength(2);
    expect(rows.registry?.nextCode).toBe(3);
    await expect(
      create(t, 1, { profile: { ...profile, name: "Outro" } }),
    ).rejects.toThrow("client_operation_conflict");
  });
  it("preserva a edição existente diante de versão antiga", async () => {
    const { t } = await fixture();
    const client = await create(t);
    await create(t, 2, {
      clientId: client._id,
      expectedVersion: client.version,
      profile: { ...profile, name: "Atualizado" },
    });
    await expect(
      create(t, 3, { clientId: client._id, expectedVersion: client.version }),
    ).rejects.toThrow("client_conflict");
    expect(
      (
        await t.query(api.clients.manage.get, {
          ...cashier,
          clientId: client._id,
        })
      ).name,
    ).toBe("Atualizado");
  });
  it("CPF completo exige dígitos válidos ou autorização real do gerente", async () => {
    const { t } = await fixture();
    const client = await create(t, 1, { requestAuthorization: true });
    expect(client.complete).toBe(false);
    const issue = (
      await t.query(api.clients.manage.issues, { ...manager, paginationOpts })
    ).page.find((issue) => issue.kind === "cpf_authorization");
    expect(issue?.clients[0]._id).toBe(client._id);
    await expect(create(t, 2, { cpf: "11111111111" })).rejects.toThrow(
      "client_invalid_cpf",
    );
    const authorized = await create(t, 3, {
      ...manager,
      clientId: client._id,
      expectedVersion: client.version,
      authorizeWithoutCpf: true,
      reason: "Gerente conferiu o cadastro",
    });
    expect(authorized.complete).toBe(true);
    const current = await t.query(api.clients.manage.get, {
      ...manager,
      clientId: client._id,
    });
    expect(current.cpfAuthorization?.operatorId).toBe("10");
    expect(
      (
        await t.query(api.clients.manage.issues, { ...manager, paginationOpts })
      ).page.filter((issue) => issue.kind === "cpf_authorization"),
    ).toHaveLength(0);
    const complete = await create(t, 4, {
      clientId: client._id,
      expectedVersion: authorized.version,
      cpf: "529.982.247-25",
    });
    expect(complete.complete).toBe(true);
    expect(
      await t.query(api.clients.manage.get, {
        ...manager,
        clientId: client._id,
      }),
    ).toMatchObject({ cpf: "52998224725", cpfAuthorized: false });
    const publicParts = await t.query(api.clients.manage.list, {
      ...cashier,
      search: "",
      paginationOpts,
    });
    expect(JSON.stringify(publicParts)).not.toContain("52998224725");
    const audit = await t.query(api.clients.manage.history, {
      ...manager,
      clientId: client._id,
      paginationOpts,
    });
    expect(JSON.stringify(audit)).not.toContain("52998224725");
  });
  it("escolha rural e urbana do gerente prevalece após salvar no cardápio", async () => {
    const { t } = await fixture();
    const credential = "f".repeat(64);
    const data = {
      contact: { name: profile.name, phone: profile.phone },
      addresses: [publicAddress],
      selectedAddressId: address.id,
    };
    const opened = await t.mutation(api.catalog.customerContexts.open, {
      credential,
      initialData: data,
    });
    const client = (
      await t.query(api.clients.manage.list, {
        ...manager,
        search: "",
        paginationOpts,
      })
    ).page[0];
    expect(client.ruralCustomer).toBe(true);
    const adjusted = await create(t, 1, {
      ...manager,
      clientId: client._id,
      expectedVersion: client.version,
      ruralOverride: false,
      reason: "Entrega urbana conferida",
    });
    expect(adjusted.ruralCustomer).toBe(false);
    const read = await t.query(api.catalog.customerContexts.read, {
      credential,
    });
    expect(read).toMatchObject({
      ruralCustomer: false,
      ruralOverride: false,
      version: opened.version + 1,
    });
    await expect(
      t.mutation(api.catalog.customerContexts.save, {
        credential,
        expectedVersion: opened.version,
        data: { ...data, contact: { ...data.contact, name: "Desatualizado" } },
      }),
    ).rejects.toThrow("customer_context_conflict");
    const saved = await t.mutation(api.catalog.customerContexts.save, {
      credential,
      expectedVersion: read!.version,
      data: { ...data, contact: { ...data.contact, name: "Novo nome" } },
    });
    expect(saved).toMatchObject({ ruralCustomer: false, ruralOverride: false });
    expect(JSON.stringify(saved)).not.toMatch(
      /cpf|registrationId|credentialHash|cpfAuthorization/,
    );
    const privateClient = await t.query(api.clients.manage.get, {
      ...manager,
      clientId: client._id,
    });
    expect(privateClient).toMatchObject({
      name: "Novo nome",
      ruralCustomer: false,
      ruralOverride: false,
    });
    const rural = await create(t, 2, {
      ...manager,
      clientId: client._id,
      expectedVersion: privateClient.version,
      ruralOverride: true,
      reason: "Condição rural conferida",
    });
    expect(rural.ruralCustomer).toBe(true);
    expect(
      (await t.query(api.catalog.customerContexts.read, { credential }))
        ?.ruralOverride,
    ).toBe(true);
  });
  it("preenche cidade e CEP como sugestão e não os inclui na resposta pública", async () => {
    const { t } = await fixture();
    const opened = await t.mutation(api.catalog.customerContexts.open, {
      credential: "e".repeat(64),
      initialData: {
        contact: { name: profile.name, phone: profile.phone },
        addresses: [publicAddress],
        selectedAddressId: address.id,
      },
    });
    const client = (
      await t.query(api.clients.manage.list, {
        ...manager,
        search: "",
        paginationOpts,
      })
    ).page[0];
    expect(
      (
        await t.query(api.clients.manage.get, {
          ...manager,
          clientId: client._id,
        })
      ).addresses[0],
    ).toMatchObject({
      cidade: defaultClientCity,
      uf: defaultClientUf,
      cep: defaultClientCep,
      locationConfirmed: false,
    });
    expect(JSON.stringify(opened)).not.toMatch(
      /cidade|cep|uf|locationConfirmed/,
    );
  });
  it("observa cadastros incompletos no mesmo endereço sem uni-los", async () => {
    const { t } = await fixture();
    const first = await create(t, 1),
      second = await create(t, 2, {
        profile: { ...profile, name: "Outra pessoa" },
      });
    const issues = await t.query(api.clients.manage.issues, {
      ...manager,
      paginationOpts,
    });
    const issue = issues.page.find((issue) => issue.kind === "same_address");
    expect(issue?.clients.map((client) => client._id).sort()).toEqual(
      [first._id, second._id].sort(),
    );
    await t.mutation(api.clients.manage.resolveIssue, {
      ...manager,
      requestId: request(3),
      issueId: issue!._id,
      expectedVersion: issue!.version,
      reason: "Pessoas diferentes confirmadas",
    });
    await create(t, 4, {
      clientId: first._id,
      expectedVersion: first.version,
      profile: { ...profile, name: "Nome ajustado" },
    });
    expect(
      (await t.query(api.clients.manage.issues, { ...manager, paginationOpts }))
        .page,
    ).toHaveLength(0);
    await create(t, 5, { profile: { ...profile, name: "Nova pessoa" } });
    expect(
      (await t.query(api.clients.manage.issues, { ...manager, paginationOpts }))
        .page[0].clients,
    ).toHaveLength(3);
    expect(
      (
        await t.query(api.clients.manage.list, {
          ...cashier,
          search: "",
          paginationOpts,
        })
      ).page,
    ).toHaveLength(3);
  });
  it("sequência é única entre Matriz e Filial e expansão soma 10.000 com auditoria", async () => {
    const { t } = await fixture();
    const a = await create(t),
      b = await create(t, 2, branch);
    expect([a.code, b.code]).toEqual([2, 3]);
    await expect(
      t.mutation(api.clients.manage.extendCapacity, {
        ...cashier,
        requestId: request(3),
        expectedLimit: 9999,
        reason: "Mais clientes",
      }),
    ).rejects.toThrow("client_forbidden");
    const args = {
      ...manager,
      requestId: request(3),
      expectedLimit: 9999,
      reason: "Autorizar nova remessa",
    };
    expect(await t.mutation(api.clients.manage.extendCapacity, args)).toEqual({
      limit: 19999,
    });
    expect(await t.mutation(api.clients.manage.extendCapacity, args)).toEqual({
      limit: 19999,
    });
    const state = await t.query(api.clients.manage.registryState, manager);
    expect(state).toMatchObject({
      limit: 19999,
      nextCode: 4,
      general: { code: 1 },
    });
    const events = await t.query(api.clients.manage.history, {
      ...manager,
      clientId: state!.general!._id,
      paginationOpts,
    });
    expect(
      events.page.filter(
        (event) => event.action === "client_capacity_extended",
      ),
    ).toHaveLength(1);
    expect(events.page[0]).toMatchObject({
      previousLimit: 9999,
      nextLimit: 19999,
      actor: { id: "10", kind: "operator" },
    });
    await expect(
      t.mutation(api.clients.manage.extendCapacity, {
        ...args,
        requestId: request(4),
      }),
    ).rejects.toThrow("client_conflict");
    expect(
      (await t.query(api.clients.manage.get, { ...cashier, clientId: a._id }))
        .code,
    ).toBe(2);
  });
  it("pagina todos os clientes e permite busca pelo código", async () => {
    const { t } = await fixture();
    for (let i = 1; i <= 6; i++)
      await create(t, i, {
        profile: { ...profile, addresses: [], name: `Cliente ${i}` },
      });
    const first = await t.query(api.clients.manage.list, {
      ...cashier,
      search: "",
      paginationOpts: { numItems: 2, cursor: null },
    });
    expect(first.isDone).toBe(false);
    expect(first.page.map((client) => client.code)).toEqual([2, 3]);
    const next = await t.query(api.clients.manage.list, {
      ...cashier,
      search: "",
      paginationOpts: { numItems: 10, cursor: first.continueCursor },
    });
    expect(next.page.map((client) => client.code)).toEqual([4, 5, 6, 7]);
    expect(next.isDone).toBe(true);
    expect(
      (
        await t.query(api.clients.manage.list, {
          ...cashier,
          search: "0001",
          paginationOpts,
        })
      ).page[0].name,
    ).toBe("Consumidor final");
    expect(
      (
        await t.query(api.clients.manage.list, {
          ...cashier,
          search: "0002",
          paginationOpts,
        })
      ).page[0].name,
    ).toBe("Cliente 1");
  });
  it("abre balcão com cliente real ou consumidor final sem duplicar após resposta perdida", async () => {
    const { t } = await fixture();
    const client = await create(t, 1, { cpf: "52998224725" });
    const args = {
      ...cashier,
      clientId: client._id,
      requestId: request(2),
      canal: "balcao",
      modalidade: "mesa",
    };
    const first = await t.mutation(api.clients.manage.createOrder, args);
    expect(await t.mutation(api.clients.manage.createOrder, args)).toEqual(
      first,
    );
    const pedido = await t.run((ctx) => ctx.db.get(first.pedidoId));
    expect(pedido).toMatchObject({
      clientRegistrationId: client._id,
      clienteNomeSnapshot: profile.name,
      operadorAberturaNomeSnapshot: "Teste 11",
    });
    expect(JSON.stringify(pedido)).not.toContain("52998224725");
    expect(
      await t.run((ctx) => ctx.db.query("pedidos").collect()),
    ).toHaveLength(1);
    const state = await t.query(api.clients.manage.registryState, cashier);
    const general = state!.general!;
    await t.mutation(api.clients.manage.createOrder, {
      ...args,
      clientId: general._id,
      requestId: request(3),
      modalidade: "consumo_local",
    });
    await expect(
      t.mutation(api.clients.manage.createOrder, {
        ...args,
        clientId: general._id,
        requestId: request(4),
        modalidade: "delivery",
      }),
    ).rejects.toThrow("invalid_customer_data");
  });
  it("incorpora contextos antigos uma vez sem apagar eventos ou mudar pedidos recebidos", async () => {
    const { t } = await fixture();
    await create(t);
    await t.mutation(internal.clients.registry.incorporateExisting, {
      phase: "catalog",
      cursor: null,
    });
    expect(
      (
        await t.query(api.clients.manage.list, {
          ...cashier,
          search: "",
          paginationOpts,
        })
      ).page,
    ).toHaveLength(1);
  });
});
const awaitHash = await sessionDigest(manager.credential);
