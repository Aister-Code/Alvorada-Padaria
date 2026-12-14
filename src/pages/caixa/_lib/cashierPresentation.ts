import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as ShiftModule from "@/convex/operations/cashShift";

type WorkspaceQuery = ApiFromModules<{ shift: typeof ShiftModule }>["shift"]["workspace"];
export type CashShiftWorkspace = WorkspaceQuery["_returnType"];
const workspaceRef = makeFunctionReference<"query", WorkspaceQuery["_args"], CashShiftWorkspace>("operations/cashShift:workspace");

export function useCashShiftWorkspace(scope: WorkspaceQuery["_args"] | "skip") {
  return useQuery(workspaceRef, scope);
}

export function pendingCashHandoff(workspace: CashShiftWorkspace | undefined) {
  const shift = workspace?.shift;
  if (shift?.status !== "closing" || !workspace?.viewerId) return undefined;
  const transfer = shift.transfers.find(item =>
    item.destination === "handoff" && item.recipient?.operatorId === workspace.viewerId && !item.confirmed);
  return transfer && { shift, transfer };
}

export function isMarcosCashier(operator: { operatorId: string; role: string }, unit: string) {
  return operator.operatorId === "965" && operator.role === "caixa" && unit === "matriz";
}

export function cashierName(name: string) {
  return name.split(" · ", 1)[0].trim() || name;
}
