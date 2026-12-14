import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as Prints from "@/convex/operations/attendancePrints";
import type * as Queue from "@/convex/operations/printQueue";
import type * as Stations from "@/convex/operations/printStations";
type Api = ApiFromModules<{
  prints: typeof Prints;
  queue: typeof Queue;
  stations: typeof Stations;
}>;
function printQuery<Name extends "context" | "history" | "document">(
  name: Name,
) {
  return makeFunctionReference<
    "query",
    FunctionArgs<Api["prints"][Name]>,
    FunctionReturnType<Api["prints"][Name]>
  >(`operations/attendancePrints:${name}`);
}
function printMutation<Name extends "enqueue" | "test">(name: Name) {
  return makeFunctionReference<
    "mutation",
    FunctionArgs<Api["prints"][Name]>,
    FunctionReturnType<Api["prints"][Name]>
  >(`operations/attendancePrints:${name}`);
}
export const attendancePrintContextRef = printQuery("context");
export const attendancePrintHistoryRef = printQuery("history");
export const attendancePrintDocumentRef = printQuery("document");
export const enqueueAttendancePrintRef = printMutation("enqueue");
export const testCashPrintRef = printMutation("test");
export const cashPrintStationRef = makeFunctionReference<
  "query",
  FunctionArgs<Api["stations"]["read"]>,
  FunctionReturnType<Api["stations"]["read"]>
>("operations/printStations:read");
export const configureCashPrintStationRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Api["stations"]["configure"]>,
  FunctionReturnType<Api["stations"]["configure"]>
>("operations/printStations:configure");
export const retryCashPrintRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Api["queue"]["retry"]>,
  FunctionReturnType<Api["queue"]["retry"]>
>("operations/printQueue:retry");
export const reprintCashPrintRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Api["queue"]["reprint"]>,
  FunctionReturnType<Api["queue"]["reprint"]>
>("operations/printQueue:reprint");
export const recentCashPrintRef = makeFunctionReference<
  "query",
  FunctionArgs<Api["queue"]["recent"]>,
  FunctionReturnType<Api["queue"]["recent"]>
>("operations/printQueue:recent");
export type AttendancePrintContext = FunctionReturnType<
  typeof attendancePrintContextRef
>;
