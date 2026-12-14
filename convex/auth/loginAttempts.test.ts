import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import { storePin } from "./pins";
import { operatorSessionDurationMs, sessionDigest } from "./sessionUtils";

const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(
    ([path, load]) => [path.replace("/convex/", "./"), load],
  ),
);
const now = 1_790_000_000_000;
const pauseMs = 300_000;
const token = "a".repeat(64);
let storedPin: string;
beforeAll(async () => {
  storedPin = await storePin("pin_4826");
});
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllTimers();
  vi.useRealTimers();
});

async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const first = await ctx.db.insert("operators", {
      operatorId: "010",
      name: "Teste Matriz",
      role: "gerente",
      units: ["matriz", "filial-1"],
      active: true,
      authVersion: 4,
      pinHash: storedPin,
    });
    const second = await ctx.db.insert("operators", {
      operatorId: "011",
      name: "Teste Filial",
      role: "caixa",
      units: ["filial-1"],
      active: true,
      pinHash: storedPin,
    });
    return { first, second };
  });
  const login = (
    pinHash = "pin_0001",
    credential = token,
    operatorId = "010",
  ) =>
    t.mutation(api.auth.operators.loginOperator, {
      operatorId,
      pinHash,
      credential,
    });
  const attempts = () =>
    t.run((ctx) => ctx.db.query("operatorLoginAttempts").collect());
  const pause = async () => {
    for (let i = 0; i < 5; i++) await login();
  };
  return { t, ids, login, attempts, pause };
}

