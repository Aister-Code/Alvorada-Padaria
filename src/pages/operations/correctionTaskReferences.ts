import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import { api } from "@/convex/_generated/api";
export const correctionTaskRefs = {
  context: api.operations.fulfillment.correctionTaskContext,
  list: api.operations.fulfillment.correctionTaskList,
  report: api.operations.fulfillment.correctionTaskReport,
  change: api.operations.fulfillment.correctionTaskChange,
  history: api.operations.fulfillment.correctionTaskHistory,
};
export type CorrectionTaskRow = FunctionReturnType<
  typeof correctionTaskRefs.list
>["page"][number];
export type CorrectionTaskScope = { credential: string; unit: string };
type Changes = ApiFromModules<{
  changes: typeof import("@/convex/operations/changes");
}>["changes"];
type Ref<K extends "exchangeContext" | "exchangePreview" | "exchange"> =
  Changes[K];
export const exchangeContextRef = makeFunctionReference<
  "query",
  FunctionArgs<Ref<"exchangeContext">>,
  FunctionReturnType<Ref<"exchangeContext">>
>("operations/changes:exchangeContext");
export const exchangePreviewRef = makeFunctionReference<
  "query",
  FunctionArgs<Ref<"exchangePreview">>,
  FunctionReturnType<Ref<"exchangePreview">>
>("operations/changes:exchangePreview");
export const exchangeRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Ref<"exchange">>,
  FunctionReturnType<Ref<"exchange">>
>("operations/changes:exchange");
