import { ConvexError, v } from "convex/values";

export const issueOriginLabels = {
  cadastro: "Cadastro",
  precos: "Preços",
  fotos: "Fotos",
  volumes: "Volumes",
  disponibilidade: "Disponibilidade",
  personalizacao: "Personalização",
} as const;
export type IssueOrigin = keyof typeof issueOriginLabels;
export const issueFiltersValidator = v.object({
  origin: v.optional(
    v.union(
      v.literal("cadastro"),
      v.literal("precos"),
      v.literal("fotos"),
      v.literal("volumes"),
      v.literal("disponibilidade"),
      v.literal("personalizacao"),
    ),
  ),
  from: v.optional(v.string()),
  to: v.optional(v.string()),
  collaborator: v.optional(v.string()),
});
export type ManagerIssue = {
  origin: IssueOrigin;
  note: string;
  date: string;
  collaboratorId: string;
  collaborator: string;
};
export function recordedDay(value: number | string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Manaus",
  }).format(date);
}

export const attentionAreaLabels = {
  catalogo: "Catálogo",
  pedidos: "Pedidos e atendimento",
  producao: "Produção e estoque",
  financeiro: "Financeiro e caixa",
  acessos: "Acessos e sistema",
} as const;
export type AttentionArea = keyof typeof attentionAreaLabels;
export const attentionAreaValidator = v.union(
  v.literal("catalogo"),
  v.literal("pedidos"),
  v.literal("producao"),
  v.literal("financeiro"),
  v.literal("acessos"),
);
export const attentionStatusValidator = v.union(
  v.literal("open"),
  v.literal("analysis"),
  v.literal("resolved"),
  v.literal("cancelled"),
  v.literal("archived"),
);
export const attentionPriorityValidator = v.union(
  v.literal("blocking"),
  v.literal("decision"),
  v.literal("review"),
);
export type AttentionPriority = "blocking" | "decision" | "review";
export type AttentionStatus =
  "open" | "analysis" | "resolved" | "cancelled" | "archived";
export const attentionSnapshotFields = {
  source: v.union(
    v.literal("catalog"),
    v.literal("document"),
    v.literal("pin"),
    v.literal("manual"),
  ),
  area: attentionAreaValidator,
  title: v.string(),
  note: v.string(),
  type: v.string(),
  priority: attentionPriorityValidator,
  productId: v.optional(v.id("products")),
  resetId: v.optional(v.id("pinResets")),
  date: v.string(),
  collaboratorId: v.string(),
  collaborator: v.string(),
};
export const attentionPriorityLabels = {
  blocking: "Bloqueia a operação",
  decision: "Decisão do gerente",
  review: "Conferência",
} as const;
export const attentionStatusLabels = {
  open: "Aberta",
  analysis: "Em análise",
  resolved: "Resolvida",
  cancelled: "Cancelada",
  archived: "Apagada da lista",
} as const;

export function attentionError(error: unknown) {
  return error instanceof ConvexError && typeof error.data === "string"
    ? error.data
    : "Não foi possível salvar. Confira seu acesso e tente novamente.";
}
