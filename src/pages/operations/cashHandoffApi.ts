import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as Handoff from "@/convex/operations/cashHandoff";
type CashApi = ApiFromModules<{ handoff: typeof Handoff }>["handoff"];
export const cashHandoffDetail = makeFunctionReference<
  "query",
  CashApi["detail"]["_args"],
  CashApi["detail"]["_returnType"]
>("operations/cashHandoff:detail");
export const cashHandoffChange = makeFunctionReference<
  "mutation",
  CashApi["change"]["_args"],
  CashApi["change"]["_returnType"]
>("operations/cashHandoff:change");
