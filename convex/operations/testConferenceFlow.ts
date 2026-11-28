import type { TestConvex } from "convex-test";
import type schema from "../schema";
import { api } from "../_generated/api";
import type { BasketOrder } from "./basketContracts";

/** Downstream fixtures perform the real first step before testing release/service. */
export async function confirmFixtureOrder(
  t: TestConvex<typeof schema>,
  scope: { credential: string; unit: string; order: BasketOrder },
) {
  let row = (await t.query(api.operations.fulfillment.detail, scope))!;
  if (
    row &&
    !row.confirmed &&
    row.canAct &&
    !row.cancelled &&
    (row.changed || ["pending", "claimed"].includes(row.state)) &&
    row.items.length &&
    row.items.every((i) => i.prepared)
  ) {
    await t.mutation(api.operations.fulfillment.change, {
      ...scope,
      action: "confirm",
      expectedVersion: row.version,
      expectedFingerprint: row.reviewFingerprint,
      operationId: crypto.randomUUID().replaceAll("-", "").padEnd(64, "0"),
    });
    row = (await t.query(api.operations.fulfillment.detail, scope))!;
  }
  return row;
}
