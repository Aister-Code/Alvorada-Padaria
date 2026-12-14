import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConvexError } from "convex/values";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import { customerContextCredentialStorageKey } from "./customerContextCredential";
import {
  CheckoutSubmissionClient,
  checkoutSubmissionStorageKey,
  type SubmissionInput,
} from "./checkoutSubmission";

const owner = "a".repeat(64);
const input = {
  expectedContextVersion: 1,
  bagQuoteId: "bag",
  deliveryQuoteId: "delivery",
  expectedTotalCents: 1200,
  payment: { method: "credit", cashChange: null, cashTenderCents: null },
} as SubmissionInput;
const receipt = {
  requestId: "request",
  protocol: "#000001",
  contact: { name: "Cliente", phone: "69999990000" },
} as CatalogRequestReceipt;
let values: Map<string, string>;
let storage: Pick<Storage, "getItem" | "setItem">;
let online: boolean;
type Transport = ConstructorParameters<typeof CheckoutSubmissionClient>[0];
const mockTransport = () => ({
  submit: vi.fn<Transport["submit"]>().mockResolvedValue(receipt),
  recover: vi.fn<Transport["recover"]>().mockResolvedValue(null),
  read: vi.fn<Transport["read"]>().mockResolvedValue(receipt),
});
let transport: ReturnType<typeof mockTransport>;
const create = () =>
  new CheckoutSubmissionClient(
    transport,
    () => storage,
    {
      getRandomValues: (array) => {
        if (!array) throw new Error("missing array");
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength).fill(
          23,
        );
        return array;
      },
    },
    () => online,
  );
