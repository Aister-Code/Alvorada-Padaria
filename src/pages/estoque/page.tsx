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
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Input } from "@/components/ui/input";
import { normalizeSearchText } from "@/convex/textSearch";
import { productClassLabels, resolveProductClass } from "@/convex/catalog/productClassContracts";
import { EditUnitPrice, listForUnit, ProductClassEditor } from "../price-list/UnitPrices";
import { ProductRowEditor } from "../price-list/ProductRowEditor";
import { UnitCostSettings } from "../price-list/ProductCostOrigin";
import type { PriceProduct } from "../price-list/selection";
import { StockWorkspace } from "./StockWorkspace";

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
  const [itemsOpen, setItemsOpen] = useState(false);
  const [physicalOpen, setPhysicalOpen] = useState(false);
  if (!access.ready) return <p role="status">Carregando...</p>;

  const units = [...new Set(access.operator?.units.flatMap(unit => unit === "*" ? ["matriz", "filial-1"] : [unit]))]
    .filter(unit => hasOperationalRole(access.operator, ["gerente", "atendente", "caixa", "estoque"], unit));
  if (!access.credential || !access.operator || !units.length)
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;

  const unit = units.includes(selectedUnit) ? selectedUnit : units[0];
  const manageSachets = isManagerRole(access.operator.role);
  const itemUnits = units.filter(option => hasOperationalRole(access.operator, ["gerente", "estoque"], option));
  const showItems = itemsOpen && itemUnits.length > 0;
  const showPhysical = physicalOpen && itemUnits.length > 0;
  const showSachets = manageSachets && sachetsOpen;
  const items = showItems && <StockItems credential={access.credential} units={itemUnits} selected={selectedUnit}
    onSelect={setSelectedUnit} manager={manageSachets} />;
  const physical = showPhysical && <StockWorkspace credential={access.credential}
    unit={itemUnits.includes(unit) ? unit : itemUnits[0]} units={itemUnits} onSelectUnit={setSelectedUnit} manager={manageSachets} />;
  const show = (view?: "items" | "physical" | "sachets") => {
    setItemsOpen(view === "items");
    setPhysicalOpen(view === "physical");
    setSachetsOpen(view === "sachets");
  };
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
              { label: "Lista de preços", icon: ClipboardList, selected: !showSachets && !showItems && !showPhysical, onClick: () => show() },
              ...(itemUnits.length ? [
                { label: "Estoque físico", icon: Package, selected: showPhysical, onClick: () => show("physical") },
                { label: "Cadastro de itens", icon: Package, selected: showItems, onClick: () => show("items") },
              ] : []),
              ...(manageSachets ? [{ label: "Conferência de sachês", icon: Package, selected: showSachets,
                onClick: () => show("sachets") }] : []),
            ]} />
          } />
          <Activity mode={showSachets || showItems || showPhysical ? "hidden" : "visible"}>
            <div className="min-h-0 flex-1 [container-type:size]">{homePrices}</div>
          </Activity>
          {showSachets && <div className="mx-auto w-full max-w-2xl flex-1 space-y-3 overflow-y-auto p-3">{sachets}</div>}
          {showItems && <div className="mx-auto w-full max-w-2xl flex-1 space-y-3 overflow-y-auto p-3">{items}</div>}
          {showPhysical && <div className="mx-auto w-full max-w-2xl flex-1 space-y-3 overflow-y-auto p-3">{physical}</div>}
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
          {itemUnits.length > 0 && <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" aria-expanded={showPhysical}
              onClick={() => show(showPhysical ? undefined : "physical")}>Estoque físico</Button>
            <Button type="button" variant="outline" aria-expanded={showItems}
              onClick={() => show(showItems ? undefined : "items")}>Cadastro de itens</Button>
          </div>}
          {physical}
          {items}
          {manageSachets && (
            <>
              <Button type="button" variant="outline" aria-expanded={sachetsOpen}
                onClick={() => show(showSachets ? undefined : "sachets")}>
                Conferência de sachês
              </Button>
              {sachets}
            </>
          )}
        </div>
      </main>
    </CatalogReadingSurface>
  );
}

