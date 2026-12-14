import { describe, expect, it } from "vitest";
import type { Doc } from "../_generated/dataModel";
import { nextRefundNotice, refundStage } from "./refundModel";
const fact = {
  actor: { operatorId: "cashier", name: "Caixa", role: "caixa" },
  at: 100,
};
const original = {
  _id: "financial",
  unit: "matriz",
  state: "settled",
  version: 2,
  adjustmentVersion: 1,
  receipt: { amountCents: 5000, method: "credit", fact },
  refunds: [],
} as unknown as Doc<"orderFinancialRecords">;
const change = {
  _id: "change",
  previousTotalCents: 5000,
  totalCents: 3000,
} as unknown as Doc<"orderChanges">;
describe("DEC354 fonte e ciclo de devolução", () => {
  it("pedido sem recebimento e pagamento escolhido não criam estorno", () => {
    expect(refundStage(null, 0)).toBeNull();
    expect(refundStage({ ...original, receipt: undefined }, 0)).toBeNull();
    expect(
      nextRefundNotice({ ...original, receipt: undefined }, change, 0, 5000),
    ).toBeUndefined();
  });
  it("usa recebido mais suplementos menos devoluções anteriores", () => {
    const record = {
      ...original,
      state: "pending",
      supplements: [{ amountCents: 2000 }],
      refunds: [{ amountCents: 1000 }],
    } as unknown as Doc<"orderFinancialRecords">;
    expect(refundStage(record, 4000)).toEqual({
      stage: "refund",
      amountCents: 2000,
    });
  });
  it("devolução realizada permanece pendente até conferência sem diferença", () => {
    const record = {
      ...original,
      state: "pending",
      refundNotice: { changes: [change._id], refundOffset: 0 },
      refunds: [
        { method: "credit", amountCents: 2000, reference: "REF", fact },
      ],
      checked: undefined,
    } as Doc<"orderFinancialRecords">;
    expect(refundStage(record, 3000)).toEqual({
      stage: "check",
      amountCents: 2000,
    });
    expect(refundStage({ ...record, state: "settled" }, 3000)).toBeNull();
  });
  it("nova redução conserva todas as causas do ciclo ainda aberto", () => {
    const record = {
      ...original,
      state: "pending",
      refundNotice: { changes: ["first" as never], refundOffset: 0 },
    } as Doc<"orderFinancialRecords">;
    const notice = nextRefundNotice(record, change, 3000, 4000)!;
    expect(notice.changes).toEqual(["first", "change"]);
    expect(
      nextRefundNotice({ ...record, refundNotice: notice }, change, 3000, 4000)
        ?.changes,
    ).toEqual(["first", "change"]);
  });
  it("novo ciclo após conferência conserva índice e histórico anteriores", () => {
    const record = {
      ...original,
      refundNotice: { changes: ["older" as never], refundOffset: 0 },
      refunds: [
        { method: "credit", amountCents: 1000, reference: "OLD", fact },
      ],
    } as Doc<"orderFinancialRecords">;
    expect(nextRefundNotice(record, change, 3000, 4000)).toEqual({
      changes: ["change"],
      refundOffset: 1,
    });
    expect(record.refunds?.[0].reference).toBe("OLD");
  });
  it("aumento posterior autorizado não mantém dívida de devolução que deixou de existir", () => {
    const record = {
      ...original,
      state: "pending",
      refundNotice: { changes: [change._id], refundOffset: 0 },
    } as Doc<"orderFinancialRecords">;
    expect(refundStage(record, 6000)).toBeNull();
    expect(nextRefundNotice(record, change, 6000, 4000)).toEqual(
      record.refundNotice,
    );
  });
});