describe("DEC-CATALOGO-286: cinco erros / pausa fixa de cinco minutos", () => {
  it("quinto erro inicia a pausa, sem sessão ou segredos no retorno/controle/auditoria", async () => {
    const { t, ids, login, attempts } = await fixture();
    const original = await t.run((ctx) => ctx.db.get(ids.first));
    for (let i = 0; i < 4; i++)
      expect(await login()).toEqual({
        success: false,
        reason: "invalid_credentials",
      });
    const refusal = await login();
    expect(refusal).toEqual({
      success: false,
      reason: "rate_limited",
      retryAfterMs: pauseMs,
    });
    expect(await attempts()).toMatchObject([
      {
        operatorRef: ids.first,
        failures: 5,
        blockedUntil: now + pauseMs,
        updatedAt: now,
      },
    ]);
    expect(
      await t.run((ctx) => ctx.db.query("operatorSessions").collect()),
    ).toEqual([]);
    expect(await t.run((ctx) => ctx.db.get(ids.first))).toEqual(original);
    const events = await t.run((ctx) =>
      ctx.db.query("operatorAccessEvents").collect(),
    );
    expect(events).toMatchObject([
      {
        action: "login_paused",
        actor: { kind: "system", id: "login-attempt-limit" },
        targetOperatorId: "010",
      },
    ]);
    const serialized = JSON.stringify([refusal, await attempts(), events]);
    expect(serialized).not.toMatch(/pinHash|credential|pin_0001|pbkdf2_sha256/);
    expect(serialized).not.toContain(token);
  });

  it("pausa recusa até PIN correto, antes de derivar hash, sem prorrogar ou reauditar", async () => {
    const { t, login, attempts, pause } = await fixture();
    await pause();
    const original = await attempts();
    vi.setSystemTime(now + 60_000);
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    for (const pin of ["pin_4826", "pin_0001", storedPin])
      expect(await login(pin, "b".repeat(64))).toEqual({
        success: false,
        reason: "rate_limited",
        retryAfterMs: 240_000,
      });
    expect(derive).not.toHaveBeenCalled();
    expect(await attempts()).toEqual(original);
    expect(
      await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect()),
    ).toHaveLength(1);
  });

  it("libera exatamente no prazo, sem entrada automática, com nova sessão fixa de 12 horas", async () => {
    const { t, ids, login, attempts, pause } = await fixture();
    await pause();
    vi.setSystemTime(now + pauseMs - 1);
    expect(await login("pin_4826")).toEqual({
      success: false,
      reason: "rate_limited",
      retryAfterMs: 1,
    });
    vi.setSystemTime(now + pauseMs);
    expect(
      await t.run((ctx) => ctx.db.query("operatorSessions").collect()),
    ).toEqual([]);
    const original = await t.run((ctx) => ctx.db.get(ids.first));
    expect(await login("pin_4826")).toMatchObject({
      success: true,
      session: { expiresAt: now + pauseMs + operatorSessionDurationMs },
    });
    expect(await attempts()).toEqual([]);
    expect(await t.run((ctx) => ctx.db.get(ids.first))).toEqual(original);
  });

  it("erro após prazo começa outra sequência e apenas seu quinto erro reinicia pausa", async () => {
    const { login, attempts, pause } = await fixture();
    await pause();
    vi.setSystemTime(now + pauseMs);
    expect(await login()).toEqual({
      success: false,
      reason: "invalid_credentials",
    });
    expect(await attempts()).toMatchObject([{ failures: 1 }]);
    expect((await attempts())[0].blockedUntil).toBeUndefined();
    for (let i = 0; i < 3; i++)
      expect(await login()).toEqual({
        success: false,
        reason: "invalid_credentials",
      });
    expect(await login()).toMatchObject({
      reason: "rate_limited",
      retryAfterMs: pauseMs,
    });
    expect((await attempts())[0].blockedUntil).toBe(now + 2 * pauseMs);
  });

  it("sucesso interrompe a sequência de erros; falhas anteriores não contam no próximo login", async () => {
    const { login, attempts } = await fixture();
    for (let i = 0; i < 4; i++) await login();
    expect(await login("pin_4826")).toMatchObject({ success: true });
    expect(await attempts()).toEqual([]);
    for (let i = 0; i < 4; i++)
      expect(await login("pin_0001", "b".repeat(64))).toMatchObject({
        reason: "invalid_credentials",
      });
    expect(await attempts()).toMatchObject([{ failures: 4 }]);
  });

  it("trocar credencial/aparelho não reinicia a contagem da mesma conta", async () => {
    const { login, attempts } = await fixture();
    for (const char of ["a", "b", "c", "d"])
      expect(await login("pin_0001", char.repeat(64))).toMatchObject({
        reason: "invalid_credentials",
      });
    expect(await login("pin_0001", "e".repeat(64))).toMatchObject({
      reason: "rate_limited",
    });
    expect(await login("pin_4826", "f".repeat(64))).toMatchObject({
      reason: "rate_limited",
    });
    expect(await attempts()).toHaveLength(1);
  });

  it("contagem de uma conta não bloqueia outra unidade ou outro perfil", async () => {
    const { t, ids, login, attempts, pause } = await fixture();
    await pause();
    expect(await login("pin_4826", "b".repeat(64), "011")).toMatchObject({
      success: true,
    });
    expect(await attempts()).toMatchObject([
      { operatorRef: ids.first, failures: 5 },
    ]);
    const session = await t.query(api.auth.sessions.read, {
      credential: "b".repeat(64),
    });
    expect(session).toMatchObject({
      operator: { role: "caixa", units: ["filial-1"] },
    });
  });

  it("chamadas concorrentes compartilham uma linha e um único início de pausa", async () => {
    const { t, login, attempts } = await fixture();
    const results = await Promise.all(
      ["a", "b", "c", "d", "e"].map((char) =>
        login("pin_0001", char.repeat(64)),
      ),
    );
    expect(
      results.filter((result) => result.reason === "rate_limited"),
    ).toHaveLength(1);
    expect(await attempts()).toMatchObject([
      { failures: 5, blockedUntil: now + pauseMs },
    ]);
    expect(
      await t.run((ctx) => ctx.db.query("operatorAccessEvents").collect()),
    ).toHaveLength(1);
  });

  it("credencial malformada não confere PIN, cria orçamento ou sessão", async () => {
    const { t, login, attempts } = await fixture();
    const derive = vi.spyOn(crypto.subtle, "deriveBits");
    await expect(login("pin_4826", "invalid")).rejects.toThrow();
    expect(derive).not.toHaveBeenCalled();
    expect(await attempts()).toEqual([]);
    expect(
      await t.run((ctx) => ctx.db.query("operatorSessions").collect()),
    ).toEqual([]);
  });

  it("ID ausente/inativo conserva recusa uniforme e não produz linhas arbitrárias", async () => {
    const { t, ids, login, attempts } = await fixture();
    await t.run((ctx) => ctx.db.patch(ids.first, { active: false }));
    for (let i = 0; i < 6; i++)
      for (const id of ["010", "099", "010 ", "10"])
        expect(await login("pin_4826", token, id)).toEqual({
          success: false,
          reason: "invalid_credentials",
        });
    expect(await attempts()).toEqual([]);
    expect(
      await t.query(api.venda.operadores.resolveOperatorConvexId, {
        operatorId: "010",
      }),
    ).toBeNull();
  });

  it("PIN malformado/verifier também consome tentativas, sem aceitar hash como senha", async () => {
    const { login } = await fixture();
    for (const input of [storedPin, "arbitrary", "pin_48266", "4826"])
      expect(await login(input)).toMatchObject({
        reason: "invalid_credentials",
      });
    expect(await login("pin_4826 ")).toMatchObject({ reason: "rate_limited" });
  });

  it("pausa conserva sessão já aberta, operador e redefinição com aprovação", async () => {
    const { t, ids, pause } = await fixture();
    const credentialHash = await sessionDigest("c".repeat(64));
    const sessionId = await t.run((ctx) =>
      ctx.db.insert("operatorSessions", {
        credentialHash,
        operatorRef: ids.first,
        baseRole: "gerente",
        units: ["matriz", "filial-1"],
        authVersion: 4,
        createdAt: now,
        expiresAt: now + operatorSessionDurationMs,
      }),
    );
    const before = await t.run((ctx) => ctx.db.get(sessionId));
    await pause();
    expect(
      await t.query(api.auth.sessions.read, { credential: "c".repeat(64) }),
    ).not.toBeNull();
    expect(await t.run((ctx) => ctx.db.get(sessionId))).toEqual(before);
    expect(
      await t.mutation(api.auth.pinReset.requestReset, {
        operatorId: "010",
        newPinHash: "pin_5371",
      }),
    ).toEqual({ success: true });
    expect((await t.run((ctx) => ctx.db.get(ids.first)))!.pinHash).toBe(
      storedPin,
    );
    expect(
      (await t.run((ctx) => ctx.db.query("pinResets").first()))!.status,
    ).toBe("pending");
  });

  it("falha ao criar sessão não apaga contagem nem reutiliza credencial", async () => {
    const { login, attempts } = await fixture();
    await login("pin_4826");
    await login();
    const before = await attempts();
    await expect(login("pin_4826")).rejects.toThrow();
    expect(await attempts()).toEqual(before);
  });
});
