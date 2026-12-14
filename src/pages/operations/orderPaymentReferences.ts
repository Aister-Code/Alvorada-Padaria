import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as PaymentApi from "@/convex/operations/orderPayment";
type Endpoints = ApiFromModules<{
  orderPayment: typeof PaymentApi;
}>["orderPayment"];
export const orderPaymentDetailRef = makeFunctionReference<
  "query",
  FunctionArgs<Endpoints["detail"]>,
  FunctionReturnType<Endpoints["detail"]>
>("operations/orderPayment:detail");
export const orderPaymentSaveRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Endpoints["save"]>,
  FunctionReturnType<Endpoints["save"]>
>("operations/orderPayment:save");
export type OrderPaymentSelection = FunctionReturnType<Endpoints["detail"]>;

export const orderPaymentReportRef = makeFunctionReference<
  "query",
  FunctionArgs<Endpoints["report"]>,
  FunctionReturnType<Endpoints["report"]>
>("operations/orderPayment:report");
