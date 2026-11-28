import { describe, expect, it } from "vitest";
import {
  equalTableShares,
  validTableShares,
  participantReceived,
  tableSplitProgress,
} from "./tableSplitContracts";
describe("DEC-CATALOGO-362 — divisão por pessoas em centavos", () => {
  it.each([10001, 12000, 1_999_999, 99])(
    "distribui %i sem perder centavos",
    (total) => {
      const rows = equalTableShares(total, 3);
      expect(rows.reduce((sum, p) => sum + p.amountCents, 0)).toBe(total);
      expect(
        Math.max(...rows.map((p) => p.amountCents)) -
          Math.min(...rows.map((p) => p.amountCents)),
      ).toBeLessThanOrEqual(1);
      expect(validTableShares(rows, total, null)).toBe(true);
    },
  );
  it.each([0, -1, NaN, 1.1])("recusa total inválido %s", (total) =>
    expect(() => equalTableShares(total, 2)).toThrow(),
  );
  it.each([0, 1, 41, 2.5])("recusa quantidade inválida %s", (count) =>
    expect(() => equalTableShares(100, count)).toThrow(),
  );
  it("planejar não registra pagamento", () => {
    const participants = equalTableShares(12000, 3),
      record = { tableSplit: { totalCents: 12000, participants } };
    expect(
      tableSplitProgress(record, 12000)?.participants.every(
        (p) => p.receivedCents === 0 && p.remainingCents === 4000,
      ),
    ).toBe(true);
  });
  it("soma várias formas da mesma pessoa e separa as demais", () => {
    const record = {
      receipt: { participantId: "person-1", amountCents: 1500 },
      supplements: [
        { participantId: "person-1", amountCents: 2500 },
        { participantId: "person-2", amountCents: 1000 },
      ],
      refunds: [{ participantId: "person-1", amountCents: 500 }],
    };
    expect(participantReceived(record, "person-1")).toBe(3500);
    expect(participantReceived(record, "person-2")).toBe(1000);
    expect(participantReceived(record, "person-3")).toBe(0);
  });
  it("impede apagar quem já pagou ou distribuir abaixo do recebido", () => {
    const rows = equalTableShares(12000, 3),
      record = { receipt: { participantId: "person-1", amountCents: 5000 } };
    expect(validTableShares(rows, 12000, record)).toBe(false);
    expect(
      validTableShares(
        [
          { ...rows[1], amountCents: 6000 },
          { ...rows[2], amountCents: 6000 },
        ],
        12000,
        record,
      ),
    ).toBe(false);
  });
  it("preserva recebimentos anteriores sem atribuí-los a uma pessoa inventada", () => {
    const record = { receipt: { amountCents: 2000 } },
      rows = [
        { id: "previous", name: "Recebimentos anteriores", amountCents: 2000 },
        ...equalTableShares(10000, 2),
      ];
    expect(validTableShares(rows, 12000, record)).toBe(true);
    expect(
      validTableShares(
        rows.map((p) =>
          p.id === "previous" ? { ...p, amountCents: 1000 } : p,
        ),
        11000,
        record,
      ),
    ).toBe(false);
  });
  it("identifica total alterado e recusa duplicidade ou soma incorreta", () => {
    const rows = equalTableShares(100, 2);
    expect(validTableShares([rows[0], rows[0]], 100, null)).toBe(false);
    expect(validTableShares(rows, 101, null)).toBe(false);
    expect(
      tableSplitProgress(
        { tableSplit: { totalCents: 100, participants: rows } },
        110,
      )?.needsReview,
    ).toBe(true);
  });
});
