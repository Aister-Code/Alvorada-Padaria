import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as DineIn from "@/convex/operations/dineIn";
import type * as Items from "@/convex/operations/itemPayments";
type Api = ApiFromModules<{ dineIn: typeof DineIn; items: typeof Items }>;
function query<
  Name extends
    | "clock"
    | "administration"
    | "publicLocation"
    | "guestRead"
    | "guestPreview"
    | "inbox"
    | "detail"
    | "summary"
    | "history",
>(name: Name) {
  return makeFunctionReference<
    "query",
    FunctionArgs<Api["dineIn"][Name]>,
    FunctionReturnType<Api["dineIn"][Name]>
  >(`operations/dineIn:${name}`);
}
function mutation<
  Name extends
    | "saveSettings"
    | "saveLocation"
    | "visitForOrder"
    | "guestSubmit"
    | "alias"
    | "decide",
>(name: Name) {
  return makeFunctionReference<
    "mutation",
    FunctionArgs<Api["dineIn"][Name]>,
    FunctionReturnType<Api["dineIn"][Name]>
  >(`operations/dineIn:${name}`);
}
export const dineInRefs = {
  clock: query("clock"),
  administration: query("administration"),
  publicLocation: query("publicLocation"),
  guestRead: query("guestRead"),
  guestPreview: query("guestPreview"),
  inbox: query("inbox"),
  detail: query("detail"),
  summary: query("summary"),
  history: query("history"),
  saveSettings: mutation("saveSettings"),
  saveLocation: mutation("saveLocation"),
  visitForOrder: mutation("visitForOrder"),
  guestSubmit: mutation("guestSubmit"),
  alias: mutation("alias"),
  decide: mutation("decide"),
};
export const itemPaymentContextRef = makeFunctionReference<
  "query",
  FunctionArgs<Api["items"]["context"]>,
  FunctionReturnType<Api["items"]["context"]>
>("operations/itemPayments:context");
export const receiveItemsRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Api["items"]["receive"]>,
  FunctionReturnType<Api["items"]["receive"]>
>("operations/itemPayments:receive");
export const reconcileItemsRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Api["items"]["reconcile"]>,
  FunctionReturnType<Api["items"]["reconcile"]>
>("operations/itemPayments:reconcile");
