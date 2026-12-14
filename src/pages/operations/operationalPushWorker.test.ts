import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
const source = readFileSync("public/operational-sw.js", "utf8");
function worker() {
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const showNotification = vi.fn().mockResolvedValue(undefined),
    openWindow = vi.fn().mockResolvedValue(undefined);
  const scope = {
    location: { origin: "https://erp.example" },
    registration: { showNotification },
    clients: { claim: vi.fn(), openWindow },
    skipWaiting: vi.fn(),
    addEventListener: (
      name: string,
      fn: (event: Record<string, unknown>) => void,
    ) => handlers.set(name, fn),
  };
  vm.runInNewContext(source, { self: scope, URL, Date, Number });
  return { handlers, showNotification, openWindow };
}
const payload = {
  type: "alvorada-delivery",
  body: "Pedido #390 liberado para entrega.",
  path: "/entregas/aviso/" + "a".repeat(32),
  tag: "delivery:a:courier",
  vibration: true,
  expiresAt: Date.now() + 300000,
};
describe("DEC390: aviso em segundo plano", () => {
  it("DEC422 aviso de autorização abre somente o painel autenticado, sem decidir pela notificação", async () => {
    const w = worker(),
      waitUntil = vi.fn();
    w.handlers.get("notificationclick")!({
      notification: {
        data: { kind: "authorization", path: "/" },
        close: vi.fn(),
      },
      waitUntil,
    });
    await waitUntil.mock.calls[0][0];
    expect(w.openWindow).toHaveBeenCalledWith("https://erp.example/");
  });
  it.each([true, false])(
    "pede vibração=%s sem exigir confirmação física",
    async (vibration) => {
      const w = worker(),
        waitUntil = vi.fn();
      w.handlers.get("push")!({
        data: { json: () => ({ ...payload, vibration }) },
        waitUntil,
      });
      await waitUntil.mock.calls[0][0];
      expect(w.showNotification).toHaveBeenCalledWith(
        "Alvorada · Delivery",
        expect.objectContaining({
          silent: false,
          vibrate: vibration ? [200, 100, 200] : [],
          data: { path: payload.path },
        }),
      );
      expect(w.showNotification.mock.calls[0][1]).not.toHaveProperty("actions");
    },
  );
  it.each([
    { ...payload, path: "https://evil.test/" },
    { ...payload, path: "//evil.test/" },
    { ...payload, expiresAt: Date.now() - 1 },
    { ...payload, type: "other" },
  ])("recusa aviso externo, inválido ou expirado", (value) => {
    const w = worker();
    w.handlers.get("push")!({
      data: { json: () => value },
      waitUntil: vi.fn(),
    });
    expect(w.showNotification).not.toHaveBeenCalled();
  });
  it("toque abre somente a rota local autenticada; não recebe nem sai", async () => {
    const w = worker(),
      close = vi.fn(),
      waitUntil = vi.fn();
    w.handlers.get("notificationclick")!({
      notification: { data: { path: payload.path }, close },
      waitUntil,
    });
    await waitUntil.mock.calls[0][0];
    expect(close).toHaveBeenCalledOnce();
    expect(w.openWindow).toHaveBeenCalledWith(
      "https://erp.example" + payload.path,
    );
    expect(source).not.toMatch(
      /fetch\(|confirmReceipt|action:\s*["']depart|caches\./,
    );
  });
  it("worker do cardápio continua independente e sem push", () => {
    expect(readFileSync("public/alvorada-sw.js", "utf8")).not.toContain(
      'addEventListener("push"',
    );
    const manifest = JSON.parse(
      readFileSync("public/operational.webmanifest", "utf8"),
    );
    expect(manifest).toMatchObject({
      scope: "/",
      start_url: "/",
      display: "standalone",
    });
  });
});
