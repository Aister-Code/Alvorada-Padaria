import { describe, it, expect } from "vitest";
import {
  guestCredential,
  pendingGuestSubmission,
  saveGuestSubmission,
  clearGuestSubmission,
  type GuestSubmission,
} from "./dineInGuestClient";
const storage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
  };
};
describe("DEC525 credencial do consumo e reenvio", () => {
  it("mantém a credencial por local e celular, sem pedir dados pessoais", () => {
    const one = storage(),
      two = storage(),
      a = guestCredential("a".repeat(64), one);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(guestCredential("a".repeat(64), one)).toBe(a);
    expect(guestCredential("b".repeat(64), one)).not.toBe(a);
    expect(guestCredential("a".repeat(64), two)).not.toBe(a);
  });
  it("preserva a identidade do envio antes da rede e isola o diário de outros locais", () => {
    const store = storage(),
      args = {
        token: "a".repeat(64),
        credential: "b".repeat(64),
        operationId: "c".repeat(64),
        expectedConditionsHash: "d".repeat(64),
        items: [],
      } satisfies GuestSubmission;
    saveGuestSubmission(args, store);
    expect(pendingGuestSubmission(args.token, args.credential, store)).toEqual(
      args,
    );
    expect(
      pendingGuestSubmission("e".repeat(64), args.credential, store),
    ).toBeNull();
    clearGuestSubmission(args.token, args.credential, store);
    expect(
      pendingGuestSubmission(args.token, args.credential, store),
    ).toBeNull();
  });
});
