import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as Transfer from "@/convex/operations/orderTransfer";
import type * as History from "@/convex/operations/orderHistorySearch";
type Functions = ApiFromModules<{
  transfer: typeof Transfer;
  history: typeof History;
}>;
export const transferDetailRef = makeFunctionReference<
  "query",
  Functions["transfer"]["detail"]["_args"],
  Functions["transfer"]["detail"]["_returnType"]
>("operations/orderTransfer:detail");
export const transferToTableRef = makeFunctionReference<
  "mutation",
  Functions["transfer"]["toTable"]["_args"],
  Functions["transfer"]["toTable"]["_returnType"]
>("operations/orderTransfer:toTable");
export const transferDestinationRef = makeFunctionReference<
  "query",
  Functions["history"]["resolve"]["_args"],
  Functions["history"]["resolve"]["_returnType"]
>("operations/orderHistorySearch:resolve");
export const transferHistoryRef = makeFunctionReference<
  "query",
  Functions["transfer"]["deliveryHistory"]["_args"],
  Functions["transfer"]["deliveryHistory"]["_returnType"]
>("operations/orderTransfer:deliveryHistory");
