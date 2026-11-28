import { v, type Infer } from "convex/values";

export const catalogCustomerUnit = "matriz" as const;

export const customerAddressValidator = v.object({
  id: v.string(),
  logradouro: v.string(),
  numero: v.string(),
  bairro: v.string(),
  complemento: v.string(),
  referencia: v.string(),
});

export const customerDataFields = {
  contact: v.object({ name: v.string(), phone: v.string() }),
  addresses: v.array(customerAddressValidator),
  selectedAddressId: v.union(v.string(), v.null()),
};

export const customerDataValidator = v.object(customerDataFields);
export type CatalogCustomerData = Infer<typeof customerDataValidator>;

export const customerSnapshotValidator = v.object({
  contextId: v.id("catalogCustomerContexts"),
  unit: v.literal(catalogCustomerUnit),
  version: v.number(),
  ...customerDataFields,
  ruralCustomer: v.boolean(),
  ruralOverride: v.optional(v.boolean()),
});
export type CatalogCustomerSnapshot = Infer<typeof customerSnapshotValidator>;

export function isCustomerCredential(value: string): boolean {
  return /^[a-f0-9]{64}$/.test(value);
}
