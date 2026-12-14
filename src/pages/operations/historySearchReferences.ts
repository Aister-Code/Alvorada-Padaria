import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as Search from "@/convex/operations/orderHistorySearch";
type Functions = ApiFromModules<{ history: typeof Search }>["history"];
export const historySearchRef = makeFunctionReference<
  "query",
  Functions["search"]["_args"],
  Functions["search"]["_returnType"]
>("operations/orderHistorySearch:search");
