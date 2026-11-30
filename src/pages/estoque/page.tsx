import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { hasOperationalRole, isManagerRole } from "@/convex/auth/rolePermissions";
import { Activity, useContext, useState, type ReactNode } from "react";
import { SachetSettings } from "../operations/DeliverySachets";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { ClipboardList, Package } from "lucide-react";
import { OperationalSectorContext } from "../dashboard/_components/OperationalSectorSwitcher";
import { OperationalHomeRoutineGrid } from "../dashboard/_components/OperationalHome";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { CatalogReadingSurface } from "../catalog/page";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";

export default function EstoquePage({
  onBack,
  onOpenPrices,
  homePrices,
  initialSachets = false,
}: {
  onBack: () => void;
  onOpenPrices: () => void;
  homePrices?: ReactNode;
  initialSachets?: boolean;
}) {
  const access = useOperatorAccess();
  const embedded = Boolean(useContext(OperationalSectorContext)?.embedded && homePrices);
  const [selectedUnit, setSelectedUnit] = useState("");
  const [sachetsOpen, setSachetsOpen] = useState(initialSachets);
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (
    !access.credential ||
    !access.operator ||
    !hasOperationalRole(access.operator, [
      "gerente",
      "atendente",
      "caixa",
      "estoque",
    ], access.operator?.units.find(u => u !== "*") ?? "matriz") ||
    !access.operator.units.length
  )
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;

  const units = [...new Set(access.operator.units.flatMap((unit) => unit === "*" ? ["matriz", "filial-1"] : [unit]))];
  const unit = units.includes(selectedUnit) ? selectedUnit : units[0];
  const manageSachets = isManagerRole(access.operator.role);
  const showSachets = manageSachets && sachetsOpen;
  const sachets = showSachets && (
    <>
      {units.length > 1 && <label className="block">
        Unidade do cadastro
        <select className="ml-2 rounded-md border bg-background p-2" value={unit}
          onChange={(event) => setSelectedUnit(event.target.value)}>
          {units.map((option) => <option key={option} value={option}>{operationalUnitLabel(option)}</option>)}
        </select>
      </label>}
      <SachetSettings scope={{ credential: access.credential, unit }} />
    </>
  );
  if (embedded) {
    return (
      <CatalogReadingSurface>
        <div className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] dark:bg-background`}>
          <OperationalPageHeader home inlineHome title="Estoque" unit={unit} queueControl={
            <OperationalHomeRoutineGrid label="Rotinas do Estoque" options={[
              { label: "Lista de preços", icon: ClipboardList, selected: !showSachets, onClick: () => setSachetsOpen(false) },
              ...(manageSachets ? [{ label: "Cadastro de sachês", icon: Package, selected: showSachets,
                onClick: () => setSachetsOpen(true) }] : []),
            ]} />
          } />
          <Activity mode={showSachets ? "hidden" : "visible"}>
            <div className="min-h-0 flex-1 [container-type:size]">{homePrices}</div>
          </Activity>
          {showSachets && <div className="mx-auto w-full max-w-2xl flex-1 space-y-3 overflow-y-auto p-3">{sachets}</div>}
        </div>
      </CatalogReadingSurface>
    );
  }
  return (
    <CatalogReadingSurface>
      <main className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] dark:bg-background dark:text-foreground`}>
        <OperationalPageHeader home title="Estoque" onBack={onBack} unit={unit} />
        <div className="mx-auto w-full max-w-2xl flex-1 space-y-3 overflow-y-auto overscroll-contain p-3">
          <Button
            type="button"
            variant="outline"
            className={`min-h-14 w-full justify-start gap-3 font-bold ${catalogReadingTextClassName}`}
            onClick={onOpenPrices}
          >
            <ClipboardList aria-hidden="true" className="h-5 w-5 shrink-0" />
            Lista de preços
          </Button>
          {manageSachets && (
            <>
              <Button type="button" variant="outline" aria-expanded={sachetsOpen}
                onClick={() => setSachetsOpen((open) => !open)}>
                Cadastro de sachês
              </Button>
              {sachets}
            </>
          )}
        </div>
      </main>
    </CatalogReadingSurface>
  );
}
