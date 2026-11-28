import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  readCorrectionCoverage,
  coverageEligible,
} from "../production/correctionCoverage";
import {
  stationNames,
  stationSector,
  type ProductionStation,
} from "../production/contracts";
import { hasOperationalRole } from "../auth/rolePermissions";
import type { SectorReturnTarget } from "./returnsContracts";
import { confirmedConference } from "./fulfillmentContracts";
type Context = QueryCtx | MutationCtx;
type Source = Awaited<
  ReturnType<typeof import("./fulfillment").conferenceSource>
>;
export type CorrectionRecipientOption = {
  id: Id<"operators">;
  name: string;
  role: string;
  target: SectorReturnTarget;
  station?: ProductionStation;
  label: string;
  originalName: string;
  originalId: Id<"operators">;
  requiresReturn: boolean;
};
export async function correctionTaskRecipients(
  ctx: Context,
  source: Source,
  conference: Doc<"orderConferences"> | null,
  itemKey: string,
  target: SectorReturnTarget,
  station: ProductionStation | null,
) {
  const unit = source.catalogOrder?.unit ?? source.presencialOrder!.unit;
  const post = target === "separacao" ? "separacao" : station;
  if (!post || (target !== "separacao" && stationSector(post) !== target))
    return [] as CorrectionRecipientOption[];
  let original =
    target === "separacao"
      ? conference
        ? confirmedConference(conference, source.fingerprint)?.actor
        : undefined
      : undefined;
  if (target === "separacao" && !original && conference) {
    const events = await ctx.db
      .query("orderConferenceEvents")
      .withIndex("by_order", (q) =>
        q.eq("unit", unit).eq("orderKey", conference.orderKey),
      )
      .order("desc")
      .collect();
    original = events.find(
      (event) =>
        (event.action === "confirm" || event.action === "release") &&
        event.fingerprint === source.fingerprint,
    )?.fact.actor;
  }
  if (target !== "separacao") {
    if (source.catalogOrder) {
      const work = source.catalogOrder.workItems?.find(
        (item) => item.itemKey === itemKey,
      );
      if (
        work?.state === "complete" &&
        source.items.find((item) => item.key === itemKey)?.sector === target
      )
        original = work.completedBy;
    } else {
      const id = ctx.db.normalizeId("itensPedido", itemKey),
        item = id ? await ctx.db.get(id) : null;
      if (
        item &&
        source.presencialOrder &&
        item.pedidoId === source.presencialOrder._id &&
        item.presencialWorkSector === target &&
        item.presencialCompletedBy
      ) {
        const person = await ctx.db.get(item.presencialCompletedBy);
        if (person)
          original = {
            operatorId: person._id,
            name: person.name,
            role: person.role,
          };
      }
    }
  }
  if (!original) return [] as CorrectionRecipientOption[];
  const coverage = await readCorrectionCoverage(
    ctx,
    unit,
    original.operatorId,
    post,
  );
  if (!coverage) return [] as CorrectionRecipientOption[];
  const originalPerson = await ctx.db.get(original.operatorId);
  const ids =
    coverage.available &&
    (await coverageEligible(ctx, originalPerson, unit, post))
      ? [original.operatorId]
      : coverage.substituteIds;
  const options: CorrectionRecipientOption[] = [];
  for (const id of ids) {
    const person = await ctx.db.get(id);
    const own = await readCorrectionCoverage(ctx, unit, id, post);
    const roles =
      unit === "matriz" || source.catalogOrder
        ? target === "cozinha"
          ? ["producao", "gerente", "atendente", "caixa"]
          : ["atendente", "gerente", "caixa"]
        : target === "cozinha"
          ? ["gerente", "producao"]
          : ["gerente", "atendente"];
    if (
      !(await coverageEligible(ctx, person, unit, post)) ||
      (target !== "separacao" && !hasOperationalRole(person!, roles, unit)) ||
      (id !== original.operatorId && own?.available === false)
    )
      continue;
    options.push({
      id: person!._id,
      name: person!.name,
      role: person!.role,
      target,
      ...(target !== "separacao" ? { station: post } : {}),
      label: stationNames[post],
      originalName: original.name,
      originalId: original.operatorId,
      requiresReturn: target !== "separacao",
    });
  }
  return options;
}
