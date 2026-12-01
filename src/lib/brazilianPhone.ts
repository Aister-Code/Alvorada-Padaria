function nationalDigits(value: string) {
  const digits = value.replace(/\D/g, "");
  return (digits.length === 12 || digits.length === 13) && digits.startsWith("55")
    ? digits.slice(2)
    : digits;
}

export function maskBrazilianPhone(value: string) {
  const digits = nationalDigits(value).slice(0, 11);
  if (!digits) return "";
  if (digits.length < 3) return "(" + digits;
  const local = digits.slice(2);
  const prefixLength = local.length > 8 ? 5 : 4;
  const suffix = local.slice(prefixLength);
  return "(" + digits.slice(0, 2) + ") " + local.slice(0, prefixLength) + (suffix ? "-" + suffix : "");
}

export function formatExistingBrazilianPhone(value = "") {
  const length = nationalDigits(value).length;
  return length === 10 || length === 11 ? maskBrazilianPhone(value) : value;
}
