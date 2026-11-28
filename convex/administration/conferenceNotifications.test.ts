import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { enqueueConference } from "../operations/fulfillment";
const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(([p, l]) => [
    p.replace("/convex/", "./"),
    l,
  ]),
);
const tokens = {
  manager: "a".repeat(64),
  checker: "b".repeat(64),
  other: "c".repeat(64),
  foreign: "d".repeat(64),
};
async function fixture(destination = "delivery", self = false) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const people = {} as Record<
      keyof typeof tokens,
      import("../_generated/dataModel").Id<"operators">
    >;
    for (const [key, token] of Object.entries(tokens)) {
      const role = key === "checker" && !self ? "separacao" : "gerente";
      const id = await ctx.db.insert("operators", {
        operatorId: key,
        name: key === "other" ? "checker" : key,
        role,
        units: [key === "foreign" ? "filial-1" : "matriz"],
        active: true,
        pinHash: "fixture",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(token),
        operatorRef: id,
        baseRole: role,
        units: [key === "foreign" ? "filial-1" : "matriz"],
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 3600000,
      });
      people[key as keyof typeof tokens] = id;
    }
    await ctx.db.insert("productionAssignments", {
      unit: "matriz",
      operatorRef: people.checker,
      stations: ["separacao"],
      functions: ["separacao"],
      version: 1,
      updatedBy: people.manager,
      updatedAt: Date.now(),
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      name: "Misto",
      description: "Teste",
      documentKey: "misto",
      categoryId,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      numero: "000005",
      unit: "matriz",
      canalOrigem: "balcao",
      modalidadeAtendimento: destination,
      status: "em_producao",
      statusEntidade: "ativo",
      operadorAberturaId: people.manager,
      operadorAberturaNomeSnapshot: "manager",
      totalBruto: 18,
      totalLiquido: 18,
      dataAbertura: new Date().toISOString(),
    });
    const items = [];
    for (let i = 0; i < 2; i++)
      items.push(
        await ctx.db.insert("itensPedido", {
          unit: "matriz",
          pedidoId,
          produtoId: productId,
          nomeProdutoSnapshot: "Misto " + i,
          precoProdutoSnapshot: 9,
          categoriaProdutoSnapshot: "Lanches",
          quantidade: 1,
          subtotal: 9,
          statusProducao: "pendente",
          statusEntidade: "ativo",
          presencialSentAt: Date.now(),
          presencialWorkSector: "cozinha",
          dataAdicionado: new Date().toISOString(),
        }),
      );
    await ctx.db.insert("conferenceResponsibilitySettings", {
      unit: "matriz",
      operatorId: people.checker,
      version: 1,
      fact: {
        actor: {
          operatorId: self ? people.checker : people.manager,
          name: self ? "checker" : "manager",
          role: "gerente",
        },
        at: Date.now(),
      },
    });
    const order = { kind: "presencial" as const, pedidoId };
    await enqueueConference(
      ctx,
      "matriz",
      order,
      (await ctx.db.get(people.manager))!,
    );
    const conference = (await ctx.db.query("orderConferences").collect())[0];
    return { ...people, pedidoId, items, order, conferenceId: conference._id };
  });
  const scope = (who: keyof typeof tokens = "checker") => ({
    credential: tokens[who],
    unit: who === "foreign" ? "filial-1" : "matriz",
  });
  const snapshot = async (who: keyof typeof tokens = "checker") =>
    (
      await t.query(api.administration.central.notificationSnapshot, scope(who))
    ).filter(
      (entry) =>
        entry.key.startsWith("fulfillment:") ||
        entry.key.startsWith("fulfillment-result:"),
    );
  const detail = (who: keyof typeof tokens = "checker") =>
    t.query(api.administration.central.detail, {
      ...scope(who),
      key: "fulfillment:" + ids.conferenceId,
    });
  const prepare = () =>
    t.run(async (ctx) => {
      for (const id of ids.items)
        await ctx.db.patch(id, { statusProducao: "pronto" });
    });
  return { t, ids, scope, snapshot, detail, prepare };
}
describe("DEC-CATALOGO-374 — aviso de conferência no momento devido", () => {
  it("gerente pode designar a si pelo comando existente e recebe somente o registro da operação", async () => {
    const f = await fixture();
    await f.prepare();
    const current = await f.t.query(api.operations.fulfillment.detail, {
      ...f.scope("manager"),
      order: f.ids.order,
    });
    await f.t.mutation(api.operations.fulfillment.change, {
      ...f.scope("manager"),
      order: f.ids.order,
      action: "assign",
      assigneeId: f.ids.manager,
      expectedVersion: current!.version,
      operationId: "e".repeat(64),
    });
    expect(await f.snapshot("manager")).toEqual([]);
    expect(await f.detail("manager")).toMatchObject({
      conferenceSelfAssigned: true,
      conferenceResponsibleName: "manager",
      closed: false,
    });
    expect(
      (
        await f.t.run((ctx) => ctx.db.query("orderConferenceEvents").collect())
      ).some(
        (e) =>
          e.action === "assign" && e.fact.actor.operatorId === f.ids.manager,
      ),
    ).toBe(true);
  });
  it.each(["delivery", "retirada", "mesa"])(
    "%s mantém a tarefa antes do preparo e só avisa quando todos os itens ficam prontos",
    async (destination) => {
      const f = await fixture(destination);
      expect(await f.snapshot()).toEqual([]);
      expect(await f.detail()).toMatchObject({
        conferenceReady: false,
        conferenceResponsibleName: "checker",
        closed: false,
      });
      expect(
        await f.t.query(api.administration.central.summary, f.scope()),
      ).toMatchObject({ count: 1 });
      await f.t.run((ctx) =>
        ctx.db.patch(f.ids.items[0], { statusProducao: "pronto" }),
      );
      expect(await f.snapshot()).toEqual([]);
      await f.prepare();
      expect(await f.snapshot()).toEqual([
        expect.objectContaining({
          conferenceReady: true,
          conferenceResponsibleName: "checker",
          orderSectorLabel:
            destination === "delivery"
              ? "Delivery"
              : destination === "mesa"
                ? "Mesas"
                : "Balcão",
          responsibleSectorLabel: "Separação e conferência",
          order: f.ids.order,
          acknowledged: false,
        }),
      ]);
      await f.t.run((ctx) =>
        ctx.db.patch(f.ids.items[0], { statusProducao: "pendente" }),
      );
      expect(await f.snapshot()).toEqual([]);
    },
  );
  it("DEC424 identifica Encomendas pelo registro factual e preserva o pedido", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.ids.pedidoId, {
        encomenda: {
          dueAt: Date.now() + 3600000,
          version: 1,
          details: {
            flavors: "",
            measure: "",
            decoration: "",
            note: "Exemplo",
          },
        },
      }),
    );
    await f.prepare();
    const before = await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId));
    expect((await f.snapshot())[0]).toMatchObject({
      orderSectorLabel: "Encomendas",
      orderNumber: "#000005",
    });
    expect(await f.t.run((ctx) => ctx.db.get(f.ids.pedidoId))).toEqual(before);
  });
  it("ciência prematura antiga não silencia o aviso pronto e Entendi não confere nem encerra a pendência", async () => {
    const f = await fixture(),
      before = (await f.detail())!;
    await f.t.run((ctx) =>
      ctx.db.insert("administrativeNoticeReceipts", {
        operatorId: f.ids.checker,
        unit: "matriz",
        key: before.key,
        fingerprint: before.fingerprint,
        acknowledgedAt: new Date().toISOString(),
      }),
    );
    await f.prepare();
    const [notice] = await f.snapshot();
    expect(notice.fingerprint).not.toBe(before.fingerprint);
    expect(notice.acknowledged).toBe(false);
    const initial = await f.t.run((ctx) => ctx.db.get(f.ids.conferenceId));
    const args = {
      ...f.scope(),
      key: notice.key,
      fingerprint: notice.fingerprint,
    };
    await f.t.mutation(
      api.administration.central.acknowledgeNotification,
      args,
    );
    await f.t.mutation(
      api.administration.central.acknowledgeNotification,
      args,
    );
    expect((await f.snapshot())[0].acknowledged).toBe(true);
    expect(await f.t.run((ctx) => ctx.db.get(f.ids.conferenceId))).toEqual(
      initial,
    );
    expect(
      await f.t.query(api.administration.central.summary, f.scope()),
    ).toMatchObject({ count: 1 });
    expect((await f.detail())!.closed).toBe(false);
  });
  it("autodesignação não cria aviso para a mesma pessoa mas preserva histórico, tarefa e outros gerentes", async () => {
    const f = await fixture("delivery", true);
    await f.prepare();
    expect(await f.snapshot()).toEqual([]);
    expect(await f.detail()).toMatchObject({
      conferenceSelfAssigned: true,
      recipient: true,
      closed: false,
    });
    expect(
      (
        await f.t.query(api.administration.central.list, {
          ...f.scope(),
          view: "received",
          unitScope: false,
          search: "Conferência · #000005",
          offset: 0,
        })
      ).page.map((entry) => entry.key),
    ).toContain("fulfillment:" + f.ids.conferenceId);
    expect(await f.snapshot("manager")).toHaveLength(1);
    const events = await f.t.run((ctx) =>
      ctx.db.query("orderConferenceEvents").collect(),
    );
    expect(
      events.some(
        (e) =>
          e.action === "assign" &&
          e.note?.includes("padrão definido por checker"),
      ),
    ).toBe(true);
  });
  it("mesmo nome não é autodesignação e nova atribuição factual reativa o aviso", async () => {
    const f = await fixture("delivery", true);
    await f.prepare();
    expect(await f.snapshot()).toEqual([]);
    await f.t.run((ctx) =>
      ctx.db.patch(f.ids.conferenceId, {
        version: 2,
        designatedBy: {
          actor: { operatorId: f.ids.other, name: "checker", role: "gerente" },
          at: Date.now(),
        },
      }),
    );
    expect((await f.snapshot())[0]).toMatchObject({
      conferenceSelfAssigned: false,
      conferenceResponsibleName: "checker",
    });
  });
  it("impedimento permanece avisado mesmo antes do preparo e em autodesignação", async () => {
    const f = await fixture("delivery", true);
    await f.t.run((ctx) =>
      ctx.db.patch(f.ids.conferenceId, {
        impediment: "Falta embalagem",
        version: 2,
      }),
    );
    expect(await f.snapshot()).toEqual([
      expect.objectContaining({
        source: "fulfillment",
        note: "Impedimento: Falta embalagem",
        conferenceReady: false,
      }),
    ]);
    expect(
      (await f.snapshot("manager")).some((e) =>
        e.key.startsWith("fulfillment-result:"),
      ),
    ).toBe(true);
  });
  it("ciência de aviso não disponível e acesso de unidade/sessão incorretos continuam bloqueados", async () => {
    const f = await fixture(),
      entry = (await f.detail())!;
    await expect(
      f.t.mutation(api.administration.central.acknowledgeNotification, {
        ...f.scope(),
        key: entry.key,
        fingerprint: entry.fingerprint,
      }),
    ).rejects.toThrow("Aviso indisponível");
    expect(await f.snapshot("foreign")).toEqual([]);
    await expect(
      f.t.query(api.administration.central.notificationSnapshot, {
        ...f.scope(),
        unit: "filial-1",
      }),
    ).rejects.toThrow();
    await expect(
      f.t.query(api.administration.central.notificationSnapshot, {
        ...f.scope(),
        credential: "invalid",
      }),
    ).rejects.toThrow();
  });
  it("conferência encerrada não reaparece como tarefa de chegada", async () => {
    const f = await fixture();
    await f.prepare();
    const row = await f.t.run((ctx) => ctx.db.get(f.ids.conferenceId));
    await f.t.run((ctx) =>
      ctx.db.patch(f.ids.conferenceId, {
        state: "released",
        released: {
          actor: {
            operatorId: f.ids.checker,
            name: "checker",
            role: "separacao",
          },
          at: Date.now(),
        },
        fingerprint: row!.fingerprint,
      }),
    );
    expect(await f.snapshot()).toEqual([]);
  });
});

