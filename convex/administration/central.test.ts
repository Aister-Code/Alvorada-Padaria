import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules, type FunctionReturnType } from "convex/server";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { storePin } from "../auth/pins";
import { conferenceSource } from "../operations/fulfillment";
import { correctionOrder } from "../operations/correctionTasks";
const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(([p, l]) => [
    p.replace("/convex/", "./"),
    l,
  ]),
);
const credentials = {
  manager: "a".repeat(64),
  staff: "b".repeat(64),
  foreign: "c".repeat(64),
  other: "d".repeat(64),
};
async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const result = {} as Record<
      keyof typeof credentials,
      Awaited<ReturnType<typeof ctx.db.insert<"operators">>>
    >;
    for (const [key, credential] of Object.entries(credentials)) {
      const id = await ctx.db.insert("operators", {
        operatorId: {
          manager: "010",
          staff: "011",
          foreign: "012",
          other: "013",
        }[key]!,
        name: key,
        role: key === "manager" ? "gerente" : "atendente",
        active: true,
        units: [key === "foreign" ? "filial-1" : "matriz"],
        pinHash: await storePin("pin_1234"),
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(credential),
        operatorRef: id,
        baseRole: key === "manager" ? "gerente" : "atendente",
        units: [key === "foreign" ? "filial-1" : "matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 43200000,
      });
      result[key as keyof typeof credentials] = id;
    }
    return result;
  });
  const scope = (who: keyof typeof credentials = "staff") => ({
    credential: credentials[who],
    unit: who === "foreign" ? "filial-1" : "matriz",
  });
  const list = (
    who: keyof typeof credentials = "staff",
    view: "received" | "sent" | "history" = "received",
    extra = {},
  ) =>
    t.query(api.administration.central.list, {
      ...scope(who),
      view,
      unitScope: false,
      search: "",
      offset: 0,
      ...extra,
    });
  const send = (extra = {}, who: keyof typeof credentials = "manager") =>
    t.mutation(api.administration.central.send, {
      ...scope(who),
      kind: "notice",
      target: "person",
      recipientId: ids.staff,
      title: "Orientação",
      note: "Conferir balcão",
      area: "pedidos",
      operationId: crypto.randomUUID(),
      ...extra,
    });
  const respond = async (
    who: keyof typeof credentials,
    key: string,
    action:
      | "acknowledge"
      | "assume"
      | "return"
      | "clarify"
      | "approve"
      | "reject"
      | "archive",
    reason = "",
  ) => {
    const e = [
      ...(await list(who)).page,
      ...(await list(who, "history")).page,
    ].find((e) => e.key === key)!;
    return t.mutation(api.administration.central.respond, {
      ...scope(who),
      key,
      fingerprint: e.fingerprint,
      action,
      reason,
    });
  };
  return { t, ids, scope, list, send, respond };
}

it("DEC-ERP-716 separa informativos dos blocos e mostra a impressora apenas com fila e estação offline", async () => {
  const { t, ids, scope, send } = await fixture();
  await send({ title: "Treinamento do turno", area: "acessos" });
  const manager = scope("manager");
  await t.mutation(api.operations.attendancePrints.test, { ...manager, requestId: "e".repeat(64) });
  const station = await t.run(ctx => {
    const now = Date.now();
    return ctx.db.insert("cashPrintStations", {
      unit: "matriz", label: "Caixa", model: "Elgin i9", printerName: "Elgin i9", paperWidthMm: 80,
      copies: 1, enabled: true, version: 1, secretHash: "test", updatedAt: now,
      updatedBy: { operatorId: ids.manager, name: "Gerência", role: "gerente" },
      lastSeenAt: now - 40_000, ready: true,
    });
  });
  const args = { filter: "open", group: "cash", shiftOnly: true } as const;
  const workspace = await t.query(api.administration.central.attentionBlocks, { ...manager, ...args });
  expect(workspace.counts.team).toBe(0);
  expect(workspace.page[0]).toMatchObject({ action: { kind: "printer", pendingJobs: 1 } });
  const staff = await t.query(api.administration.central.attentionBlocks, { ...scope("staff"), ...args });
  expect(staff.page).toEqual([]);
  const messages = await t.query(api.administration.central.list, {
    ...scope("staff"), messagesOnly: true, view: "received", unitScope: false, search: "", offset: 0,
  });
  expect(messages.page[0]).toMatchObject({ title: "Treinamento do turno" });
  await t.run(ctx => ctx.db.patch(station, { lastSeenAt: Date.now() }));
  expect((await t.query(api.administration.central.attentionBlocks, { ...manager, ...args })).page).toEqual([]);
});

it("DEC-ERP-715 mantém acesso por unidade e atualização reativa de ciência, tarefa e diferenças do Caixa", async () => {
  const { t, ids, scope, send, respond } = await fixture();
  const notice = await send({ title: "Orientação de segurança", area: "acessos" });
  await send({ title: "Orientação privada", area: "acessos", recipientId: ids.other });
  const taskId = await t.run(async ctx => {
    const now = Date.now(), date = new Date(now).toISOString();
    const fact = { at: now, actor: { operatorId: ids.manager, name: "Gestão", role: "gerente" } };
    await ctx.db.insert("cashShifts", {
      unit: "matriz", status: "open", owner: fact.actor, opened: fact, openingCents: 1000, transfers: [],
      differenceReview: {
        id: "review", expectedCents: 1000, countedCents: 900, reason: "Contagem de teste",
        submitted: fact, lines: [{ cents: 100, name: "Quebras de caixa", preset: "shortage" }],
      },
    });
    return ctx.db.insert("tarefasAgenda", {
      unit: "matriz", titulo: "Conferir embalagens", dataReferencia: date.slice(0,10), modoOperacional: "operacional",
      operadorResponsavelId: ids.staff, operadorResponsavelCodigo: "011", operadorResponsavelNomeSnapshot: "Equipe",
      criadoPorOperadorId: ids.manager, criadoPorOperadorCodigo: "010", criadoPorOperadorNomeSnapshot: "Gestão",
      origemTipo: "manual", prioridade: "critical", status: "atrasada",
      alertaAtivo: false, despertadorAtivo: false, criadaEm: date, atualizadaEm: date, version: 1,
    });
  });
  const staff = { ...scope("staff"), filter: "open" as const, group: "team" as const };
  const before = await t.query(api.administration.central.attentionBlocks, staff);
  expect(before.page).toEqual(expect.arrayContaining([
    expect.objectContaining({ key: "message:" + notice }),
    expect.objectContaining({ taskId, canAct: true }),
  ]));
  expect(before.page.some(row => row.title === "Orientação privada")).toBe(false);
  expect(before.counts.cash).toBe(0);
  const management = await t.query(api.administration.central.attentionBlocks,
    { ...scope("manager"), filter: "open", group: "cash" });
  expect(management.page).toEqual(expect.arrayContaining([
    expect.objectContaining({ title: "Diferença no fechamento", canAct: true, action: expect.objectContaining({ kind: "difference" }) }),
  ]));
  await expect(t.query(api.administration.central.attentionBlocks, { ...staff, unit: "filial-1" }))
    .rejects.toThrow(/Unidade não autorizada/);
  await respond("staff", "message:" + notice, "acknowledge");
  const afterReading = await t.query(api.administration.central.attentionBlocks, staff);
  expect(afterReading.page.some(row => row.taskId === taskId)).toBe(true);
  expect(afterReading.page.some(row => row.key === "message:" + notice)).toBe(false);
  await t.mutation(api.agenda.operational.complete, {
    ...scope("staff"), taskId, expectedVersion: 1, operationId: "a".repeat(64),
  });
  const afterCompletion = await t.query(api.administration.central.attentionBlocks, staff);
  expect(afterCompletion.page.some(row => row.taskId === taskId && row.source === "agenda")).toBe(false);
});

it("DEC-ERP-715 retira a maquineta da Central somente após o recebimento físico autorizado", async () => {
  const { t, ids, scope } = await fixture();
  const terminalId = await t.run(ctx => {
    const fact = { at: Date.now(), actor: { operatorId: ids.staff, name: "Portador", role: "atendente" } };
    return ctx.db.insert("paymentTerminals", {
      unit: "matriz", name: "Sipag 01", brand: "Sipag", terminalNumber: "01", active: true,
      version: 2, sector: "balcao", holderId: ids.staff, holderName: "Portador", updated: fact,
      custody: { accepted: fact, returnRequested: fact },
    });
  });
  const manager = scope("manager");
  const query = { group: "delivery", filter: "open" } as const;
  const before = await t.query(api.administration.central.attentionBlocks, { ...manager, ...query });
  expect(before.page).toContainEqual(expect.objectContaining({
    key: "terminal-return:" + terminalId, version: 2, canAct: true,
    action: { kind: "terminal", id: terminalId },
  }));
  const staff = await t.query(api.administration.central.attentionBlocks, { ...scope("staff"), ...query });
  expect(staff.counts.delivery).toBe(0);
  await t.mutation(api.operations.terminals.change, {
    ...manager, terminalId, action: "return", expectedVersion: 2, operationId: "b".repeat(64),
  });
  const after = await t.query(api.administration.central.attentionBlocks, { ...manager, ...query });
  expect(after.counts.delivery).toBe(0);
  expect(after.page).toEqual([]);
});

it("DEC547 separa acompanhamento próprio, gerencial, setor e unidade", async () => {
  const { t, scope, seed } = await cancellationFixture();
  const pending = await seed("pending", false);
  const rejected = await seed("rejected", false);
  await seed("pending", true);
  const tracking = (
    who: keyof typeof credentials,
    view: "mine" | "sector",
    sector = "Balcão",
  ) =>
    t.query(api.administration.central.requestTracking, {
      ...scope(who),
      source: "change",
      sector,
      view,
      paginationOpts: { cursor: null, numItems: 20 },
    });
  const own = (await tracking("staff", "mine")).page;
  expect(own.map((row) => row.key)).toEqual(
    expect.arrayContaining([
      `authorization:${pending}`,
      `authorization:${rejected}`,
    ]),
  );
  expect(own).toHaveLength(2);
  expect(own.every((row) => !row.canOpen)).toBe(true);
  expect(
    own.find((row) => row.key === `authorization:${rejected}`)?.status,
  ).toBe("Recusada");
  expect((await tracking("other", "mine")).page).toEqual([]);
  expect((await tracking("other", "sector")).page).toEqual([]);
  expect((await tracking("foreign", "mine")).page).toEqual([]);
  expect((await tracking("manager", "sector", "Delivery")).page).toEqual([]);
  expect((await tracking("manager", "sector")).page).toContainEqual(
    expect.objectContaining({ key: `authorization:${pending}`, canOpen: true }),
  );
  await expect(
    t.query(api.administration.central.requestTracking, {
      ...scope("foreign"),
      unit: "matriz",
      source: "change",
      view: "mine",
      paginationOpts: { cursor: null, numItems: 20 },
    }),
  ).rejects.toThrow();
});

