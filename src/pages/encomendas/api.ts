import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as Orders from "@/convex/encomendas/orders";
import type * as Media from "@/convex/encomendas/media";
type A = ApiFromModules<{ orders: typeof Orders; media: typeof Media }>;
type O = A["orders"];
type M = A["media"];
export const encomendaList = makeFunctionReference<
  "query",
  O["list"]["_args"],
  O["list"]["_returnType"]
>("encomendas/orders:list");
export const encomendaSummary = makeFunctionReference<
  "query",
  O["summary"]["_args"],
  O["summary"]["_returnType"]
>("encomendas/orders:summary");
export const encomendaDetail = makeFunctionReference<
  "query",
  O["detail"]["_args"],
  O["detail"]["_returnType"]
>("encomendas/orders:detail");
export const encomendaQuote = makeFunctionReference<
  "query",
  O["quote"]["_args"],
  O["quote"]["_returnType"]
>("encomendas/orders:quote");
export const encomendaProductionReference = makeFunctionReference<
  "query",
  O["productionReference"]["_args"],
  O["productionReference"]["_returnType"]
>("encomendas/orders:productionReference");
export const encomendaEvents = makeFunctionReference<
  "query",
  O["events"]["_args"],
  O["events"]["_returnType"]
>("encomendas/orders:events");
export const encomendaCreate = makeFunctionReference<
  "mutation",
  O["create"]["_args"],
  O["create"]["_returnType"]
>("encomendas/orders:create");
export const encomendaAdvance = makeFunctionReference<
  "mutation",
  O["advance"]["_args"],
  O["advance"]["_returnType"]
>("encomendas/orders:advance");
export const encomendaImages = makeFunctionReference<
  "query",
  M["images"]["_args"],
  M["images"]["_returnType"]
>("encomendas/media:images");
export const encomendaUpload = makeFunctionReference<
  "action",
  M["upload"]["_args"],
  M["upload"]["_returnType"]
>("encomendas/media:upload");
