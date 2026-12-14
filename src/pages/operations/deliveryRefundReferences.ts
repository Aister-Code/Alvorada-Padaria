import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as RefundApi from "@/convex/operations/deliveryRefunds";
type Detail = ApiFromModules<{
  refunds: typeof RefundApi;
}>["refunds"]["detail"];
export const deliveryRefundDetailRef = makeFunctionReference<
  "query",
  FunctionArgs<Detail>,
  FunctionReturnType<Detail>
>("operations/deliveryRefunds:detail");
export type DeliveryRefundDetails = NonNullable<
  FunctionReturnType<typeof deliveryRefundDetailRef>
>;