it("DEC548 vincula somente registros acessíveis do pedido e mostra efeito da decisão", async () => {
  const { t, scope, seed, orderId } = await cancellationFixture();
  const id = await seed("approved", false);
  const order = { kind: "presencial" as const, pedidoId: orderId };
  await t.run((ctx) => ctx.db.patch(id, { orderKey: `pdv:${orderId}` }));
  const link = (who: "staff" | "other" | "manager") =>
    t.query(api.administration.central.requestTrackingLink, {
      ...scope(who),
      order,
    });
  expect(await link("staff")).toBe(true);
  expect(await link("other")).toBe(false);
  expect(await link("manager")).toBe(true);
  const result = await t.query(api.administration.central.requestTracking, {
    ...scope("staff"),
    order,
    source: "change",
    view: "mine",
    paginationOpts: { cursor: null, numItems: 12 },
  });
  expect(result.page).toEqual([
    expect.objectContaining({
      order,
      key: `authorization:${id}`,
      effect: "A alteração foi aplicada ao pedido.",
      response: "Resultado factual",
    }),
  ]);
});

it("DEC573 separa pendência de histórico no mesmo pedido e respeita a visibilidade", async () => {
  const { t, scope, seed, orderId } = await cancellationFixture();
  const order = { kind: "presencial" as const, pedidoId: orderId };
  const pending = await seed("pending", false);
  const resolved = await seed("approved", false);
  const cancellation = await seed("pending", true);
  await t.run(async (ctx) => {
    for (const id of [pending, resolved, cancellation])
      await ctx.db.patch(id, { orderKey: `pdv:${orderId}` });
  });

  const card = (who: "staff" | "manager" | "other") =>
    t.query(api.administration.central.requestTrackingCard, { ...scope(who), order });
  const expected = { pending: "Alteração aguardando autorização", hasResolved: true };
  expect(await card("staff")).toEqual(expected);
  expect(await card("manager")).toEqual(expected);
  expect(await card("other")).toEqual({ pending: null, hasResolved: false });

  const records = (status: "active" | "closed") =>
    t.query(api.administration.central.requestTracking, {
      ...scope("staff"),
      order,
      source: "change",
      view: "mine",
      filters: { status },
      paginationOpts: { cursor: null, numItems: 10 },
    });
  expect((await records("active")).page.map((row) => row.key)).toEqual([
    `authorization:${pending}`,
  ]);
  expect((await records("closed")).page.map((row) => row.key)).toEqual([
    `authorization:${resolved}`,
  ]);
  await t.run((ctx) => ctx.db.delete(pending));
  expect(await card("staff")).toEqual({ pending: null, hasResolved: true });
});

it("DEC632 separa pendências pela etapa atual e pela permissão do destinatário", async () => {
  const f = await cancellationFixture();
  await f.t.run((ctx) => ctx.db.patch(f.orderId, { modalidadeAtendimento: "delivery", status: "preparando" }));
  const change = await f.seed("pending", false);
  const cancel = await f.seed("pending");
  const other = await f.send({ kind: "request", recipientId: f.ids.manager }, "staff");
  await f.send({ recipientId: f.ids.manager }, "staff");
  type CentralApi = ApiFromModules<{ central: typeof import("./central") }>["central"];
  const ref = makeFunctionReference<"query", ReturnType<typeof f.scope>, FunctionReturnType<CentralApi["deliveryPendencies"]>>(
    "administration/central:deliveryPendencies",
  );
  const snapshot = () => f.t.query(ref, f.scope("manager"));
  const incoming = await snapshot();
  expect(incoming.byStage).toHaveLength(2);
  expect(incoming.byStage).toEqual(expect.arrayContaining([
    expect.objectContaining({ stage: "preparing", entry: expect.objectContaining({ key: `authorization:${change}` }) }),
    expect.objectContaining({ stage: "preparing", entry: expect.objectContaining({ changeId: String(cancel) }) }),
  ]));
  expect(incoming.other.filter((entry) => entry.source === "message").map((entry) => entry.key)).toEqual([`message:${other}`]);
  expect((await f.t.query(ref, f.scope("staff"))).byStage).toEqual([]);
  await expect(f.t.query(ref, f.scope("foreign"))).rejects.toThrow("Acesso negado.");
  await f.t.run((ctx) => ctx.db.patch(f.orderId, { status: "pronto" }));
  expect((await snapshot()).byStage.map(({ stage }) => stage)).toEqual(["delivery", "delivery"]);
  await f.respond("manager", `message:${other}`, "reject", "Solicitação revisada");
  expect((await snapshot()).other.some((entry) => entry.key === `message:${other}`)).toBe(false);
});

it("DEC550 combina situação, data da decisão, colaborador e etapa real", async () => {
  const { t, ids, scope, seed, orderId } = await cancellationFixture();
  const id = await seed("approved", false);
  await seed("pending", false);
  await t.run(async (ctx) => {
    const change = (await ctx.db.get(id))!;
    await ctx.db.patch(id, {
      requested: {
        ...change.requested,
        at: Date.parse("2026-11-04T22:00:00-04:00"),
      },
      decided: {
        ...change.decided!,
        at: Date.parse("2026-11-05T23:45:00-04:00"),
      },
    });
    await ctx.db.patch(orderId, { status: "em_producao" });
  });
  const filters = {
    status: "closed",
    result: "applied",
    date: "updated",
    from: "2026-11-05",
    through: "2026-11-05",
    person: ids.manager,
    role: "decider",
    stage: "Em preparo",
  } as const;
  const query = (
    options: Partial<typeof filters> | Record<string, unknown> = {},
  ) =>
    t.query(api.administration.central.requestTracking, {
      ...scope("manager"),
      source: "change",
      view: "sector",
      sector: "Balcão",
      paginationOpts: { cursor: null, numItems: 20 },
      filters: { ...filters, ...options },
    });
  expect((await query()).page).toEqual([
    expect.objectContaining({
      key: `authorization:${id}`,
      stage: "Em preparo",
      closed: true,
    }),
  ]);
  expect((await query({ date: "sent" })).page).toEqual([]);
  expect((await query({ role: "requester" })).page).toEqual([]);
  expect((await query({ stage: "Prontos" })).page).toEqual([]);
  expect((await query({ result: "rejected" })).page).toEqual([]);
  const colleagues = await t.query(
    api.administration.central.requestTrackingCollaborators,
    scope("staff"),
  );
  expect(colleagues.map((row) => row.id)).toContain(ids.staff);
  expect(colleagues.map((row) => row.id)).not.toContain(ids.foreign);
});

