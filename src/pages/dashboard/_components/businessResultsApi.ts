import { makeFunctionReference, type ApiFromModules } from "convex/server";
type Api = ApiFromModules<{
  results: typeof import("@/convex/management/results");
}>["results"];

export const businessReport = makeFunctionReference<
  "query",
  Api["report"]["_args"],
  Api["report"]["_returnType"]
>("management/results:report");
export const businessSettings = makeFunctionReference<
  "query",
  Api["settings"]["_args"],
  Api["settings"]["_returnType"]
>("management/results:settings");
export const businessMargins = makeFunctionReference<
  "query",
  Api["margins"]["_args"],
  Api["margins"]["_returnType"]
>("management/results:margins");
export const businessCommissions = makeFunctionReference<
  "query",
  Api["statement"]["_args"],
  Api["statement"]["_returnType"]
>("management/results:statement");
export const saveFixedCost = makeFunctionReference<
  "mutation",
  Api["saveFixed"]["_args"]
>("management/results:saveFixed");
export const saveMargin = makeFunctionReference<
  "mutation",
  Api["setMargin"]["_args"]
>("management/results:setMargin");
export const saveCommercialRule = makeFunctionReference<
  "mutation",
  Api["saveRule"]["_args"]
>("management/results:saveRule");

export const businessToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "America/Manaus",
  }).format(new Date());
