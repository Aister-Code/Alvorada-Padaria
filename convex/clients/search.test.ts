import { expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { normalizeClientSearch } from "./contracts";
const modules = {
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./clients/manage.ts": () => import("./manage"),
};
async function fixture() {
  const t = convexTest(schema, modules),
    credential = "a".repeat(64),
    unit = "matriz";
  await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "QA449",
      name: "Atendente teste",
      role: "atendente",
      units: [unit],
      active: true,
      pinHash: "test",
    });
    await ctx.db.insert("operatorSessions", {
      operatorRef: actor,
      credentialHash: await sessionDigest(credential),
      baseRole: "atendente",
      units: [unit],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    for (let i = 2; i <= 71; i++) {
      const name =
        i === 70 ? "João Silva" : i === 71 ? "José Lima" : `Pessoa ${i}`;
      const phone = `6999999${String(i).padStart(4, "0")}`;
      await ctx.db.insert("clientRegistrations", {
        unit,
        kind: "presencial",
        name,
        phone,
        code: i,
        addresses: [],
        cpfAuthorized: false,
        ruralCustomer: false,
        version: 1,
        searchText: normalizeClientSearch(`${name} ${phone}`),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
    await ctx.db.insert("clientRegistrations", {
      unit: "filial-1",
      kind: "presencial",
      name: "João fora da unidade",
      phone: "69999990100",
      code: 100,
      addresses: [],
      cpfAuthorized: false,
      ruralCustomer: false,
      version: 1,
      searchText: "joao fora da unidade 69999990100",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  });
  return { t, scope: { credential, unit } };
}
it("DEC493 pagina três faixas de nomes sem antecipar os fracos nem reutilizar o cursor em outra faixa", async () => {
  const { t, scope } = await fixture();
  await t.run(async (ctx) => {
    for (const [index, name] of ["Aister", "Aiter", "Walter"].entries())
      await ctx.db.insert("clientRegistrations", {
        unit: scope.unit,
        kind: "presencial",
        name,
        phone: `6999999010${index}`,
        code: 101 + index,
        addresses: [],
        cpfAuthorized: false,
        ruralCustomer: false,
        version: 1,
        searchText: normalizeClientSearch(`${name} 6999999010${index}`),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
  });
  async function all(match: "direct" | "similar" | "other", search = "water") {
    let cursor: string | null = null;
    const rows: string[] = [];
    for (;;) {
      const page = await t.query(api.clients.manage.list, {
        ...scope,
        search,
        match,
        paginationOpts: { numItems: 10, cursor },
      });
      rows.push(...page.page.map((row) => row.name));
      if (page.isDone) return rows;
      expect(page.continueCursor).not.toBe(cursor);
      cursor = page.continueCursor;
    }
  }
  expect(await all("direct")).toEqual([]);
  expect(await all("similar")).toEqual(["Walter", "Aiter"]);
  expect(await all("other")).toEqual(["Aister"]);
  expect(await all("similar", "ater")).toContain("Aister");
  const first = await t.query(api.clients.manage.list, {
    ...scope,
    search: "water",
    match: "similar",
    paginationOpts: { numItems: 10, cursor: null },
  });
  await expect(
    t.query(api.clients.manage.list, {
      ...scope,
      search: "water",
      match: "other",
      paginationOpts: { numItems: 10, cursor: first.continueCursor },
    }),
  ).rejects.toThrow("client_invalid_search_cursor");
});
it("busca clientes sem acento e conserva os números exatos", async () => {
  const { t, scope } = await fixture();
  expect(
    (
      await t.query(api.clients.manage.list, {
        ...scope,
        search: "JOSE",
        paginationOpts: { numItems: 10, cursor: null },
      })
    ).page.map((c) => c.name),
  ).toEqual(["José Lima"]);
  expect(
    (
      await t.query(api.clients.manage.list, {
        ...scope,
        search: "0070",
        paginationOpts: { numItems: 10, cursor: null },
      })
    ).page[0].name,
  ).toBe("João Silva");
  expect(
    (
      await t.query(api.clients.manage.list, {
        ...scope,
        search: "69999990070",
        paginationOpts: { numItems: 10, cursor: null },
      })
    ).page.map((c) => c.name),
  ).toEqual(["João Silva"]);
  const wrong = await t.query(api.clients.manage.list, {
    ...scope,
    search: "69999990079",
    paginationOpts: { numItems: 10, cursor: null },
  });
  expect(wrong.page).toEqual([]);
  expect(wrong.isDone).toBe(true);
});
it("encontra grafia próxima além da primeira página, sem expor outra unidade ou dados privados", async () => {
  const { t, scope } = await fixture();
  const first = await t.query(api.clients.manage.list, {
    ...scope,
    search: "joaoo",
    paginationOpts: { numItems: 10, cursor: null },
  });
  expect(first.page).toEqual([]);
  expect(first.isDone).toBe(false);
  expect(first.continueCursor).toMatch(/^similar-clients-v1:/);
  const bounded = await t.query(api.clients.manage.list, {
    ...scope,
    search: "joaoo",
    paginationOpts: {
      numItems: 100,
      cursor: null,
      endCursor: first.continueCursor,
    },
  });
  expect(bounded.page).toEqual(first.page);
  const next = await t.query(api.clients.manage.list, {
    ...scope,
    search: "joaoo",
    paginationOpts: { numItems: 10, cursor: first.continueCursor },
  });
  expect(next.page.map((c) => c.name)).toEqual(["João Silva"]);
  expect(next.isDone).toBe(true);
  expect(JSON.stringify(next)).not.toContain("cpf");
  await expect(
    t.query(api.clients.manage.list, {
      ...scope,
      unit: "filial-1",
      search: "joaoo",
      paginationOpts: { numItems: 10, cursor: first.continueCursor },
    }),
  ).rejects.toThrow("client_forbidden");
  await expect(
    t.query(api.clients.manage.list, {
      ...scope,
      search: "maria",
      paginationOpts: { numItems: 10, cursor: first.continueCursor },
    }),
  ).rejects.toThrow("client_invalid_search_cursor");
});
it("preserva o modo e intervalo de uma busca textual já paginada após atualização dos nomes", async () => {
  const { t, scope } = await fixture();
  const first = await t.query(api.clients.manage.list, {
    ...scope,
    search: "pessoa",
    paginationOpts: { numItems: 10, cursor: null },
  });
  expect(first.isDone).toBe(false);
  await t.run(async (ctx) => {
    for (const client of await ctx.db
      .query("clientRegistrations")
      .withIndex("by_unit_code", (q) => q.eq("unit", scope.unit))
      .collect()) {
      if (client.name.startsWith("Pessoa"))
        await ctx.db.patch(client._id, {
          name: "Nome atualizado",
          searchText: "nome atualizado " + client.phone,
        });
    }
  });
  const refreshed = await t.query(api.clients.manage.list, {
    ...scope,
    search: "pessoa",
    paginationOpts: {
      numItems: 10,
      cursor: null,
      endCursor: first.continueCursor,
    },
  });
  expect(refreshed.page).toEqual([]);
});
