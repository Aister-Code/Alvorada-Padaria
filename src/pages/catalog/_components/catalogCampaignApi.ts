import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";

type CampaignApi = ApiFromModules<{
  campaigns: typeof import("@/convex/catalog/campaigns");
}>["campaigns"];

function endpoint<Name extends keyof CampaignApi>(name: Name) {
  return makeFunctionReference(
    `catalog/campaigns:${name}`,
  ) as unknown as CampaignApi[Name];
}
export const catalogCampaignApi = {
  storefront: endpoint("storefront"),
  open: endpoint("open"),
  management: endpoint("management"),
  previewCombo: endpoint("previewCombo"),
  setBoard: endpoint("setBoard"),
  save: endpoint("save"),
  upload: endpoint("upload"),
  history: endpoint("history"),
  results: endpoint("results"),
};
export type CatalogCampaignFrame = FunctionReturnType<
  CampaignApi["storefront"]
>["frames"][number];
export type CampaignDraft = FunctionArgs<CampaignApi["save"]>["draft"];
export type CatalogCampaignCombo = NonNullable<CatalogCampaignFrame["combo"]>;

export function campaignMediaUrl(value: string) {
  const url = new URL(value);
  if (
    import.meta.env.DEV &&
    ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
  ) {
    return "/__convex" + url.pathname + url.search;
  }
  return value;
}
