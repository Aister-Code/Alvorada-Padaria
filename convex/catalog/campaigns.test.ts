import { expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
import { dispatchKey } from "../operations/dispatchContracts";
import type { BagInput } from "./bagContracts";
import {
  campaignComboBagKey,
  campaignComboProductKey,
} from "./campaignContracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./catalog/campaigns.ts": () => import("./campaigns"),
  "./catalog/customerContexts.ts": () => import("./customerContexts"),
  "./catalog/alvoradaMigration.ts": () => import("./alvoradaMigration"),
  "./catalog/bag.ts": () => import("./bag"),
  "./catalog/delivery.ts": () => import("./delivery"),
  "./catalog/requests.ts": () => import("./requests"),
};
type API = ApiFromModules<{
  campaigns: typeof import("./campaigns");
}>["campaigns"];
function endpoint<Name extends keyof API>(name: Name) {
  return makeFunctionReference(
    `catalog/campaigns:${name}`,
  ) as unknown as API[Name];
}
const manager = "a".repeat(64),
  customer = "b".repeat(64),
  restricted = "c".repeat(64);
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const region = {
  from: "2026-11-20",
  to: "2026-11-20",
  paginationOpts: { numItems: 20, cursor: null },
};
async function fixture() {
  const t = convexTest(schema, modules);
  await t.mutation(api.catalog.alvoradaMigration.applyToDev, {
    target: "DEV",
    confirm: "APPLY_CATALOG_INSTANCE_ALVORADA_001_TO_DEV",
  });
  const { actor, product, assetId, accountId } = await t.run(async (ctx) => {
    const add = async (credential: string, units: string[]) => {
      const id = await ctx.db.insert("operators", {
        operatorId: credential[0],
        name: "Gerente de teste",
        role: "gerente",
        units,
        pinHash: "fixture",
        active: true,
      });
      await ctx.db.insert("operatorSessions", {
        operatorRef: id,
        credentialHash: await sessionDigest(credential),
        baseRole: "gerente",
        units,
        authVersion: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60_000,
      });
      return id;
    };
    const actor = await add(manager, ["matriz", "filial-1"]);
    await add(restricted, ["filial-1"]);
    const product = (await ctx.db.query("products").collect()).find(
      (p) => p.documentalId === "ART-001",
    )!;
    const storageId = await ctx.storage.store(
      new Blob([new Uint8Array([255, 216, 255, 0])], { type: "image/jpeg" }),
    );
    const assetId = await ctx.db.insert("catalogCampaignAssets", {
      unit: "matriz",
      storageId,
      name: "Arte de prova.jpg",
      mime: "image/jpeg",
      at: Date.now(),
    });
    const fact = {
      at: Date.now(),
      actor: { operatorId: actor, name: "Gerente de teste", role: "gerente" },
    };
    const accountId = await ctx.db.insert("financialAccounts", {
      code: "MKT-TEST",
      reservedCodes: ["MKT-TEST"],
      name: "Criação de artes",
      kind: "expense",
      active: true,
      version: 1,
      created: fact,
      updated: fact,
    });
    return { actor, product, assetId, accountId };
  });
  return { t, actor, product, assetId, accountId };
}

