import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
type Reads = ApiFromModules<{
  presencial: typeof import("@/convex/venda/presencial");
  overview: typeof import("@/convex/catalog/operationalOverview");
}>;
export const retainedPresencialRef = makeFunctionReference<
  "query",
  FunctionArgs<Reads["presencial"]["selectedSummary"]>,
  FunctionReturnType<Reads["presencial"]["selectedSummary"]>
>("venda/presencial:selectedSummary");
export const retainedCatalogRef = makeFunctionReference<
  "query",
  FunctionArgs<Reads["overview"]["selectedSummary"]>,
  FunctionReturnType<Reads["overview"]["selectedSummary"]>
>("catalog/operationalOverview:selectedSummary");
