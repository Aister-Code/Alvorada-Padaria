import { hasOperationalRole } from "@/convex/auth/rolePermissions";
export function canReceiveCatalog(
  operator: { role: string; units?: string[] } | null,
): boolean {
  return Boolean(
    operator &&
    hasOperationalRole(operator, ["atendente", "gerente"]) &&
    operator.units?.some((unit) => unit === "matriz" || unit === "*"),
  );
}
