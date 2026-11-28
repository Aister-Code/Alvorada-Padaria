import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type { Doc, Id } from "../_generated/dataModel";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import { resolveOperationalItem } from "../catalog/bagResolver";
import type { BagInput } from "../catalog/bagContracts";
import { cancellationRecord } from "./cancellations";
import type * as CancellationsApi from "./cancellations";
type Cancellations = ApiFromModules<{
  cancellations: typeof CancellationsApi;
}>["cancellations"];
const snapshot = makeFunctionReference<
  "query",
  FunctionArgs<Cancellations["snapshot"]>,
  FunctionReturnType<Cancellations["snapshot"]>
>("operations/cancellations:snapshot");
const list = makeFunctionReference<
  "query",
  FunctionArgs<Cancellations["list"]>,
  FunctionReturnType<Cancellations["list"]>
>("operations/cancellations:list");
const detail = makeFunctionReference<
  "query",
  FunctionArgs<Cancellations["detail"]>,
  FunctionReturnType<Cancellations["detail"]>
>("operations/cancellations:detail");
function cancellationRef<K extends keyof Cancellations>(name: K) {
  return makeFunctionReference<
    Cancellations[K]["_type"],
    FunctionArgs<Cancellations[K]>,
    FunctionReturnType<Cancellations[K]>
  >("operations/cancellations:" + name);
}
const options351 = cancellationRef("options"),
  settings351 = cancellationRef("saveSettings"),
  mine351 = cancellationRef("mineSnapshot"),
  mineList351 = cancellationRef("mineList"),
  mineDetail351 = cancellationRef("mineDetail"),
  read351 = cancellationRef("readResponse");
