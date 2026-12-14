import {
  hasOperationalRole,
  isManagerRole,
  isOwnerRole,
  operationalRoles,
} from "@/convex/auth/rolePermissions";
import { functionRoles, type FunctionRole, type FunctionalOperator } from "@/convex/production/functions";
import type { CashierHomeModule } from "@/convex/administration/pendingQueue";
import type { AppPage } from "@/App";
import {
  ReceiptText,
  Receipt,
  UtensilsCrossed,
  Bike,
  Store,
  Package,
  PackageOpen,
  BarChart2,
  Settings,
  Users,
  Banknote,
  Wallet,
  ChefHat,
  type LucideIcon,
} from "lucide-react";

export type ModuleId =
  | "pdv"
  | "acompanhamento"
  | "caixa"
  | "mesas"
  | "delivery"
  | "conveniencia"
  | "cardapio"
  | "estoque"
  | "financeiro"
  | "gestao"
  | "usuarios"
  | "clientes"
  | "producao"
  | "separacao";
// Separação authorizes order conference, independently of production permission.
// Catalog production uses the existing authorized Produção profile.

export type Module = {
  id: ModuleId;
  label: string;
  description: string;
  icon: LucideIcon;
  color: string; // bg color class
  roles: string[]; // which roles can see this module
  work?: {
    page: AppPage;
    label?: string;
    description?: string;
    functions?: readonly FunctionRole[];
    queue?: CashierHomeModule;
    alternate?: { page: AppPage; label: string };
    priority?: number;
  };
};

export const MODULES: Module[] = [
  {
    id: "separacao",
    label: "Separação e conferência",
    description: "Conferência e liberação de pedidos",
    icon: PackageOpen,
    color: "bg-lime-700",
    roles: ["gerente", "atendente", "caixa", "separacao"],
  },
  {
    id: "producao",
    label: "Produção",
    work: { page: "producao", queue: "Produção" },
    description: "Fila de pedidos",
    icon: ChefHat,
    color: "bg-violet-600",
    roles: ["gerente", "producao"],
  },
  {
    id: "pdv",
    label: "PDV",
    description: "Ponto de venda",
    icon: ReceiptText,
    color: "bg-orange-500",
    roles: ["gerente", "caixa", "atendente"],
  },
  {
    id: "acompanhamento",
    label: "Presencial",
    work: { page: "presencial", label: "Atendimento", description: "Pedidos presenciais", functions: ["atendente"], queue: "Presencial", alternate: { page: "mesas", label: "Abrir Mesas" }, priority: 1 },
    description: "Balcão e mesas",
    icon: Store,
    color: "bg-violet-600",
    roles: ["gerente", "caixa", "atendente"],
  },
  {
    id: "caixa",
    label: "Caixa",
    work: { page: "venda", description: "PDV e recebimentos", queue: "Caixa", alternate: { page: "caixa", label: "Lançamentos do Caixa" }, priority: 3 },
    description: "Pagamentos e vendas",
    icon: Banknote,
    color: "bg-emerald-600",
    roles: ["gerente", "caixa"],
  },
  {
    id: "mesas",
    label: "Mesas",
    description: "Salão e comandas",
    icon: UtensilsCrossed,
    color: "bg-amber-600",
    roles: ["gerente", "atendente"],
  },
  {
    id: "delivery",
    label: "Delivery",
    work: { page: "delivery", functions: ["delivery"], queue: "Delivery", priority: 2 },
    description: "Pedidos para entrega",
    icon: Bike,
    color: "bg-sky-600",
    roles: ["gerente", "caixa", "atendente", "delivery"],
  },
  {
    id: "conveniencia",
    label: "Conveniência",
    description: "Loja de conveniência",
    icon: Store,
    color: "bg-teal-600",
    roles: ["gerente", "caixa"],
  },
  {
    id: "estoque",
    label: "Estoque",
    work: { page: "estoque", functions: ["estoque"], alternate: { page: "precos", label: "Lista de preços" } },
    description: "Produtos e lista de preços",
    icon: Package,
    color: "bg-lime-700",
    roles: ["gerente", "atendente", "caixa", "estoque"],
  },
  {
    id: "financeiro",
    label: "Financeiro",
    description: "Caixa e relatórios",
    icon: BarChart2,
    color: "bg-emerald-700",
    roles: ["gerente"],
  },
  {
    id: "gestao",
    label: "Gestão",
    work: { page: "dashboard", priority: 0 },
    description: "Relatórios e métricas",
    icon: Settings,
    color: "bg-slate-600",
    roles: ["gerente"],
  },
  {
    id: "usuarios",
    label: "Usuários",
    description: "M-002.1 · Operadores e acessos",
    icon: Users,
    color: "bg-indigo-600",
    roles: ["gerente"],
  },
  {
    id: "clientes",
    label: "Clientes",
    description: "Cadastros e histórico",
    icon: Users,
    color: "bg-indigo-600",
    roles: ["gerente", "caixa", "atendente"],
  },
];

