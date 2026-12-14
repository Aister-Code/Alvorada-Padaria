import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { enqueueConference } from "../operations/fulfillment";
import { pendingDeliveryAlerts, receiptDelayMs } from "./deliveryPushModel";
const modules = Object.fromEntries(
  Object.entries(import.meta.glob("../**/*.ts")).map(([key, value]) => [
    key.replace(/^\.\.\//, "./"),
    value,
  ]),
);
modules["./_generated/api.js"] = () => import("../_generated/api.js");
modules["./_generated/server.js"] = () => import("../_generated/server.js");
modules["./notifications/deliveryPush.ts"] = () => import("./deliveryPush");
modules["./notifications/deliveryPushSender.ts"] = () =>
  import("./deliveryPushSender");
type PushApi = ApiFromModules<{
  push: typeof import("./deliveryPush");
}>["push"];
const ref = <K extends keyof PushApi>(name: K) =>
  makeFunctionReference<
    "mutation",
    FunctionArgs<PushApi[K]>,
    FunctionReturnType<PushApi[K]>
  >(`notifications/deliveryPush:${String(name)}`);
const queryRef = <K extends keyof PushApi>(name: K) =>
  makeFunctionReference<
    "query",
    FunctionArgs<PushApi[K]>,
    FunctionReturnType<PushApi[K]>
  >(`notifications/deliveryPush:${String(name)}`);
const nonce = (n: number) => n.toString(16).padStart(64, "0");
let serial = 390000;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-19T16:00:00Z"));
  vi.stubEnv("DELIVERY_PUSH_ENABLED", "false");
  vi.stubEnv("DELIVERY_PUSH_ORIGIN", "https://erp.example");
  vi.stubEnv("DELIVERY_PUSH_VAPID_PUBLIC_KEY", "B" + "A".repeat(86));
  vi.stubEnv("DELIVERY_PUSH_VAPID_PRIVATE_KEY", "fixture-private");
  vi.stubEnv("DELIVERY_PUSH_VAPID_SUBJECT", "mailto:ops@example.invalid");
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});
async function fixture() {
  const t = convexTest(schema, modules);
  async function person(role: string, units = ["matriz"]) {
    const credential = nonce(serial++);
    const id = await t.run(async (ctx) => {
      const id = await ctx.db.insert("operators", {
        operatorId: `P${serial}`,
        name: `${role} fictício`,
        role,
        units,
        pinHash: "fixture",
        active: true,
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(credential),
        baseRole: role,
        units,
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 12 * 3600000,
      });
      return id;
    });
    return { id, credential, unit: units[0] };
  }
  const manager = await person("gerente"),
    attendant = await person("atendente"),
    courier = await person("delivery"),
    other = await person("delivery"),
    outside = await person("gerente", ["filial"]);
  const order = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const produtoId = await ctx.db.insert("products", {
      name: "Misto",
      documentKey: "misto",
      categoryId,
      price: 9,
      basePrice: 9,
      active: true,
      featured: false,
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "390",
      canalOrigem: "balcao",
      modalidadeAtendimento: "delivery",
      status: "pronto",
      statusEntidade: "ativo",
      operadorAberturaId: manager.id,
      operadorAberturaNomeSnapshot: "Gerente fictício",
      totalBruto: 9,
      totalLiquido: 9,
      dataAbertura: new Date().toISOString(),
      conferenceRequired: true,
    });
    await ctx.db.insert("itensPedido", {
      unit: "matriz",
      pedidoId,
      produtoId,
      nomeProdutoSnapshot: "Misto",
      categoriaProdutoSnapshot: "Lanches",
      precoProdutoSnapshot: 9,
      quantidade: 1,
      subtotal: 9,
      statusProducao: "pronto",
      statusEntidade: "ativo",
      dataAdicionado: new Date().toISOString(),
      presencialSentAt: Date.now(),
      presencialWorkSector: "atendimento",
    });
    const order = { kind: "presencial" as const, pedidoId };
    await enqueueConference(
      ctx,
      "matriz",
      order,
      (await ctx.db.get(manager.id))!,
    );
    return order;
  });
  const scope = { credential: manager.credential, unit: "matriz", order };
  async function confirm() {
    const row = (await t.query(api.operations.fulfillment.detail, scope))!;
    await t.mutation(api.operations.fulfillment.change, {
      ...scope,
      action: "confirm",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: nonce(serial++),
    });
  }
  async function assign(id = courier.id, version = 0) {
    return t.mutation(api.operations.dispatch.change, {
      credential: attendant.credential,
      unit: "matriz",
      mode: "atendimento",
      order,
      action: "assign",
      courierId: id,
      expectedVersion: version,
      operationId: nonce(serial++),
    });
  }
  async function release() {
    const row = (await t.query(api.operations.fulfillment.detail, scope))!;
    return t.mutation(api.operations.fulfillment.change, {
      ...scope,
      action: "release",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      expectedCourierVersion: 1,
      operationId: nonce(serial++),
    });
  }
  const alerts = () =>
    t.run((ctx) => ctx.db.query("deliveryPushAlerts").collect());
  const deliveries = () =>
    t.run((ctx) => ctx.db.query("deliveryPushDeliveries").collect());
  async function released() {
    await confirm();
    await assign();
    await release();
    return (await alerts())[0];
  }
  async function subscribe(p = courier, deviceId = nonce(serial++)) {
    vi.stubEnv("DELIVERY_PUSH_ENABLED", "true");
    const args = {
      credential: p.credential,
      unit: p.unit,
      deviceId,
      origin: "https://erp.example",
      endpoint: `https://fcm.googleapis.com/fcm/send/fixture-${deviceId}`,
      p256dh: "B" + "A".repeat(86),
      auth: "A".repeat(22),
      vibration: true,
    };
    await t.mutation(ref("subscribe"), args);
    return args;
  }
  return {
    t,
    person,
    manager,
    attendant,
    courier,
    other,
    outside,
    order,
    scope,
    confirm,
    assign,
    release,
    released,
    alerts,
    deliveries,
    subscribe,
  };
}
describe("DEC390: push e pendência sem alterar confirmação física", () => {
  it("trocar para perfil sem push desativa a inscrição anterior sem revogar permissões operacionais", async () => {
    const f = await fixture(),
      args = await f.subscribe();
    await f.released();
    const job = (await f.deliveries())[0];
    vi.setSystemTime(Date.now() + 1000);
    const next = await f.person("atendente");
    await f.t.mutation(ref("bindDevice"), {
      credential: next.credential,
      deviceId: args.deviceId,
    });
    expect(
      await f.t.mutation(ref("claim"), { deliveryId: job._id }),
    ).toBeNull();
    expect(
      await f.t.query(api.auth.sessions.read, {
        credential: f.courier.credential,
      }),
    ).not.toBeNull();
    expect(
      (
        await f.t.query(api.operations.dispatch.detail, {
          ...f.scope,
          mode: "atendimento",
        })
      ).handoff.confirmed,
    ).toBeNull();
  });
  it("requisição atrasada de sessão anterior não substitui a associação mais recente", async () => {
    const f = await fixture(),
      args = await f.subscribe();
    vi.setSystemTime(Date.now() + 1000);
    const next = await f.person("delivery");
    await f.t.mutation(ref("subscribe"), {
      ...args,
      credential: next.credential,
    });
    await f.t.mutation(ref("bindDevice"), {
      credential: f.courier.credential,
      deviceId: args.deviceId,
    });
    await expect(f.t.mutation(ref("subscribe"), args)).rejects.toThrow(
      "push_session_changed",
    );
    expect(
      (
        await f.t.run((ctx) =>
          ctx.db.query("operatorPushSubscriptions").first(),
        )
      )?.operatorRef,
    ).toBe(next.id);
  });
  it("receber após a pendência remove o aviso e ainda exige saída explícita", async () => {
    const f = await fixture(),
      alert = await f.released();
    vi.setSystemTime(alert.dueAt);
    await f.t.mutation(ref("escalate"), { alertId: alert._id });
    expect(
      await f.t.run((ctx) => pendingDeliveryAlerts(ctx, "matriz")),
    ).toHaveLength(1);
    const scope = {
      ...f.scope,
      credential: f.courier.credential,
      mode: "delivery" as const,
    };
    const row = await f.t.query(api.operations.dispatch.detail, scope);
    await receiveFixture(f.t, {
      ...scope,
      expectedVersion: row.dispatch!.version,
      expectedFingerprint: row.handoff.fingerprint,
    });
    expect(
      await f.t.run((ctx) => pendingDeliveryAlerts(ctx, "matriz")),
    ).toHaveLength(0);
    expect((await f.alerts())[0].active).toBe(false);
    expect(
      (await f.t.query(api.operations.dispatch.detail, scope)).dispatch
        ?.departed,
    ).toBeNull();
  });
  it("interseção de unidade da sessão segue a autorização canônica, inclusive mudança de curinga", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      await ctx.db.patch(f.courier.id, { units: ["*"] });
      const credentialHash = await sessionDigest(f.courier.credential);
      const session = await ctx.db
        .query("operatorSessions")
        .withIndex("by_credential", (q) =>
          q.eq("credentialHash", credentialHash),
        )
        .unique();
      await ctx.db.patch(session!._id, { units: ["*"] });
    });
    await f.subscribe();
    await f.released();
    const job = (await f.deliveries())[0];
    await f.t.run((ctx) => ctx.db.patch(f.courier.id, { units: ["matriz"] }));
    expect(
      await f.t.query(api.auth.sessions.read, {
        credential: f.courier.credential,
      }),
    ).toBeNull();
    expect(
      await f.t.mutation(ref("claim"), { deliveryId: job._id }),
    ).toBeNull();
  });
  it("escolha não avisa; encaminhar agenda exatamente cinco minutos, mesmo com comunicação em espera", async () => {
    const f = await fixture();
    await f.confirm();
    await f.assign();
    expect(await f.alerts()).toHaveLength(0);
    await f.release();
    const [alert] = await f.alerts();
    expect(alert.dueAt - alert.createdAt).toBe(receiptDelayMs);
    expect(await f.deliveries()).toHaveLength(0);
    expect(
      await f.t.run((ctx) => pendingDeliveryAlerts(ctx, "matriz")),
    ).toHaveLength(0);
    await f.t.mutation(ref("escalate"), { alertId: alert._id });
    expect((await f.alerts())[0].escalatedAt).toBeUndefined();
    vi.setSystemTime(alert.dueAt);
    await f.t.mutation(ref("escalate"), { alertId: alert._id });
    await f.t.mutation(ref("escalate"), { alertId: alert._id });
    expect(
      await f.t.run((ctx) => pendingDeliveryAlerts(ctx, "matriz")),
    ).toHaveLength(1);
    expect(await f.deliveries()).toHaveLength(0);
    const state = await f.t.query(api.operations.dispatch.detail, {
      ...f.scope,
      mode: "atendimento",
    });
    expect(state.dispatch?.state).toBe("assigned");
    expect(state.handoff.confirmed).toBeNull();
    expect(state.dispatch?.departed).toBeNull();
  });
  it("a gerência da unidade recebe a pendência; ciência não recebe nem despacha o pedido", async () => {
    const f = await fixture();
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.pedidoId, { clienteNomeSnapshot: "Aister" }),
    );
    const alert = await f.released();
    vi.setSystemTime(alert.dueAt);
    await f.t.mutation(ref("escalate"), { alertId: alert._id });
    for (const person of [f.courier, f.attendant, f.outside]) {
      const entries = await f.t.query(
        api.administration.central.notificationSnapshot,
        { credential: person.credential, unit: person.unit },
      );
      expect(entries.some((e) => e.source === "delivery_pending")).toBe(false);
    }
    const args = { credential: f.manager.credential, unit: "matriz" };
    const entries = await f.t.query(
      api.administration.central.notificationSnapshot,
      args,
    );
    const pending = entries.find((e) => e.source === "delivery_pending")!;
    expect(pending).toMatchObject({
      kind: "issue",
      title: "Recebimento pendente · #390",
      orderNumber: "#390",
      customerName: "Aister",
      orderSectorLabel: "Delivery",
    });
    await f.t.mutation(api.administration.central.acknowledgeNotification, {
      ...args,
      key: pending.key,
      fingerprint: pending.fingerprint,
    });
    expect(
      await f.t.run((ctx) => pendingDeliveryAlerts(ctx, "matriz")),
    ).toHaveLength(1);
    const state = await f.t.query(api.operations.dispatch.detail, {
      ...f.scope,
      mode: "atendimento",
    });
    expect(state.handoff.confirmed).toBeNull();
    expect(state.dispatch?.departed).toBeNull();
  });
  it("recebimento antes do prazo evita o aviso e mantém a saída independente", async () => {
    const f = await fixture(),
      alert = await f.released();
    const scope = {
      ...f.scope,
      credential: f.courier.credential,
      mode: "delivery" as const,
    };
    const detail = await f.t.query(api.operations.dispatch.detail, scope);
    await receiveFixture(f.t, {
      ...scope,
      expectedVersion: detail.dispatch!.version,
      expectedFingerprint: detail.handoff.fingerprint,
    });
    vi.setSystemTime(alert.dueAt);
    await f.t.mutation(ref("escalate"), { alertId: alert._id });
    expect((await f.alerts())[0].escalatedAt).toBeUndefined();
    expect(
      await f.t.run((ctx) => pendingDeliveryAlerts(ctx, "matriz")),
    ).toHaveLength(0);
    expect(
      (await f.t.query(api.operations.dispatch.detail, scope)).dispatch
        ?.departed,
    ).toBeNull();
  });
  it("troca de entregador cancela o destino antigo e abre prazo para o novo", async () => {
    const f = await fixture(),
      old = await f.released();
    vi.setSystemTime(Date.now() + 60000);
    await f.assign(f.other.id, 1);
    const alerts = await f.alerts(),
      next = alerts.find((a) => a._id !== old._id)!;
    expect(next.courierId).toBe(f.other.id);
    expect(next.dueAt).toBe(Date.now() + receiptDelayMs);
    vi.setSystemTime(old.dueAt);
    await f.t.mutation(ref("escalate"), { alertId: old._id });
    expect(
      await f.t.run((ctx) => pendingDeliveryAlerts(ctx, "matriz")),
    ).toHaveLength(0);
    expect(
      await f.t.query(queryRef("target"), {
        credential: f.courier.credential,
        alertId: old._id,
      }),
    ).toBeNull();
    expect(
      await f.t.query(queryRef("target"), {
        credential: f.other.credential,
        alertId: next._id,
      }),
    ).toMatchObject({ order: f.order });
  });
  it("cancelamento ou alteração da conferência suprime aviso e abertura antiga", async () => {
    const f = await fixture(),
      alert = await f.released();
    await f.t.run((ctx) =>
      ctx.db.patch(f.order.pedidoId, { status: "cancelado" }),
    );
    vi.setSystemTime(alert.dueAt);
    await f.t.mutation(ref("escalate"), { alertId: alert._id });
    expect(
      await f.t.run((ctx) => pendingDeliveryAlerts(ctx, "matriz")),
    ).toHaveLength(0);
    expect(
      await f.t.query(queryRef("target"), {
        credential: f.manager.credential,
        alertId: alert._id,
      }),
    ).toBeNull();
  });
  it("push respeita opt-in, papel e unidade; API não devolve endpoint/chave privada", async () => {
    const f = await fixture();
    await expect(f.subscribe(f.attendant)).rejects.toThrow("client_forbidden");
    const args = await f.subscribe();
    for (const endpoint of [
      "http://fcm.googleapis.com/a",
      "https://127.0.0.1/private",
      "https://fcm.googleapis.com.evil.test/a",
      "https://fcm.googleapis.com:443/a#x",
    ])
      await expect(
        f.t.mutation(ref("subscribe"), { ...args, endpoint }),
      ).rejects.toThrow("push_invalid_subscription");
    const scope = {
      credential: args.credential,
      unit: args.unit,
      deviceId: args.deviceId,
    };
    const status = await f.t.query(queryRef("status"), scope);
    expect(status).toMatchObject({
      enabled: true,
      subscribed: true,
      vibration: true,
    });
    expect(JSON.stringify(status)).not.toMatch(
      /fixture-private|fcm\/send|p256dh|"auth"/,
    );
    await expect(
      f.t.query(queryRef("status"), { ...scope, unit: "filial" }),
    ).rejects.toThrow("client_forbidden");
    const alert = await f.released();
    expect(await f.deliveries()).toHaveLength(1);
    const job = (await f.deliveries())[0];
    const work = await f.t.mutation(ref("claim"), { deliveryId: job._id });
    expect(work?.payload).toMatchObject({
      vibration: true,
      path: `/entregas/aviso/${alert._id}`,
    });
    expect(JSON.stringify(work?.payload)).not.toMatch(
      /endereco|phone|cliente|credential|pinHash/,
    );
    expect(
      await f.t.mutation(ref("claim"), { deliveryId: job._id }),
    ).toBeNull();
    await f.t.mutation(ref("finish"), {
      deliveryId: job._id,
      attempt: 1,
      statusCode: 201,
    });
    expect((await f.deliveries())[0].state).toBe("sent");
    expect(
      (
        await f.t.query(api.operations.dispatch.detail, {
          ...f.scope,
          mode: "atendimento",
        })
      ).handoff.confirmed,
    ).toBeNull();
  });
  it.each(["logout", "expired", "deactivated", "role", "unit", "authVersion"])(
    "revalida a sessão antes de enviar: %s",
    async (reason) => {
      const f = await fixture();
      await f.subscribe();
      await f.released();
      const job = (await f.deliveries())[0];
      if (reason === "logout")
        await f.t.mutation(api.auth.sessions.revoke, {
          credential: f.courier.credential,
        });
      else if (reason === "expired")
        vi.setSystemTime(Date.now() + 13 * 3600000);
      else
        await f.t.run((ctx) =>
          ctx.db.patch(
            f.courier.id,
            reason === "deactivated"
              ? { active: false }
              : reason === "role"
                ? { role: "atendente" }
                : reason === "unit"
                  ? { units: ["filial"] }
                  : { authVersion: 1 },
          ),
        );
      expect(
        await f.t.mutation(ref("claim"), { deliveryId: job._id }),
      ).toBeNull();
      expect((await f.deliveries())[0].state).toBe("skipped");
    },
  );
  it("repetir registro não duplica; troca de usuário no aparelho invalida job anterior", async () => {
    const f = await fixture(),
      args = await f.subscribe();
    await f.t.mutation(ref("subscribe"), args);
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("operatorPushSubscriptions").collect(),
      ),
    ).toHaveLength(1);
    await f.released();
    const job = (await f.deliveries())[0];
    await f.t.mutation(ref("subscribe"), {
      ...args,
      credential: f.other.credential,
    });
    expect(
      await f.t.mutation(ref("claim"), { deliveryId: job._id }),
    ).toBeNull();
  });
  it("tenta no máximo três vezes, expira endpoint 410 e ignora retorno de tentativa antiga", async () => {
    const f = await fixture();
    await f.subscribe();
    await f.released();
    const job = (await f.deliveries())[0];
    for (const attempt of [1, 2, 3]) {
      expect(
        (await f.t.mutation(ref("claim"), { deliveryId: job._id }))?.attempt,
      ).toBe(attempt);
      await f.t.mutation(ref("finish"), {
        deliveryId: job._id,
        attempt,
        statusCode: 503,
      });
    }
    expect((await f.deliveries())[0].state).toBe("failed");
    expect(
      await f.t.mutation(ref("claim"), { deliveryId: job._id }),
    ).toBeNull();
    await f.t.mutation(ref("finish"), {
      deliveryId: job._id,
      attempt: 1,
      statusCode: 201,
    });
    expect((await f.deliveries())[0].state).toBe("failed");
    const g = await fixture();
    await g.subscribe();
    await g.released();
    const gone = (await g.deliveries())[0];
    await g.t.mutation(ref("claim"), { deliveryId: gone._id });
    await g.t.mutation(ref("finish"), {
      deliveryId: gone._id,
      attempt: 1,
      statusCode: 410,
    });
    expect(
      (
        await g.t.run((ctx) =>
          ctx.db.query("operatorPushSubscriptions").first(),
        )
      )?.disabledAt,
    ).toBeDefined();
  });
  it("gerência recebe push após cinco minutos e preferência de vibração é respeitada", async () => {
    const f = await fixture(),
      args = await f.subscribe(f.manager);
    await f.t.mutation(ref("preference"), {
      credential: args.credential,
      unit: args.unit,
      deviceId: args.deviceId,
      vibration: false,
    });
    const alert = await f.released();
    expect(await f.deliveries()).toHaveLength(0);
    vi.setSystemTime(alert.dueAt);
    await f.t.mutation(ref("escalate"), { alertId: alert._id });
    const job = (await f.deliveries())[0];
    expect(job.kind).toBe("manager");
    expect(
      (await f.t.mutation(ref("claim"), { deliveryId: job._id }))?.payload,
    ).toMatchObject({
      vibration: false,
      body: "Pedido #390 aguarda recebimento há 5 minutos.",
    });
  });
});

async function receiveFixture(
  t: import("convex-test").TestConvex<typeof schema>,
  args: import("convex/server").FunctionArgs<
    typeof api.operations.dispatch.confirmReceipt
  >,
) {
  await t.mutation(api.operations.dispatch.checkReceipt, args);
  return t.mutation(api.operations.dispatch.confirmReceipt, args);
}