const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(
    ([p, loader]) => [p.replace("/convex/", "./"), loader],
  ),
);
const nonce = (value: number) => value.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  const credentials = {
    manager: nonce(35001),
    owner: nonce(35002),
    ownerWoman: nonce(35003),
    staff: nonce(35004),
    foreign: nonce(35005),
    delegated: nonce(35006),
    cashier: nonce(35007),
  };
  const actors = await t.run(async (ctx) => {
    const actors = {} as Record<keyof typeof credentials, Id<"operators">>;
    for (const [who, credential] of Object.entries(credentials)) {
      const role =
        who === "owner"
          ? "proprietario"
          : who === "ownerWoman"
            ? "proprietaria"
            : who === "manager" || who === "foreign"
              ? "gerente"
              : who === "cashier"
                ? "caixa"
                : "atendente";
      const unit = who === "foreign" ? "filial" : "matriz";
      const operator = await ctx.db.insert("operators", {
        operatorId: "CANCEL350-" + who,
        name: "Pessoa fictícia " + who,
        role,
        active: true,
        units: [unit],
        pinHash: "pin_4826",
      });
      if (who === "delegated")
        await ctx.db.insert("productionAssignments", {
          unit,
          operatorRef: operator,
          functions: ["atendente", "caixa"],
          stations: [],
          version: 1,
          updatedBy: operator,
          updatedAt: Date.now(),
        });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(credential),
        operatorRef: operator,
        baseRole: role,
        units: [unit],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 43200000,
      });
      actors[who as keyof typeof credentials] = operator;
    }
    return actors;
  });
  const ids = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches350",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      name: "Misto fictício",
      categoryId,
      active: true,
      featured: false,
      basePrice: 24,
      priceStatus: "confirmado",
      documentKey: "misto350",
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      numero: "350",
      unit: "matriz",
      // Retirada via WhatsApp usa a autorização da DEC351. O Balcão tem a regra da DEC444.
      canalOrigem: "whatsapp",
      modalidadeAtendimento: "retirada",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actors.manager,
      operadorAberturaNomeSnapshot: "Pessoa fictícia manager",
      clienteNomeSnapshot: "Cliente original",
      totalBruto: 48,
      totalLiquido: 48,
      dataAbertura: "2026-10-14T12:00:00Z",
    });
    const itemId = await ctx.db.insert("itensPedido", {
      pedidoId,
      unit: "matriz",
      produtoId: productId,
      nomeProdutoSnapshot: "Misto fictício",
      precoProdutoSnapshot: 24,
      categoriaProdutoSnapshot: "Lanches",
      quantidade: 2,
      subtotal: 48,
      observacaoItem: "Sem tomate",
      statusProducao: "pendente",
      statusEntidade: "ativo",
      dataAdicionado: "2026-10-14T12:00:00Z",
    });
    return { productId, pedidoId, itemId };
  });
  const scope = (who: keyof typeof credentials = "manager") => ({
    credential: credentials[who],
    unit: "matriz" as const,
  });
  async function seed(
    state: "pending" | "approved" | "rejected" = "pending",
    cancelAll = true,
    beforeOverride?: string,
  ) {
    return t.run(async (ctx) => {
      const row = await ctx.db.get(ids.pedidoId),
        item = await ctx.db.get(ids.itemId);
      return ctx.db.insert("orderChanges", {
        unit: "matriz",
        order: { kind: "presencial", pedidoId: ids.pedidoId },
        orderKey: "presencial:" + ids.pedidoId,
        version: state === "pending" ? 1 : 2,
        state,
        reason: "Cliente desistiu",
        requested: {
          actor: {
            operatorId: actors.staff,
            name: "Solicitante original",
            role: "atendente",
          },
          at: Date.now(),
        },
        ...(state !== "pending"
          ? {
              decided: {
                actor: {
                  operatorId: actors.owner,
                  name: "Autorizador original",
                  role: "proprietario",
                },
                at: Date.now() + 100,
              },
              decisionNote:
                state === "approved"
                  ? "Cancelamento autorizado"
                  : "Pedido mantido",
            }
          : {}),
        sourceFingerprint: "fixture",
        before:
          beforeOverride ??
          JSON.stringify({
            source: { row, items: [item], comanda: null },
            finance: null,
            dispatch: null,
          }),
        input: {
          lines: [
            {
              key: ids.itemId,
              quantity: cancelAll ? 0 : 2,
              unitCents: 2400,
              note: "Sem tomate",
            },
          ],
          additions: [],
          additionPrices: [],
        },
        items: [
          {
            key: ids.itemId,
            productId: ids.productId,
            name: "Misto fictício",
            quantity: cancelAll ? 0 : 2,
            unitCents: 2400,
            note: "Sem tomate",
          },
        ],
        previousTotalCents: 4800,
        totalCents: cancelAll ? 0 : 4800,
        deliveryCents: 0,
        cancelAll,
      });
    });
  }
  async function request() {
    const operationalScope = { ...scope(), mode: "atendimento" as const };
    const order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
    const current = await t.query(api.operations.changes.detail, {
      ...operationalScope,
      order,
    });
    const result = await t.mutation(api.operations.changes.request, {
      ...operationalScope,
      order,
      input: {
        lines: current.items.map((item) => ({
          key: item.key,
          quantity: 0,
          unitCents: item.unitCents,
          note: item.note,
        })),
        additions: [],
        additionPrices: [],
      },
      expectedFingerprint: current.fingerprint,
      reason: "Cliente desistiu da compra",
      operationId: nonce(35901),
    });
    return { result, operationalScope, order };
  }
  return { t, scope, actors, ids, seed, request };
}

