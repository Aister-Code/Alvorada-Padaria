import { describe, expect, it } from "vitest";
import { pbkdf2Sync } from "node:crypto";
import { isStoredPin, readPin, storePin, verifyPin } from "./pins";

describe("DEC-CATALOGO-285: PIN protegido", () => {
  it("DEC388: oito dígitos mantêm sal, PBKDF2 e rejeitam armazenamento em texto", async () => {
    const stored = await storePin("pin_12345678");
    expect(readPin("pin_12345678")).toBe("12345678");
    expect(isStoredPin(stored)).toBe(true);
    expect(await verifyPin("pin_12345678", stored)).toBe(true);
    expect(await verifyPin("pin_12345679", stored)).toBe(false);
    expect(await verifyPin("pin_1234", stored)).toBe(false);
    expect(await verifyPin("pin_12345678", "pin_12345678")).toBe(false);
    const [, cost, salt, hash] = stored.split("$");
    expect(cost).toBe("600000");
    expect(hash).toBe(
      pbkdf2Sync(
        "12345678",
        Buffer.from(salt, "hex"),
        600_000,
        32,
        "sha256",
      ).toString("hex"),
    );
  });
  it("usa sal individual e PBKDF2-HMAC-SHA256 compatível com implementação independente", async () => {
    const one = await storePin("pin_4826"),
      two = await storePin("pin_4826");
    expect(one).not.toBe(two);
    expect(isStoredPin(one)).toBe(true);
    const [, cost, salt, hash] = one.split("$");
    expect(cost).toBe("600000");
    expect(hash).toBe(
      pbkdf2Sync(
        "4826",
        Buffer.from(salt, "hex"),
        600_000,
        32,
        "sha256",
      ).toString("hex"),
    );
    expect(one).not.toContain("pin_4826");
    expect(await verifyPin("pin_4826", one)).toBe(true);
    expect(await verifyPin("pin_4827", one)).toBe(false);
    expect(await verifyPin(one, one)).toBe(false);
    expect(await verifyPin("pin_4826", one.replace("600000", "1"))).toBe(false);
  });
  it.each([
    "4826",
    "pin_482",
    "pin_48260",
    "pin_123456",
    "pin_1234567",
    "pin_123456789",
    "pin_abcd",
    "arbitrary",
    "pin_１２３４",
  ])("recusa entrada %s sem tratá-la como senha", async (input) => {
    expect(readPin(input)).toBeNull();
    expect(await verifyPin(input, input)).toBe(false);
    await expect(storePin(input)).rejects.toThrow();
  });
  it("só reconhece o formato antigo numérico durante a migração", async () => {
    expect(await verifyPin("pin_4826", "pin_4826")).toBe(true);
    expect(await verifyPin("pin_4827", "pin_4826")).toBe(false);
    expect(await verifyPin("pin_4826", "unknown_old_hash")).toBe(false);
  });
});