function StockItems({ credential, units, selected, onSelect, manager }: {
  credential: string;
  units: string[];
  selected: string;
  onSelect: (unit: string) => void;
  manager: boolean;
}) {
  const unit = units.includes(selected) ? selected : units[0];
  const scope = { credential, unit };
  const rows = useQuery(listForUnit, { ...scope, stock: true });
  const categories = useQuery(api.catalog.list.listCategories, {});
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [editing, setEditing] = useState<PriceProduct | "new">();
  const [costProduct, setCostProduct] = useState<PriceProduct>();
  const [priceId, setPriceId] = useState<PriceProduct["_id"]>();
  const priceProduct = rows?.find(row => row._id === priceId);
  const products = rows?.filter(row => (!kind || resolveProductClass(row) === kind) &&
    normalizeSearchText(row.name).includes(normalizeSearchText(search.trim())));
  const manageMaster = manager && unit === "matriz";
  const selectStyle = "min-h-11 w-full rounded-md border border-input bg-background px-2";
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-bold">Cadastro de itens</h2>
      {manageMaster && categories && <Button onClick={() => setEditing("new")}>Novo item</Button>}
    </div>
    {units.length > 1 && <label className="grid gap-1">Unidade
      <select className={selectStyle} value={unit} onChange={event => {
        setEditing(undefined); setPriceId(undefined); setCostProduct(undefined); onSelect(event.target.value);
      }}>
        {units.map(option => <option key={option} value={option}>{operationalUnitLabel(option)}</option>)}
      </select>
    </label>}
    <Input type="search" aria-label="Buscar item" placeholder="Buscar item" value={search} onChange={event => setSearch(event.target.value)} />
    <label className="grid gap-1">Classe
      <select value={kind} onChange={event => setKind(event.target.value)} className={selectStyle}>
        <option value="">Todas</option>
        {Object.entries(productClassLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    {!products ? <p role="status">Carregando itens…</p> : !products.length && <p>Nenhum item encontrado.</p>}
    {products?.map(product => {
      const classification = resolveProductClass(product);
      return <article key={`${unit}:${product._id}`} className="space-y-2 rounded-xl border bg-card p-3">
        <h3 className="font-semibold">{product.name}</h3>
        <p className="text-sm text-muted-foreground">
          {classification ? productClassLabels[classification] : "Classe a revisar"}
          {classification === "supply" && product.internalSale && " · Venda interna"}
        </p>
        {manager && <div className="flex flex-wrap gap-2">
          {manageMaster && <Button variant="outline" onClick={() => setEditing(product)}>Editar cadastro</Button>}
          {(!manageMaster || classification === "supply") && <Button variant="outline" onClick={() => setCostProduct(product)}>Editar custo</Button>}
          {!manageMaster && (classification !== "supply" || product.internalSale) &&
            <Button variant="outline" onClick={() => setPriceId(product._id)}>Editar preços</Button>}
        </div>}
        {manageMaster && categories && (classification !== "supply" || product.internalSale) &&
          <ProductRowEditor product={product} categories={categories} credential={credential} />}
      </article>;
    })}
    {editing && manageMaster && categories && <ProductClassEditor categories={categories} credential={credential}
      product={editing === "new" ? undefined : editing} onClose={() => setEditing(undefined)} />}
    {manager && priceProduct && <EditUnitPrice scope={scope} product={priceProduct} onClose={() => setPriceId(undefined)} />}
    {manager && costProduct && <UnitCostSettings scope={{ ...scope, productId: costProduct._id, measure: costProduct.saleUnit ?? "unidade" }}
      title={costProduct.name} onClose={() => setCostProduct(undefined)} />}
  </section>;
}
