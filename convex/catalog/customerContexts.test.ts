import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import type { CatalogCustomerData } from "./customerContextContracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
};
const credentialA = "a".repeat(64);
const credentialB = "b".repeat(64);
const unknownCredential = "c".repeat(64);
const urbanAddress = {
  id: "urban",
  logradouro: "Rua Um",
  numero: "10",
  bairro: "Centro",
  complemento: "",
  referencia: "",
};
const ruralAddress = {
  ...urbanAddress,
  id: "rural",
  logradouro: "Linha 12",
  numero: "Sem número",
};
function customerData(): CatalogCustomerData {
  return {
    contact: { name: "Cliente teste", phone: "69999990000" },
    addresses: [{ ...urbanAddress }],
    selectedAddressId: urbanAddress.id,
  };
}

describe("DEC-CATALOGO-237: contexto privado do cliente", () => {
  it("fixa Matriz, guarda apenas digest e reabre sem duplicar ou sobrescrever", async () => {
    const t = convexTest(schema, modules);
    const created = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialA,
      initialData: customerData(),
    });
    expect(created).toEqual({
      contextId: expect.any(String),
      unit: "matriz",
      version: 1,
      ...customerData(),
      ruralCustomer: false,
    });
    expect(
      await t.mutation(api.catalog.customerContexts.open, {
        credential: credentialA,
        initialData: {
          ...customerData(),
          contact: { name: "Não substituir", phone: "1" },
        },
        legacyRuralCustomer: true,
      }),
    ).toEqual(created);
    const [contexts, events] = await t.run(async (ctx) =>
      Promise.all([
        ctx.db.query("catalogCustomerContexts").collect(),
        ctx.db.query("catalogCustomerEvents").collect(),
      ]),
    );
    expect(contexts).toHaveLength(1);
    expect(contexts[0].credentialHash).toMatch(/^[a-f0-9]{64}$/);
    expect(contexts[0].credentialHash).not.toBe(credentialA);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actor: "customer_context",
      kind: "context_created",
      unit: "matriz",
      version: 1,
      nextState: "active",
      after: created,
    });
    expect(JSON.stringify({ created, events })).not.toContain(credentialA);
    expect(JSON.stringify({ created, events })).not.toContain("credentialHash");
  });

  it("isola clientes com o mesmo telefone e não altera cadastros operacionais", async () => {
    const t = convexTest(schema, modules);
    const legacy = await t.run(async (ctx) => {
      const id = await ctx.db.insert("clientes", {
        unit: "filial-1",
        nome: "Cliente legado",
        telefone: customerData().contact.phone,
        statusEntidade: "ativo",
      });
      return ctx.db.get(id);
    });
    const first = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialA,
      initialData: customerData(),
    });
    const second = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialB,
      initialData: {
        contact: customerData().contact,
        addresses: [],
        selectedAddressId: null,
      },
    });
    expect(first.contextId).not.toBe(second.contextId);
    expect(
      await t.query(api.catalog.customerContexts.read, {
        credential: credentialA,
      }),
    ).toEqual(first);
    expect(
      await t.query(api.catalog.customerContexts.read, {
        credential: credentialB,
      }),
    ).toEqual(second);
    await t.mutation(api.catalog.customerContexts.save, {
      credential: credentialA,
      expectedVersion: first.version,
      data: {
        ...customerData(),
        contact: { ...customerData().contact, name: "Correção só do primeiro" },
      },
    });
    await t.mutation(api.catalog.customerContexts.revoke, {
      credential: credentialA,
    });
    expect(
      await t.query(api.catalog.customerContexts.read, {
        credential: credentialB,
      }),
    ).toEqual(second);
    expect(
      await t.query(api.catalog.customerContexts.read, {
        credential: unknownCredential,
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.catalog.customerContexts.save, {
        credential: unknownCredential,
        expectedVersion: 1,
        data: customerData(),
      }),
    ).rejects.toThrow("customer_context_unavailable");
    await t.run(async (ctx) => {
      expect(await ctx.db.query("clientes").collect()).toEqual([legacy]);
      expect(await ctx.db.query("pedidos").collect()).toEqual([]);
      expect(await ctx.db.query("vendas").collect()).toEqual([]);
      expect(await ctx.db.query("operators").collect()).toEqual([]);
    });
  });

  it("não aceita telefone ou ID como credencial nem unidade ou ator enviados pelo cliente", async () => {
    const t = convexTest(schema, modules);
    const created = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialA,
      initialData: customerData(),
    });
    for (const credential of [
      customerData().contact.phone,
      created.contextId,
      "",
      credentialA.toUpperCase(),
    ]) {
      await expect(
        t.query(api.catalog.customerContexts.read, { credential }),
      ).rejects.toThrow("customer_context_unavailable");
    }
    const extraArguments = [
      { credential: credentialA, unit: "filial-1" },
      { credential: credentialA, contextId: created.contextId },
      { credential: credentialA, operatorId: "manager", role: "gerente" },
      { credential: credentialA, phone: customerData().contact.phone },
    ];
    for (const args of extraArguments) {
      await expect(
        t.query(api.catalog.customerContexts.read, args),
      ).rejects.toThrow();
    }
    const invalidOpen = {
      credential: credentialB,
      initialData: customerData(),
      unit: "filial-1",
    };
    await expect(
      t.mutation(api.catalog.customerContexts.open, invalidOpen),
    ).rejects.toThrow();
    expect(
      await t.query(api.catalog.customerContexts.read, {
        credential: credentialA,
      }),
    ).toEqual(created);
    expect(
      await t.run((ctx) => ctx.db.query("catalogCustomerContexts").collect()),
    ).toHaveLength(1);
  });

  it.each(["Linha 12", "Chácara Boa Vista", "Lote 8", "BR-364", "RO 010"])(
    "classifica %s no servidor para todos os endereços e mantém a condição ao editar",
    async (logradouro) => {
      const t = convexTest(schema, modules);
      const created = await t.mutation(api.catalog.customerContexts.open, {
        credential: credentialA,
        initialData: customerData(),
      });
      const data = {
        ...customerData(),
        addresses: [urbanAddress, { ...ruralAddress, logradouro }],
      };
      const saved = await t.mutation(api.catalog.customerContexts.save, {
        credential: credentialA,
        expectedVersion: created.version,
        data,
      });
      expect(saved).toMatchObject({
        version: 2,
        ruralCustomer: true,
        selectedAddressId: urbanAddress.id,
      });
      const edited = await t.mutation(api.catalog.customerContexts.save, {
        credential: credentialA,
        expectedVersion: saved.version,
        data: customerData(),
      });
      expect(edited).toMatchObject({
        version: 3,
        ruralCustomer: true,
        addresses: [urbanAddress],
      });
      const extra = {
        credential: credentialA,
        expectedVersion: edited.version,
        data: customerData(),
        ruralCustomer: false,
        deliveryFeeCents: 0,
      };
      await expect(
        t.mutation(api.catalog.customerContexts.save, extra),
      ).rejects.toThrow();
      expect(
        await t.query(api.catalog.customerContexts.read, {
          credential: credentialA,
        }),
      ).toEqual(edited);
    },
  );

  it("importa condição local anterior apenas na criação e não a reduz", async () => {
    const t = convexTest(schema, modules);
    const created = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialA,
      initialData: customerData(),
      legacyRuralCustomer: true,
    });
    expect(created.ruralCustomer).toBe(true);
    const changed = await t.mutation(api.catalog.customerContexts.save, {
      credential: credentialA,
      expectedVersion: 1,
      data: {
        ...customerData(),
        contact: { ...customerData().contact, name: "Nome corrigido" },
      },
    });
    expect(changed.ruralCustomer).toBe(true);
    const rural = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialB,
      initialData: {
        ...customerData(),
        addresses: [ruralAddress],
        selectedAddressId: ruralAddress.id,
      },
      legacyRuralCustomer: false,
    });
    expect(rural.ruralCustomer).toBe(true);
  });

  it("normaliza espaços, aceita Sem número e mantém campos opcionais sem cidade, UF ou CEP", async () => {
    const t = convexTest(schema, modules);
    const created = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialA,
      initialData: {
        contact: { name: "  Cliente teste  ", phone: " 69999990000 " },
        addresses: [
          {
            ...urbanAddress,
            id: " urban ",
            logradouro: " Rua Um ",
            numero: " Sem número ",
            bairro: " Centro ",
            complemento: "  ",
            referencia: " portão azul ",
          },
        ],
        selectedAddressId: " urban ",
      },
    });
    expect(created.contact).toEqual(customerData().contact);
    expect(created.addresses).toEqual([
      { ...urbanAddress, numero: "Sem número", referencia: "portão azul" },
    ]);
    expect(created.selectedAddressId).toBe(urbanAddress.id);
  });

  it.each([
    { ...customerData(), contact: { name: " ", phone: "69999990000" } },
    { ...customerData(), contact: { name: "Cliente", phone: " " } },
    { ...customerData(), addresses: [{ ...urbanAddress, id: " " }] },
    { ...customerData(), addresses: [{ ...urbanAddress, logradouro: " " }] },
    { ...customerData(), addresses: [{ ...urbanAddress, numero: " " }] },
    { ...customerData(), addresses: [{ ...urbanAddress, bairro: " " }] },
    {
      ...customerData(),
      addresses: [urbanAddress, { ...ruralAddress, id: " urban " }],
    },
    { ...customerData(), selectedAddressId: "missing" },
  ])("recusa dados inválidos sem gravar parcialmente %#", async (data) => {
    const t = convexTest(schema, modules);
    await expect(
      t.mutation(api.catalog.customerContexts.open, {
        credential: credentialB,
        initialData: data,
      }),
    ).rejects.toThrow("invalid_customer_data");
    const created = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialA,
      initialData: customerData(),
    });
    await expect(
      t.mutation(api.catalog.customerContexts.save, {
        credential: credentialA,
        expectedVersion: created.version,
        data,
      }),
    ).rejects.toThrow("invalid_customer_data");
    expect(
      await t.query(api.catalog.customerContexts.read, {
        credential: credentialA,
      }),
    ).toEqual(created);
    expect(
      await t.run((ctx) => ctx.db.query("catalogCustomerEvents").collect()),
    ).toHaveLength(1);
  });

  it("impede sobrescrita por versão antiga e não duplica salvamento após resposta perdida", async () => {
    const t = convexTest(schema, modules);
    const created = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialA,
      initialData: customerData(),
    });
    const data = {
      ...customerData(),
      contact: { ...customerData().contact, name: "Nome corrigido" },
    };
    const saved = await t.mutation(api.catalog.customerContexts.save, {
      credential: credentialA,
      expectedVersion: 1,
      data,
    });
    await expect(
      t.mutation(api.catalog.customerContexts.save, {
        credential: credentialA,
        expectedVersion: 1,
        data: customerData(),
      }),
    ).rejects.toThrow("customer_context_conflict");
    const reorderedData = {
      selectedAddressId: data.selectedAddressId,
      addresses: [
        {
          referencia: "",
          complemento: "",
          bairro: "Centro",
          numero: "10",
          logradouro: "Rua Um",
          id: "urban",
        },
      ],
      contact: { phone: data.contact.phone, name: data.contact.name },
    };
    expect(
      await t.mutation(api.catalog.customerContexts.save, {
        credential: credentialA,
        expectedVersion: 1,
        data: reorderedData,
      }),
    ).toEqual(saved);
    for (const expectedVersion of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      await expect(
        t.mutation(api.catalog.customerContexts.save, {
          credential: credentialA,
          expectedVersion,
          data,
        }),
      ).rejects.toThrow("customer_context_conflict");
    }
    const events = await t.run((ctx) =>
      ctx.db.query("catalogCustomerEvents").collect(),
    );
    expect(events).toHaveLength(2);
    expect(events[1]).toMatchObject({
      before: created,
      after: saved,
      version: 2,
      kind: "customer_data_saved",
      actor: "customer_context",
      previousState: "active",
      nextState: "active",
      timestamp: expect.any(Number),
    });
    expect(
      await t.query(api.catalog.customerContexts.read, {
        credential: credentialA,
      }),
    ).toEqual(saved);
  });

  it("revoga uma vez, bloqueia reabertura e não recupera dados pelo telefone em outro contexto", async () => {
    const t = convexTest(schema, modules);
    const created = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialA,
      initialData: customerData(),
    });
    expect(
      await t.mutation(api.catalog.customerContexts.revoke, {
        credential: credentialA,
      }),
    ).toBeNull();
    expect(
      await t.mutation(api.catalog.customerContexts.revoke, {
        credential: credentialA,
      }),
    ).toBeNull();
    expect(
      await t.mutation(api.catalog.customerContexts.revoke, {
        credential: unknownCredential,
      }),
    ).toBeNull();
    expect(
      await t.query(api.catalog.customerContexts.read, {
        credential: credentialA,
      }),
    ).toBeNull();
    await expect(
      t.mutation(api.catalog.customerContexts.open, {
        credential: credentialA,
        initialData: customerData(),
      }),
    ).rejects.toThrow("customer_context_unavailable");
    await expect(
      t.mutation(api.catalog.customerContexts.save, {
        credential: credentialA,
        expectedVersion: 1,
        data: customerData(),
      }),
    ).rejects.toThrow("customer_context_unavailable");
    const events = await t.run((ctx) =>
      ctx.db.query("catalogCustomerEvents").collect(),
    );
    expect(events).toHaveLength(2);
    expect(events[1]).toMatchObject({
      kind: "context_revoked",
      version: 2,
      before: created,
      previousState: "active",
      nextState: "revoked",
    });
    const second = await t.mutation(api.catalog.customerContexts.open, {
      credential: credentialB,
      initialData: {
        contact: customerData().contact,
        addresses: [],
        selectedAddressId: null,
      },
    });
    expect(second).toMatchObject({
      addresses: [],
      selectedAddressId: null,
      ruralCustomer: false,
    });
    expect(second.contextId).not.toBe(created.contextId);
  });
});
