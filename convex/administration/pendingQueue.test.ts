import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import {
  cashierHomeModule,
  pendingClosed,
  groupPendingEntries,
  pendingElapsed,
  pendingResponsible,
  selectPendingEntries,
  type PendingEntry,
} from "./pendingQueue";
const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(([p, l]) => [
    p.replace("/convex/", "./"),
    l,
  ]),
);
const row = (patch: Partial<PendingEntry> = {}): PendingEntry => ({
  key: "return:1",
  fingerprint: "1",
  source: "correction",
  kind: "task",
  area: "pedidos",
  title: "Correção do item",
  note: "Sem queijo",
  date: "2026-11-18T14:00:00Z",
  sender: "Ruth",
  senderId: "ruth",
  recipient: true,
  sent: false,
  closed: false,
  priority: 0,
  version: 1,
  status: "correction_working",
  acknowledged: false,
  assumed: false,
  response: "",
  archived: false,
  recipients: [],
  order: {
    kind: "presencial",
    pedidoId: "fixture" as import("../_generated/dataModel").Id<"pedidos">,
  },
  orderSectorLabel: "Delivery",
  responsibleId: "cook",
  canAct: false,
  ...patch,
});
it("DEC670 atribui cada caso agrupado a um único módulo", () => {
  const grouped = groupPendingEntries([
    row({ key: "refund", source: "refund", area: "financeiro", orderSectorLabel: "Delivery" }),
    row({ key: "desk", source: "authorization", orderSectorLabel: "Mesas" }),
    row({ key: "correction", responsibleSectorLabel: "Separação e conferência", canAct: true }),
    row({ key: "conference", source: "fulfillment", responsibleSectorLabel: "Caixa", canAct: true }),
    row({ key: "generic", source: "message", order: undefined, orderSectorLabel: undefined }),
  ]);
  expect(grouped.map(entry => [entry.key, cashierHomeModule(entry)])).toEqual([
    ["refund", "Caixa"], ["desk", "Presencial"], ["correction", "Delivery"], ["generic", undefined],
  ]);
  expect(grouped[2].relatedEntries?.map(entry => entry.key)).toEqual(["correction", "conference"]);
});

it("DEC670 mantém o mesmo recorte na contagem, na lista e no filtro Urgente", async () => {
  const { t, tokens, ids } = await fixture();
  for (const [area, title] of [["financeiro", "Conferir recebimento"], ["pedidos", "Aviso geral de atendimento"]] as const) {
    await t.mutation(api.administration.central.send, {
      credential: tokens.manager,
      unit: "matriz",
      target: "person",
      kind: "notice",
      area,
      title,
      note: "Teste de distribuição",
      recipientId: ids.staff,
      operationId: "test-send-670-" + area,
    });
  }
  const args = { credential: tokens.staff, unit: "matriz", view: "mine", filters: { status: "active" } } as const;
  const cash = await t.query(api.administration.central.pendingQueue, { ...args, homeModule: "Caixa" });
  const counter = await t.query(api.administration.central.pendingQueue, { ...args, homeModule: "Presencial" });
  const delivery = await t.query(api.administration.central.pendingQueue, { ...args, homeModule: "Delivery" });
  const general = await t.query(api.administration.central.pendingQueue, args);
  expect(cash.openCount).toBe(1);
  expect(cash.page.map(entry => entry.title)).toEqual(["Conferir recebimento"]);
  expect(counter).toMatchObject({ openCount: 0, page: [] });
  expect(delivery).toMatchObject({ openCount: 0, page: [] });
  expect(general.page.map(entry => entry.title)).toContain("Aviso geral de atendimento");
  const urgent = await t.query(api.administration.central.pendingQueue, { ...args, homeModule: "Caixa", urgent: true });
  expect(urgent.openCount).toBe(cash.openCount);
  expect(urgent.page.map(entry => entry.key)).toEqual(cash.page.filter(entry => entry.priority === 0).map(entry => entry.key));
});

