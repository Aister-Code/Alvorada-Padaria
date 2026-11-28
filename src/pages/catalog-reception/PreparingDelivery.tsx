import { createContext, useContext } from "react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { Id } from "@/convex/_generated/dataModel";

type Api = ApiFromModules<{ preparing: typeof import("@/convex/operations/preparingDelivery") }>["preparing"];
type Scope = Api["overview"]["_args"];
type Summary = Api["overview"]["_returnType"][number];
export type PreparingOccurrence = NonNullable<Api["detail"]["_returnType"]>["problems"][number];
export const preparingOverviewRef = makeFunctionReference<"query", Scope, Summary[]>("operations/preparingDelivery:overview");
export const preparingDetailRef = makeFunctionReference<"query", Api["detail"]["_args"], Api["detail"]["_returnType"]>("operations/preparingDelivery:detail");
export const preparingReportRef = makeFunctionReference<"mutation", Api["report"]["_args"], Api["report"]["_returnType"]>("operations/preparingDelivery:report");
export const preparingChangeRef = makeFunctionReference<"mutation", Api["change"]["_args"], Api["change"]["_returnType"]>("operations/preparingDelivery:change");

export const PreparingDeliveryScope = createContext<{ scope: Scope; byOrder: ReadonlyMap<string, Summary> } | null>(null);

export function usePreparingDelivery(identity?: string) {
  const context = useContext(PreparingDeliveryScope);
  if (!context || !identity) return null;
  const order: BasketOrder | undefined = identity.startsWith("catalog:")
    ? { kind: "catalog", requestId: identity.slice(8) as Id<"catalogOrderRequests"> }
    : identity.startsWith("presencial:")
      ? { kind: "presencial", pedidoId: identity.slice(11) as Id<"pedidos"> }
      : undefined;
  return order ? { scope: context.scope, order, summary: context.byOrder.get(identity) } : null;
}
