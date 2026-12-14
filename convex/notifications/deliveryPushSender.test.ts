import { afterEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { send } from "./deliveryPushSender";
import type { ActionCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
const handler = (
  send as unknown as {
    _handler: (
      ctx: ActionCtx,
      args: { deliveryId: Id<"deliveryPushDeliveries"> },
    ) => Promise<void>;
  }
)._handler;
const transport = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("web-push", () => ({ default: { sendNotification: transport.send } }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
const job = {
  subscription: {
    endpoint: "https://fcm.googleapis.com/private-endpoint",
    keys: { p256dh: "private-key", auth: "private-auth" },
  },
  attempt: 1,
  payload: {
    type: "alvorada-delivery",
    title: "Alvorada",
    body: "Pedido liberado",
    path: "/entregas/aviso/" + "a".repeat(32),
    tag: "example",
    vibration: true,
    expiresAt: Date.now() + 300000,
  },
};
describe("DEC390: transporte isolado de confirmações", () => {
  it.each([201, 410, 503, 0])(
    "registra apenas o status %s sem vazar endpoint, chaves ou corpo",
    async (status) => {
      const runMutation = vi
        .fn()
        .mockResolvedValueOnce(job)
        .mockResolvedValue(null);
      if (status === 201) transport.send.mockResolvedValue({ statusCode: 201 });
      else
        transport.send.mockRejectedValue({
          statusCode: status,
          body: "secret-body",
          endpoint: job.subscription.endpoint,
        });
      const logs = vi.spyOn(console, "error").mockImplementation(() => {});
      await handler({ runMutation } as never, {
        deliveryId: "job" as never,
      });
      expect(transport.send).toHaveBeenCalledWith(
        job.subscription,
        JSON.stringify(job.payload),
        expect.objectContaining({ timeout: 10000, urgency: "high" }),
      );
      expect(getFunctionName(runMutation.mock.calls[1][0])).toBe(
        "notifications/deliveryPush:finish",
      );
      expect(runMutation.mock.calls[1][1]).toEqual({
        deliveryId: "job",
        attempt: 1,
        statusCode: status,
      });
      expect(logs).not.toHaveBeenCalled();
    },
  );
  it("comunicação em espera ou destinatário invalidado não chama serviço externo", async () => {
    const runMutation = vi.fn().mockResolvedValue(null);
    await handler({ runMutation } as never, {
      deliveryId: "job" as never,
    });
    expect(transport.send).not.toHaveBeenCalled();
    expect(runMutation).toHaveBeenCalledTimes(1);
  });
});
