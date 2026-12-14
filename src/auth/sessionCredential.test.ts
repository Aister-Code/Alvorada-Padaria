import { describe, expect, it } from "vitest";
import {
  newOperatorCredential,
  operatorSessionStorageKey,
  readOperatorCredential,
  saveOperatorCredential,
} from "./sessionCredential";

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}
describe("DEC-CATALOGO-239: credencial local do colaborador", () => {
  it("usa 32 bytes de aleatoriedade segura e um novo valor a cada login", () => {
    const first = newOperatorCredential(crypto),
      second = newOperatorCredential(crypto);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).not.toBe(second);
  });
  it("persiste somente versão e credencial e lê o mesmo vínculo", () => {
    const data = storage(),
      credential = "a".repeat(64);
    saveOperatorCredential(data, credential);
    expect(JSON.parse(data.getItem(operatorSessionStorageKey)!)).toEqual({
      version: 1,
      credential,
    });
    expect(readOperatorCredential(data)).toBe(credential);
  });
  it.each([
    "bad-json",
    "null",
    JSON.stringify({ operatorId: "010", role: "gerente" }),
    JSON.stringify({ version: 1, credential: "bad" }),
    JSON.stringify({ version: 2, credential: "a".repeat(64) }),
  ])("rejeita sessão antiga ou inválida: %s", (raw) => {
    const data = storage();
    data.setItem(operatorSessionStorageKey, raw);
    expect(readOperatorCredential(data)).toBeNull();
  });
  it("falha de armazenamento não é apresentada como login persistido", () => {
    expect(() =>
      saveOperatorCredential(
        {
          setItem: () => {
            throw Error("blocked");
          },
        },
        "a".repeat(64),
      ),
    ).toThrow("blocked");
    expect(
      readOperatorCredential({
        getItem: () => {
          throw Error("blocked");
        },
      }),
    ).toBeNull();
  });
});
