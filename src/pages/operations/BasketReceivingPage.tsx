import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { OrderConferenceBoard } from "./OrderConferenceBoard";
import { ProductionBoard } from "../production/ProductionBoard";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { CatalogReadingSurface } from "../catalog/page";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";

export default function BasketReceivingPage({
  onBack,
}: {
  onBack: () => void;
}) {
  const access = useOperatorAccess();
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (
    !access.credential ||
    !access.operator ||
    !hasOperationalRole(
      access.operator,
      ["gerente", "atendente", "caixa", "separacao", "producao"],
      access.operator?.units.find((u) => u !== "*") ?? "matriz",
    )
  )
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  const unit = access.operator.units.find((value) => value !== "*") ?? "matriz";
  if (unit === "matriz") return <ProductionBoard separation onBack={onBack} />;
  return (
    <CatalogReadingSurface>
      <main
        className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] dark:bg-background dark:text-foreground`}
      >
        <OperationalPageHeader
          requestTabs
          home
          title="Separação e conferência"
          stageLabel="Pedidos"
          unit={unit}
          onBack={onBack}
        />
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          <TrackingBoundary
            key={`${access.credential}:${unit}`}
            audience="operator"
          >
            <div className="mx-auto w-full max-w-2xl">
              <OrderConferenceBoard
                credential={access.credential}
                unit={unit}
              />
            </div>
          </TrackingBoundary>
        </div>
      </main>
    </CatalogReadingSurface>
  );
}
