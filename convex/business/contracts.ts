import { v, type Infer } from "convex/values";

export const businessAddress = v.object({
  street: v.string(),
  number: v.string(),
  complement: v.string(),
  neighborhood: v.string(),
  city: v.string(),
  state: v.string(),
  postalCode: v.string(),
});
export const businessIdentity = v.object({
  legalName: v.string(),
  tradeName: v.string(),
  cnpj: v.string(),
  stateRegistration: v.string(),
  address: businessAddress,
});
export type BusinessIdentity = Infer<typeof businessIdentity>;
export const formatCnpj = (value: string) =>
  value.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5");
export function validCnpj(value: string) {
  if (!/^[A-Z0-9]{12}\d{2}$/.test(value) || /^(.)\1{13}$/.test(value))
    return false;
  const digit = (body: string) => {
    let weight = 2,
      sum = 0;
    for (let i = body.length - 1; i >= 0; i--) {
      sum += (body.charCodeAt(i) - 48) * weight;
      weight = weight === 9 ? 2 : weight + 1;
    }
    const rest = sum % 11;
    return String(rest < 2 ? 0 : 11 - rest);
  };
  const first = digit(value.slice(0, 12));
  return value.slice(12) === first + digit(value.slice(0, 12) + first);
}
export function normalizeBusiness(input: BusinessIdentity) {
  const cnpj = input.cnpj.replace(/[.\-/\s]/g, "").toUpperCase();
  const address = Object.fromEntries(
    Object.entries(input.address).map(([key, value]) => [key, value.trim()]),
  ) as BusinessIdentity["address"];
  address.state = address.state.toUpperCase();
  address.postalCode = address.postalCode.replace(/[-\s]/g, "");
  return {
    ...input,
    legalName: input.legalName.trim(),
    tradeName: input.tradeName.trim(),
    cnpj,
    stateRegistration: input.stateRegistration.trim(),
    address,
  };
}
const hasControlCharacters = (value: string) =>
  Array.from(value).some((char) => char.charCodeAt(0) < 32);
export function businessErrors(input: BusinessIdentity) {
  const value = normalizeBusiness(input),
    errors: Record<string, string> = {};
  const required = (key: string, text: string, max = 160) => {
    if (text.length < 2 || text.length > max || hasControlCharacters(text))
      errors[key] = "Confira este dado.";
  };
  required("legalName", value.legalName);
  required("tradeName", value.tradeName);
  if (!validCnpj(value.cnpj))
    errors.cnpj = "Confira o CNPJ e seus dígitos finais.";
  if (
    value.stateRegistration.length > 30 ||
    hasControlCharacters(value.stateRegistration)
  )
    errors.stateRegistration = "Confira a inscrição estadual.";
  for (const key of ["street", "neighborhood", "city"] as const)
    required("address." + key, value.address[key]);
  if (
    !value.address.number ||
    value.address.number.length > 20 ||
    hasControlCharacters(value.address.number)
  )
    errors["address.number"] = "Informe o número ou S/N.";
  if (
    value.address.complement.length > 120 ||
    hasControlCharacters(value.address.complement)
  )
    errors["address.complement"] = "Confira o complemento.";
  if (
    !/^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/.test(
      value.address.state,
    )
  )
    errors["address.state"] = "Informe a UF.";
  if (!/^\d{8}$/.test(value.address.postalCode))
    errors["address.postalCode"] = "Informe o CEP com oito números.";
  return errors;
}