export type WorkMode = Omit<NonNullable<Module["work"]>, "functions"> & {
  id: ModuleId;
  label: string;
  icon: LucideIcon;
};
export type WorkOperator = FunctionalOperator & { units?: string[] };

const quickSectorPages = [
  ["delivery", "delivery"],
  ["acompanhamento", "presencial"],
  ["caixa", "caixa"],
  ["pdv", "venda"],
  ["estoque", "estoque"],
] as const satisfies readonly (readonly [ModuleId, AppPage])[];

export type QuickSectorPage = (typeof quickSectorPages)[number][1] | "entregas" | "mesas";

export function getQuickSectors(operator: WorkOperator, unit: string, catalogAvailable: boolean, soloShift = false, mobileHome = false) {
  if (!operator.units?.some(value => value === unit || value === "*")) return [];
  const modules = getModulesForRole(operator, { unit, production: false });
  const sectors = quickSectorPages.flatMap<{ page: QuickSectorPage; label: string; icon: LucideIcon }>(([id, page]) => {
    const module = modules.find(item => item.id === id);
    if (!module || (mobileHome && id === "estoque") || (id === "delivery" && operator.role !== "delivery" &&
        (unit !== "matriz" || (operator.role === "atendente" && !catalogAvailable)))) return [];
    const courierHome = id === "delivery" && operator.role === "delivery" && (!soloShift || !catalogAvailable);
    const destination: QuickSectorPage = courierHome ? "entregas" : page;
    return [{ page: destination, label: courierHome ? "Minhas entregas" : (soloShift || mobileHome) && page === "presencial" ? "Balcão" : module.label,
      icon: id === "caixa" ? Wallet : id === "pdv" ? Receipt : module.icon }];
  });
  const tables = (soloShift || mobileHome) && modules.find(item => item.id === "mesas");
  if (tables) sectors.splice(sectors.findIndex(sector => sector.page === "presencial") + 1, 0, { page: "mesas", label: tables.label, icon: tables.icon });
  return sectors;
}

export function hasProductionFunction(operator: FunctionalOperator, unit: string) {
  const functions = operator.functionsByUnit?.find((grant) => grant.unit === unit)?.functions;
  return operator.role === "producao" || functions?.includes("producao") === true;
}

export function getWorkModes(actor: WorkOperator, unit: string, modules: readonly Module[] = MODULES): WorkMode[] {
  if (!unit || unit === "*" || !actor.units?.some((value) => value === unit || value === "*")) return [];
  const grants = actor.functionsByUnit?.find((entry) => entry.unit === unit)?.functions ?? [];
  const primary = functionRoles.find((role) => role === actor.role);
  const functions = new Set(primary ? [...grants, primary] : grants);
  const modes = modules.flatMap(({ id, label, icon, roles, work }) => {
    if (!work) return [];
    const { functions: overrides, ...destination } = work;
    const required = overrides ?? functionRoles.filter((role) => roles.includes(role));
    const permitted = work.page === "dashboard"
      ? isManagerRole(actor.role)
      : (work.page !== "producao" && isOwnerRole(actor.role)) ||
        required.some((role) => functions.has(role));
    return permitted ? [{ ...destination, id, label: work.label ?? label, icon }] : [];
  });
  return modes.sort((a, b) => (a.priority ?? 10) - (b.priority ?? 10));
}

// Perfis operacionais válidos da unidade
export const OPERATIONAL_ROLES = operationalRoles;

export function getModulesForRole(
  role: string | import("@/convex/production/functions").FunctionalOperator,
  capabilities?: { production: boolean; separation?: boolean; unit?: string },
): Module[] {
  const order: ModuleId[] = [
    "pdv",
    "acompanhamento",
    "delivery",
    "producao",
    "separacao",
    "caixa",
    "mesas",
    "conveniencia",
    "clientes",
    "estoque",
    "gestao",
    "usuarios",
    "financeiro",
  ];
  return MODULES.filter(
    (m) =>
      hasOperationalRole(
        typeof role === "string" ? { role } : role,
        m.roles,
        capabilities?.unit ?? "matriz",
      ) ||
      (m.id === "producao" && capabilities?.production) ||
      (m.id === "separacao" && capabilities?.separation),
  ).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}