async function cancellationFixture() {
  const data = await fixture();
  const orderId = await data.t.run((ctx) =>
    ctx.db.insert("pedidos", {
      numero: "000004",
      unit: "matriz",
      canalOrigem: "balcao",
      modalidadeAtendimento: "retirada",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: data.ids.staff,
      operadorAberturaNomeSnapshot: "staff",
      clienteNomeSnapshot: "Cliente fictício",
      totalBruto: 27,
      totalLiquido: 27,
      dataAbertura: "2026-10-14T12:00:00Z",
    }),
  );
  async function seed(
    state: "pending" | "approved" | "rejected" = "pending",
    cancelAll = true,
  ) {
    return data.t.run(async (ctx) =>
      ctx.db.insert("orderChanges", {
        unit: "matriz",
        order: { kind: "presencial", pedidoId: orderId },
        orderKey: "presencial:" + orderId,
        version: state === "pending" ? 1 : 2,
        state,
        reason: "Cliente solicitou desistência",
        requested: {
          actor: {
            operatorId: data.ids.staff,
            name: "staff",
            role: "atendente",
          },
          at: Date.now(),
        },
        ...(state !== "pending"
          ? {
              decided: {
                actor: {
                  operatorId: data.ids.manager,
                  name: "manager",
                  role: "gerente",
                },
                at: Date.now() + 1,
              },
              decisionNote: "Resultado factual",
            }
          : {}),
        sourceFingerprint: "fixture",
        before: JSON.stringify({
          source: { row: await ctx.db.get(orderId), items: [], comanda: null },
          finance: null,
          dispatch: null,
        }),
        input: { lines: [], additions: [], additionPrices: [] },
        items: [],
        previousTotalCents: 2700,
        totalCents: cancelAll ? 0 : 2700,
        deliveryCents: 0,
        cancelAll,
      }),
    );
  }
  const ownerCredential = "e".repeat(64);
  const ownerId = await data.t.run(async (ctx) => {
    const id = await ctx.db.insert("operators", {
      operatorId: "CANCEL350OWNER",
      name: "Proprietária fictícia",
      role: "proprietaria",
      units: ["matriz"],
      pinHash: "pin_4826",
      active: true,
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(ownerCredential),
      operatorRef: id,
      baseRole: "proprietaria",
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    return id;
  });
  return {
    ...data,
    orderId,
    seed,
    ownerId,
    ownerScope: { credential: ownerCredential, unit: "matriz" as const },
  };
}
describe("DEC422 autorizações imediatas sem ciência automática", () => {
  it("somente o destinatário gerencial recebe a solicitação urgente; decisão remove a urgência e preserva histórico", async () => {
    const f = await fixture();
    const sent = await f.send(
      {
        kind: "request",
        recipientId: f.ids.manager,
        title: "Mesa 4 · desconto",
        note: "Conferir autorização",
      },
      "staff",
    );
    const snapshot = await f.t.query(
      api.administration.central.notificationSnapshot,
      f.scope("manager"),
    );
    const request = snapshot.find((e) => e.key === `message:${sent}`)!;
    expect(request?.requiresAuthorization).toBe(true);
    expect(request.financialAuthorization).toBe(false);
    expect(request.canAcknowledge).toBe(false);
    await f.t.run((ctx) =>
      ctx.db.insert("administrativeNoticeReceipts", {
        operatorId: f.ids.manager,
        unit: "matriz",
        key: request.key,
        fingerprint: request.fingerprint,
        acknowledgedAt: new Date().toISOString(),
      }),
    );
    expect(
      (
        await f.t.query(
          api.administration.central.notificationSnapshot,
          f.scope("manager"),
        )
      ).find((e) => e.key === request.key),
    ).toMatchObject({ requiresAuthorization: true, acknowledged: false });
    expect(
      (
        await f.t.query(
          api.administration.central.notificationSnapshot,
          f.scope("other"),
        )
      ).some((e) => e.key === request.key),
    ).toBe(false);
    await expect(
      f.t.mutation(api.administration.central.acknowledgeNotification, {
        ...f.scope("manager"),
        key: request.key,
        fingerprint: request.fingerprint,
      }),
    ).rejects.toThrow(/Analise/);
    await f.respond("manager", request.key, "approve");
    expect(
      (
        await f.t.query(
          api.administration.central.notificationSnapshot,
          f.scope("manager"),
        )
      ).some((e) => e.key === request.key),
    ).toBe(false);
    expect(
      (await f.list("manager", "history")).page.some(
        (e) => e.key === request.key,
      ),
    ).toBe(true);
  });
  it("alteração comercial exige seu controle próprio e revalida acesso, sem tratar cancelamento duas vezes", async () => {
    const f = await cancellationFixture(),
      id = await f.seed("pending", false);
    const snapshot = await f.t.query(
      api.administration.central.notificationSnapshot,
      f.scope("manager"),
    );
    const entry = snapshot.find((e) => e.key === `authorization:${id}`)!;
    expect(entry).toMatchObject({
      requiresAuthorization: true,
      financialAuthorization: false,
      source: "authorization",
      changeId: id,
      customerName: "Cliente fictício",
      orderSectorLabel: "Balcão",
    });
    await expect(
      f.t.mutation(api.administration.central.respond, {
        ...f.scope("manager"),
        key: entry.key,
        fingerprint: entry.fingerprint,
        action: "approve",
        reason: "",
      }),
    ).rejects.toThrow(/Analise/);
    expect((await f.t.run((ctx) => ctx.db.get(id)))?.state).toBe("pending");
    expect(
      (
        await f.t.query(
          api.administration.central.notificationSnapshot,
          f.scope("staff"),
        )
      ).some((e) => e.key === entry.key),
    ).toBe(false);
    const cancel = await f.seed("pending", true);
    expect(
      (
        await f.t.query(
          api.administration.central.notificationSnapshot,
          f.scope("manager"),
        )
      ).some((e) => e.key === `authorization:${cancel}`),
    ).toBe(false);
    const completed = await f.seed("approved", false);
    expect(
      (await f.list("manager", "history")).page.find(
        (e) => e.key === `authorization:${completed}`,
      ),
    ).toMatchObject({
      closed: true,
      requiresAuthorization: false,
      status: "approved",
    });
  });
  it("comunicado rotineiro está no histórico mesmo sem registrar ciência", async () => {
    const f = await fixture();
    const sent = await f.send();
    expect(
      (await f.list("staff", "history")).page.some(
        (e) => e.key === `message:${sent}`,
      ),
    ).toBe(true);
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("administrativeNoticeReceipts").collect(),
      ),
    ).toEqual([]);
  });
});
describe("DEC-CATALOGO-365: grupos autorizados de Pendências", () => {
  it("DEC451 urgência financeira segue valor factual e acesso, sem alterar o pedido ou autorizar", async () => {
    const f = await cancellationFixture(),
      id = await f.seed("pending", false);
    const orderBefore = await f.t.run((ctx) => ctx.db.get(f.orderId));
    const read = () =>
      f.t.query(
        api.administration.central.notificationSnapshot,
        f.scope("manager"),
      );
    expect(
      (await read()).find((e) => e.key === `authorization:${id}`)
        ?.financialAuthorization,
    ).toBe(false);
    await f.t.run((ctx) => ctx.db.patch(id, { totalCents: 2500, version: 2 }));
    expect(
      (await read()).find((e) => e.key === `authorization:${id}`),
    ).toMatchObject({
      requiresAuthorization: true,
      financialAuthorization: true,
    });
    expect(
      (
        await f.t.query(
          api.administration.central.notificationSnapshot,
          f.scope("staff"),
        )
      ).some((e) => e.key === `authorization:${id}`),
    ).toBe(false);
    expect(await f.t.run((ctx) => ctx.db.get(f.orderId))).toEqual(orderBefore);
    expect((await f.t.run((ctx) => ctx.db.get(id)))?.state).toBe("pending");
  });
  it("particiona cancelamentos, devoluções e outras ações sem repetir contagens ou incluir outros destinatários", async () => {
    const { t, ids, scope, seed, orderId, send, list, respond } =
      await cancellationFixture();
    const baseline = await t.query(
      api.administration.central.summary,
      scope("manager"),
    );
    await seed();
    await send({ recipientId: ids.manager, title: "Ação gerencial" }, "staff");
    await send({ recipientId: ids.other, title: "Ação alheia" }, "staff");
    await t.run((ctx) =>
      ctx.db.insert("orderFinancialRecords", {
        unit: "matriz",
        order: { kind: "presencial", pedidoId: orderId },
        orderKey: "presencial:" + orderId,
        version: 1,
        state: "pending",
        adjustmentVersion: 1,
        updatedAt: Date.now(),
        receipt: {
          method: "credit",
          amountCents: 5000,
          tenderCents: null,
          changeCents: null,
          terminal: null,
          reference: null,
          fact: {
            actor: {
              operatorId: ids.manager,
              name: "manager",
              role: "gerente",
            },
            at: Date.now(),
          },
        },
      }),
    );
    const summary = await t.query(
      api.administration.central.summary,
      scope("manager"),
    );
    expect(summary.groups).toEqual({
      cancellations: 1,
      refunds: 1,
      other: baseline.groups.other + 1,
    });
    expect(Object.values(summary.groups).reduce((a, b) => a + b, 0)).toBe(
      summary.count,
    );
    const others = await list("manager", "received", {
      pendingGroup: "other",
      unitScope: true,
    });
    expect(others.total).toBe(summary.groups.other);
    expect(
      others.page.every((e) => !e.pendingDecision && !e.pendingFinance),
    ).toBe(true);
    expect(others.page.some((e) => e.title === "Ação alheia")).toBe(false);
    await respond(
      "manager",
      others.page.find((e) => e.title === "Ação gerencial")!.key,
      "acknowledge",
    );
    expect(
      (await list("manager", "received", { pendingGroup: "other" })).total,
    ).toBe(baseline.groups.other);
    expect(
      (await t.query(api.administration.central.summary, scope("manager")))
        .groups,
    ).toEqual({ cancellations: 1, refunds: 1, other: baseline.groups.other });
    expect(
      (await t.query(api.administration.central.summary, scope("foreign")))
        .groups,
    ).toEqual({ cancellations: 0, refunds: 0, other: 0 });
  });
  it("resposta de cancelamento ao solicitante pertence a outras pendências e continua até ciência", async () => {
    const { t, scope, seed, list } = await cancellationFixture();
    const id = await seed("rejected");
    const summary = await t.query(
      api.administration.central.summary,
      scope("staff"),
    );
    expect(summary.groups).toEqual({ cancellations: 0, refunds: 0, other: 1 });
    expect(
      (await list("staff", "received", { pendingGroup: "other" })).page.map(
        (e) => e.key,
      ),
    ).toEqual(["cancellation:" + id]);
  });
});

