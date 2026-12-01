import { createContext } from "react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { ReceivingSection } from "@/pages/dashboard/_components/ReceivingSettings";
export type CashHelpSection = "check" | "expedition" | "reports" | "refunds" | "client-receivables";
export const OperationalNavigationContext = createContext<{
  page: string;
  openHistory?: () => void;
  openCorrectedOrder?: (unit: string, order: BasketOrder) => void;
  openReceivingSettings?: (unit: string, section?: ReceivingSection) => void;
  openCashSection?: (unit: string, section: CashHelpSection) => void;
  openTeam?: (unit: string, tab: "people" | "schedule" | "permissions") => void;
  navigate: (
    page:
      | "dashboard"
      | "clientes"
      | "entregas"
      | "venda"
      | "caixa"
      | "producao"
      | "separacao"
      | "delivery"
      | "estoque"
      | "presencial"
      | "mesas"
      | "encomendas"
      | "financeiro"
      | "whatsapp",
  ) => void;
} | null>(null);
