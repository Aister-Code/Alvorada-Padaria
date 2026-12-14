import { v, type Infer, ConvexError } from "convex/values";
import { basketFact, basketOrder } from "./basketContracts";

export const accountKind = v.union(
  v.literal("revenue"),
  v.literal("deduction"),
  v.literal("expense"),
  v.literal("movement"),
);
export const defaultAccounts = [
  { key: "sales", code: "001", name: "Receitas de vendas", kind: "revenue" },
  { key: "delivery", code: "002", name: "Receita de entrega", kind: "revenue" },
  { key: "returns", code: "003", name: "Devoluções", kind: "deduction" },
  { key: "fees", code: "004", name: "Taxas de recebimento", kind: "expense" },
  { key: "cash", code: "005", name: "Dinheiro", kind: "movement" },
  { key: "sicoob", code: "006", name: "Sicoob", kind: "movement" },
  { key: "sipag", code: "007", name: "A receber — Sipag", kind: "movement" },
  { key: "cielo", code: "008", name: "A receber — Cielo", kind: "movement" },
] as const;
export const cashPlanGroup = v.union(
  v.literal("operating"), v.literal("other_income"), v.literal("deductions"), v.literal("fixed"),
  v.literal("payroll"), v.literal("variable"), v.literal("financial_expenses"), v.literal("other_expenses"),
  v.literal("receivables"), v.literal("financing"),
);
export type CashPlanGroup = Infer<typeof cashPlanGroup>;
type PlanKind = Infer<typeof accountKind>;
export const cashPlanGroups: Record<CashPlanGroup, {
  label: string; nature: string; kind: PlanKind; direction: "in" | "out" | "both";
  suggested: readonly (readonly [string, string])[];
}> = {
  operating: { label: "Receitas operacionais", nature: "Receita", kind: "revenue", direction: "in", suggested: [["001", "Receitas de vendas"], ["002", "Receita de entrega"]] },
  other_income: { label: "Receitas eventuais", nature: "Receita", kind: "revenue", direction: "in", suggested: [["101", "Rendimentos financeiros"], ["102", "Ressarcimentos recebidos"], ["103", "Sobras de caixa"]] },
  deductions: { label: "Deduções de vendas", nature: "Dedução", kind: "deduction", direction: "out", suggested: [["003", "Devoluções"], ["201", "Descontos concedidos"]] },
  fixed: { label: "Despesas fixas", nature: "Despesa", kind: "expense", direction: "out", suggested: [["301", "Aluguel"], ["302", "Energia elétrica"], ["303", "Água"], ["304", "Internet e sistemas"]] },
  payroll: { label: "Folha e encargos", nature: "Despesa", kind: "expense", direction: "out", suggested: [["311", "Salários"], ["312", "Encargos da folha"], ["313", "Benefícios"], ["314", "Férias e 13º"]] },
  variable: { label: "Custos e despesas variáveis", nature: "Despesa", kind: "expense", direction: "out", suggested: [["321", "Insumos e mercadorias"], ["322", "Embalagens"], ["323", "Fretes e entregas"], ["324", "Marketing e campanhas"]] },
  financial_expenses: { label: "Tributos e despesas financeiras", nature: "Despesa", kind: "expense", direction: "out", suggested: [["331", "Tributos da operação"], ["004", "Taxas de recebimento"], ["332", "Juros e tarifas bancárias"]] },
  other_expenses: { label: "Ajustes e despesas eventuais", nature: "Despesa", kind: "expense", direction: "out", suggested: [["341", "Quebras de caixa"], ["342", "Manutenção eventual"]] },
  receivables: { label: "Créditos a receber e adiantamentos", nature: "Direitos", kind: "movement", direction: "both", suggested: [["401", "Adiantamentos a colaboradores"], ["402", "Diferenças a apurar"]] },
  financing: { label: "Obrigações e patrimônio", nature: "Capital e dívidas", kind: "movement", direction: "both", suggested: [["501", "Empréstimos recebidos"], ["502", "Amortização de empréstimos"], ["503", "Aportes de sócios"], ["504", "Retiradas de sócios"]] },
};
export const cashPlanGroupKeys = Object.keys(cashPlanGroups) as CashPlanGroup[];
export const cashPlanSuggestions = cashPlanGroupKeys.flatMap(group =>
  cashPlanGroups[group].suggested.map(([code, name]) => ({ code, name, kind: cashPlanGroups[group].kind, planGroup: group }))
).filter(row => !defaultAccounts.some(account => account.code === row.code));
export const cashSafeSuggestion = { code: "009-COFRE", name: "Cofre da Matriz", kind: "movement", financialRole: "safe" } as const;
type GroupedAccount = { kind: PlanKind; name: string; defaultKey?: string; planGroup?: CashPlanGroup; financialRole?: "safe"; code: string };
export function planGroupFor(account: GroupedAccount): CashPlanGroup | undefined {
  if (account.planGroup) return account.planGroup;
  if (account.defaultKey === "fees") return "financial_expenses";
  const known = cashPlanGroupKeys.find(key => cashPlanGroups[key].kind === account.kind &&
    cashPlanGroups[key].suggested.some(([, name]) => name.localeCompare(account.name, "pt-BR", { sensitivity: "base" }) === 0));
  return known ?? ({ revenue: "operating", deduction: "deductions", expense: "other_expenses", movement: undefined } as const)[account.kind];
}
export function isFinancialAccount(account: GroupedAccount) {
  return account.kind === "movement" && !planGroupFor(account);
}
export function supportsCashDirection(account: GroupedAccount, direction: "in" | "out") {
  const group = planGroupFor(account);
  if (!group) return false;
  if (group === "financing") {
    if (["501", "503"].includes(account.code)) return direction === "in";
    if (["502", "504"].includes(account.code)) return direction === "out";
  }
  return cashPlanGroups[group].direction === direction || cashPlanGroups[group].direction === "both";
}
export function missingCashAccountSuggestions(rows: readonly (GroupedAccount & { reservedCodes: string[] })[]) {
  return [...cashPlanSuggestions, cashSafeSuggestion].filter(suggestion => !rows.some(row =>
    row.code === suggestion.code || row.reservedCodes.includes(suggestion.code) ||
    (row.kind === suggestion.kind && row.name.localeCompare(suggestion.name, "pt-BR", { sensitivity: "base" }) === 0)
  ));
}
export const accountFields = {
  code: v.string(),
  reservedCodes: v.array(v.string()),
  name: v.string(),
  kind: accountKind,
  defaultKey: v.optional(v.string()),
  planGroup: v.optional(cashPlanGroup),
  financialRole: v.optional(v.literal("safe")),
  active: v.boolean(),
  version: v.number(),
  created: basketFact,
  updated: basketFact,
};
export const accountSnapshot = v.object({
  id: v.id("financialAccounts"),
  code: v.string(),
  name: v.string(),
  version: v.number(),
});
export const reportOrigin = v.union(
  v.literal("delivery"),
  v.literal("counter"),
  v.literal("table"),
  v.literal("unknown"),
);
export const allocation = v.object({
  key: v.string(),
  category: v.string(),
  sector: v.union(
    v.literal("cozinha"),
    v.literal("atendimento"),
    v.literal("delivery"),
    v.null(),
  ),
  accountKey: v.string(),
  account: v.optional(accountSnapshot),
  cents: v.number(),
});
export const position = v.object({
  origin: reportOrigin,
  lines: v.array(allocation),
});
export type Position = Infer<typeof position>;
export type Allocation = Infer<typeof allocation>;
export const paymentDestination = v.object({
  sourceKey: v.string(),
  method: v.string(),
  direction: v.union(v.literal("in"), v.literal("out")),
  amountCents: v.number(),
  account: v.optional(accountSnapshot),
});
export const accountingEntryFields = {
  unit: v.string(),
  order: basketOrder,
  saleId: v.optional(v.id("orderFinancialSales")),
  legacySaleId: v.optional(v.id("vendas")),
  destinations: v.optional(v.array(paymentDestination)),
  sourceKey: v.string(),
  kind: v.union(
    v.literal("sale"),
    v.literal("adjustment"),
    v.literal("reclassification"),
  ),
  fact: basketFact,
  deltaCents: v.number(),
  position,
  lines: v.array(allocation),
};
export type ReportEntry = {
  key: string;
  at: number;
  unit: string;
  origin: Position["origin"];
  kind: "sale" | "adjustment" | "reclassification" | "legacy";
  cents: number;
  lines: Allocation[];
  classified: boolean;
  destinations?: Infer<typeof paymentDestination>[];
};
export const reportStream = v.union(
  v.literal("entries"),
  v.literal("sales"),
  v.literal("adjustments"),
  v.literal("legacy"),
);