it("DEC650 confirma combo inteiro com a configuração aprovada e conserva o preço em centavos", async () => {
  const { t, product, assetId } = await fixture();
  const second = await t.run(async (ctx) => {
    const { _id, _creationTime, ...data } = product;
    const productId = await ctx.db.insert("products", {
      ...data,
      documentKey: "COMBO-TEST",
      documentalId: "COMBO-TEST",
      name: "Item com tamanho",
    });
    const at = new Date().toISOString();
    for (const [index, label] of ["Pequeno", "Grande"].entries()) {
      await ctx.db.insert("productOptions", {
        productId,
        documentKey: `COMBO-OPTION-${index}`,
        code: String(index),
        label,
        optionType: "tamanho",
        price: product.basePrice!,
        priceStatus: "confirmado",
        active: true,
        sellable: true,
        required: true,
        displayOrder: index,
        createdAt: at,
        updatedAt: at,
        version: "combo-test",
      });
    }
    return productId;
  });
  const input: BagInput = {
    itemKey: "preconfigured",
    productKey: String(product._id),
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "",
    expectedUnitCents: -1,
    pizza: null,
  };
  const items = [
    { productId: product._id, input },
    {
      productId: second,
      input: {
        ...input,
        productKey: String(second),
        quantity: 1,
        optionKey: "COMBO-OPTION-0",
      },
    },
  ];
  const draft = {
    title: "Combo de época",
    enabled: true,
    slots: [{ position: 1, assetId, seconds: 6, enabled: true }],
    combo: { items },
  };
  await expect(
    t.mutation(endpoint("save"), {
      credential: manager,
      expectedVersion: 0,
      draft: {
        ...draft,
        combo: {
          items: [
            items[0],
            { ...items[1], input: { ...items[1].input, optionKey: null } },
          ],
        },
      },
    }),
  ).rejects.toThrow("opções");
  const campaignId = await t.mutation(endpoint("save"), {
    credential: manager,
    expectedVersion: 0,
    draft,
  });
  await t.mutation(endpoint("setBoard"), {
    credential: manager,
    enabled: true,
    includeCover: false,
    expectedVersion: 0,
  });
  const summed = (await t.query(endpoint("storefront"), {})).frames[0].combo;
  expect(summed?.totalCents).toBe(Math.round(product.basePrice! * 100) * 3);
  expect(summed?.items[1].details).toContain("Pequeno");
  await t.mutation(endpoint("save"), {
    credential: manager,
    id: campaignId,
    expectedVersion: 1,
    draft: { ...draft, combo: { items, fixedCents: 1690 } },
  });
  const frame = (await t.query(endpoint("storefront"), {})).frames[0];
  expect(frame.combo?.totalCents).toBe(1690);
  expect(
    await t.mutation(endpoint("open"), {
      campaignId,
      assetId,
      comboVersion: 1,
    }),
  ).toBeNull();
  const click = (await t.mutation(endpoint("open"), {
    campaignId,
    assetId,
    comboVersion: frame.combo!.version,
  }))!;
  const context = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
      contact: { name: "Cliente teste", phone: "69999990000" },
      addresses: [],
      selectedAddressId: null,
    },
  });
  const bundle: BagInput = {
    ...input,
    itemKey: campaignComboBagKey(click),
    productKey: campaignComboProductKey,
    campaignClickId: click,
    quantity: 2,
    expectedUnitCents: 1690,
  };
  const forged = await t.query(api.catalog.bag.preview, {
    credential: customer,
    items: [{ ...bundle, itemKey: "forged" }],
  });
  expect(forged?.subtotalCents).toBeNull();
  const view = (await t.query(api.catalog.bag.preview, {
    credential: customer,
    items: [bundle],
  }))!;
  expect(view.subtotalCents).toBe(3380);
  expect(view.priceChanged).toBe(false);
  expect(view.items.reduce((n, row) => n + row.quantity, 0)).toBe(6);
  expect(
    view.items.every((row) => row.unitCents * row.quantity === row.totalCents),
  ).toBe(true);
  expect(
    view.items.find((row) => row.productId === second)?.option?.label,
  ).toBe("Pequeno");
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: nonce(1),
    expectedContextVersion: context.version,
    items: [bundle],
    confirm: true,
    expectedConditionsHash: view.conditionsHash,
  });
  const q = (await t.query(api.catalog.delivery.preview, {
    credential: customer,
    fulfillment: "pickup",
    addressId: null,
  }))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    credential: customer,
    requestId: nonce(2),
    expectedContextVersion: context.version,
    fulfillment: "pickup",
    addressId: null,
    confirm: true,
    expectedRatesVersion: q.ratesVersion,
    expectedAmountCents: q.amountCents,
  });
  const receipt = await t.mutation(api.catalog.requests.submit, {
    credential: customer,
    operationId: nonce(3),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
  expect(receipt.bag.items).toEqual(view.items);
  expect(
    (await t.run((ctx) => ctx.db.get(receipt.requestId)))?.campaignItems,
  ).toHaveLength(view.items.length);
  expect(
    (
      await t.query(api.catalog.bag.preview, {
        credential: customer,
        items: [bundle],
      })
    )?.subtotalCents,
  ).toBeNull();
});

