export const ROLE_OPTIONS = [
  { value: "proprietaria", label: "Proprietária" },
  { value: "proprietario", label: "Proprietário" },
  { value: "gerente", label: "Gerente" },
  { value: "caixa", label: "Caixa" },
  { value: "atendente", label: "Atendente" },
  { value: "producao", label: "Produção" },
  { value: "estoque", label: "Estoque" },
  { value: "financeiro", label: "Financeiro" },
  { value: "delivery", label: "Entregador" },
] as const;

export function roleLabel(role: string): string {
  return ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role;
}
