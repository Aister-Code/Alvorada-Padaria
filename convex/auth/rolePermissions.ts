// DEC-CATALOGO-273: grammatical forms share one operational permission policy.
// Session, unit and action-specific integrity checks remain mandatory at callers.
export const ownerRoles = ["proprietaria", "proprietario"] as const;
export type OwnerRole = (typeof ownerRoles)[number];
export const operationalRoles = [
  ...ownerRoles,
  "gerente",
  "caixa",
  "atendente",
  "producao",
  "estoque",
  "financeiro",
  "delivery",
  "separacao",
] as const;

export function isOwnerRole(role: string | undefined): role is OwnerRole {
  return role === "proprietaria" || role === "proprietario";
}

export function isManagerRole(
  role: string | undefined,
): role is "gerente" | OwnerRole {
  return role === "gerente" || isOwnerRole(role);
}

// Use only for business operations; this does not grant provider administration.
type FunctionalActor = {
  role: string;
  functionsByUnit?: { unit: string; functions: string[]; soloShiftAuthorized?: boolean }[];
};

export function hasSoloShiftAuthorization(actor: FunctionalActor | null | undefined, unit: string) {
  return Boolean(actor && unit && unit !== "*" &&
    (isManagerRole(actor.role) || actor.functionsByUnit?.some(grant =>
      grant.unit === unit && grant.soloShiftAuthorized === true)));
}
export function hasOperationalRole<T extends string>(role: string | undefined, allowed: readonly T[], unit?: string): role is T | OwnerRole;
export function hasOperationalRole<T extends string>(role: FunctionalActor | null | undefined, allowed: readonly T[], unit?: string): boolean;
export function hasOperationalRole<T extends string>(
  actor: string | FunctionalActor | null | undefined,
  allowed: readonly T[],
  unit = "matriz",
): boolean {
  const role = typeof actor === "string" ? actor : actor?.role;
  const functions = typeof actor === "object" ? actor?.functionsByUnit?.find((g) => g.unit === unit)?.functions ?? [] : [];
  return (
    role !== undefined &&
    allowed.length > 0 &&
    (isOwnerRole(role) || (allowed as readonly string[]).includes(role) || functions.some((f) => f !== "gerente" && allowed.includes(f as T)))
  );
}