describe("DEC-CATALOGO-351: responsável, confirmação e retorno privados", () => {
  it("mostra apenas responsáveis ativos da unidade sem dados de PIN, sem conceder configuração a atendente", async () => {
    const { t, scope, actors } = await fixture();
    const options = await t.query(options351, scope("staff"));
    expect(options.canConfigure).toBe(false);
    expect(options.actorId).toBe(actors.staff);
    expect(options.people.map((p) => p.id)).toEqual(
      expect.arrayContaining([actors.manager, actors.owner, actors.ownerWoman]),
    );
    expect(options.people.map((p) => p.id)).not.toContain(actors.foreign);
    expect(options.people.map((p) => p.id)).not.toContain(actors.delegated);
    expect(JSON.stringify(options)).not.toContain("pin_4826");
    expect(options.routing?.responsible.operatorId).toBe(actors.manager);
  });
  it("configura proprietária e substituto gerencial com versão e repetição idempotente", async () => {
    const { t, scope, actors } = await fixture();
    const args = {
      ...scope("owner"),
      primaryRole: "proprietario" as const,
      primaryId: actors.ownerWoman,
      substituteId: actors.manager,
      expectedVersion: 0,
      operationId: nonce(35101),
    };
    expect(await t.mutation(settings351, args)).toEqual({ version: 1 });
    expect(await t.mutation(settings351, args)).toEqual({ version: 1 });
    const view = await t.query(options351, scope());
    expect(view.routing?.responsible.operatorId).toBe(actors.ownerWoman);
    expect(view.routing?.substitute?.operatorId).toBe(actors.manager);
    await expect(
      t.mutation(settings351, { ...args, operationId: nonce(35102) }),
    ).rejects.toThrow("cancellation_settings_conflict");
    await expect(
      t.mutation(settings351, { ...args, primaryId: actors.owner }),
    ).rejects.toThrow("change_conflict");
    expect(
      await t.run((ctx) => ctx.db.query("cancellationSettings").collect()),
    ).toHaveLength(1);
  });
  it("nega configuração sem autorização e responsáveis inválidos; substituto assume o padrão inativo", async () => {
    const { t, scope, actors } = await fixture();
    const base = {
      ...scope(),
      primaryRole: "gerente" as const,
      expectedVersion: 0,
      operationId: nonce(35103),
    };
    await expect(
      t.mutation(settings351, { ...base, ...scope("staff") }),
    ).rejects.toThrow("client_forbidden");
    for (const primaryId of [actors.staff, actors.foreign, actors.owner])
      await expect(
        t.mutation(settings351, { ...base, primaryId }),
      ).rejects.toThrow("cancellation_responsible_unavailable");
    await expect(
      t.mutation(settings351, {
        ...base,
        primaryId: actors.manager,
        substituteId: actors.manager,
      }),
    ).rejects.toThrow("cancellation_responsible_unavailable");
    await t.mutation(settings351, {
      ...base,
      primaryId: actors.manager,
      substituteId: actors.owner,
    });
    await t.run((ctx) => ctx.db.patch(actors.manager, { active: false }));
    expect(
      (await t.query(options351, scope("staff"))).routing?.responsible
        .operatorId,
    ).toBe(actors.owner);
  });
  it("confirma o próprio cancelamento em uma transação, registra autoria e não cria aviso para si", async () => {
    const { t, scope, actors, ids } = await fixture();
    const operationalScope = { ...scope(), mode: "atendimento" as const },
      order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
    const current = await t.query(api.operations.changes.detail, {
      ...operationalScope,
      order,
    });
    const args = {
      ...operationalScope,
      order,
      input: {
        lines: current.items.map((i) => ({
          key: i.key,
          quantity: 0,
          unitCents: i.unitCents,
          note: i.note,
        })),
        additions: [],
        additionPrices: [],
      },
      expectedFingerprint: current.fingerprint,
      reason: "Cliente desistiu",
      operationId: nonce(35104),
      responsibleId: actors.manager,
    };
    const saved = await t.mutation(api.operations.changes.save, args);
    expect(saved.state).toBe("approved");
    expect(await t.mutation(api.operations.changes.save, args)).toEqual(saved);
    const record = await t.run((ctx) => ctx.db.get(saved.id));
    expect(record?.requested.actor.operatorId).toBe(actors.manager);
    expect(record?.decided?.actor.operatorId).toBe(actors.manager);
    expect(record?.cancellationRouting?.responsible.operatorId).toBe(
      actors.manager,
    );
    expect(
      (await t.run((ctx) => ctx.db.query("orderChangeEvents").collect())).map(
        (e) => e.action,
      ),
    ).toEqual(["requested", "approved"]);
    expect(await t.query(snapshot, scope())).toEqual({ count: 0 });
    expect(await t.query(mine351, scope())).toEqual({
      pending: 0,
      unread: 0,
      first: null,
    });
    expect(
      (
        await t.query(api.operations.changes.detail, {
          ...operationalScope,
          order,
        })
      ).cancelled,
    ).toBe(true);
  });
  it("encaminha para outra pessoa sem cancelar, congela responsável e preserva autorização do proprietário", async () => {
    const { t, scope, actors, ids } = await fixture();
    const operationalScope = {
        ...scope("staff"),
        mode: "atendimento" as const,
      },
      order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
    const current = await t.query(api.operations.changes.detail, {
      ...operationalScope,
      order,
    });
    const saved = await t.mutation(api.operations.changes.save, {
      ...operationalScope,
      order,
      input: {
        lines: current.items.map((i) => ({
          key: i.key,
          quantity: 0,
          unitCents: i.unitCents,
          note: i.note,
        })),
        additions: [],
        additionPrices: [],
      },
      expectedFingerprint: current.fingerprint,
      reason: "Cliente desistiu",
      operationId: nonce(35105),
      responsibleId: actors.manager,
    });
    expect(saved.state).toBe("pending");
    expect(
      (
        await t.query(api.operations.changes.detail, {
          ...operationalScope,
          order,
        })
      ).cancelled,
    ).toBe(false);
    expect(
      (await t.query(mineDetail351, { ...scope("staff"), changeId: saved.id }))
        ?.change.cancellationRouting?.responsible.name,
    ).toBe("Pessoa fictícia manager");
    await t.mutation(api.operations.changes.decide, {
      ...scope("owner"),
      mode: "atendimento",
      id: saved.id,
      expectedVersion: 1,
      approve: true,
      note: "Cliente confirmou",
      operationId: nonce(35106),
    });
    const unread = await t.query(mine351, scope("staff"));
    expect(unread.unread).toBe(1);
    expect(unread.first?.id).toBe(saved.id);
    await t.mutation(read351, {
      ...scope("staff"),
      changeId: saved.id,
      expectedVersion: 2,
    });
    await t.mutation(read351, {
      ...scope("staff"),
      changeId: saved.id,
      expectedVersion: 2,
    });
    expect((await t.query(mine351, scope("staff"))).unread).toBe(0);
    expect((await t.run((ctx) => ctx.db.get(saved.id)))?.state).toBe(
      "approved",
    );
    expect(
      await t.run((ctx) => ctx.db.query("administrativeReceipts").collect()),
    ).toHaveLength(1);
  });
  it.each(["approved", "rejected"] as const)(
    "retorno %s é privado, persiste até leitura e não concede decisão ao solicitante",
    async (state) => {
      const { t, scope, seed, actors } = await fixture();
      const id = await seed(state);
      expect((await t.query(mine351, scope("staff"))).unread).toBe(1);
      expect((await t.query(mine351, scope("cashier"))).unread).toBe(0);
      expect(
        await t.query(mineDetail351, { ...scope("cashier"), changeId: id }),
      ).toBeNull();
      expect(
        (
          await t.query(mineList351, {
            ...scope("staff"),
            state,
            paginationOpts: { numItems: 20, cursor: null },
          })
        ).page,
      ).toHaveLength(1);
      await expect(
        t.mutation(read351, {
          ...scope("cashier"),
          changeId: id,
          expectedVersion: 2,
        }),
      ).rejects.toThrow("client_forbidden");
      await expect(
        t.mutation(read351, {
          ...scope("staff"),
          changeId: id,
          expectedVersion: 1,
        }),
      ).rejects.toThrow("change_conflict");
      await expect(
        t.mutation(api.operations.changes.decide, {
          ...scope("staff"),
          mode: "atendimento",
          id,
          expectedVersion: 2,
          approve: true,
          note: "Tentativa indevida",
          operationId: nonce(35107),
        }),
      ).rejects.toThrow("client_forbidden");
      const entry = await t.query(api.administration.central.detail, {
        ...scope("staff"),
        key: "cancellation:" + id,
      });
      expect(entry?.cancellationReply).toBe(true);
      expect(entry?.closed).toBe(false);
      await t.mutation(read351, {
        ...scope("staff"),
        changeId: id,
        expectedVersion: 2,
      });
      expect(
        (
          await t.query(api.administration.central.detail, {
            ...scope("staff"),
            key: "cancellation:" + id,
          })
        )?.closed,
      ).toBe(true);
      expect(
        (await t.run((ctx) => ctx.db.get(id)))?.decided?.actor.operatorId,
      ).toBe(actors.owner);
    },
  );
  it("abrir pendente não pode marcar resposta nem aprovar; escolha de atendente não vira autorização", async () => {
    const { t, scope, seed, actors, ids } = await fixture();
    const id = await seed();
    await expect(
      t.mutation(read351, {
        ...scope("staff"),
        changeId: id,
        expectedVersion: 1,
      }),
    ).rejects.toThrow("client_forbidden");
    const operationalScope = {
        ...scope("staff"),
        mode: "atendimento" as const,
      },
      order = { kind: "presencial" as const, pedidoId: ids.pedidoId };
    const current = await t.query(api.operations.changes.detail, {
      ...operationalScope,
      order,
    });
    await expect(
      t.mutation(api.operations.changes.save, {
        ...operationalScope,
        order,
        input: {
          lines: current.items.map((i) => ({
            key: i.key,
            quantity: 0,
            unitCents: i.unitCents,
            note: i.note,
          })),
          additions: [],
          additionPrices: [],
        },
        expectedFingerprint: current.fingerprint,
        reason: "Motivo informado",
        operationId: nonce(35108),
        responsibleId: actors.staff,
      }),
    ).rejects.toThrow("cancellation_responsible_unavailable");
    expect(
      await t.run((ctx) => ctx.db.query("orderChanges").collect()),
    ).toHaveLength(1);
  });
});

