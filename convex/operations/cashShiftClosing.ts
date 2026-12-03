import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { BasketOrder } from "./basketContracts";
import { financialCompletion, financialRecord, financialSource } from "./financeHelpers";
import { netReceived, settlementRequired } from "./financeContracts";
import { settlementEquipmentStatus } from "./terminals";

type Ctx = MutationCtx | QueryCtx;
type Dispatch = Doc<"orderDispatches">;
type Return = { key: string; order: BasketOrder; courier: string; version: number; ready: boolean };
type Equipment = { id: Id<"paymentTerminals">; name: string; courier: string; version: number; blocker: string | null; order?: BasketOrder; orderKeys?: string[] };
type Settlement = { key: string; order: BasketOrder; number: string; courier: string; blocker: string | null };

export async function readCashClosing(ctx: Ctx, shift: Doc<"cashShifts">, pendingOrderKeys: string[]) {
  const unit = shift.unit;
  const recent = (state: "en_route" | "delivered") => ctx.db.query("orderDispatches")
    .withIndex("by_unit_state_departed", q => q.eq("unit", unit).eq("state", state).gte("departed.at", shift.opened.at))
    .collect();
  const [onRoute, delivered, carried, terminals] = await Promise.all([
    recent("en_route"),
    recent("delivered"),
    Promise.all(pendingOrderKeys.map(key => ctx.db.query("orderDispatches")
      .withIndex("by_order", q => q.eq("unit", unit).eq("orderKey", key)).unique())),
    ctx.db.query("paymentTerminals").withIndex("by_unit", q => q.eq("unit", unit)).collect(),
  ]);
  const returns: Return[] = [];
  const equipment = new Map<string, Equipment>();
  const settlements: Settlement[] = [];
  const orders = new Map([...onRoute, ...delivered, ...carried.flatMap(row => row ? [row] : [])].map(row => [row._id, row]));
  const outings = new Map<string, Dispatch[]>();
  for (const row of orders.values()) {
    if (!row.outingKey || outings.has(row.outingKey)) continue;
    outings.set(row.outingKey, await ctx.db.query("orderDispatches")
      .withIndex("by_outing", q => q.eq("unit", unit).eq("outingKey", row.outingKey)).collect());
  }
  for (const [key, members] of outings) {
    const outstanding = members.filter(row => !row.storeReturn && !row.cancelledReturn && row.state !== "assigned");
    const anchor = outstanding.find(row => row.state === "delivered") ?? outstanding[0];
    if (anchor) {
      returns.push({
        key, order: anchor.order, courier: anchor.assignedName, version: anchor.version,
        ready: outstanding.every(row => row.state === "delivered" && !row.issue),
      });
    }
    const returned = members.find(row => row.storeReturn && !row.cancelledReturn);
    if (!returned) continue;
    for (const item of await settlementEquipmentStatus(ctx, unit, returned.order)) {
      if (item.status === "kept" || item.status === "returned") continue;
      const terminal = terminals.find(row => row._id === item.id);
      const previous = equipment.get(item.id);
      const blocker = terminal?.handoff ? "Resolva a troca de responsável em Maquinetas."
        : item.status === "pending" ? null
        : item.status === "ready" ? "Aguarde o entregador solicitar a devolução ou registrar que ficará com a maquineta."
        : "Confira a maquineta indisponível em Equipamentos do turno.";
      const current = { id: item.id, name: item.name, version: item.version, blocker,
        courier: terminal?.holderName ?? returned.assignedName, order: returned.order };
      equipment.set(item.id, { ...(previous?.blocker === null ? previous : current),
        orderKeys: [...new Set([...(previous?.orderKeys ?? []), ...item.orders.map(order => order.key)])] });
    }
  }
  for (const terminal of terminals) {
    if (!terminal.holderId || !terminal.custody?.returnRequested ||
        terminal.custody.returnRequested.at < shift.opened.at || equipment.has(terminal._id)) continue;
    const stillOnRoute = onRoute.some(row => row.assignedTo === terminal.holderId && !row.storeReturn);
    equipment.set(terminal._id, {
      id: terminal._id, name: terminal.name, courier: terminal.holderName ?? "Entregador",
      version: terminal.version, blocker: terminal.handoff ? "Resolva a troca de responsável em Maquinetas."
        : stillOnRoute ? "Aguarde a maquineta voltar da rota." : null,
    });
  }
  for (const row of orders.values()) {
    if (row.state !== "delivered" && !row.cancelledReturn) continue;
    const source = await financialSource(ctx, unit, row.order).catch((error: unknown) => {
      if (error instanceof ConvexError && error.data === "finance_unavailable") return null;
      throw error;
    });
    if (!source?.delivery && !row.cancelledReturn) continue;
    if (!source) continue;
    const record = await financialRecord(ctx, unit, row.order);
    if (await financialCompletion(ctx, unit, row.order, record, source)) continue;
    const balance = source.totalCents - netReceived(record);
    const blocker = row.outingKey && !row.storeReturn && !row.cancelledReturn ? "Registre a volta à loja primeiro."
      : [...equipment.values()].some(item => item.orderKeys?.includes(row.orderKey)) ? "Resolva a maquineta vinculada primeiro."
      : row.issue || record?.issue ? "Resolva o problema registrado no pedido."
      : balance > 0 ? "Registre o pagamento antes de conferir o acerto."
      : balance < 0 ? "Confira a devolução de valor antes de concluir o acerto."
      : record && settlementRequired(record) && !record.presented ? "Aguarde o entregador apresentar o acerto."
      : null;
    settlements.push({ key: row.orderKey, order: row.order, number: source.number, courier: row.assignedName, blocker });
  }
  return { returns, equipment: [...equipment.values()], settlements };
}