it("DEC647 preserva a capa por padrão, valida posição e registra histórico autorizado", async () => {
  const { t, product, assetId, accountId } = await fixture();
  const draft = {
    title: "Pamonhas frescas",
    productId: product._id,
    accountId,
    enabled: true,
    slots: [{ position: 1, seconds: 6, enabled: true, assetId }],
    whatsapp: assetId,
    instagram: assetId,
  };
  expect((await t.query(endpoint("storefront"), {})).frames).toEqual([]);
  await expect(
    t.mutation(endpoint("setBoard"), {
      credential: restricted,
      enabled: true,
      includeCover: false,
      expectedVersion: 0,
    }),
  ).rejects.toThrow();
  const campaignId = await t.mutation(endpoint("save"), {
    credential: manager,
    draft,
    expectedVersion: 0,
  });
  await expect(
    t.mutation(endpoint("save"), {
      credential: manager,
      draft: { ...draft, title: "Em conflito" },
      expectedVersion: 0,
    }),
  ).rejects.toThrow("posição");
  await t.mutation(endpoint("setBoard"), {
    credential: manager,
    enabled: true,
    includeCover: true,
    expectedVersion: 0,
  });
  const active = await t.query(endpoint("storefront"), {});
  expect(active.includeCover).toBe(true);
  expect(active.frames).toMatchObject([{ campaignId, assetId, seconds: 6 }]);
  let data = await t.query(endpoint("management"), { credential: manager });
  expect(data.campaigns[0].instagram).toBe(assetId);
  expect(data.campaigns[0].accountId).toBe(accountId);
  expect(data.accounts).toMatchObject([{ id: accountId, active: true }]);
  expect(data.units).toEqual(["matriz", "filial-1"]);
  data = await t.query(endpoint("management"), { credential: restricted });
  expect(data.campaigns).toEqual([]);
  await t.mutation(endpoint("setBoard"), {
    credential: manager,
    enabled: false,
    includeCover: true,
    expectedVersion: 1,
  });
  expect((await t.query(endpoint("storefront"), {})).frames).toEqual([]);
  expect(
    await t.mutation(endpoint("open"), { campaignId, assetId }),
  ).toBeNull();
  const history = await t.query(endpoint("history"), {
    credential: manager,
    paginationOpts: { numItems: 20, cursor: null },
  });
  expect(history.page.map((row) => row.action)).toEqual([
    "Vitrine atualizada",
    "Vitrine atualizada",
    "Campanha criada",
  ]);
});

it("DEC647 retira a última promoção da vitrine ao encerrar sua data em Manaus", async () => {
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(Date.parse("2026-11-21T03:59:00Z"));
  try {
    const { t, product, assetId } = await fixture();
    const saveCampaign = (title: string, position: number, to: string) =>
      t.mutation(endpoint("save"), {
        credential: manager,
        expectedVersion: 0,
        draft: {
          title,
          productId: product._id,
          enabled: true,
          to,
          slots: [{ position, assetId, seconds: 6, enabled: true }],
        },
      });
    const first = await saveCampaign("Pamonhas frescas", 1, "2026-11-20");
    const last = await saveCampaign("Maria-mole caseira", 2, "2026-11-21");
    await t.mutation(endpoint("setBoard"), {
      credential: manager,
      enabled: true,
      includeCover: false,
      expectedVersion: 0,
    });

    const view = async () => {
      const result = await t.query(endpoint("storefront"), {
        refresh: Math.floor(Date.now() / 60_000),
      });
      expect(result.includeCover).toBe(false);
      return result.frames.map((frame) => frame.campaignId);
    };

    expect(await view()).toEqual([first, last]);
    clock.mockReturnValue(Date.parse("2026-11-21T04:00:00Z"));
    expect(await view()).toEqual([last]);
    clock.mockReturnValue(Date.parse("2026-11-22T04:00:00Z"));
    expect(await view()).toEqual([]);
  } finally {
    clock.mockRestore();
  }
});