beforeEach(() => {
  values = new Map([
    [
      customerContextCredentialStorageKey,
      JSON.stringify({ version: 1, credential: owner }),
    ],
  ]);
  storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
  online = true;
  transport = mockTransport();
});
describe("DEC-CATALOGO-244 — tentativa recuperável sem fila offline", () => {
  it("persiste a chave antes de enviar e guarda somente identidade depois da confirmação", async () => {
    transport.submit.mockImplementation(async (args) => {
      const saved = JSON.parse(values.get(checkoutSubmissionStorageKey)!);
      expect(saved.attempt.operationId).toBe(args.operationId);
      return receipt;
    });
    expect(await create().submit(input)).toEqual(receipt);
    expect(JSON.parse(values.get(checkoutSubmissionStorageKey)!)).toEqual({
      version: 1,
      owner,
      attempt: null,
      lastRequestId: "request",
    });
    expect(values.get(checkoutSubmissionStorageKey)).not.toContain(
      receipt.contact.phone,
    );
  });
  it("resposta perdida recupera o mesmo recibo antes de transmitir novamente", async () => {
    const client = create();
    transport.submit.mockRejectedValueOnce(new Error("lost"));
    await expect(client.submit(input)).rejects.toThrow("lost");
    transport.recover.mockResolvedValue(receipt);
    expect(await client.submit({ ...input, expectedTotalCents: 1500 })).toEqual(
      receipt,
    );
    expect(transport.submit).toHaveBeenCalledTimes(1);
  });
  it("falha antes de gravar repete payload e chave originais apesar de novo rascunho", async () => {
    const client = create();
    transport.submit.mockRejectedValueOnce(new Error("network"));
    await expect(client.submit(input)).rejects.toThrow();
    await client.submit({ ...input, expectedTotalCents: 1500 });
    expect(transport.submit.mock.calls[1][0]).toEqual(
      transport.submit.mock.calls[0][0],
    );
  });
  it("recarregamento recupera a resposta salva sem nova mutação", async () => {
    transport.submit.mockRejectedValueOnce(new Error("lost"));
    await expect(create().submit(input)).rejects.toThrow();
    transport.recover.mockResolvedValue(receipt);
    expect(await create().load()).toEqual(receipt);
    expect(transport.submit).toHaveBeenCalledTimes(1);
  });
  it("tentativa ainda não gravada sobrevive ao recarregamento sem envio automático", async () => {
    transport.submit.mockRejectedValueOnce(new Error("lost"));
    await expect(create().submit(input)).rejects.toThrow();
    expect(await create().load()).toBeNull();
    expect(create().inspect()?.attempt).not.toBeNull();
    expect(transport.submit).toHaveBeenCalledTimes(1);
  });
  it("cliques concorrentes não iniciam duas chamadas", async () => {
    let finish!: (result: CatalogRequestReceipt) => void;
    transport.submit.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const client = create(),
      first = client.submit(input);
    await expect(client.submit(input)).rejects.toThrow("submission_busy");
    finish(receipt);
    await first;
    expect(transport.submit).toHaveBeenCalledTimes(1);
  });
  it("offline não transmite, não cria tentativa e não dificulta leitura sem cadastro", async () => {
    online = false;
    await expect(create().submit(input)).rejects.toThrow("submission_offline");
    expect(await create().load()).toBeNull();
    expect(transport.submit).not.toHaveBeenCalled();
    expect(values.has(checkoutSubmissionStorageKey)).toBe(false);
  });
  it("falha ao persistir a tentativa impede transmissão sem recuperação", async () => {
    storage.setItem = () => {
      throw new Error("storage blocked");
    };
    await expect(create().submit(input)).rejects.toThrow("storage blocked");
    expect(transport.submit).not.toHaveBeenCalled();
  });
  it("troca de credencial durante envio descarta resposta e não sobrescreve outro contexto", async () => {
    transport.submit.mockImplementation(async () => {
      values.set(
        customerContextCredentialStorageKey,
        JSON.stringify({ version: 1, credential: "b".repeat(64) }),
      );
      return receipt;
    });
    await expect(create().submit(input)).rejects.toThrow(
      "customer_context_unavailable",
    );
    expect(create().inspect()).toBeNull();
    expect(
      JSON.parse(values.get(checkoutSubmissionStorageKey)!).attempt,
    ).not.toBeNull();
  });
  it("rejeição transacional exige revisão e libera uma nova tentativa", async () => {
    const client = create();
    transport.submit.mockRejectedValueOnce(
      new ConvexError("bag_review_required"),
    );
    await expect(client.submit(input)).rejects.toThrow("bag_review_required");
    expect(client.inspect()?.attempt).toBeNull();
    await client.submit({ ...input, expectedTotalCents: 1500 });
    expect(transport.submit.mock.calls[1][0].expectedTotalCents).toBe(1500);
  });
  it("falha na consulta de recuperação conserva a tentativa e impede reenvio incerto", async () => {
    transport.submit.mockRejectedValueOnce(new Error("lost"));
    const client = create();
    await expect(client.submit(input)).rejects.toThrow();
    transport.recover.mockRejectedValue(new Error("query offline"));
    await expect(client.submit(input)).rejects.toThrow("query offline");
    expect(transport.submit).toHaveBeenCalledTimes(1);
    expect(client.inspect()?.attempt).not.toBeNull();
  });
  it("recibo concluído é relido apenas pela consulta privada do proprietário", async () => {
    await create().submit(input);
    expect(await create().load()).toEqual(receipt);
    expect(transport.read).toHaveBeenCalledWith(owner, receipt.requestId);
    values.set(
      customerContextCredentialStorageKey,
      JSON.stringify({ version: 1, credential: "b".repeat(64) }),
    );
    expect(await create().load()).toBeNull();
    expect(transport.read).toHaveBeenCalledTimes(1);
  });
  it("cache malformado não fabrica confirmação nem é sobrescrito pelo envio", async () => {
    const broken = JSON.stringify({
      version: 1,
      owner,
      attempt: { operationId: "bad" },
      lastRequestId: null,
    });
    values.set(checkoutSubmissionStorageKey, broken);
    await expect(create().submit(input)).rejects.toThrow(
      "invalid_submission_cache",
    );
    expect(transport.submit).not.toHaveBeenCalled();
    expect(values.get(checkoutSubmissionStorageKey)).toBe(broken);
  });
  it("falha ao salvar identidade após confirmação conserva a chave para recuperar", async () => {
    const original = storage.setItem;
    storage.setItem = (key, value) => {
      if (JSON.parse(value).lastRequestId) throw new Error("full");
      original(key, value);
    };
    await expect(create().submit(input)).rejects.toThrow("full");
    storage.setItem = original;
    transport.recover.mockResolvedValue(receipt);
    expect(await create().load()).toEqual(receipt);
    expect(transport.submit).toHaveBeenCalledTimes(1);
  });
});