describe("DEC-CATALOGO-350: cancelamento como fonte única na Central", () => {
  it("integra uma só entrada e uma pendência gerencial, com identidade/versão/fatos do mesmo orderChanges", async () => {
    const { t, scope, seed, list, ownerScope } = await cancellationFixture();
    const before = await t.query(
      api.administration.central.summary,
      scope("manager"),
    );
    const id = await seed();
    await seed("pending", false);
    const key = "cancellation:" + id;
    const received = (await list("manager")).page.filter(
      (entry) => entry.source === "cancellation",
    );
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      key,
      source: "cancellation",
      kind: "request",
      area: "pedidos",
      title: "Cancelamento · #000004",
      note: "Cliente fictício · Cliente solicitou desistência",
      fingerprint: "1:pending",
      changeId: id,
      pendingDecision: true,
      closed: false,
      recipient: true,
      status: "pending",
      priority: 0,
    });
    expect(
      (await t.query(api.administration.central.summary, scope("manager")))
        .count,
    ).toBe(before.count + 2); // DEC422: one cancellation plus the separate commercial authorization seeded above.
    expect(
      await t.query(api.administration.central.detail, { ...ownerScope, key }),
    ).toMatchObject({ key, pendingDecision: true });
    const notices = await t.query(
      api.administration.central.notificationSnapshot,
      scope("manager"),
    );
    expect(notices.filter((entry) => entry.source === "cancellation")).toEqual([
      expect.objectContaining({
        key,
        changeId: id,
        source: "cancellation",
        pendingDecision: true,
        acknowledged: false,
        canAcknowledge: false,
      }),
    ]);
    expect(
      await t.run((ctx) => ctx.db.query("administrativeMessages").collect()),
    ).toEqual([]);
    expect(
      await t.run((ctx) => ctx.db.query("tarefasAgenda").collect()),
    ).toEqual([]);
  });
  it("DEC351 permite acompanhamento próprio sem conceder análise, mantendo terceiros e outra unidade excluídos", async () => {
    const { t, scope, seed, list } = await cancellationFixture();
    const id = await seed();
    for (const who of ["staff", "other", "foreign"] as const) {
      expect(
        (await list(who)).page.filter(
          (entry) => entry.source === "cancellation",
        ),
      ).toEqual([]);
      const ownDetail = await t.query(api.administration.central.detail, {
        ...scope(who),
        key: "cancellation:" + id,
      });
      if (who === "staff")
        expect(ownDetail).toMatchObject({
          sent: true,
          recipient: false,
          pendingDecision: true,
        });
      else expect(ownDetail).toBeNull();
      expect(
        (
          await t.query(
            api.administration.central.notificationSnapshot,
            scope(who),
          )
        ).filter((entry) => entry.source === "cancellation"),
      ).toEqual([]);
    }
    expect(
      await t.query(api.administration.central.summary, scope("staff")),
    ).toMatchObject({ count: 0 });
  });
  it("ler ou dar ciência, assumir e arquivar não resolve nem oculta o cancelamento, inclusive diante de recibo legado", async () => {
    const { t, scope, seed, ids } = await cancellationFixture();
    const beforeSummary = await t.query(
      api.administration.central.summary,
      scope("manager"),
    );
    const beforeNotices = await t.query(
      api.administration.central.notificationSnapshot,
      scope("manager"),
    );
    const id = await seed(),
      key = "cancellation:" + id;
    const before = await t.run((ctx) => ctx.db.get(id));
    for (let reading = 0; reading < 2; reading++)
      await t.query(api.administration.central.detail, {
        ...scope("manager"),
        key,
      });
    await expect(
      t.mutation(api.administration.central.acknowledgeNotification, {
        ...scope("manager"),
        key,
        fingerprint: "1:pending",
      }),
    ).rejects.toThrow("Analise o cancelamento");
    for (const action of [
      "acknowledge",
      "assume",
      "archive",
      "approve",
      "reject",
      "return",
      "clarify",
    ] as const)
      await expect(
        t.mutation(api.administration.central.respond, {
          ...scope("manager"),
          key,
          fingerprint: "1:pending",
          action,
          reason: "Motivo informado",
        }),
      ).rejects.toThrow("Analise o cancelamento");
    expect(await t.run((ctx) => ctx.db.get(id))).toEqual(before);
    expect(
      await t.run((ctx) => ctx.db.query("administrativeReceipts").collect()),
    ).toEqual([]);
    expect(
      await t.run((ctx) =>
        ctx.db.query("administrativeNoticeReceipts").collect(),
      ),
    ).toEqual([]);
    await t.run(async (ctx) => {
      await ctx.db.insert("administrativeReceipts", {
        unit: "matriz",
        operatorId: ids.manager,
        key,
        fingerprint: "1:pending",
        acknowledgedAt: new Date().toISOString(),
        assumed: true,
        response: "Ciente",
        responseAt: "",
        archived: true,
      });
      await ctx.db.insert("administrativeNoticeReceipts", {
        unit: "matriz",
        operatorId: ids.manager,
        key,
        fingerprint: "1:pending",
        acknowledgedAt: new Date().toISOString(),
      });
    });
    expect(
      await t.query(api.administration.central.detail, {
        ...scope("manager"),
        key,
      }),
    ).toMatchObject({
      key,
      pendingDecision: true,
      acknowledged: false,
      assumed: false,
      archived: false,
    });
    expect(
      (await t.query(api.administration.central.summary, scope("manager")))
        .count,
    ).toBe(beforeSummary.count + 1);
    const notices = await t.query(
      api.administration.central.notificationSnapshot,
      scope("manager"),
    );
    expect(notices.filter((entry) => entry.source !== "cancellation")).toEqual(
      beforeNotices,
    );
    expect(notices.filter((entry) => entry.source === "cancellation")).toEqual([
      expect.objectContaining({
        key,
        acknowledged: false,
        pendingDecision: true,
      }),
    ]);
  });
  it("mantém alertas para ambos até decisão real e protege falha, concorrência e replay sem criar outra decisão na Central", async () => {
    const { t, scope, seed, ownerScope, ownerId } = await cancellationFixture();
    const recipients = [scope("manager"), ownerScope];
    const beforeCounts = await Promise.all(
      recipients.map(
        async (who) =>
          (await t.query(api.administration.central.summary, who)).count,
      ),
    );
    const id = await seed(),
      key = "cancellation:" + id;
    const decision = {
      ...ownerScope,
      mode: "caixa" as const,
      id,
      expectedVersion: 1,
      approve: false,
      note: "Cliente decidiu manter a compra",
      operationId: "f".repeat(64),
    };
    await expect(
      t.mutation(api.operations.changes.decide, {
        ...decision,
        expectedVersion: 2,
      }),
    ).rejects.toThrow("change_conflict");
    for (const [index, who] of recipients.entries()) {
      expect(
        (
          await t.query(api.administration.central.notificationSnapshot, who)
        ).some((entry) => entry.key === key),
      ).toBe(true);
      expect(
        (await t.query(api.administration.central.summary, who)).count,
      ).toBe(beforeCounts[index] + 1);
    }
    const result = await t.mutation(api.operations.changes.decide, decision);
    expect(await t.mutation(api.operations.changes.decide, decision)).toEqual(
      result,
    );
    await expect(
      t.mutation(api.operations.changes.decide, {
        ...decision,
        ...scope("manager"),
        unit: "matriz" as const,
        operationId: "1".repeat(64),
      }),
    ).rejects.toThrow("change_conflict");
    for (const [index, who] of recipients.entries()) {
      expect(
        (
          await t.query(api.administration.central.notificationSnapshot, who)
        ).some((entry) => entry.key === key),
      ).toBe(false);
      expect(
        (await t.query(api.administration.central.summary, who)).count,
      ).toBe(beforeCounts[index]);
      expect(
        await t.query(api.administration.central.detail, { ...who, key }),
      ).toMatchObject({
        key,
        fingerprint: "2:rejected",
        status: "rejected",
        closed: true,
        pendingDecision: false,
        response: "Cliente decidiu manter a compra",
      });
    }
    const factual = await t.run((ctx) => ctx.db.get(id));
    expect(factual).toMatchObject({
      decided: {
        actor: { operatorId: ownerId, name: "Proprietária fictícia" },
        at: expect.any(Number),
      },
      state: "rejected",
    });
    expect(
      await t.run((ctx) => ctx.db.query("administrativeEvents").collect()),
    ).toEqual([]);
    expect(
      await t.run((ctx) => ctx.db.query("orderChangeEvents").collect()),
    ).toHaveLength(1);
  });
  it("lista aprovados e recusados somente no histórico, conservando o mesmo ID sem notificações duplicadas", async () => {
    const { t, scope, seed, list } = await cancellationFixture();
    const approved = await seed("approved"),
      rejected = await seed("rejected");
    expect(
      (await list("manager")).page.filter(
        (entry) => entry.source === "cancellation",
      ),
    ).toEqual([]);
    const history = (await list("manager", "history")).page.filter(
      (entry) => entry.source === "cancellation",
    );
    expect(history.map((entry) => entry.key).sort()).toEqual(
      ["cancellation:" + approved, "cancellation:" + rejected].sort(),
    );
    expect(
      history.every(
        (entry) =>
          entry.closed &&
          !entry.pendingDecision &&
          entry.response === "Resultado factual",
      ),
    ).toBe(true);
    expect(
      (
        await t.query(
          api.administration.central.notificationSnapshot,
          scope("manager"),
        )
      ).filter((entry) => entry.source === "cancellation"),
    ).toEqual([]);
  });
  it("conta toda a fila acima de cem e abre por ID o assunto fora da primeira página", async () => {
    const { t, scope, seed, list } = await cancellationFixture();
    const beforeList = await list("manager");
    const beforeSummary = await t.query(
      api.administration.central.summary,
      scope("manager"),
    );
    const beforeNotices = await t.query(
      api.administration.central.notificationSnapshot,
      scope("manager"),
    );
    const ids = [];
    for (let index = 0; index < 103; index++) ids.push(await seed());
    const first = await list("manager");
    expect(first.total).toBe(beforeList.total + 103);
    expect(first.unread).toBe(beforeList.unread + 103);
    expect(first.page).toHaveLength(20);
    const outside = ids.find(
      (id) => !first.page.some((entry) => entry.key === "cancellation:" + id),
    )!;
    expect(
      await t.query(api.administration.central.detail, {
        ...scope("manager"),
        key: "cancellation:" + outside,
      }),
    ).toMatchObject({ changeId: outside, pendingDecision: true });
    expect(
      (await t.query(api.administration.central.summary, scope("manager")))
        .count,
    ).toBe(beforeSummary.count + 103);
    const notices = await t.query(
      api.administration.central.notificationSnapshot,
      scope("manager"),
    );
    expect(notices.filter((entry) => entry.source !== "cancellation")).toEqual(
      beforeNotices,
    );
    expect(
      notices.filter((entry) => entry.source === "cancellation"),
    ).toHaveLength(103);
  });
});
describe("DEC-CATALOGO-308: Central Administrativa", () => {
  it("entrega só ao destinatário e exige sessão e unidade, inclusive para histórico", async () => {
    const { t, scope, send, list } = await fixture();
    const id = await send();
    expect((await list()).page.map((e) => e.key)).toContain("message:" + id);
    expect((await list("other")).page).toHaveLength(0);
    expect((await list("foreign")).page).toHaveLength(0);
    await expect(
      list("staff", "received", { unitScope: true }),
    ).rejects.toThrow();
    await expect(
      t.query(api.administration.central.summary, {
        ...scope(),
        unit: "filial-1",
      }),
    ).rejects.toThrow();
    await expect(
      t.query(api.administration.central.events, {
        ...scope("other"),
        key: "message:" + id,
      }),
    ).rejects.toThrow();
    await expect(
      t.query(api.administration.central.summary, {
        ...scope(),
        credential: "bad",
      }),
    ).rejects.toThrow();
  });
  it("ciência fica por pessoa, é idempotente e não encerra a mensagem", async () => {
    const { t, scope, send, respond, list } = await fixture();
    const id = await send({ target: "unit" });
    const key = "message:" + id;
    await respond("staff", key, "acknowledge");
    await respond("staff", key, "acknowledge");
    expect((await list()).page).toHaveLength(0);
    expect((await list("staff", "history")).page[0].acknowledged).toBe(true);
    expect((await list("other")).page[0].acknowledged).toBe(false);
    expect(await t.run((ctx) => ctx.db.get(id))).toMatchObject({
      status: "pending",
    });
    expect(
      (
        await t.query(api.administration.central.events, { ...scope(), key })
      ).filter((e) => e.action === "Ciente"),
    ).toHaveLength(1);
    expect(
      (await list("manager", "sent")).page[0].recipients.find(
        (r) => r.name === "staff",
      )?.response,
    ).toBe("Ciente");
  });
  it("edição exige nova ciência e rejeita resposta à versão anterior", async () => {
    const { t, scope, send, respond, list } = await fixture();
    const id = await send(),
      key = "message:" + id;
    const before = (await list()).page[0];
    await respond("staff", key, "acknowledge");
    await t.mutation(api.administration.central.edit, {
      ...scope("manager"),
      messageId: id,
      version: 1,
      title: "Orientação revista",
      note: "Conferir balcão e salão",
      cancel: false,
      reason: "",
    });
    expect((await list()).page[0]).toMatchObject({
      acknowledged: false,
      version: 2,
    });
    await expect(
      t.mutation(api.administration.central.respond, {
        ...scope(),
        key,
        fingerprint: before.fingerprint,
        action: "acknowledge",
        reason: "",
      }),
    ).rejects.toThrow("alterado");
    expect(
      (
        await t.query(api.administration.central.events, { ...scope(), key })
      ).some((e) => e.snapshot.includes("Orientação revista")),
    ).toBe(true);
  });
  it("deduplica reenvios e rejeita a mesma operação com conteúdo diferente", async () => {
    const { send } = await fixture();
    const operationId = "retry-example";
    expect(await send({ operationId })).toBe(await send({ operationId }));
    await expect(send({ operationId, title: "Outra" })).rejects.toThrow(
      "alterado",
    );
  });
  it("restringe broadcasts, origem/destino e solicitação a aprovadores gerenciais", async () => {
    const { send, ids } = await fixture();
    await expect(send({ target: "unit" }, "staff")).rejects.toThrow("coletivo");
    await expect(send({ recipientId: ids.foreign })).rejects.toThrow(
      "destinatários",
    );
    await expect(send({ kind: "request" })).rejects.toThrow("gerência");
    await expect(send({ note: " " })).rejects.toThrow();
  });
  it("recusa exige motivo, decisão encerra só a solicitação e devolve resultado ao remetente", async () => {
    const { send, respond, list, ids } = await fixture();
    const id = await send(
        { kind: "request", recipientId: ids.manager },
        "staff",
      ),
      key = "message:" + id;
    await expect(respond("manager", key, "acknowledge")).rejects.toThrow(
      "indisponível",
    );
    await expect(respond("manager", key, "reject")).rejects.toThrow("Preencha");
    await respond("manager", key, "reject", "Solicitar revisão do horário");
    const result = (await list()).page.find((e) => e.key === "result:" + id)!;
    expect(result.note).toContain("revisão");
    expect((await list("staff", "sent")).page[0].status).toBe("rejected");
    expect(
      (await list("staff", "sent")).page[0].recipients[0].response,
    ).toContain("Recusada");
    await expect(respond("manager", key, "approve")).rejects.toThrow(
      "autorizada",
    );
  });
  it("esclarecimento retorna ao remetente e arquivar conserva mensagem e auditoria", async () => {
    const { send, respond, list, t, scope } = await fixture();
    const id = await send(),
      key = "message:" + id;
    await expect(respond("staff", key, "archive")).rejects.toThrow("ciência");
    await respond("staff", key, "clarify", "Qual balcão?");
    expect(
      (await list("manager")).page.find((e) => e.key.startsWith("reply:"))
        ?.note,
    ).toBe("Qual balcão?");
    await respond("staff", key, "archive");
    expect(await t.run((ctx) => ctx.db.get(id))).toBeTruthy();
    expect(
      (
        await t.query(api.administration.central.events, { ...scope(), key })
      ).map((e) => e.action),
    ).toContain("Arquivada");
  });
  it("assumir e devolver tarefa conservam estado na Agenda e avisam o gerente", async () => {
    const { t, scope, ids, list, respond } = await fixture();
    const taskId = await t.mutation(api.agenda.operational.create, {
      ...scope("manager"),
      titulo: "Conferir forno",
      dataReferencia: "2026-10-08",
      horario: "10:00",
      responsavelId: ids.staff,
      prioridade: "attention",
      operationId: "task-create",
    });
    const key = "agenda:" + taskId;
    await respond("staff", key, "assume");
    expect(await t.run((ctx) => ctx.db.get(taskId))).toMatchObject({
      status: "pendente",
    });
    await respond("staff", key, "return", "Estou em outro setor");
    expect(
      (await list("manager")).page.find((e) => e.source === "return")?.note,
    ).toContain("outro setor");
    expect((await list()).page.find((e) => e.key === key)?.closed).toBe(false);
    await expect(respond("staff", key, "archive")).rejects.toThrow();
  });
  it("conclusão e transferência na origem atualizam a central sem manter devolução antiga", async () => {
    const { t, scope, ids, list, respond } = await fixture();
    const taskId = await t.mutation(api.agenda.operational.create, {
      ...scope("manager"),
      titulo: "Conferir forno",
      dataReferencia: "2026-10-08",
      horario: "10:00",
      responsavelId: ids.staff,
      prioridade: "attention",
      operationId: "task-create",
    });
    await respond("staff", "agenda:" + taskId, "return", "Indisponível");
    await t.mutation(api.agenda.operational.update, {
      ...scope("manager"),
      taskId,
      expectedVersion: 1,
      titulo: "Conferir forno",
      dataReferencia: "2026-10-08",
      horario: "10:00",
      responsavelId: ids.other,
      prioridade: "attention",
      operationId: "task-transfer",
    });
    expect((await list()).page.some((e) => e.taskId === taskId)).toBe(false);
    expect(
      (await list("manager")).page.some((e) => e.source === "return"),
    ).toBe(false);
    await t.mutation(api.agenda.operational.complete, {
      ...scope("other"),
      taskId,
      expectedVersion: 2,
      operationId: "task-complete",
    });
    expect(
      (await list("other", "history")).page.find((e) => e.taskId === taskId)
        ?.status,
    ).toBe("concluida");
    expect(
      (await list("manager")).page.find(
        (e) => e.key === "agenda-result:" + taskId,
      )?.note,
    ).toContain("concluída");
  });
  it("solicitação de PIN não expõe segredos e resultado chega ao colaborador", async () => {
    const { t, scope, list } = await fixture();
    await t.mutation(api.auth.pinReset.requestReset, {
      operatorId: "011",
      newPinHash: "pin_4567",
    });
    const pending = (await list("manager")).page.find(
      (e) => e.source === "pin",
    )!;
    expect(JSON.stringify(pending)).not.toMatch(/pinHash|newPinHash|pin_4567/);
    expect((await list()).page.some((e) => e.source === "pin")).toBe(false);
    await t.mutation(api.auth.pinReset.rejectReset, {
      ...scope("manager"),
      resetId: pending.resetId as never,
      reason: "Confirmar identidade",
    });
    expect(
      (await list()).page.find((e) => e.source === "result")?.note,
    ).toContain("Confirmar identidade");
    expect(
      (await list("staff", "sent")).page.find((e) => e.source === "pin")
        ?.status,
    ).toBe("rejected");
  });
  it("catálogo agrupa problemas e ciência não corrige nem resolve a origem", async () => {
    const { list, respond, t } = await fixture();
    const issue = (await list("manager")).page.find(
      (e) => e.source === "catalog",
    )!;
    expect(issue).toBeTruthy();
    await respond("manager", issue.key, "acknowledge");
    expect(
      (await list("manager")).page.find((e) => e.key === issue.key),
    ).toMatchObject({ acknowledged: true, closed: false });
    expect(
      await t.run((ctx) => ctx.db.query("managerIssues").collect()),
    ).toHaveLength(0);
    expect((await list()).page.some((e) => e.source === "catalog")).toBe(false);
  });
  it("mantém solicitações de acesso na primeira página mesmo com muitas pendências de catálogo", async () => {
    const { t, list, send, ids, scope } = await fixture();
    for (let i = 0; i < 25; i++) {
      await t.mutation(api.catalog.managerIssues.create, {
        ...scope("manager"),
        title: `Produto ${i + 1}`,
        note: "Revisar cadastro",
        area: "catalogo",
        priority: "review",
      });
    }
    await t.mutation(api.auth.pinReset.requestReset, {
      operatorId: "011",
      newPinHash: "pin_4567",
    });
    await send({ recipientId: ids.manager, area: "financeiro" }, "staff");
    const page = await list("manager");
    expect(page.total).toBeGreaterThan(20);
    expect(page.page).toHaveLength(20);
    expect(page.page.some((e) => e.source === "pin")).toBe(true);
    expect(page.page.some((e) => e.area === "financeiro")).toBe(true);
    expect(page.areaCounts.acessos).toBe(1);
    expect(page.areaCounts.catalogo).toBeGreaterThan(20);
    const next = await list("manager", "received", { offset: 20 });
    expect(
      next.page.every((e) => !page.page.some((p) => p.key === e.key)),
    ).toBe(true);
  });
  it("cancelamento exige autor e motivo e mantém o histórico", async () => {
    const { t, scope, send, list } = await fixture();
    const id = await send();
    const args = {
      messageId: id,
      version: 1,
      title: "Orientação",
      note: "Conferir balcão",
      cancel: true,
      reason: "Envio duplicado",
    };
    await expect(
      t.mutation(api.administration.central.edit, { ...scope(), ...args }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.administration.central.edit, {
        ...scope("manager"),
        ...args,
        reason: "",
      }),
    ).rejects.toThrow();
    await t.mutation(api.administration.central.edit, {
      ...scope("manager"),
      ...args,
    });
    expect((await list("staff", "history")).page[0].status).toBe("cancelled");
  });
});

