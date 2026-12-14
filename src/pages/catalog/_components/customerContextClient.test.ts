import { describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import type { CatalogCustomerData } from "@/convex/catalog/customerContextContracts";
import {
  CustomerContextClient,
  type CustomerContextTransport,
} from "./customerContextClient";
import { customerContextCredentialStorageKey } from "./customerContextCredential";

const modules = {
  "./_generated/api.js": () => import("@/convex/_generated/api.js"),
  "./_generated/server.js": () => import("@/convex/_generated/server.js"),
  "./catalog/customerContexts.ts": () =>
    import("@/convex/catalog/customerContexts"),
};
const data = (): CatalogCustomerData => ({
  contact: { name: "Cliente teste", phone: "69999990000" },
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
});
function setup() {
  const t = convexTest(schema, modules);
  const entries = new Map<string, string>();
  const storage = {
    getItem: vi.fn((key: string) => entries.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      entries.set(key, value);
    }),
  };
  const transport: CustomerContextTransport = {
    read: vi.fn((credential) =>
      t.query(api.catalog.customerContexts.read, { credential }),
    ),
    open: vi.fn((credential, initialData, legacyRuralCustomer) =>
      t.mutation(api.catalog.customerContexts.open, {
        credential,
        initialData,
        legacyRuralCustomer,
      }),
    ),
    save: vi.fn((credential, expectedVersion, input) =>
      t.mutation(api.catalog.customerContexts.save, {
        credential,
        expectedVersion,
        data: input,
      }),
    ),
    revoke: vi.fn((credential) =>
      t.mutation(api.catalog.customerContexts.revoke, { credential }),
    ),
  };
  return {
    t,
    transport,
    entries,
    storage,
    create: () => new CustomerContextClient(transport, () => storage, crypto),
  };
}