it("DEC435 expõe somente a atribuição factual autorizada, com substituto e ausência explícita de pessoa", async () => {
  const f = await fixture();
  const review = await f.t.query(api.operations.fulfillment.detail, {
    ...f.scope("manager"),
    order: f.ids.order,
  });
  await f.t.run((ctx) =>
    ctx.db.patch(f.ids.conferenceId, {
      corrections: [
        {
          id: "435-assigned",
          itemKey: review!.items[0].key,
          itemName: "Misto 0",
          target: "separacao",
          reason: "Embalagem danificada",
          attachmentIds: [],
          requiresReturn: false,
          reported: {
            actor: {
              operatorId: f.ids.manager,
              name: "manager",
              role: "gerente",
            },
            at: Date.now(),
          },
          recipient: {
            operatorId: f.ids.checker,
            name: "checker",
            role: "separacao",
            originalId: f.ids.manager,
            originalName: "manager",
          },
        },
        {
          id: "435-unassigned",
          itemKey: review!.items[1].key,
          itemName: "Misto 1",
          target: "separacao",
          reason: "Embalagem danificada",
          attachmentIds: [],
          requiresReturn: false,
          reported: {
            actor: {
              operatorId: f.ids.manager,
              name: "manager",
              role: "gerente",
            },
            at: Date.now(),
          },
        },
      ],
    }),
  );
  const before = await f.t.run((ctx) => ctx.db.get(f.ids.conferenceId));
  const snapshot = await f.t.query(
    api.administration.central.notificationSnapshot,
    f.scope("manager"),
  );
  const assigned = snapshot.find((e) => e.key.endsWith(":435-assigned"));
  const unassigned = snapshot.find((e) => e.key.endsWith(":435-unassigned"));
  expect(assigned).toMatchObject({
    source: "correction",
    responsibleSectorLabel: "Separação/embalo",
    responsibleName: "checker",
    substituteForName: "manager",
    status: "correction_working",
  });
  expect(unassigned).toBeTruthy();
  expect(unassigned!.responsibleName).toBeUndefined();
  expect(unassigned!.substituteForName).toBeUndefined();
  expect(await f.t.run((ctx) => ctx.db.get(f.ids.conferenceId))).toEqual(
    before,
  );
  const foreign = await f.t.query(
    api.administration.central.notificationSnapshot,
    f.scope("foreign"),
  );
  expect(foreign.some((e) => e.key.includes("435-"))).toBe(false);
});