describe("DEC-CATALOGO-339: índices de recibos e conferência autorizada", () => {
  it("mantém o primeiro recibo atual e todas as respostas em ordem, sem herdar versões, pessoas ou unidades antigas", async () => {
    const { t, ids, scope, send, list } = await fixture();
    const first = await send({ title: "Orientação atual" });
    const old = await send({ title: "Orientação revisada" });
    const foreign = await send({ title: "Orientação sem ciência" });
    await t.run(async (ctx) => {
      for (const [id, date] of [
        [first, "01"],
        [old, "02"],
        [foreign, "03"],
      ] as const)
        await ctx.db.patch(id, { updatedAt: `2026-10-12T10:${date}:00.000Z` });
      const receipt = {
        unit: "matriz",
        operatorId: ids.staff,
        key: "message:" + first,
        fingerprint: "1:pending",
        assumed: false,
        response: "Primeira resposta",
        responseAt: "2026-10-12T11:00:00.000Z",
        archived: false,
        acknowledgedAt: "2026-10-12T11:00:00.000Z",
      };
      await ctx.db.insert("administrativeReceipts", receipt);
      await ctx.db.insert("administrativeReceipts", {
        ...receipt,
        assumed: true,
        archived: true,
        response: "Segunda resposta",
      });
      await ctx.db.insert("administrativeReceipts", {
        ...receipt,
        key: "message:" + old,
        fingerprint: "0:pending",
        response: "Versão antiga",
      });
      await ctx.db.insert("administrativeReceipts", {
        ...receipt,
        key: "message:" + foreign,
        unit: "filial-1",
        response: "Outra unidade",
      });
      await ctx.db.insert("administrativeReceipts", {
        ...receipt,
        key: "message:" + foreign,
        operatorId: ids.other,
        response: "Outra pessoa",
      });
    });
    const received = await list();
    expect(received.page.map((entry) => entry.key)).toEqual([
      "message:" + foreign,
      "message:" + old,
    ]);
    expect(received).toMatchObject({
      total: 2,
      unread: 2,
      areaCounts: { pedidos: 2 },
    });
    expect(
      received.page.every(
        (entry) =>
          !entry.acknowledged &&
          !entry.assumed &&
          !entry.archived &&
          !entry.response,
      ),
    ).toBe(true);
    expect(
      (await list("staff", "history")).page.find(
        (entry) => entry.key === "message:" + first,
      ),
    ).toMatchObject({
      fingerprint: "1:pending",
      acknowledged: true,
      assumed: false,
      archived: false,
      response: "Primeira resposta",
    });
    const sent = (await list("manager", "sent")).page.find(
      (entry) => entry.key === "message:" + first,
    )!;
    expect(
      sent.recipients.find((person) => person.id === ids.staff),
    ).toMatchObject({
      response: "Primeira resposta",
      date: "2026-10-12T11:00:00.000Z",
    });
    const returned = (
      await list("manager", "received", { search: "Orientação atual" })
    ).page.filter((entry) => entry.key === "reply:" + first + ":" + ids.staff);
    expect(returned.map((entry) => entry.note)).toEqual([
      "Primeira resposta",
      "Segunda resposta",
    ]);
    expect(await t.query(api.administration.central.summary, scope())).toEqual({
      count: 2,
      groups: { cancellations: 0, refunds: 0, other: 2 },
      first: {
        key: "message:" + foreign,
        fingerprint: "1:pending",
        title: "Orientação sem ciência",
      },
    });
    expect(
      (
        await t.query(api.administration.central.notificationSnapshot, scope())
      ).map((entry) => [entry.key, entry.fingerprint]),
    ).toEqual([
      ["message:" + foreign, "1:pending"],
      ["message:" + old, "1:pending"],
    ]);
    expect((await list("other")).page).toHaveLength(0);
    expect((await list("foreign")).page).toHaveLength(0);
  });

  it("preserva a seleção da Agenda e invalida recibos e retornos após nova versão", async () => {
    const { t, ids, scope, list } = await fixture();
    const taskId = await t.mutation(api.agenda.operational.create, {
      ...scope("manager"),
      titulo: "339 conferir pedido",
      dataReferencia: "2026-10-12",
      horario: "10:00",
      responsavelId: ids.staff,
      prioridade: "critical",
      operationId: "agenda-index-339",
    });
    const task = (await t.run((ctx) => ctx.db.get(taskId)))!;
    const fingerprint = `${task.version ?? 0}:${task.status}:${task.atualizadaEm}`;
    await t.run(async (ctx) => {
      const receipt = {
        unit: "matriz",
        operatorId: ids.staff,
        key: "agenda:" + taskId,
        fingerprint,
        assumed: false,
        response: "Primeiro retorno",
        responseAt: "2026-10-12T11:00:00.000Z",
        archived: false,
      };
      await ctx.db.insert("administrativeReceipts", {
        ...receipt,
        fingerprint: "antiga",
        assumed: true,
        response: "Retorno antigo",
      });
      await ctx.db.insert("administrativeReceipts", receipt);
      await ctx.db.insert("administrativeReceipts", {
        ...receipt,
        assumed: true,
        archived: true,
        response: "Segundo retorno",
      });
    });
    expect(
      (await list()).page.find((entry) => entry.key === "agenda:" + taskId),
    ).toMatchObject({
      fingerprint,
      assumed: false,
      acknowledged: false,
      archived: false,
      response: "Primeiro retorno",
      recipients: [
        {
          id: ids.staff,
          name: "staff",
          response: "Primeiro retorno",
          date: "2026-10-12T11:00:00.000Z",
        },
      ],
    });
    expect(
      (
        await list("manager", "received", { search: "339 conferir pedido" })
      ).page
        .filter((entry) => entry.source === "return")
        .map((entry) => entry.note),
    ).toEqual(["Primeiro retorno", "Segundo retorno"]);
    expect(
      await t.query(api.administration.central.summary, scope()),
    ).toMatchObject({
      count: 1,
      first: { key: "agenda:" + taskId, fingerprint },
    });
    await t.run((ctx) =>
      ctx.db.patch(taskId, {
        version: (task.version ?? 0) + 1,
        atualizadaEm: "2026-10-12T12:00:00.000Z",
      }),
    );
    const updated = (await list()).page.find(
      (entry) => entry.key === "agenda:" + taskId,
    )!;
    expect(updated).toMatchObject({
      assumed: false,
      acknowledged: false,
      archived: false,
      response: "",
    });
    expect(updated.fingerprint).not.toBe(fingerprint);
    expect(
      (
        await list("manager", "received", { search: "339 conferir pedido" })
      ).page.some((entry) => entry.source === "return"),
    ).toBe(false);
    expect(
      (
        await t.query(api.administration.central.notificationSnapshot, scope())
      )[0],
    ).toMatchObject({
      key: "agenda:" + taskId,
      fingerprint: updated.fingerprint,
    });
  });

  it("descarta a origem de conferência sem destinatário/remetente autorizado, mas conserva a falha para quem possui acesso", async () => {
    const { t, ids, scope, list } = await fixture();
    const conferenceId = await t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        numero: "339",
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "retirada",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: ids.other,
        operadorAberturaNomeSnapshot: "other",
        totalBruto: 0,
        totalLiquido: 0,
        dataAbertura: "2026-10-12T10:00:00.000Z",
      });
      const fact = {
        actor: { operatorId: ids.other, name: "other", role: "atendente" },
        at: 1,
      };
      const id = await ctx.db.insert("orderConferences", {
        unit: "matriz",
        order: { kind: "presencial", pedidoId },
        orderKey: "presencial:" + pedidoId,
        version: 1,
        state: "claimed",
        fingerprint: "inexistente",
        checkedKeys: [],
        sender: fact,
        owner: fact,
        updatedAt: 1,
      });
      await ctx.db.delete(pedidoId);
      await ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: ids.staff,
        stations: ["separacao"],
        version: 1,
        updatedBy: ids.manager,
        updatedAt: 1,
      });
      return id;
    });
    expect((await list()).page).toHaveLength(0);
    expect(await t.query(api.administration.central.summary, scope())).toEqual({
      count: 0,
      groups: { cancellations: 0, refunds: 0, other: 0 },
      first: null,
    });
    expect(
      await t.query(api.administration.central.notificationSnapshot, scope()),
    ).toEqual([]);
    expect(
      await t.query(api.administration.central.detail, {
        ...scope(),
        key: "fulfillment:" + conferenceId,
      }),
    ).toBeNull();
    await expect(list("other", "sent")).rejects.toThrow(
      "conference_unavailable",
    );
    await expect(
      list("manager", "received", { unitScope: true }),
    ).rejects.toThrow("conference_unavailable");
    await expect(
      list("staff", "received", { unitScope: true }),
    ).rejects.toThrow("gerencial");
    expect((await list("foreign")).page).toHaveLength(0);
  });

  it.each(["mesa", "retirada"] as const)(
    "DEC440 projeta mesa factual somente nos avisos autorizados de %s sem alterar registros",
    async (modalidade) => {
      const { t, ids, scope } = await fixture();
      const before = await t.run(async (ctx) => {
        const pedidoId = await ctx.db.insert("pedidos", {
          numero: "440",
          unit: "matriz",
          canalOrigem: "garcom",
          modalidadeAtendimento: modalidade,
          mesaNumeroSnapshot: modalidade === "mesa" ? 12 : undefined,
          mesaAreaSnapshot: modalidade === "mesa" ? "salao" : undefined,
          status: "aberto",
          statusEntidade: "ativo",
          operadorAberturaId: ids.staff,
          operadorAberturaNomeSnapshot: "staff",
          totalBruto: 0,
          totalLiquido: 0,
          dataAbertura: "2026-10-22T12:00:00Z",
        });
        const order = { kind: "presencial" as const, pedidoId };
        const source = await conferenceSource(ctx, "matriz", order);
        const id = await ctx.db.insert("orderConferences", {
          unit: "matriz",
          order,
          orderKey: `presencial:${pedidoId}`,
          version: 3,
          state: "claimed",
          fingerprint: source.fingerprint,
          checkedKeys: [],
          sender: {
            actor: { operatorId: ids.staff, name: "staff", role: "atendente" },
            at: 1,
          },
          owner: {
            actor: { operatorId: ids.other, name: "other", role: "atendente" },
            at: 2,
          },
          impediment: "Conferir bebida",
          updatedAt: 3,
        });
        return {
          id,
          pedidoId,
          pedido: await ctx.db.get(pedidoId),
          conference: await ctx.db.get(id),
        };
      });
      const snapshot = await t.query(
        api.administration.central.notificationSnapshot,
        scope(),
      );
      const entry = snapshot.find(
        (row) => row.key === `fulfillment-result:${before.id}`,
      );
      expect(entry).toBeDefined();
      expect(entry?.mesaNumero).toBe(modalidade === "mesa" ? 12 : undefined);
      expect(entry?.mesaArea).toBe(modalidade === "mesa" ? "salao" : undefined);
      expect(
        (
          await t.query(
            api.administration.central.notificationSnapshot,
            scope("foreign"),
          )
        ).some((row) => row.orderNumber === "#440"),
      ).toBe(false);
      expect(await t.run((ctx) => ctx.db.get(before.pedidoId))).toEqual(
        before.pedido,
      );
      expect(await t.run((ctx) => ctx.db.get(before.id))).toEqual(
        before.conference,
      );
    },
  );

  it("conserva conferência, impedimento, fingerprint, contador e escopo para remetente, proprietário e gerente", async () => {
    const { t, ids, scope, list, send } = await fixture();
    const conferenceId = await t.run(async (ctx) => {
      const pedidoId = await ctx.db.insert("pedidos", {
        numero: "339",
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "retirada",
        status: "aberto",
        statusEntidade: "ativo",
        operadorAberturaId: ids.staff,
        operadorAberturaNomeSnapshot: "staff",
        totalBruto: 0,
        totalLiquido: 0,
        dataAbertura: "2026-10-12T10:00:00.000Z",
      });
      const order = { kind: "presencial" as const, pedidoId };
      const source = await conferenceSource(ctx, "matriz", order);
      const sender = {
        actor: { operatorId: ids.staff, name: "staff", role: "atendente" },
        at: 1,
      };
      const owner = {
        actor: { operatorId: ids.other, name: "other", role: "atendente" },
        at: 2,
      };
      await ctx.db.insert("productionAssignments", {
        unit: "matriz",
        operatorRef: ids.staff,
        stations: ["separacao"],
        version: 1,
        updatedBy: ids.manager,
        updatedAt: 1,
      });
      return ctx.db.insert("orderConferences", {
        unit: "matriz",
        order,
        orderKey: "presencial:" + pedidoId,
        version: 3,
        state: "claimed",
        fingerprint: source.fingerprint,
        checkedKeys: [],
        sender,
        owner,
        impediment: "Falta item",
        updatedAt: 1000,
      });
    });
    const key = "fulfillment:" + conferenceId;
    expect(
      (await list("staff", "sent")).page.find((entry) => entry.key === key),
    ).toMatchObject({
      recipient: false,
      sent: true,
      fingerprint: "3:claimed:false",
      title: "Conferência · #339",
      conferenceLabel: "Balcão",
      order: { kind: "presencial" },
      note: "Impedimento: Falta item",
      assumed: true,
      priority: 0,
    });
    expect((await list()).page.map((entry) => entry.key)).toEqual([
      "fulfillment-result:" + conferenceId,
    ]);
    const responseNotice = (
      await t.query(api.administration.central.notificationSnapshot, scope())
    ).find((entry) => entry.key === "fulfillment-result:" + conferenceId);
    expect(responseNotice).toMatchObject({
      source: "result",
      orderNumber: "#339",
      canAcknowledge: true,
    });
    expect(responseNotice?.order).toEqual(
      (await t.run((ctx) => ctx.db.get(conferenceId)))?.order,
    );
    expect(
      await t.query(api.administration.central.summary, scope()),
    ).toMatchObject({ count: 1 });
    expect(
      (
        await list("manager", "received", {
          unitScope: true,
          search: "Conferência · #339",
        })
      ).page.find((entry) => entry.key === key),
    ).toMatchObject({
      recipient: true,
      sent: false,
      fingerprint: "3:claimed:false",
    });
    await t.run((ctx) =>
      ctx.db.patch(conferenceId, {
        owner: {
          actor: { operatorId: ids.staff, name: "staff", role: "atendente" },
          at: 2,
        },
      }),
    );
    expect(
      (await list()).page.find((entry) => entry.key === key),
    ).toMatchObject({
      recipient: true,
      sent: true,
      assumed: true,
      fingerprint: "3:claimed:false",
    });
    // An already assumed task is retained in the list but not counted again as actionable.
    expect(
      await t.query(api.administration.central.summary, scope()),
    ).toMatchObject({
      count: 1,
      first: { key: "fulfillment-result:" + conferenceId },
    });
    expect(
      (
        await t.query(api.administration.central.notificationSnapshot, scope())
      ).map((entry) => entry.key),
    ).toEqual(["fulfillment-result:" + conferenceId]);
    expect((await list("foreign")).page).toHaveLength(0);
    // DEC423: count administrative records directly; one order can have many events.
    await send({ title: "Orientação administrativa" });
    await send({ title: "Segunda orientação" });
    const presentation = await t.query(api.administration.central.summary, {
      ...scope(),
      includePresentationCounts: true,
    });
    const administrative = await list("staff", "received", {
      pendingGroup: "administrative",
    });
    expect(presentation).toMatchObject({ count: 3, administrativeCount: 2 });
    expect(administrative.total).toBe(presentation.administrativeCount);
    expect(administrative.page.every((entry) => !entry.order)).toBe(true);
    expect(
      (await list("staff", "received", { pendingGroup: "other" })).total,
    ).toBe(3);
    expect(
      await t.query(api.administration.central.summary, scope()),
    ).not.toHaveProperty("administrativeCount");
    expect(
      await t.query(api.administration.central.summary, {
        ...scope("foreign"),
        includePresentationCounts: true,
      }),
    ).toMatchObject({ administrativeCount: 0 });
    await expect(
      t.query(api.administration.central.summary, {
        ...scope(),
        unit: "filial-1",
        includePresentationCounts: true,
      }),
    ).rejects.toThrow();
  });
});