describe("DEC-CATALOGO-238: integração privada e recuperação", () => {
  it("não cria vínculo ao montar e recupera somente o contexto deste navegador", async () => {
    const { create, transport, t, entries } = setup();
    const first = create();
    expect(await first.load()).toBeNull();
    expect(transport.read).not.toHaveBeenCalled();
    expect(entries.size).toBe(0);
    const saved = await first.save(data(), false);
    expect(saved.unit).toBe("matriz");
    expect(await create().load()).toEqual(saved);
    expect(await t.run((ctx) => ctx.db.query("clientes").collect())).toEqual(
      [],
    );
    expect(await t.run((ctx) => ctx.db.query("pedidos").collect())).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("vendas").collect())).toEqual([]);
  });

  it("persiste credencial antes da chamada e bloqueia tudo se armazenamento falhar", async () => {
    const { create, storage, transport, entries } = setup();
    storage.setItem.mockImplementationOnce(() => {
      throw new Error("storage-blocked");
    });
    await expect(create().save(data(), false)).rejects.toThrow(
      "storage-blocked",
    );
    expect(transport.read).not.toHaveBeenCalled();
    expect(transport.open).not.toHaveBeenCalled();
    const originalRead = transport.read;
    transport.read = vi.fn((credential) => {
      expect(
        JSON.parse(entries.get(customerContextCredentialStorageKey)!)
          .credential,
      ).toBe(credential);
      return originalRead(credential);
    });
    await create().save(data(), false);
  });

  it("criação com resposta perdida é repetida sem novo cadastro ou evento", async () => {
    const { create, transport, t } = setup();
    const original = transport.open;
    transport.open = vi.fn(async (...args: Parameters<typeof original>) => {
      const saved = await original(...args);
      if (vi.mocked(transport.open).mock.calls.length === 1)
        throw new Error("response-lost");
      return saved;
    });
    const client = create();
    await expect(client.save(data(), false)).rejects.toThrow("response-lost");
    expect((await client.save(data(), false)).version).toBe(1);
    await t.run(async (ctx) => {
      expect(
        await ctx.db.query("catalogCustomerContexts").collect(),
      ).toHaveLength(1);
      expect(
        await ctx.db.query("catalogCustomerEvents").collect(),
      ).toHaveLength(1);
    });
  });

  it("edição com resposta perdida repete a mesma versão e não duplica evento", async () => {
    const { create, transport, t } = setup();
    const client = create();
    await client.save(data(), false);
    const original = transport.save;
    transport.save = vi.fn(async (...args: Parameters<typeof original>) => {
      const saved = await original(...args);
      if (vi.mocked(transport.save).mock.calls.length === 1)
        throw new Error("response-lost");
      return saved;
    });
    const changed = {
      ...data(),
      contact: { ...data().contact, name: "Nome corrigido" },
    };
    await expect(client.save(changed, false)).rejects.toThrow("response-lost");
    expect((await client.save(changed, false)).version).toBe(2);
    expect(
      await t.run((ctx) => ctx.db.query("catalogCustomerEvents").collect()),
    ).toHaveLength(2);
  });

  it("mantém versão da aba, bloqueia repetição de conflito e exige consulta explícita", async () => {
    const { create, transport } = setup();
    const first = create();
    await first.save(data(), false);
    const second = create();
    await second.load();
    const changed = {
      ...data(),
      contact: { ...data().contact, name: "Primeira aba" },
    };
    await first.save(changed, false);
    await expect(second.save(data(), false)).rejects.toThrow(
      "customer_context_conflict",
    );
    const calls = vi.mocked(transport.save).mock.calls.length;
    await expect(second.save(data(), false)).rejects.toThrow(
      "customer_context_conflict",
    );
    expect(vi.mocked(transport.save).mock.calls.length).toBe(calls);
    const reviewed = await second.load();
    expect(reviewed?.contact.name).toBe("Primeira aba");
    const result = await second.save(
      {
        ...reviewed!,
        addresses: [{ ...reviewed!.addresses[0], numero: "20" }],
      },
      false,
    );
    expect(result).toMatchObject({
      version: 3,
      contact: { name: "Primeira aba" },
    });
  });

  it("não sobrescreve contexto criado por outra aba antes do primeiro salvamento", async () => {
    const { create, entries, t } = setup();
    const first = create();
    const second = create();
    await first.load();
    await second.save(
      { ...data(), contact: { ...data().contact, name: "Outra aba" } },
      false,
    );
    await expect(first.save(data(), false)).rejects.toThrow(
      "customer_context_conflict",
    );
    const credential = JSON.parse(
      entries.get(customerContextCredentialStorageKey)!,
    ).credential as string;
    expect(
      (await t.query(api.catalog.customerContexts.read, { credential }))
        ?.contact.name,
    ).toBe("Outra aba");
  });

  it("recusa operação paralela sem nova chamada nem segunda confirmação", async () => {
    const { create, transport } = setup();
    let finish: (() => void) | undefined;
    const waiting = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const original = transport.open;
    transport.open = vi.fn(async (...args: Parameters<typeof original>) => {
      await waiting;
      return original(...args);
    });
    const client = create();
    const save = client.save(data(), false);
    await expect(client.save(data(), false)).rejects.toThrow(
      "customer_context_busy",
    );
    finish!();
    await save;
    expect(transport.open).toHaveBeenCalledTimes(1);
  });

  it("falha de revogação conserva vínculo; revogar bloqueia novas gravações", async () => {
    const { create, transport, entries } = setup();
    const client = create();
    await client.save(data(), false);
    const original = transport.revoke;
    transport.revoke = vi
      .fn()
      .mockRejectedValueOnce(new Error("network-error"))
      .mockImplementation(original);
    const credentialRecord = entries.get(customerContextCredentialStorageKey);
    await expect(client.revoke()).rejects.toThrow("network-error");
    expect(entries.get(customerContextCredentialStorageKey)).toBe(
      credentialRecord,
    );
    await client.revoke();
    await expect(client.save(data(), false)).rejects.toThrow(
      "customer_context_unavailable",
    );
  });

  it("mudança de credencial durante resposta não confirma nem reaproveita dados antigos", async () => {
    const { create, transport, entries } = setup();
    const client = create();
    await client.save(data(), false);
    const original = transport.save;
    transport.save = vi.fn(async (...args: Parameters<typeof original>) => {
      const saved = await original(...args);
      entries.delete(customerContextCredentialStorageKey);
      return saved;
    });
    const changed = {
      ...data(),
      contact: { ...data().contact, name: "Alteração em andamento" },
    };
    await expect(client.save(changed, false)).rejects.toThrow(
      "customer_context_unavailable",
    );
    await expect(client.save(changed, false)).rejects.toThrow(
      "customer_context_unavailable",
    );
    expect(transport.save).toHaveBeenCalledTimes(1);
  });
});
