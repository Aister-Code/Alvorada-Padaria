import { describe, expect, it, vi } from "vitest";
import type { Id } from "@/convex/_generated/dataModel";
import type { useClientRequests } from "../clientes/clientRequests";
import { paymentPrintOffer } from "./PaymentPrintOffer";
vi.mock("../clientes/clientRequests", () => ({
  clientRequestId: () => "c".repeat(64),
}));
const scope = { credential: "a".repeat(64), unit: "matriz" },
  order = {
    kind: "presencial" as const,
    pedidoId: "pedido524" as Id<"pedidos">,
  };
describe("DEC524 — atalho após recebimento", () => {
  it("fixa as versões confirmadas e não registra um novo pagamento", async () => {
    const query = vi.fn().mockResolvedValue({ fingerprint: "b".repeat(64) }),
      mutation = vi
        .fn()
        .mockResolvedValue({ station: { online: true, ready: true } });
    const action = paymentPrintOffer(
      { query, mutation } as unknown as ReturnType<typeof useClientRequests>,
      scope,
      order,
      3,
      5,
    );
    expect(action.label).toBe("Imprimir recibo");
    await action.run();
    expect(mutation.mock.calls[0][1]).toMatchObject({
      ...scope,
      order,
      paymentFromVersion: 3,
      paymentThroughVersion: 5,
      kind: "payment",
    });
    expect(mutation.mock.calls[0][1]).not.toHaveProperty("action");
  });
  it("recupera perda de confirmação com o mesmo pedido de impressão", async () => {
    const query = vi.fn().mockResolvedValue({ fingerprint: "b".repeat(64) }),
      mutation = vi
        .fn()
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValue({ station: { online: false, ready: false } });
    const action = paymentPrintOffer(
      { query, mutation } as unknown as ReturnType<typeof useClientRequests>,
      scope,
      order,
      0,
      1,
    );
    expect(await action.run()).toMatchObject({
      kind: "error",
      retryable: true,
    });
    await action.run();
    expect(query).toHaveBeenCalledOnce();
    expect(mutation.mock.calls[0][1]).toEqual(mutation.mock.calls[1][1]);
  });
});
