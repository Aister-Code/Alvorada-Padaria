import type { ReactNode } from "react";
import { ClipboardList, ChevronRight } from "lucide-react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { AdministrativeArrivalSlot } from "./AdministrativeArrivalPlacement";
import { CancellationAccessCard } from "./CancellationAccessCard";
import { ManagerSectorCard } from "./ManagerSectorCard";
type Summary = FunctionReturnType<typeof api.administration.central.summary>;
type Props = {
  unit: string;
  expanded: boolean;
  onToggle: () => void;
  view: "grid" | "list";
  onOpenCancellations: () => void;
  onOpenRefunds: () => void;
  onOpenOther: () => void;
  ownRequests?: ReactNode;
};
export function ManagerPendingPanel({
  credential,
  ...props
}: Props & { credential: string }) {
  const data = useQuery(api.administration.central.summary, {
    credential,
    unit: props.unit,
    includePresentationCounts: true,
  });
  return <ManagerPendingCard {...props} data={data} />;
}
export function ManagerPendingCard({
  data,
  unit,
  expanded,
  onToggle,
  view,
  onOpenCancellations,
  onOpenRefunds,
  onOpenOther,
  ownRequests,
}: Props & { data?: Summary }) {
  const groups = data?.groups;
  return (
    <ManagerSectorCard
      title="Pendências"
      icon={ClipboardList}
      tone="attention"
      count={null}
      expanded={expanded}
      onToggle={onToggle}
      view={view}
    >
      <AdministrativeArrivalSlot label="Pedidos" />
      {unit === "matriz" && (
        <>
          <CancellationAccessCard
            pendingCount={groups?.cancellations}
            onOpen={onOpenCancellations}
          />
          <CancellationAccessCard
            label="Devoluções"
            ariaLabel="Abrir devoluções"
            pendingCount={groups?.refunds}
            onOpen={onOpenRefunds}
          />
        </>
      )}
      <Button
        type="button"
        variant="ghost"
        aria-label="Abrir pendências administrativas"
        onClick={onOpenOther}
        className={`flex h-auto min-h-[62px] w-full min-w-0 justify-between gap-2 whitespace-normal px-3 text-left font-semibold ${catalogReadingTextClassName}`}
      >
        <span>Administrativo</span>
        <span className="ml-auto px-2 font-bold tabular-nums">
          {data?.administrativeCount ?? "—"}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-5 shrink-0 text-[#596442] dark:text-[#c5cbc9]"
        />
      </Button>
      {ownRequests && <div className="pt-2">{ownRequests}</div>}
    </ManagerSectorCard>
  );
}
