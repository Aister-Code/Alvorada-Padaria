import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
import type { ReviewProductFields } from "./productReviewContracts";

const manager = { credential: "1".repeat(64), unit: "matriz" };
const cashier = { credential: "2".repeat(64), unit: "matriz" };
async function fixture() {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("../_generated/server.js"),
    "./catalog/products.ts": () => import("./products"),
  });
  const ids = await t.run(async ctx => {
    for (const [index, scope, role] of [[1, manager, "gerente"], [2, cashier, "caixa"]] as const) {
      const operatorRef = await ctx.db.insert("operators", {
        active: true, operatorId: "10" + index, name: role, role, units: ["matriz"], pinHash: "test",
      });
      await ctx.db.insert("operatorSessions", {
        credentialHash: await sessionDigest(scope.credential), operatorRef, baseRole: role,
        units: ["matriz"], authVersion: 0, createdAt: Date.now(), expiresAt: Date.now() + 60_000,
      });
    }
    const categoryId = await ctx.db.insert("categories", {
      name: "Bebidas", slug: "bebidas", order: 1, icon: "cup-soda", active: true,
    });
    const productId = await ctx.db.insert("products", {
      name: "Suco", categoryId, active: true, featured: false, origin: "revendido", version: "1",
      basePrice: 8, priceStatus: "confirmado",
    });
    return { categoryId, productId };
  });
  const scope = { ...manager, productId: ids.productId };
  const detail = () => t.query(api.catalog.products.reviewDetail, scope);
  const values: ReviewProductFields = {
    name: "Suco", categoryId: ids.categoryId, description: "", origin: "revendido",
    sector: "conveniencia", saleUnit: "unidade", optionPrices: [], basePrice: 9,
    costCents: 450, costSource: "purchase", available: true, unavailableReason: "",
  };
  const save = async (fields: ReviewProductFields, approve: boolean, from?: Awaited<ReturnType<typeof detail>>) => {
    const row = from ?? await detail();
    return t.mutation(api.catalog.products.saveProductReview, {
      ...scope, fields, approve, fingerprint: row.fingerprint, draftVersion: row.draftVersion,
    });
  };
  const photo = async () => {
    const blob = new Blob([Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZsAAAAASUVORK5CYII="), byte => byte.charCodeAt(0))], { type: "image/png" });
    const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    const { uploadId } = await t.mutation(api.catalog.products.prepareReviewPhoto, {
      ...scope, size: blob.size, contentType: "image/png", sha256: btoa(String.fromCharCode(...new Uint8Array(digest))),
    });
    const storageId = await t.run(ctx => ctx.storage.store(blob));
    await t.mutation(api.catalog.products.attachReviewPhoto, { ...scope, photo: { uploadId, storageId } });
    return { uploadId, storageId };
  };
  return { t, ids, scope, detail, values, save, photo };
}

it("DEC-ERP-716 separa rascunho do catálogo e exige custo, disponibilidade, foto e preço válido", async () => {
  const { t, ids, values, save, photo, detail } = await fixture();
  const draft = { ...values, basePrice: 0, costSource: undefined };
  await save(draft, false);
  expect((await detail()).fields.basePrice).toBe(0);
  expect(await t.run(ctx => ctx.db.get(ids.productId))).toMatchObject({ basePrice: 8, version: "1" });
  await expect(save(values, true)).rejects.toThrow(/foto/);
  const attachment = await photo();
  await expect(save({ ...values, photo: attachment, basePrice: 0 }, true)).rejects.toThrow(/preços de venda positivos/);
  await expect(save({ ...values, photo: attachment, costCents: undefined }, true)).rejects.toThrow(/obrigatórios/);
  await expect(save({ ...values, photo: attachment, available: false }, true)).rejects.toThrow(/obrigatórios/);
  await save({ ...values, photo: attachment, available: false, unavailableReason: "Sem estoque" }, true);
  expect(await t.run(ctx => ctx.db.get(ids.productId))).toMatchObject({
    basePrice: 9, commercialSector: "conveniencia", saleUnit: "unidade",
  });
  expect((await t.run(ctx => ctx.db.query("catalogProductReviews").collect()))[0]).toMatchObject({
    referenceCost: { cents: 450, source: "purchase", recordedBy: "101" },
    approval: { operator: "101" }, photoStorageId: attachment.storageId,
  });
  expect(await t.query(api.catalog.products.reviewQueue, manager)).toEqual([]);
  const [availability] = await t.run(ctx => ctx.db.query("productUnitAvailability").collect());
  expect(availability).toMatchObject({ available: false, unavailableReason: "Sem estoque" });
  const [event] = await t.run(ctx => ctx.db.query("managerIssueEvents").collect());
  expect(event).toMatchObject({ action: "resolved", actorId: "101" });
});

it("DEC-ERP-716 exige gerência e detecta rascunhos ou preços concorrentes", async () => {
  const { t, ids, detail, values, save, scope } = await fixture();
  await expect(t.query(api.catalog.products.reviewQueue, cashier)).rejects.toThrow(/gerentes/);
  const before = await detail();
  await save(values, false, before);
  await expect(save(values, false, before)).rejects.toThrow(/mudou/);
  const current = await detail();
  await t.run(ctx => ctx.db.patch(ids.productId, { version: "2", basePrice: 12 }));
  await expect(save(values, true, current)).rejects.toThrow(/mudou/);
  expect((await detail()).staleDraft).toBe(true);
  await expect(t.mutation(api.catalog.products.saveProductReview, {
    ...scope, ...cashier, fields: values, approve: false, fingerprint: current.fingerprint,
    draftVersion: current.draftVersion,
  })).rejects.toThrow(/gerentes/);
});

it("DEC-ERP-716 exige preço positivo em todas as opções e revisão antes de ativar produto", async () => {
  const { t, ids, values, save, photo, scope } = await fixture();
  await t.run(ctx => ctx.db.patch(ids.productId, { active: false, hasSizes: true }));
  const [medium, large] = await t.run(ctx => Promise.all(["Média", "Grande"].map((label, index) =>
    ctx.db.insert("productOptions", {
      productId: ids.productId, label, documentKey: "teste:" + index, code: String(index),
      optionType: "tamanho", active: true, sellable: true, required: true, displayOrder: index,
      priceStatus: "confirmado", price: 10, version: "1", createdAt: "", updatedAt: "",
    }))));
  const attached = await photo();
  await expect(t.mutation(api.catalog.products.setActiveForManagement, {
    ...scope, expectedVersion: "1", active: true,
  })).rejects.toThrow(/Conclua a revisão/);
  await expect(save({
    ...values, photo: attached, optionPrices: [{ optionId: medium, price: 20 }, { optionId: large, price: 0 }],
  }, true)).rejects.toThrow(/preços de venda positivos/);
  await save({
    ...values, photo: attached, optionPrices: [{ optionId: medium, price: 20 }, { optionId: large, price: 32 }],
  }, true);
  await t.mutation(api.catalog.products.setActiveForManagement, { ...scope, expectedVersion: "2", active: true });
  expect(await t.run(ctx => ctx.db.get(large))).toMatchObject({ price: 32, priceStatus: "confirmado" });
});