describe("DEC-CATALOGO-334: ciência independente da chegada", () => {
  it("expõe apenas metadata autorizada e restringe sessão, unidade e destinatário", async () => {
    const { t, scope, send } = await fixture();
    const id = await send(),
      key = "message:" + id;
    const snapshot = await t.query(
      api.administration.central.notificationSnapshot,
      scope(),
    );
    expect(snapshot).toEqual([
      expect.objectContaining({
        key,
        title: "Orientação",
        area: "pedidos",
        sender: "manager",
        kind: "notice",
        acknowledged: false,
        source: "message",
        canAcknowledge: true,
      }),
    ]);
    expect(Object.keys(snapshot[0]).sort()).toEqual(
      [
        "key",
        "fingerprint",
        "title",
        "area",
        "sender",
        "kind",
        "date",
        "acknowledged",
        "source",
        "canAcknowledge",
      ].sort(),
    );
    expect(
      await t.query(
        api.administration.central.notificationSnapshot,
        scope("other"),
      ),
    ).toHaveLength(0);
    expect(
      await t.query(
        api.administration.central.notificationSnapshot,
        scope("foreign"),
      ),
    ).toHaveLength(0);
    for (const invalidScope of [
      { ...scope(), credential: "bad" },
      { ...scope(), unit: "filial-1" },
      { ...scope(), unit: "*" },
    ]) {
      await expect(
        t.query(api.administration.central.notificationSnapshot, invalidScope),
      ).rejects.toThrow();
      await expect(
        t.query(api.administration.central.detail, { ...invalidScope, key }),
      ).rejects.toThrow();
      await expect(
        t.mutation(api.administration.central.acknowledgeNotification, {
          ...invalidScope,
          key,
          fingerprint: snapshot[0].fingerprint,
        }),
      ).rejects.toThrow();
    }
    for (const who of ["other", "foreign"] as const) {
      expect(
        await t.query(api.administration.central.detail, {
          ...scope(who),
          key,
        }),
      ).toBeNull();
      await expect(
        t.mutation(api.administration.central.acknowledgeNotification, {
          ...scope(who),
          key,
          fingerprint: snapshot[0].fingerprint,
        }),
      ).rejects.toThrow("destinado");
    }
  });

  it("ciência e replay ficam por operador sem alterar mensagem, fila, contador ou resposta", async () => {
    const { t, scope, send, list } = await fixture();
    const id = await send({ target: "unit" }),
      key = "message:" + id;
    const first = (await list()).page.find((e) => e.key === key)!;
    const before = await t.query(api.administration.central.summary, scope());
    const args = { ...scope(), key, fingerprint: first.fingerprint };
    await t.mutation(api.administration.central.acknowledgeNotification, args);
    await t.mutation(api.administration.central.acknowledgeNotification, args);
    expect(
      await t.query(api.administration.central.notificationSnapshot, scope()),
    ).toContainEqual(expect.objectContaining({ key, acknowledged: true }));
    expect(
      await t.query(
        api.administration.central.notificationSnapshot,
        scope("other"),
      ),
    ).toContainEqual(expect.objectContaining({ key, acknowledged: false }));
    expect((await list()).page.find((e) => e.key === key)).toEqual(first);
    expect(await t.query(api.administration.central.summary, scope())).toEqual(
      before,
    );
    expect(await t.run((ctx) => ctx.db.get(id))).toMatchObject({
      status: "pending",
      version: 1,
    });
    expect(
      await t.run((ctx) =>
        ctx.db.query("administrativeNoticeReceipts").collect(),
      ),
    ).toHaveLength(1);
    expect(
      await t.run((ctx) => ctx.db.query("administrativeReceipts").collect()),
    ).toHaveLength(0);
    expect(
      await t.query(api.administration.central.events, { ...scope(), key }),
    ).toHaveLength(1); // Only the existing send event; no business response was written.
    await t.mutation(api.administration.central.acknowledgeNotification, {
      ...scope("other"),
      key,
      fingerprint: first.fingerprint,
    });
    expect(
      await t.run((ctx) =>
        ctx.db.query("administrativeNoticeReceipts").collect(),
      ),
    ).toHaveLength(2);
  });

  it("tarefas e solicitações continuam aguardando sua ação depois de Ciente", async () => {
    const { t, scope, ids, send, list } = await fixture();
    const taskId = await t.mutation(api.agenda.operational.create, {
      ...scope("manager"),
      titulo: "Conferir entrega",
      dataReferencia: "2026-10-10",
      horario: "10:00",
      responsavelId: ids.staff,
      prioridade: "attention",
      operationId: "task-notification-334",
    });
    const requestId = await send(
      { kind: "request", recipientId: ids.manager, title: "Troca de turno" },
      "staff",
    );
    for (const [who, key] of [
      ["staff", "agenda:" + taskId],
      ["manager", "message:" + requestId],
    ] as const) {
      const row = (await list(who)).page.find((e) => e.key === key)!;
      const before = await t.query(
        api.administration.central.summary,
        scope(who),
      );
      const acknowledge = () =>
        t.mutation(api.administration.central.acknowledgeNotification, {
          ...scope(who),
          key,
          fingerprint: row.fingerprint,
        });
      if (who === "manager")
        await expect(acknowledge()).rejects.toThrow(/Analise/);
      else await acknowledge();
      expect((await list(who)).page.find((e) => e.key === key)).toEqual(row);
      expect(
        await t.query(api.administration.central.summary, scope(who)),
      ).toEqual(before);
      expect(
        await t.query(
          api.administration.central.notificationSnapshot,
          scope(who),
        ),
      ).toContainEqual(
        expect.objectContaining({ key, acknowledged: who !== "manager" }),
      );
    }
    expect(await t.run((ctx) => ctx.db.get(taskId))).toMatchObject({
      status: "pendente",
    });
    expect(await t.run((ctx) => ctx.db.get(requestId))).toMatchObject({
      status: "pending",
      version: 1,
    });
    expect(
      await t.run((ctx) => ctx.db.query("administrativeReceipts").collect()),
    ).toHaveLength(0);
  });

  it("nova versão exige ciência própria e rejeita replay antigo ou fingerprint adulterado", async () => {
    const { t, scope, send } = await fixture();
    const id = await send(),
      key = "message:" + id;
    const before = (
      await t.query(api.administration.central.notificationSnapshot, scope())
    )[0];
    await t.mutation(api.administration.central.acknowledgeNotification, {
      ...scope(),
      key,
      fingerprint: before.fingerprint,
    });
    await t.mutation(api.administration.central.edit, {
      ...scope("manager"),
      messageId: id,
      version: 1,
      title: "Orientação atualizada",
      note: "Conferir salão",
      cancel: false,
      reason: "",
    });
    const after = (
      await t.query(api.administration.central.notificationSnapshot, scope())
    )[0];
    expect(after).toMatchObject({
      key,
      title: "Orientação atualizada",
      acknowledged: false,
    });
    expect(after.fingerprint).not.toBe(before.fingerprint);
    for (const fingerprint of [before.fingerprint, "adulterado"]) {
      await expect(
        t.mutation(api.administration.central.acknowledgeNotification, {
          ...scope(),
          key,
          fingerprint,
        }),
      ).rejects.toThrow("alterado");
    }
    await t.mutation(api.administration.central.acknowledgeNotification, {
      ...scope(),
      key,
      fingerprint: after.fingerprint,
    });
    expect(
      await t.run((ctx) =>
        ctx.db.query("administrativeNoticeReceipts").collect(),
      ),
    ).toHaveLength(2);
  });

  it("respostas reais e cancelamentos removem somente os avisos que deixaram de exigir ação", async () => {
    const { t, scope, send, respond } = await fixture();
    const id = await send(),
      key = "message:" + id;
    await respond("staff", key, "acknowledge");
    expect(
      await t.query(api.administration.central.notificationSnapshot, scope()),
    ).toHaveLength(0);
    await expect(
      t.mutation(api.administration.central.acknowledgeNotification, {
        ...scope(),
        key,
        fingerprint: "1:pending",
      }),
    ).rejects.toThrow("indisponível");
    const secondId = await send({ title: "Aviso cancelado" });
    await t.mutation(api.administration.central.edit, {
      ...scope("manager"),
      messageId: secondId,
      version: 1,
      title: "Aviso cancelado",
      note: "Conferir balcão",
      cancel: true,
      reason: "Não se aplica",
    });
    expect(
      await t.query(api.administration.central.notificationSnapshot, scope()),
    ).toHaveLength(0);
    await expect(
      t.mutation(api.administration.central.acknowledgeNotification, {
        ...scope(),
        key: "message:" + secondId,
        fingerprint: "2:cancelled",
      }),
    ).rejects.toThrow("indisponível");
    expect(
      await t.run((ctx) =>
        ctx.db.query("administrativeNoticeReceipts").collect(),
      ),
    ).toHaveLength(0);
  });

  it.each([
    ["retirada", "Balcão"],
    ["mesa", "Mesa 4"],
    ["delivery", "Entrega"],
  ] as const)(
    "DEC-341 projeta alvo factual e copy compacta de %s sem assumir ou alterar preparo",
    async (modalidadeAtendimento, label) => {
      const { t, ids, scope, list } = await fixture();
      const data = await t.run(async (ctx) => {
        const pedidoId = await ctx.db.insert("pedidos", {
          numero: "341",
          unit: "matriz",
          canalOrigem: "balcao",
          modalidadeAtendimento,
          mesaNumeroSnapshot: modalidadeAtendimento === "mesa" ? 4 : undefined,
          status: "em_producao",
          statusEntidade: "ativo",
          conferenceRequired: true,
          operadorAberturaId: ids.manager,
          operadorAberturaNomeSnapshot: "manager",
          totalBruto: 0,
          totalLiquido: 0,
          dataAbertura: "2026-10-12T14:30:00.000Z",
        });
        const order = { kind: "presencial" as const, pedidoId };
        const source = await conferenceSource(ctx, "matriz", order);
        const conferenceId = await ctx.db.insert("orderConferences", {
          unit: "matriz",
          order,
          orderKey: "presencial:" + pedidoId,
          version: 1,
          state: "pending",
          fingerprint: source.fingerprint,
          checkedKeys: [],
          sender: {
            actor: { operatorId: ids.manager, name: "Ruth", role: "gerente" },
            at: 1,
          },
          updatedAt: 1,
        });
        return {
          order,
          conferenceId,
          conference: await ctx.db.get(conferenceId),
          pedido: await ctx.db.get(pedidoId),
        };
      });
      const key = "fulfillment:" + data.conferenceId;
      expect(
        (await list("manager")).page.find((entry) => entry.key === key),
      ).toMatchObject({
        title: "Conferência · #341",
        conferenceLabel: label,
        order: data.order,
        note: "Aguardando designação do gerente",
        sender: "Ruth",
        forwardedAt: new Date(1).toISOString(),
        status: "open",
        assumed: false,
        recipient: true,
        sent: true,
        fingerprint: "1:pending:false",
      });
      expect(
        (await list("manager", "received", { search: label })).page,
      ).toContainEqual(expect.objectContaining({ key }));
      expect(
        await t.query(
          api.administration.central.notificationSnapshot,
          scope("manager"),
        ),
      ).not.toContainEqual(expect.objectContaining({ key }));
      const beforeScience = await t.query(
        api.administration.central.summary,
        scope("manager"),
      );
      expect(beforeScience.count).toBeGreaterThanOrEqual(1);
      await expect(
        t.mutation(api.administration.central.acknowledgeNotification, {
          ...scope("manager"),
          key,
          fingerprint: "1:pending:false",
        }),
      ).rejects.toThrow("Aviso indisponível");
      expect(
        await t.query(
          api.administration.central.notificationSnapshot,
          scope("manager"),
        ),
      ).not.toContainEqual(expect.objectContaining({ key }));
      expect(
        await t.query(api.administration.central.summary, scope("manager")),
      ).toEqual(beforeScience);
      expect((await list("staff")).page).toEqual([]);
      expect(await t.run((ctx) => ctx.db.get(data.conferenceId))).toEqual(
        data.conference,
      );
      expect(await t.run((ctx) => ctx.db.get(data.order.pedidoId))).toEqual(
        data.pedido,
      );
      expect(
        await t.run((ctx) => ctx.db.query("orderConferenceEvents").collect()),
      ).toEqual([]);
    },
  );
  it("DEC-341 imprimir tarefa a assumir preserva identidade, ciência, contagem e fatos de trabalho", async () => {
    const { t, ids, scope, list } = await fixture();
    const data = await t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Lanches",
        slug: "central-print",
        icon: "food",
        active: true,
        order: 1,
      });
      const productId = await ctx.db.insert("products", {
        name: "Misto",
        description: "Pão e queijo",
        documentKey: "central-print-misto",
        categoryId,
        basePrice: 9,
        priceStatus: "confirmado",
        active: true,
        featured: false,
      });
      const pedidoId = await ctx.db.insert("pedidos", {
        numero: "341-print",
        unit: "matriz",
        canalOrigem: "balcao",
        modalidadeAtendimento: "delivery",
        status: "em_producao",
        statusEntidade: "ativo",
        conferenceRequired: true,
        operadorAberturaId: ids.manager,
        operadorAberturaNomeSnapshot: "manager",
        totalBruto: 9,
        totalLiquido: 9,
        dataAbertura: "2026-10-12T14:30:00.000Z",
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
        dataAdicionado: "2026-10-12T14:30:00.000Z",
        presencialSentAt: 1,
        presencialWorkSector: "cozinha",
      });
      const order = { kind: "presencial" as const, pedidoId };
      const source = await conferenceSource(ctx, "matriz", order);
      const conferenceId = await ctx.db.insert("orderConferences", {
        unit: "matriz",
        order,
        orderKey: "presencial:" + pedidoId,
        version: 1,
        state: "pending",
        fingerprint: source.fingerprint,
        checkedKeys: [],
        sender: {
          actor: { operatorId: ids.manager, name: "Ruth", role: "gerente" },
          at: 1,
        },
        updatedAt: 1,
      });
      return {
        order,
        conferenceId,
        conference: await ctx.db.get(conferenceId),
        pedido: await ctx.db.get(pedidoId),
        item: await ctx.db.get(itemId),
        itemId,
      };
    });
    const key = "fulfillment:" + data.conferenceId;
    const beforeEntry = (await list("manager")).page.find(
      (entry) => entry.key === key,
    )!;
    const beforeSummary = await t.query(
      api.administration.central.summary,
      scope("manager"),
    );
    expect(beforeEntry).toMatchObject({ status: "open", assumed: false });
    await expect(
      t.mutation(api.administration.central.acknowledgeNotification, {
        ...scope("manager"),
        key,
        fingerprint: beforeEntry.fingerprint,
      }),
    ).rejects.toThrow("Aviso indisponível");
    const beforeNotices = await t.query(
      api.administration.central.notificationSnapshot,
      scope("manager"),
    );
    expect(beforeNotices).not.toContainEqual(expect.objectContaining({ key }));
    const beforeReceipts = await t.run((ctx) =>
      ctx.db.query("administrativeNoticeReceipts").collect(),
    );
    const printContext = (await t.query(
      api.operations.fulfillment.productionPrintContext,
      { ...scope("manager"), order: data.order },
    ))!;
    const result = await t.mutation(api.operations.fulfillment.change, {
      ...scope("manager"),
      order: data.order,
      action: "print",
      expectedVersion: printContext.version,
      printFingerprint: printContext.printFingerprint,
      operationId: crypto.randomUUID().replaceAll("-", "").padEnd(64, "0"),
    });
    expect(result.printDocument).toMatchObject({
      printedBy: "manager",
      items: [expect.objectContaining({ name: "Misto", quantity: 1 })],
    });
    expect(
      (await list("manager")).page.find((entry) => entry.key === key),
    ).toEqual(beforeEntry);
    expect(
      await t.query(api.administration.central.summary, scope("manager")),
    ).toEqual(beforeSummary);
    expect(
      await t.query(
        api.administration.central.notificationSnapshot,
        scope("manager"),
      ),
    ).toEqual(beforeNotices);
    expect(
      await t.run((ctx) =>
        ctx.db.query("administrativeNoticeReceipts").collect(),
      ),
    ).toEqual(beforeReceipts);
    expect(await t.run((ctx) => ctx.db.get(data.conferenceId))).toEqual(
      data.conference,
    );
    expect(await t.run((ctx) => ctx.db.get(data.order.pedidoId))).toEqual(
      data.pedido,
    );
    expect(await t.run((ctx) => ctx.db.get(data.itemId))).toEqual(data.item);
    expect(
      await t.run((ctx) => ctx.db.query("orderConferenceEvents").collect()),
    ).toEqual([
      expect.objectContaining({
        action: "print",
        version: data.conference!.version,
        fact: expect.objectContaining({
          actor: expect.objectContaining({ operatorId: ids.manager }),
        }),
      }),
    ]);
  });
  it("Ver assunto resolve o registro específico além da primeira página sem marcar ciência", async () => {
    const { t, scope, send, list } = await fixture();
    const ids = [];
    for (let i = 0; i < 25; i++) {
      ids.push(await send({ title: `Orientação ${i + 1}` }));
    }
    const first = await list();
    const outside = ids.find(
      (id) => !first.page.some((e) => e.key === "message:" + id),
    )!;
    const key = "message:" + outside;
    const detail = await t.query(api.administration.central.detail, {
      ...scope(),
      key,
    });
    expect(detail).toMatchObject({ key, recipient: true, acknowledged: false });
    expect(
      await t.query(api.administration.central.notificationSnapshot, scope()),
    ).toHaveLength(25);
    expect(
      await t.query(api.administration.central.detail, {
        ...scope(),
        key: "message:missing",
      }),
    ).toBeNull();
    expect(
      await t.run((ctx) =>
        ctx.db.query("administrativeNoticeReceipts").collect(),
      ),
    ).toHaveLength(0);
  });
});
it("DEC519 comunica a correção só a quem pode atuar ou supervisionar, atualiza o destinatário por etapa e preserva o acompanhamento", async () => {
  const { t, ids, scope, list } = await fixture();
  const seeded = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "qa519",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      name: "Lanche de teste",
      categoryId,
      basePrice: 9,
      priceStatus: "confirmado",
      origin: "produzido",
      productionSector: "cozinha",
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      numero: "519",
      unit: "matriz",
      canalOrigem: "balcao",
      modalidadeAtendimento: "retirada",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: ids.staff,
      operadorAberturaNomeSnapshot: "staff",
      clienteNomeSnapshot: "Cliente 519",
      totalBruto: 9,
      totalLiquido: 9,
      dataAbertura: new Date().toISOString(),
    });
    await ctx.db.insert("itensPedido", {
      unit: "matriz",
      pedidoId,
      produtoId: productId,
      nomeProdutoSnapshot: "Lanche de teste",
      precoProdutoSnapshot: 9,
      categoriaProdutoSnapshot: "Lanches",
      quantidade: 1,
      subtotal: 9,
      statusProducao: "pronto",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
      presencialSentAt: 1,
      presencialWorkSector: "cozinha",
      presencialWorkStation: "tradicionais",
      presencialCompletedAt: 1,
      presencialCompletedBy: ids.other,
    });
    const assignment = await ctx.db.insert("productionAssignments", {
      unit: "matriz",
      operatorRef: ids.other,
      stations: ["tradicionais"],
      version: 1,
      updatedBy: ids.manager,
      updatedAt: 1,
    });
    const order = { kind: "presencial" as const, pedidoId };
    const data = await correctionOrder(ctx, "matriz", order),
      item = data.items[0];
    const taskId = await ctx.db.insert("orderCorrectionTasks", {
      unit: "matriz",
      order,
      orderKey: "presencial:" + pedidoId,
      version: 1,
      state: "pending",
      number: "#519",
      customer: "Cliente 519",
      channel: "Balcão",
      itemKey: item.key,
      productId,
      itemName: item.name,
      quantity: 1,
      station: "tradicionais",
      recipient: { operatorId: ids.other, name: "other", role: "atendente" },
      destination: "sender",
      reason: "Ponto do produto",
      reported: {
        actor: { operatorId: ids.staff, name: "staff", role: "atendente" },
        at: 1,
      },
      requiresAuthorization: false,
      itemFingerprint: item.fingerprint,
      updatedAt: 1,
    });
    return {
      taskId,
      assignment,
      pedidoId,
      pedido: await ctx.db.get(pedidoId),
      task: await ctx.db.get(taskId),
    };
  });
  const key = "correction:" + seeded.taskId;
  const snapshot = async (who: keyof typeof credentials) =>
    (
      await t.query(api.administration.central.notificationSnapshot, scope(who))
    ).filter((e) => e.key === key);
  expect(await snapshot("staff")).toEqual([]);
  expect(await snapshot("foreign")).toEqual([]);
  expect(await snapshot("other")).toEqual([expect.objectContaining({ key, canCorrect: true })]);
  expect(await snapshot("manager")).toHaveLength(1);
  expect((await list("staff", "sent")).page.some((e) => e.key === key)).toBe(
    true,
  );
  expect(await t.run((ctx) => ctx.db.get(seeded.taskId))).toEqual(seeded.task);
  expect(
    await t.run((ctx) =>
      ctx.db.query("administrativeNoticeReceipts").collect(),
    ),
  ).toEqual([]);
  await t.run((ctx) =>
    ctx.db.patch(seeded.assignment, { stations: [], version: 2 }),
  );
  expect(await snapshot("other")).toEqual([]);
  await t.run(async (ctx) => {
    await ctx.db.patch(seeded.assignment, {
      stations: ["tradicionais"],
      version: 3,
    });
    await ctx.db.patch(seeded.taskId, {
      state: "corrected",
      version: 2,
      corrected: {
        actor: { operatorId: ids.other, name: "other", role: "atendente" },
        at: 2,
      },
    });
  });
  expect(await snapshot("other")).toEqual([]);
  const awaitingReceipt = await snapshot("staff");
  expect(awaitingReceipt).toHaveLength(1);
  expect(awaitingReceipt[0]).not.toHaveProperty("canCorrect");
  expect(await snapshot("manager")).toHaveLength(1);
  await expect(
    t.query(api.administration.central.notificationSnapshot, {
      ...scope("other"),
      unit: "filial-1",
    }),
  ).rejects.toThrow();
  expect(await t.run((ctx) => ctx.db.get(seeded.pedidoId))).toEqual(
    seeded.pedido,
  );
});