describe("DEC-CATALOGO-350: leitura gerencial de cancelamentos", () => {
  it("autoriza gerente e as duas formas de proprietário, recusando usuário comum, função delegada, outra unidade e sessão inválida", async () => {
    const { t, scope, seed, actors } = await fixture();
    const id = await seed();
    for (const who of ["manager", "owner", "ownerWoman"] as const) {
      expect(await t.query(snapshot, scope(who))).toEqual({ count: 1 });
      expect(
        (await t.query(detail, { ...scope(who), changeId: id }))?.change._id,
      ).toBe(id);
    }
    for (const who of ["staff", "cashier", "delegated", "foreign"] as const) {
      await expect(t.query(snapshot, scope(who))).rejects.toThrow(
        "client_forbidden",
      );
      await expect(
        t.query(list, {
          ...scope(who),
          state: "pending",
          paginationOpts: { numItems: 20, cursor: null },
        }),
      ).rejects.toThrow("client_forbidden");
      await expect(
        t.query(detail, { ...scope(who), changeId: id }),
      ).rejects.toThrow("client_forbidden");
    }
    await expect(
      t.query(snapshot, { ...scope(), credential: nonce(35999) }),
    ).rejects.toThrow("client_unauthenticated");
    await expect(
      t.query(snapshot, { ...scope(), unit: "filial" as "matriz" }),
    ).rejects.toThrow();
    await t.run((ctx) => ctx.db.patch(actors.manager, { active: false }));
    await expect(t.query(snapshot, scope())).rejects.toThrow(
      "client_unauthenticated",
    );
  });
  it("conta todos os pendentes acima de cem, exclui edições comuns e consulta diretamente o registro antigo", async () => {
    const { t, scope, seed, ids } = await fixture();
    const oldest = await seed();
    for (let index = 0; index < 104; index++) await seed();
    await seed("approved");
    await seed("rejected");
    await seed("pending", false);
    expect(await t.query(snapshot, scope())).toEqual({ count: 105 });
    const older = await t.query(detail, { ...scope(), changeId: oldest });
    expect(older).toMatchObject({
      number: "#350",
      customer: "Cliente original",
      origin: "pickup",
      snapshotAvailable: true,
      originalItems: [
        { key: ids.itemId, quantity: 2, unitCents: 2400, note: "Sem tomate" },
      ],
    });
    expect(older?.change.items[0].quantity).toBe(0);
    const ordinary = await seed("pending", false);
    expect(
      await t.query(detail, { ...scope(), changeId: ordinary }),
    ).toBeNull();
    const operational = await t.query(api.operations.changes.detail, {
      ...scope(),
      mode: "atendimento",
      order: { kind: "presencial", pedidoId: ids.pedidoId },
    });
    expect(operational.changes.some((change) => change._id === oldest)).toBe(
      false,
    );
  });
  it("filtra antes da paginação e preserva o cursor de todos os estados, sem ocultar cancelamentos entre outras edições", async () => {
    const { t, scope, seed } = await fixture();
    const expected = [];
    for (let index = 0; index < 7; index++) {
      expected.push(await seed());
      for (let skipped = 0; skipped < 3; skipped++)
        await seed("pending", false);
    }
    await seed("approved");
    await seed("rejected");
    const received: string[] = [];
    let cursor: string | null = null;
    for (let pageNumber = 0; pageNumber < 20; pageNumber++) {
      const result: FunctionReturnType<typeof list> = await t.query(list, {
        ...scope(),
        state: "pending",
        paginationOpts: { numItems: 2, cursor },
      });
      received.push(...result.page.map((record) => record.change._id));
      if (result.isDone) break;
      cursor = result.continueCursor;
    }
    expect(received).toEqual(expected.reverse());
    for (const state of ["approved", "rejected"] as const) {
      const result = await t.query(list, {
        ...scope(),
        state,
        paginationOpts: { numItems: 2, cursor: null },
      });
      expect(result.page).toHaveLength(1);
      expect(result.page[0].change.state).toBe(state);
    }
    for (const numItems of [0, 101, 1.5])
      await expect(
        t.query(list, {
          ...scope(),
          state: "pending",
          paginationOpts: { numItems, cursor: null },
        }),
      ).rejects.toThrow("change_invalid");
  });
  it("preserva identidade, preço, observação e original após alteração do catálogo e do pedido, sem reconstrução atual", async () => {
    const { t, scope, seed, ids } = await fixture();
    const id = await seed();
    await t.run(async (ctx) => {
      await ctx.db.patch(ids.productId, {
        name: "Nome novo",
        basePrice: 99,
        active: false,
      });
      await ctx.db.patch(ids.pedidoId, {
        clienteNomeSnapshot: "Cliente novo",
        modalidadeAtendimento: "mesa",
        totalLiquido: 198,
      });
      await ctx.db.patch(ids.itemId, {
        quantidade: 1,
        subtotal: 99,
        observacaoItem: "Observação nova",
      });
    });
    const original = await t.query(detail, { ...scope(), changeId: id });
    expect(original).toMatchObject({
      number: "#350",
      customer: "Cliente original",
      origin: "pickup",
      originalItems: [
        {
          name: "Misto fictício",
          quantity: 2,
          unitCents: 2400,
          note: "Sem tomate",
        },
      ],
      change: { previousTotalCents: 4800 },
    });
  });
  it("não inventa dados em snapshot legado inválido, referência diferente ou unidade incompatível", async () => {
    const { t, scope, seed, ids } = await fixture();
    for (const before of [
      "not-json",
      "{}",
      JSON.stringify({
        source: { row: { _id: ids.pedidoId, unit: "filial" }, items: [] },
      }),
      JSON.stringify({
        source: { row: { _id: "outro", unit: "matriz" }, items: [] },
      }),
    ]) {
      const id = await seed("pending", true, before);
      expect(await t.query(detail, { ...scope(), changeId: id })).toMatchObject(
        {
          snapshotAvailable: false,
          number: null,
          customer: null,
          origin: null,
          originalItems: [],
        },
      );
    }
    expect(await t.query(snapshot, scope())).toEqual({ count: 4 });
  });
  it("mantém a configuração completa original do catálogo ajustado e a identidade factual sem ler produtos atuais", async () => {
    const { t, seed, ids } = await fixture();
    const id = await seed();
    const base = (await t.run((ctx) => ctx.db.get(id)))!;
    const configured = await t.run((ctx) =>
      resolveOperationalItem(ctx, {
        itemKey: "misto350",
        productKey: "misto350",
        quantity: 2,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "Sem tomate",
        expectedUnitCents: 2400,
        pizza: null,
      }),
    );
    const requestId = "historic_catalog350" as Id<"catalogOrderRequests">;
    const original = {
      ...configured,
      unitCents: 2500,
      totalCents: 5000,
      note: "Observação autorizada",
    };
    const change: Doc<"orderChanges"> = {
      ...base,
      order: { kind: "catalog", requestId },
      before: JSON.stringify({
        source: {
          row: {
            _id: requestId,
            unit: "matriz",
            protocolNumber: 4,
            contact: { name: "Cliente do catálogo" },
            delivery: { fulfillment: "delivery" },
            bag: { items: [configured] },
            adjusted: { items: [original] },
          },
        },
      }),
    };
    expect(cancellationRecord(change)).toMatchObject({
      snapshotAvailable: true,
      number: "#000004",
      customer: "Cliente do catálogo",
      origin: "delivery",
      originalItems: [
        {
          productId: ids.productId,
          quantity: 2,
          unitCents: 2500,
          note: "Observação autorizada",
          configuration: original,
        },
      ],
    });
    const pickupBefore = JSON.parse(change.before) as {
      source: { row: { delivery: { fulfillment: string } } };
    };
    pickupBefore.source.row.delivery.fulfillment = "pickup";
    expect(
      cancellationRecord({
        ...change,
        before: JSON.stringify(pickupBefore),
      }).origin,
    ).toBe("pickup");
  });
  it("preserva peso e preço por kg registrados, sem derivar preço arredondado nem usar cadastro atual", async () => {
    const { t, seed, ids } = await fixture();
    await t.run((ctx) =>
      ctx.db.patch(ids.itemId, {
        quantidade: 0.333,
        precoProdutoSnapshot: 21,
        subtotal: 6.99,
      }),
    );
    const id = await seed();
    const base = (await t.run((ctx) => ctx.db.get(id)))!;
    const record = cancellationRecord({
      ...base,
      items: base.items.map((item) => ({ ...item, saleUnit: "kg" })),
    });
    expect(record).toMatchObject({
      snapshotAvailable: true,
      originalItems: [{ quantity: 0.333, unitCents: 2100, saleUnit: "kg" }],
    });
  });
  it("extrai o before produzido por solicitação real do catálogo, incluindo pizza de dois sabores e configuração inteira", async () => {
    const { t, scope } = await fixture();
    await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
      target: "DEV",
      confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
    });
    const products = await t.query(api.catalog.list.listProducts, {});
    const flavors = products
      .filter((product) => product.documentalId?.startsWith("PIZ-S-"))
      .slice(0, 2);
    const customer = nonce(35801);
    const opened = await t.mutation(api.catalog.customerContexts.open, {
      credential: customer,
      initialData: {
        contact: { name: "Cliente pizza fictício", phone: "69999990000" },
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
      },
    });
    const input: BagInput = {
      itemKey: "pizza350",
      productKey: flavors[0].documentKey!,
      quantity: 1,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Cortar bem os pedaços",
      expectedUnitCents: 0,
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: flavors.map((flavor) => flavor.documentKey!),
        borderKey: "none",
        removed: { flavor1: [], flavor2: [] },
        previewComplements: [],
      },
    };
    input.expectedUnitCents = (
      await t.run((ctx) => resolveOperationalItem(ctx, input))
    ).unitCents;
    const preview = (await t.query(api.catalog.bag.preview, {
      credential: customer,
      items: [input],
    }))!;
    const bag = await t.mutation(api.catalog.bag.quote, {
      credential: customer,
      requestId: nonce(35802),
      expectedContextVersion: opened.version,
      items: [input],
      confirm: true,
      expectedConditionsHash: preview.conditionsHash,
    });
    const destination = {
      credential: customer,
      fulfillment: "delivery" as const,
      addressId: "home",
    };
    const shipping = (await t.query(
      api.catalog.delivery.preview,
      destination,
    ))!;
    const delivery = await t.mutation(api.catalog.delivery.quote, {
      ...destination,
      requestId: nonce(35803),
      expectedContextVersion: opened.version,
      confirm: true,
      expectedRatesVersion: shipping.ratesVersion,
      expectedAmountCents: shipping.amountCents,
    });
    const receipt = await t.mutation(api.catalog.requests.submit, {
      credential: customer,
      operationId: nonce(35804),
      expectedContextVersion: opened.version,
      bagQuoteId: bag.quoteId,
      deliveryQuoteId: delivery.quoteId,
      expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
      payment: { method: "credit", cashChange: null, cashTenderCents: null },
    });
    const operationalScope = { ...scope(), mode: "atendimento" as const },
      order = { kind: "catalog" as const, requestId: receipt.requestId };
    const current = await t.query(api.operations.changes.detail, {
      ...operationalScope,
      order,
    });
    const result = await t.mutation(api.operations.changes.request, {
      ...operationalScope,
      order,
      input: {
        lines: current.items.map((item) => ({
          key: item.key,
          quantity: 0,
          unitCents: item.unitCents,
          note: item.note,
        })),
        additions: [],
        additionPrices: [],
      },
      expectedFingerprint: current.fingerprint,
      reason: "Cliente pediu o cancelamento",
      operationId: nonce(35805),
    });
    const original = await t.query(detail, { ...scope(), changeId: result.id });
    expect(original).toMatchObject({
      number: receipt.protocol,
      customer: receipt.contact.name,
      origin: "delivery",
      snapshotAvailable: true,
      change: { previousTotalCents: receipt.totalCents },
    });
    expect(original?.originalItems[0].configuration).toEqual(
      receipt.bag.items[0],
    );
    expect(
      original?.originalItems[0].configuration?.pizza?.flavors,
    ).toHaveLength(2);
    expect(original?.originalItems[0].quantity).toBe(1);
    expect(original?.change.items[0].quantity).toBe(0);
  });
  it("não apresenta ID interno como protocolo e recusa configuração truncada de adicionais no snapshot", async () => {
    const { t, seed } = await fixture();
    const id = await seed();
    const base = (await t.run((ctx) => ctx.db.get(id)))!;
    const resolved = await t.run((ctx) =>
      resolveOperationalItem(ctx, {
        itemKey: "misto350",
        productKey: "misto350",
        quantity: 1,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "",
        expectedUnitCents: 2400,
        pizza: null,
      }),
    );
    const requestId = "historical_catalog350" as Id<"catalogOrderRequests">;
    const row = {
      _id: requestId,
      unit: "matriz",
      contact: { name: "Cliente fictício" },
      delivery: { fulfillment: "pickup" },
      bag: { items: [resolved] },
    };
    const source = {
      ...base,
      order: { kind: "catalog" as const, requestId },
      before: JSON.stringify({ source: { row } }),
    };
    expect(cancellationRecord(source)).toMatchObject({
      number: null,
      snapshotAvailable: true,
    });
    expect(
      cancellationRecord({
        ...source,
        before: JSON.stringify({
          source: {
            row: {
              ...row,
              bag: {
                items: [
                  {
                    ...resolved,
                    complements: [{ name: "Adicional truncado" }],
                  },
                ],
              },
            },
          },
        }),
      }),
    ).toMatchObject({ snapshotAvailable: false, originalItems: [] });
  });
  it("mantém a solicitação pendente até decisão existente, registra autor/hora e recusa decisão concorrente enquanto replay permanece idempotente", async () => {
    const { t, scope, actors, request } = await fixture();
    const { result } = await request();
    expect(await t.query(snapshot, scope())).toEqual({ count: 1 });
    expect(
      (await t.query(detail, { ...scope(), changeId: result.id }))?.change
        .decided,
    ).toBeUndefined();
    const decision = {
      ...scope("owner"),
      mode: "caixa" as const,
      id: result.id,
      expectedVersion: 1,
      approve: true,
      note: "Cancelamento autorizado",
      operationId: nonce(35902),
    };
    const decided = await t.mutation(api.operations.changes.decide, decision);
    expect(await t.query(snapshot, scope())).toEqual({ count: 0 });
    expect(await t.mutation(api.operations.changes.decide, decision)).toEqual(
      decided,
    );
    await expect(
      t.mutation(api.operations.changes.decide, {
        ...decision,
        ...scope("manager"),
        approve: false,
        note: "Manter pedido",
        operationId: nonce(35903),
      }),
    ).rejects.toThrow("change_conflict");
    const record = await t.query(detail, { ...scope(), changeId: result.id });
    expect(record?.change).toMatchObject({
      state: "approved",
      version: 2,
      requested: { actor: { operatorId: actors.manager } },
      decided: { actor: { operatorId: actors.owner }, at: expect.any(Number) },
      decisionNote: "Cancelamento autorizado",
    });
    expect(record?.originalItems[0].quantity).toBe(2);
    const events = await t.run((ctx) =>
      ctx.db
        .query("orderChangeEvents")
        .withIndex("by_order", (q) =>
          q.eq("unit", "matriz").eq("orderKey", record!.change.orderKey),
        )
        .filter((q) => q.eq(q.field("changeId"), result.id))
        .collect(),
    );
    expect(events.map((event) => event.action)).toEqual([
      "requested",
      "approved",
    ]);
  });
  it("mantém pendência diante de falha de aprovação e a recusa autoriza somente o papel existente", async () => {
    const { t, scope, request } = await fixture();
    const { result } = await request();
    await expect(
      t.mutation(api.operations.changes.decide, {
        ...scope(),
        mode: "atendimento",
        id: result.id,
        expectedVersion: 9,
        approve: true,
        note: "Autorizar cancelamento",
        operationId: nonce(35904),
      }),
    ).rejects.toThrow("change_conflict");
    expect(await t.query(snapshot, scope())).toEqual({ count: 1 });
    await expect(
      t.mutation(api.operations.changes.decide, {
        ...scope("staff"),
        mode: "atendimento",
        id: result.id,
        expectedVersion: 1,
        approve: false,
        note: "Manter pedido",
        operationId: nonce(35905),
      }),
    ).rejects.toThrow("client_forbidden");
    await t.mutation(api.operations.changes.decide, {
      ...scope("ownerWoman"),
      mode: "atendimento",
      id: result.id,
      expectedVersion: 1,
      approve: false,
      note: "Cliente confirmou manter o pedido",
      operationId: nonce(35906),
    });
    expect(await t.query(snapshot, scope())).toEqual({ count: 0 });
    expect(
      (await t.query(detail, { ...scope(), changeId: result.id }))?.change
        .state,
    ).toBe("rejected");
  });
});
