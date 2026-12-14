import { describe, expect, it, vi } from "vitest";
import {
  customerContextCredentialStorageKey,
  getOrCreateCustomerContextCredential,
  readCustomerContextCredential,
} from "./customerContextCredential";

function storage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
  };
}
function randomBytes(value: number) {
  const fill = vi.fn((bytes: Uint8Array) => bytes.fill(value));
  return {
    fill,
    getRandomValues<T extends ArrayBufferView | null>(array: T): T {
      if (array instanceof Uint8Array) fill(array);
      return array;
    },
  };
}

describe("DEC-CATALOGO-237: credencial privada do navegador", () => {
  it("grava 32 bytes seguros antes de retornar e reutiliza após reabrir sem substituir dados locais", () => {
    const local = storage();
    local.values.set("alvorada_catalog_visitor_contact", "contato anterior");
    local.values.set("alvorada_catalog_address_book", "endereços anteriores");
    const random = randomBytes(171);
    const credential = getOrCreateCustomerContextCredential(local, random);
    expect(credential).toMatch(/^[a-f0-9]{64}$/);
    expect(random.fill).toHaveBeenCalledWith(expect.any(Uint8Array));
    expect(random.fill.mock.calls[0][0].byteLength).toBe(32);
    expect(
      JSON.parse(local.values.get(customerContextCredentialStorageKey)!),
    ).toEqual({ version: 1, credential });
    expect(readCustomerContextCredential(local)).toBe(credential);
    expect(getOrCreateCustomerContextCredential(local, random)).toBe(
      credential,
    );
    expect(random.fill).toHaveBeenCalledTimes(1);
    expect(local.setItem).toHaveBeenCalledTimes(1);
    expect(local.values.get("alvorada_catalog_visitor_contact")).toBe(
      "contato anterior",
    );
    expect(local.values.get("alvorada_catalog_address_book")).toBe(
      "endereços anteriores",
    );
  });

  it("aparelhos com o mesmo contato geram credenciais independentes", () => {
    const first = storage();
    const second = storage();
    for (const local of [first, second])
      local.values.set("alvorada_catalog_visitor_contact", "69999990000");
    expect(readCustomerContextCredential(first)).toBeNull();
    expect(
      getOrCreateCustomerContextCredential(first, randomBytes(1)),
    ).not.toBe(getOrCreateCustomerContextCredential(second, randomBytes(2)));
  });

  it("é compatível com Web Crypto e não usa aleatoriedade de Math.random", () => {
    const local = storage();
    const weakRandom = vi.spyOn(Math, "random");
    try {
      const credential = getOrCreateCustomerContextCredential(local, crypto);
      expect(credential).toMatch(/^[a-f0-9]{64}$/);
      expect(weakRandom).not.toHaveBeenCalled();
    } finally {
      weakRandom.mockRestore();
    }
  });

  it.each([
    "null",
    "[]",
    "{}",
    "invalid-json-private-value",
    JSON.stringify({ version: 2, credential: "a".repeat(64) }),
    JSON.stringify({ version: 1, credential: "a".repeat(63) }),
    JSON.stringify({ version: 1, credential: "A".repeat(64) }),
  ])(
    "mantém credencial inválida sem substituí-la silenciosamente %#",
    (text) => {
      const local = storage();
      local.values.set(customerContextCredentialStorageKey, text);
      const random = randomBytes(1);
      expect(() => getOrCreateCustomerContextCredential(local, random)).toThrow(
        "invalid_customer_context_credential",
      );
      expect(local.values.get(customerContextCredentialStorageKey)).toBe(text);
      expect(random.fill).not.toHaveBeenCalled();
      expect(local.setItem).not.toHaveBeenCalled();
    },
  );

  it("não inclui conteúdo privado na mensagem de JSON inválido", () => {
    const local = storage();
    local.values.set(
      customerContextCredentialStorageKey,
      "{private-credential-secret",
    );
    expect(() => readCustomerContextCredential(local)).toThrow(
      /^invalid_customer_context_credential$/,
    );
  });

  it("interrompe criação quando a leitura ou persistência falha", () => {
    const local = storage();
    const random = randomBytes(1);
    local.getItem.mockImplementation(() => {
      throw new Error("storage-unavailable");
    });
    expect(() => getOrCreateCustomerContextCredential(local, random)).toThrow(
      "storage-unavailable",
    );
    expect(random.fill).not.toHaveBeenCalled();
    local.getItem.mockImplementation(() => null);
    local.setItem.mockImplementation(() => {
      throw new Error("storage-unavailable");
    });
    expect(() => getOrCreateCustomerContextCredential(local, random)).toThrow(
      "storage-unavailable",
    );
    expect(local.values.has(customerContextCredentialStorageKey)).toBe(false);
  });
});