describe("DEC629 complemento aprovado", () => {
  it("reúne correção e conferência sem trocar as identidades e sem oferecer conferência antes da correção", () => {
    const correction = row({
      key: "correction:1",
      canAct: false,
      preparationComplete: false,
    });
    const conference = row({
      key: "fulfillment:1",
      source: "fulfillment",
      canAct: true,
    });
    const result = groupPendingEntries([conference, correction]);
    expect(result).toHaveLength(1);
    expect(result[0].key).toBe(correction.key);
    expect(result[0].canAct).toBe(false);
    expect(result[0].relatedEntries?.map((item) => item.key)).toEqual([
      conference.key,
      correction.key,
    ]);
  });
  it("mantém todas as correções do pedido e não mistura alterações comerciais com a cadeia de preparo", () => {
    const rows = [
      row({ key: "a", canAct: false }),
      row({ key: "b", canAct: true }),
      row({ key: "change", source: "authorization" }),
    ];
    const grouped = groupPendingEntries(rows);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].key).toBe("b");
    expect(grouped[0].relatedEntries).toHaveLength(2);
  });
  it("não transforma histórico resolvido em urgência ou tempo de uma nova pendência", () => {
    const current = row({
      key: "current",
      priority: 1,
      date: "2026-11-18T14:00:00Z",
    });
    const historical = row({
      key: "old",
      closed: true,
      priority: 0,
      date: "2026-10-01T14:00:00Z",
    });
    const grouped = groupPendingEntries([current], [current, historical])[0];
    expect(grouped.priority).toBe(1);
    expect(grouped.requestedDate).toBe(current.date);
    expect(grouped.closed).toBe(false);
  });
  it("separa o cadastro do Delivery, mantendo o acesso gerencial no contexto Cadastro", () => {
    const catalog = row({
      key: "catalog",
      source: "catalog",
      area: "catalogo",
      order: undefined,
      canAct: true,
    });
    expect(
      selectPendingEntries([catalog], {
        actorId: "manager",
        view: "sector",
        sector: "Delivery",
      }),
    ).toEqual([]);
    expect(
      selectPendingEntries([catalog], {
        actorId: "manager",
        view: "sector",
        sector: "Cadastro",
      }),
    ).toEqual([catalog]);
    expect(
      selectPendingEntries([catalog], { actorId: "manager", view: "sector" }),
    ).toEqual([catalog]);
  });
  it("humaniza tempo e remove a repetição do responsável", () => {
    const now = Date.parse("2026-11-18T16:00:00Z");
    expect(
      pendingElapsed(new Date(now - 290 * 60_000).toISOString(), now),
    ).toBe("4 h 50 min");
    expect(
      pendingElapsed(new Date(now - 57265 * 60_000).toISOString(), now),
    ).toBe("39 d 18 h");
    expect(pendingElapsed("inválido", now)).toBe("Horário não informado");
    expect(
      pendingResponsible(
        row({
          responsibleName: "Cozinha · Artesanais",
          responsibleSectorLabel: "Preparo na cozinha · Artesanais",
        }),
      ),
    ).toBe("Cozinha · Artesanais");
  });
});
describe("DEC629 projeção única", () => {
  it("mantém leitura e ciência separadas da resolução das tarefas", () => {
    expect(pendingClosed(row({ acknowledged: true, assumed: true }))).toBe(
      false,
    );
    expect(pendingClosed(row({ closed: true }))).toBe(true);
  });
  it("Minhas inclui enviados, responsável e ação autorizada, sem transformar gerência em dono de toda correção", () => {
    const rows = [
      row(),
      row({ key: "mine", sent: true }),
      row({ key: "authorize", canAct: true }),
      row({ key: "mine-too", responsibleId: "manager" }),
    ];
    expect(
      selectPendingEntries(rows, { actorId: "manager", view: "mine" })
        .map((e) => e.key)
        .sort(),
    ).toEqual(["authorize", "mine", "mine-too"]);
    expect(
      selectPendingEntries(rows, { actorId: "cook", view: "mine" }),
    ).toHaveLength(3);
  });
  it("unifica por identidade e aplica setor, urgência, situação e tipo", () => {
    const rows = [
      row(),
      row({ key: "closed", closed: true }),
      row({ key: "other", orderSectorLabel: "Mesas" }),
      row({ key: "normal", priority: 1 }),
      row(),
    ];
    expect(
      selectPendingEntries(rows, {
        actorId: "manager",
        view: "sector",
        sector: "Delivery",
        urgent: true,
        type: "correction",
        filters: { status: "active" },
      }).map((e) => e.key),
    ).toEqual(["return:1"]);
  });
  it("consulta sem data ou resultado preserva filas; datas usam origem e decisão factual", () => {
    const r = row({
      requestedDate: "2026-11-16T12:00:00Z",
      closed: true,
      status: "approved",
    });
    expect(
      selectPendingEntries([r], {
        actorId: "x",
        view: "sector",
        filters: {
          status: "closed",
          result: "applied",
          date: "sent",
          through: "2026-11-16",
        },
      }),
    ).toEqual([r]);
    expect(
      selectPendingEntries([r], {
        actorId: "x",
        view: "sector",
        filters: { date: "updated", through: "2026-11-16" },
      }),
    ).toEqual([]);
  });
});
async function fixture() {
  const t = convexTest(schema, modules),
    tokens = {
      manager: "a".repeat(64),
      staff: "b".repeat(64),
      other: "c".repeat(64),
    };
  const ids = await t.run(async (ctx) => {
    const result = {} as Record<
      keyof typeof tokens,
      import("../_generated/dataModel").Id<"operators">
    >;
    for (const [name, token] of Object.entries(tokens)) {
      const role = name === "manager" ? "gerente" : "atendente";
      const id = await ctx.db.insert("operators", {
        operatorId: name,
        name,
        role,
        active: true,
        units: ["matriz"],
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(token),
        operatorRef: id,
        baseRole: role,
        units: ["matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 43_200_000,
      });
      result[name as keyof typeof tokens] = id;
    }
    return result;
  });
  return { t, tokens, ids };
}
it("DEC629 badge e lista usam as mesmas pendências; ler não decide nem grava ciência", async () => {
  const { t, tokens, ids } = await fixture();
  await t.mutation(api.administration.central.send, {
    credential: tokens.staff,
    unit: "matriz",
    target: "person",
    kind: "request",
    area: "pedidos",
    title: "Alterar atendimento",
    note: "Cliente pediu revisão",
    recipientId: ids.manager,
    operationId: "test-send-629",
  });
  const args = {
    credential: tokens.manager,
    unit: "matriz",
    view: "sector" as const,
    filters: { status: "active" as const },
  };
  const before = await t.run((ctx) =>
    ctx.db.query("administrativeReceipts").collect(),
  );
  const data = await t.query(api.administration.central.pendingQueue, args);
  expect(data.openCount).toBe(data.page.length);
  expect(data.page.length).toBeGreaterThan(0);
  expect(data.page[0].canAct).toBe(true);
  await t.query(api.administration.central.pendingQueue, args);
  expect(
    await t.run((ctx) => ctx.db.query("administrativeReceipts").collect()),
  ).toEqual(before);
  const mine = await t.query(api.administration.central.pendingQueue, {
    ...args,
    credential: tokens.staff,
    view: "mine",
  });
  expect(mine.page[0].canAct).toBe(false);
  expect(mine.page[0].sent).toBe(true);
  const production = await t.query(api.administration.central.pendingQueue, {
    ...args,
    credential: tokens.staff,
    sector: "Produção",
  });
  expect(production.canSeeSector).toBe(true);
  expect(production.page.every((entry) => entry.sent || entry.recipient)).toBe(
    true,
  );
  await expect(
    t.query(api.administration.central.pendingQueue, {
      ...args,
      credential: tokens.staff,
    }),
  ).rejects.toThrow();
  await expect(
    t.query(api.administration.central.pendingQueue, {
      ...args,
      unit: "filial-1",
    }),
  ).rejects.toThrow();
});
it("DEC629 retorno embutido na conferência aparece como ficha, mesmo sem tarefa avulsa", async () => {
  const { t, tokens, ids } = await fixture();
  const key = await t.run(async (ctx) => {
    const pedidoId = await ctx.db.insert("pedidos", {
      numero: "629",
      unit: "matriz",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "em_producao",
      statusEntidade: "ativo",
      operadorAberturaId: ids.manager,
      operadorAberturaNomeSnapshot: "manager",
      clienteNomeSnapshot: "Cliente teste",
      totalBruto: 0,
      totalLiquido: 0,
      dataAbertura: new Date().toISOString(),
    });
    const fact = {
      actor: { operatorId: ids.manager, name: "manager", role: "gerente" },
      at: Date.now(),
    };
    const id = await ctx.db.insert("orderConferences", {
      unit: "matriz",
      order: { kind: "presencial", pedidoId },
      orderKey: "presencial:" + pedidoId,
      version: 1,
      state: "pending",
      fingerprint: "fixture",
      checkedKeys: [],
      sender: fact,
      updatedAt: Date.now(),
      corrections: [
        {
          id: "issue-629",
          itemKey: "old-item",
          itemName: "Hambúrguer",
          target: "cozinha",
          station: "artesanais",
          reason: "Sem queijo",
          attachmentIds: [],
          reported: {
            ...fact,
            actor: { operatorId: ids.staff, name: "staff", role: "atendente" },
          },
          requiresReturn: false,
        },
      ],
    });
    return "correction:" + id + ":issue-629";
  });
  const result = await t.query(api.administration.central.pendingQueue, {
    credential: tokens.manager,
    unit: "matriz",
    sector: "Delivery",
    view: "sector",
    type: "correction",
    filters: { status: "active" },
  });
  expect(result.page).toContainEqual(
    expect.objectContaining({
      key,
      customerName: "Cliente teste",
      correctionItemName: "Hambúrguer",
    }),
  );
  expect(result.openCount).toBe(1);
  expect(result.page[0].relatedEntries).toHaveLength(2);
  const own = await t.query(api.administration.central.pendingQueue, {
    credential: tokens.staff,
    unit: "matriz",
    sector: "Delivery",
    view: "mine",
    type: "correction",
    filters: { status: "active" },
  });
  expect(own.page).toContainEqual(
    expect.objectContaining({ key, sent: true, canAct: false }),
  );
  expect(
    await t.run((ctx) => ctx.db.query("orderCorrectionTasks").collect()),
  ).toEqual([]);
});
