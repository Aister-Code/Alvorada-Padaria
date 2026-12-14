import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
type PushApi = ApiFromModules<{
  push: typeof import("@/convex/notifications/deliveryPush");
}>["push"];
export const pushBindDevice = makeFunctionReference<
  "mutation",
  FunctionArgs<PushApi["bindDevice"]>,
  FunctionReturnType<PushApi["bindDevice"]>
>("notifications/deliveryPush:bindDevice");
export const pushStatus = makeFunctionReference<
  "query",
  FunctionArgs<PushApi["status"]>,
  FunctionReturnType<PushApi["status"]>
>("notifications/deliveryPush:status");
export const pushSubscribe = makeFunctionReference<
  "mutation",
  FunctionArgs<PushApi["subscribe"]>,
  FunctionReturnType<PushApi["subscribe"]>
>("notifications/deliveryPush:subscribe");
export const pushUnsubscribe = makeFunctionReference<
  "mutation",
  FunctionArgs<PushApi["unsubscribe"]>,
  FunctionReturnType<PushApi["unsubscribe"]>
>("notifications/deliveryPush:unsubscribe");
export const pushPreference = makeFunctionReference<
  "mutation",
  FunctionArgs<PushApi["preference"]>,
  FunctionReturnType<PushApi["preference"]>
>("notifications/deliveryPush:preference");
export const pushTarget = makeFunctionReference<
  "query",
  FunctionArgs<PushApi["target"]>,
  FunctionReturnType<PushApi["target"]>
>("notifications/deliveryPush:target");
