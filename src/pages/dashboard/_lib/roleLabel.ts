export function formatRoleLabel(value: string) {
  const normalized = value.trim().toLowerCase();
  const labels: Record<string, string> = {
    admin: "Administração",
    superadmin: "Administração",
    gerente: "Gerente",
    proprietaria: "Proprietária",
    proprietario: "Proprietário",
    atendimento: "Atendimento",
    atendente: "Atendimento",
    caixa: "Caixa",
    producao: "Produção",
    produção: "Produção",
    separacao: "Separação e conferência",
    delivery: "Delivery",
    estoque: "Estoque",
    financeiro: "Financeiro",
  };
  return (
    labels[normalized] ??
    value
      .replace(/[-_]+/g, " ")
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ")
  );
}
