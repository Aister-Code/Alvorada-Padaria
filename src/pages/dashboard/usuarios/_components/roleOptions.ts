export const ROLE_OPTIONS = [
  { value: "gerente", label: "Gerente" },
  { value: "caixa", label: "Caixa" },
  { value: "atendente", label: "Atendente" },
  { value: "producao", label: "Produção" },
  { value: "estoque", label: "Estoque" },
  { value: "financeiro", label: "Financeiro" },
] as const;

export function roleLabel(role: string): string {
  return ROLE_OPTIONS.find((r) => r.value === role)?.label ?? role;
}
