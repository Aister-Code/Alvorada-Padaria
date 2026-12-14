import { v } from "convex/values";
import { isManagerRole } from "../auth/rolePermissions";

export const functionRoles = [
  "atendente",
  "caixa",
  "producao",
  "separacao",
  "delivery",
  "estoque",
] as const;
export type FunctionRole = (typeof functionRoles)[number];
export const functionRole = v.union(
  ...functionRoles.map((role) => v.literal(role)),
);
export const functionNames: Record<FunctionRole, string> = {
  atendente: "Atendimento",
  caixa: "Caixa",
  producao: "Produção",
  separacao: "Separação e conferência",
  delivery: "Entregas",
  estoque: "Estoque",
};
export type UnitFunctions = {
  unit: string;
  functions: FunctionRole[];
  soloShiftAuthorized?: boolean;
  shareCatalog: boolean;
  whatsappAttendance: boolean;
};
export type FunctionalOperator = {
  role: string;
  functionsByUnit?: UnitFunctions[];
};
export function channelPermission(
  operator: FunctionalOperator | null | undefined,
  unit: string,
  permission: "shareCatalog" | "whatsappAttendance",
) {
  return Boolean(
    operator &&
    (isManagerRole(operator.role) ||
      operator.functionsByUnit?.find((g) => g.unit === unit)?.[permission]),
  );
}