export function validateAccount(code: string, name: string) {
  if (
    !/^[\p{L}\p{N}][\p{L}\p{N}.-]{0,23}$/u.test(code.trim()) ||
    name.trim().length < 2 ||
    name.trim().length > 100
  )
    throw new ConvexError("account_invalid");
  return { code: code.trim(), name: name.trim() };
}

// Largest remainders conserve every cent, including discounts and ties.
export function allocateCents(total: number, weights: number[]): number[] {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    weights.some((w) => !Number.isSafeInteger(w) || w < 0)
  )
    throw new ConvexError("account_invalid_amount");
  const sum = weights.reduce((n, w) => n + BigInt(w), 0n);
  if (sum === 0n) return weights.map(() => 0);
  const rows = weights.map((w, index) => ({
    index,
    value: Number((BigInt(total) * BigInt(w)) / sum),
    remainder: (BigInt(total) * BigInt(w)) % sum,
  }));
  let remaining = total - rows.reduce((n, r) => n + r.value, 0);
  const order = [...rows].sort((a, b) =>
    a.remainder === b.remainder
      ? a.index - b.index
      : a.remainder > b.remainder
        ? -1
        : 1,
  );
  for (const row of order) if (remaining-- > 0) rows[row.index].value++;
  return rows.map((r) => r.value);
}
export function unclassifiedPosition(
  total: number,
  origin: Position["origin"] = "unknown",
): Position {
  return {
    origin,
    lines: [
      {
        key: "unknown",
        category: "Não classificado",
        sector: null,
        accountKey: "sales",
        cents: total,
      },
    ],
  };
}
export function positionDifference(
  before: Position,
  after: Position,
): Allocation[] {
  const lines = new Map<string, Allocation>();
  for (const [sign, position] of [
    [-1, before],
    [1, after],
  ] as const)
    for (const line of position.lines) {
      const key = JSON.stringify([
        line.key,
        line.category,
        line.sector,
        line.accountKey,
        line.account?.id ?? "",
        line.account?.version ?? 0,
      ]);
      const prior = lines.get(key);
      lines.set(key, {
        ...line,
        cents: (prior?.cents ?? 0) + sign * line.cents,
      });
    }
  return [...lines.values()].filter((r) => r.cents !== 0);
}
export function summarizeAccounting(
  rows: ReportEntry[],
  origin = "all",
  category = "all",
) {
  const groups = new Map<string, { name: string; cents: number }>();
  let total = 0;
  for (const row of rows) {
    if (origin !== "all" && row.origin !== origin) continue;
    for (const line of row.lines) {
      if (category !== "all" && line.key !== category) continue;
      total += line.cents;
      const group = groups.get(line.key) ?? { name: line.category, cents: 0 };
      group.cents += line.cents;
      groups.set(line.key, group);
    }
  }
  return { total, categories: [...groups.values()] };
}
