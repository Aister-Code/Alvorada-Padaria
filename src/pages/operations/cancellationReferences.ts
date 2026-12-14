import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionReturnType,
} from "convex/server";
import type * as Cancellations from "@/convex/operations/cancellations";

// Keep the local cancellation endpoints typed without changing generated APIs.
type Endpoints = ApiFromModules<{
  cancellations: typeof Cancellations;
}>["cancellations"];
export const cancellationSnapshotRef = makeFunctionReference<
  "query",
  Endpoints["snapshot"]["_args"],
  Endpoints["snapshot"]["_returnType"]
>("operations/cancellations:snapshot");
export const cancellationListRef = makeFunctionReference<
  "query",
  Endpoints["list"]["_args"],
  Endpoints["list"]["_returnType"]
>("operations/cancellations:list");
export const cancellationDetailRef = makeFunctionReference<
  "query",
  Endpoints["detail"]["_args"],
  Endpoints["detail"]["_returnType"]
>("operations/cancellations:detail");
export type CancellationSnapshot = FunctionReturnType<Endpoints["snapshot"]>;
export type CancellationRecord = NonNullable<
  FunctionReturnType<Endpoints["detail"]>
>;

export const cancellationOptionsRef = makeFunctionReference<
  "query",
  Endpoints["options"]["_args"],
  Endpoints["options"]["_returnType"]
>("operations/cancellations:options");
export const cancellationSettingsSaveRef = makeFunctionReference<
  "mutation",
  Endpoints["saveSettings"]["_args"],
  Endpoints["saveSettings"]["_returnType"]
>("operations/cancellations:saveSettings");
export const cancellationMineSnapshotRef = makeFunctionReference<
  "query",
  Endpoints["mineSnapshot"]["_args"],
  Endpoints["mineSnapshot"]["_returnType"]
>("operations/cancellations:mineSnapshot");
export const cancellationMineListRef = makeFunctionReference<
  "query",
  Endpoints["mineList"]["_args"],
  Endpoints["mineList"]["_returnType"]
>("operations/cancellations:mineList");
export const cancellationMineDetailRef = makeFunctionReference<
  "query",
  Endpoints["mineDetail"]["_args"],
  Endpoints["mineDetail"]["_returnType"]
>("operations/cancellations:mineDetail");
export const cancellationResponseReadRef = makeFunctionReference<
  "mutation",
  Endpoints["readResponse"]["_args"],
  Endpoints["readResponse"]["_returnType"]
>("operations/cancellations:readResponse");
export type CancellationOptions = FunctionReturnType<Endpoints["options"]>;
export type CancellationMineSnapshot = FunctionReturnType<
  Endpoints["mineSnapshot"]
>;
