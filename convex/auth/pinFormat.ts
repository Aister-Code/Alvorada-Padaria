// DEC-CATALOGO-388: preserve existing four-digit PINs and accept requested eight-digit PINs.
export const maxPinDigits = 8;

export function isPinInput(value: string): boolean {
  return /^(?:\d{4}|\d{8})$/.test(value);
}
