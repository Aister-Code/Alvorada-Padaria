import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as Navigation from "@/convex/dashboard/navigation";
type Api = ApiFromModules<{ navigation: typeof Navigation }>["navigation"];
export const orderModuleSnapshot = makeFunctionReference<
  "query",
  FunctionArgs<Api["orders"]>,
  FunctionReturnType<Api["orders"]>
>("dashboard/navigation:orders");
export const agendaModuleSnapshot = makeFunctionReference<
  "query",
  FunctionArgs<Api["agenda"]>,
  FunctionReturnType<Api["agenda"]>
>("dashboard/navigation:agenda");
export type ModuleSnapshot = FunctionReturnType<Api["orders"]>;
