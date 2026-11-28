import { Package, ClipboardList, Wheat, Wallet, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import {
  centralEntryStatusLabel,
  type CentralEntry,
} from "@/convex/administration/contracts";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  attentionAreaLabels,
  type AttentionArea,
} from "@/convex/catalog/managerIssueContracts";
import { catalogSectionTitleClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { useOperationalPortalContainer } from "./OperationalViewport";

const sectorStyle = {
  catalogo: "text-[#685c20] dark:text-[#e5d797]",
  pedidos: "text-[#9c452d] dark:text-[#f3c4a2]",
  producao: "text-[#465b35] dark:text-[#bbd4a5]",
  financeiro: "text-[#806021] dark:text-[#e5c782]",
  acessos: "text-[#4f534a] dark:text-[#d8d1c5]",
};
const sectorIcons = {
  catalogo: Package,
  pedidos: ClipboardList,
  producao: Wheat,
  financeiro: Wallet,
  acessos: KeyRound,
};
export function ManagerSectorLabel({
  area,
  children,
}: {
  area: AttentionArea;
  children?: ReactNode;
}) {
  return (
    <span className={cn("break-words font-semibold", sectorStyle[area])}>
      {children ?? attentionAreaLabels[area]}
    </span>
  );
}
export function AdministrativeEntryStatus({
  entry,
}: {
  entry: Pick<CentralEntry, "source" | "status">;
}) {
  const tone =
    entry.source !== "fulfillment"
      ? "text-muted-foreground"
      : entry.status === "cancelled"
        ? "text-destructive"
        : ["analysis", "resolved"].includes(entry.status)
          ? sectorStyle.producao
          : sectorStyle.financeiro;
  return (
    <span className={cn("font-semibold", tone)}>
      {centralEntryStatusLabel(entry)}
    </span>
  );
}
export function ManagerSectorHeading({
  area,
  count,
}: {
  area: AttentionArea;
  count: number;
}) {
  const Icon = sectorIcons[area];
  return (
    <h2
      className={cn(
        catalogSectionTitleClassName,
        "flex min-h-11 items-center gap-2",
        sectorStyle[area],
      )}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      <span className="min-w-0 flex-1 break-words">
        {attentionAreaLabels[area]}
      </span>
      <span className="text-sm font-medium tabular-nums">{count}</span>
    </h2>
  );
}
export function ManagerFilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  const portalContainer = useOperationalPortalContainer();
  return (
    <label className="min-w-0 space-y-1 text-sm font-semibold">
      {label}
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="min-h-11 w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent container={portalContainer}>{children}</SelectContent>
      </Select>
    </label>
  );
}
export { SelectItem };
export type AttentionView = "open" | "analysis" | "history";
export function ManagerStatusNavigation({
  value,
  counts,
  onChange,
}: {
  value: AttentionView;
  counts?: Record<AttentionView, number>;
  onChange: (value: AttentionView) => void;
}) {
  return (
    <div
      aria-label="Situação das pendências"
      className="grid grid-cols-3 gap-1 rounded-xl border border-border/60 bg-background p-1"
    >
      {(
        [
          ["open", "Abertas"],
          ["analysis", "Em análise"],
          ["history", "Histórico"],
        ] as const
      ).map(([state, label]) => (
        <Button
          key={state}
          variant={state === value ? "secondary" : "ghost"}
          aria-pressed={state === value}
          className="min-h-11 min-w-0 flex-col gap-0.5 px-1 text-sm"
          onClick={() => onChange(state)}
        >
          <span>{label}</span>
          <span className="text-xs tabular-nums text-muted-foreground">
            {counts?.[state] ?? "—"}
          </span>
        </Button>
      ))}
    </div>
  );
}