it("DEC647 atribui a origem sem alterar o valor do pedido e soma só itens vigentes da venda concluída", async () => {
  const { t, actor, product, assetId } = await fixture();
  const campaignId = await t.mutation(endpoint("save"), {
    credential: manager,
    expectedVersion: 0,
    draft: {
      title: "Lançamento",
      productId: product._id,
      enabled: true,
      slots: [{ position: 1, assetId, seconds: 6, enabled: true }],
    },
  });
  await t.mutation(endpoint("setBoard"), {
    credential: manager,
    enabled: true,
    includeCover: false,
    expectedVersion: 0,
  });
  const click = await t.mutation(endpoint("open"), { campaignId, assetId });
  expect(click).not.toBeNull();
  const context = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
      contact: { name: "Cliente teste", phone: "69999990000" },
      addresses: [],
      selectedAddressId: null,
    },
  });
  const item: BagInput = {
    itemKey: "produto-promovido",
    productKey: product.documentKey!,
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "",
    expectedUnitCents: Math.round(product.basePrice! * 100),
    pizza: null,
    campaignClickId: click!,
  };
  const view = (await t.query(api.catalog.bag.preview, {
    credential: customer,
    items: [item],
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: nonce(1),
    expectedContextVersion: context.version,
    items: [item],
    confirm: true,
    expectedConditionsHash: view.conditionsHash,
  });
  const q = (await t.query(api.catalog.delivery.preview, {
    credential: customer,
    fulfillment: "pickup",
    addressId: null,
  }))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    credential: customer,
    requestId: nonce(2),
    expectedContextVersion: context.version,
    fulfillment: "pickup",
    addressId: null,
    confirm: true,
    expectedRatesVersion: q.ratesVersion,
    expectedAmountCents: q.amountCents,
  });
  const submit = {
    credential: customer,
    operationId: nonce(3),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: {
      method: "credit" as const,
      cashChange: null,
      cashTenderCents: null,
    },
  };
  const receipt = await t.mutation(api.catalog.requests.submit, submit);
  expect(
    (await t.mutation(api.catalog.requests.submit, submit)).requestId,
  ).toBe(receipt.requestId);
  expect(receipt.totalCents).toBe(submit.expectedTotalCents);
  expect(
    (await t.run((ctx) => ctx.db.get(receipt.requestId)))?.campaignItems,
  ).toEqual([{ itemKey: item.itemKey, productId: product._id, campaignId }]);
  expect((await t.run((ctx) => ctx.db.get(click!)))?.requestId).toBe(
    receipt.requestId,
  );
  const args = { credential: manager, unit: "all", ...region };
  expect((await t.query(endpoint("results"), args)).page).toEqual([]);
  const kept = receipt.bag.items[0];
  const cents = kept.unitCents - 100;
  await t.run(async (ctx) => {
    const fact = {
      at: Date.parse("2026-11-20T18:00:00Z"),
      actor: { operatorId: actor, name: "Gerente de teste", role: "gerente" },
    };
    const order = { kind: "catalog" as const, requestId: receipt.requestId };
    const orderKey = dispatchKey(order);
    const saleId = await ctx.db.insert("orderFinancialSales", {
      unit: "matriz",
      order,
      orderKey,
      method: "credit",
      totalCents: cents + 350,
      fact,
    });
    await ctx.db.insert("orderFinancialRecords", {
      unit: "matriz",
      order,
      orderKey,
      version: 1,
      state: "finalized",
      finalized: fact,
      saleId,
      updatedAt: fact.at,
    });
    await ctx.db.patch(receipt.requestId, {
      adjusted: {
        items: [{ ...kept, quantity: 1, totalCents: kept.unitCents }],
        subtotalCents: cents,
        deliveryCents: 350,
        totalCents: cents + 350,
      },
    });
  });
  expect((await t.query(endpoint("results"), args)).page).toEqual([
    { campaignId, cents, unit: "matriz", day: "2026-11-20" },
  ]);
  expect(
    (await t.query(endpoint("results"), { ...args, unit: "filial-1" })).page,
  ).toEqual([]);
  expect(
    (
      await t.query(endpoint("results"), {
        ...args,
        to: "2026-11-21",
        from: "2026-11-21",
      })
    ).page,
  ).toEqual([]);
  await expect(
    t.query(endpoint("results"), {
      ...args,
      credential: restricted,
      unit: "matriz",
    }),
  ).rejects.toThrow("client_forbidden");
});
