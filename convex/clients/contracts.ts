import { v, type Infer } from "convex/values";
import { customerAddressValidator } from "../catalog/customerContextContracts";

export const defaultClientCity = "Alvorada do Oeste";
export const defaultClientUf = "RO";
export const defaultClientCep = "76.930-000";
export const generalClientName = "Consumidor final";
export const clientBatchSize = 10000;
export const initialClientLimit = 9999;
export const clientWarningReserve = 500;

export const clientAddressValidator = v.object({
  ...customerAddressValidator.fields,
  cidade: v.string(),
  uf: v.string(),
  cep: v.string(),
  locationConfirmed: v.boolean(),
});
export type ClientAddress = Infer<typeof clientAddressValidator>;
export const clientProfileValidator = v.object({
  name: v.string(),
  phone: v.string(),
  addresses: v.array(clientAddressValidator),
});
export const clientAuditStateValidator = v.object({
  ...clientProfileValidator.fields,
  code: v.number(),
  cpfPresent: v.boolean(),
  cpfLast4: v.optional(v.string()),
  cpfAuthorized: v.boolean(),
  ruralCustomer: v.boolean(),
  ruralOverride: v.optional(v.boolean()),
  version: v.number(),
});
export const clientIssueKind = v.union(
  v.literal("same_address"),
  v.literal("cpf_authorization"),
  v.literal("capacity"),
);

export function formatClientCode(code: number): string {
  return String(code).padStart(4, "0");
}
export function normalizeClientSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
export function isValidCpf(text: string): boolean {
  const cpf = text.replace(/\D/g, "");
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  for (const length of [9, 10]) {
    const sum = Array.from(cpf.slice(0, length)).reduce(
      (total, digit, index) => total + Number(digit) * (length + 1 - index),
      0,
    );
    const remainder = (sum * 10) % 11;
    if (Number(cpf[length]) !== (remainder === 10 ? 0 : remainder))
      return false;
  }
  return true;
}
export function addressMatchKey(address: ClientAddress): string {
  return [
    address.logradouro,
    address.numero,
    address.bairro,
    address.complemento,
  ]
    .map((value) => normalizeClientSearch(value).replace(/[^a-z0-9]/g, ""))
    .join("|");
}
