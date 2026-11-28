import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { hasOperationalRole, isManagerRole } from "@/convex/auth/rolePermissions";
import { useState } from "react";
import { SachetSettings } from "../operations/DeliverySachets";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { ClipboardList } from "lucide-react";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { CatalogReadingSurface } from "../catalog/page";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";

export default function EstoquePage({
  onBack,
  onOpenPrices,
}: {
  onBack: () => void;
  onOpenPrices: () => void;
}) {
  const access = useOperatorAccess();
  const [selectedUnit, setSelectedUnit] = useState("");
  const [sachetsOpen, setSachetsOpen] = useState(false);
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
          {isManagerRole(access.operator.role) && (
            <>
              <Button type="button" variant="outline" aria-expanded={sachetsOpen}
                onClick={() => setSachetsOpen((open) => !open)}>
                Cadastro de sachês
              </Button>
              {sachetsOpen && units.length > 1 && <label className="block">
                Unidade do cadastro
                <select className="ml-2 rounded-md border bg-background p-2" value={unit}
                  onChange={(event) => setSelectedUnit(event.target.value)}>
                  {units.map((option) => <option key={option} value={option}>{operationalUnitLabel(option)}</option>)}
                </select>
              </label>}
              {sachetsOpen && <SachetSettings scope={{ credential: access.credential, unit }} />}
            </>
          )}
        </div>
      </main>
    </CatalogReadingSurface>
  );
}
