import { anyApi, type ApiFromModules } from "convex/server";
import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api } from "../_generated/api";
import schema from "../schema";
import { receivingServiceEnabled, requireReceivingMethods } from "./receivingSetup";
import type * as Setup from "./receivingSetup";

const setup = (anyApi as unknown as ApiFromModules<{ "business/receivingSetup": typeof Setup }>).business.receivingSetup;
const modules = {
  "./_generated/api.js": () => import("../_generated/api"),
  "./_generated/server.js": () => import("../_generated/server"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./business/receivingSetup.ts": () => import("./receivingSetup"),
};

it("separa dados bancários, aprovação e política pública por unidade", async () => {
  const t = convexTest(schema, modules);
  async function login(role: string, marker: string) {
    const credential = marker.repeat(64);
    await t.run((ctx) => ctx.db.insert("operators", {
      operatorId: role, name: role, role, units: ["matriz"], active: true, pinHash: "pin_4826",
    }));
    await t.mutation(api.auth.operators.loginOperator, { operatorId: role, pinHash: "pin_4826", credential });
    return { unit: "matriz", credential };
  }
  const manager = await login("gerente", "a");
  const owner = await login("proprietaria", "b");
  const cashier = await login("caixa", "c");
  const bank = { bank: "Banco fictício", holder: "Padaria fictícia", document: "11.222.333/0001-81",
    agency: "01", account: "123-4", pixKey: "pix@example.test", sipag: "", cielo: "" };
  const proposal = await t.mutation(setup.change, {
    ...manager, expectedVersion: 0, change: { kind: "bank_proposal", destination: bank },
  });
  await expect(t.query(setup.read, cashier)).rejects.toThrow("client_forbidden");
  await expect(t.mutation(setup.change, { ...manager, expectedVersion: proposal.version, change: { kind: "bank_approval" } }))
    .rejects.toThrow("client_forbidden");
  const approved = await t.mutation(setup.change, {
    ...owner, expectedVersion: proposal.version, change: { kind: "bank_approval" },
  });
  expect(await t.run((ctx) => receivingServiceEnabled(ctx, "matriz", "pix"))).toBe(false);
  await t.mutation(setup.change, { ...manager, expectedVersion: approved.version,
    change: { kind: "channel", policy: { channel: "delivery", methods: ["cash", "pix"], split: false } },
  });
  const options = await t.query(setup.catalogOptions, { fulfillment: "delivery" });
  expect(options).toEqual({ methods: ["cash", "pix"], split: false });
  expect(() => requireReceivingMethods(options, ["cash", "pix"])).toThrow("receiving_method_unavailable");
  expect(() => requireReceivingMethods(options, ["credit"])).toThrow("receiving_method_unavailable");
  expect((await t.query(setup.catalogOptions, { fulfillment: "pickup" })).methods).toContain("credit");
});
