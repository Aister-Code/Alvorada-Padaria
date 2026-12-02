import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { hasOperationalRole, isManagerRole, isOwnerRole } from "@/convex/auth/rolePermissions";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CatalogReadingSurface, ProductVisualImage } from "../catalog/page";
import { withApprovedCatalogImages } from "../catalog/_components/catalogProductImages";
import { operationalProduct } from "../catalog/_components/operationalProducts";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  catalogProductDescriptionToneClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { priceChoices, canSellChoice, type PriceProduct, type PriceSelection } from "./selection";
import { ProductRowEditor } from "./ProductRowEditor";
import { UnitCostSettings } from "./ProductCostOrigin";
import { businessMargins, businessToday } from "../dashboard/_components/businessResultsApi";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import { productCanAppearInSale } from "@/convex/catalog/productClassContracts";
import { compareUnitPrices, CopyUnitPrices, EditUnitPrice, listForUnit, UnitCostComparison, UnitPriceComparison } from "./UnitPrices";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const searchText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
const money = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function PriceListPage({
  onBack,
  onStartSale,
  backLabel = "Voltar ao Centro de Operações",
  inlineHome = false,
}: {
  backLabel?: string;
  inlineHome?: boolean;
  onBack: () => void;
  onStartSale: (selection?: PriceSelection, unit?: string) => void;
}) {
  const access = useOperatorAccess();
  if (!access.ready) return <p role="status">Carregando...</p>;
  const units = [...new Set(access.operator?.units.flatMap(unit => unit === "*" ? ["matriz", "filial-1"] : [unit]))]
    .filter(unit => hasOperationalRole(access.operator, ["gerente", "atendente", "caixa", "estoque"], unit));
  if (!access.credential || !access.operator || !units.length)
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  return (
    <CatalogReadingSurface>
      <Prices
        key={access.credential}
        onBack={onBack}
        backLabel={backLabel}
        inlineHome={inlineHome}
        onStartSale={onStartSale}
        units={units}
      />
    </CatalogReadingSurface>
  );
}

function Prices({
  onBack,
  onStartSale,
  backLabel,
  inlineHome,
  units,
}: {
  onBack: () => void;
  backLabel: string;
  inlineHome: boolean;
  units: string[];
  onStartSale: (selection?: PriceSelection, unit?: string) => void;
}) {
  const access = useOperatorAccess();
  const defaultUnit = units[0];
  const filial = units.find(unit => unit !== "matriz");
  const [selectedUnit, setSelectedUnit] = useState(defaultUnit);
  const consolidated = selectedUnit === "consolidado" && Boolean(filial && units.includes("matriz") && isOwnerRole(access.operator?.role));
  const unit = consolidated ? filial! : units.includes(selectedUnit) ? selectedUnit : defaultUnit;
  const scope = { credential: access.credential!, unit };
  const manager = isManagerRole(access.operator?.role);
  const matrizEditor = !consolidated && manager && unit === "matriz";
  const filialEditor = !consolidated && manager && unit !== "matriz";
  const canSell = !consolidated && hasOperationalRole(access.operator, ["gerente", "atendente", "caixa"], unit);
  const [priceProductId, setPriceProductId] = useState<PriceProduct["_id"]>();
  const [costProduct, setCostProduct] = useState<PriceProduct>();
  const [showMargins, setShowMargins] = useState(false);
  const margins = useQuery(businessMargins, manager && !consolidated && showMargins
    ? { ...scope, month: businessToday().slice(0, 7) } : "skip");
  const costs = new Map(margins?.items.map(row => [row.productId, row.unitCents]));
  const managed = useQuery(
    api.catalog.products.listForManagement,
    matrizEditor ? scope : "skip",
  );
  const local = useQuery(listForUnit, matrizEditor || consolidated ? "skip" : scope);
  const comparison = useQuery(compareUnitPrices, consolidated ? scope : "skip");
  const comparedRows = new Map(comparison?.filial.map(product => [product._id, product]));
  const products = withApprovedCatalogImages(consolidated ? comparison?.matriz : matrizEditor ? managed : local);
  const priceProduct = local?.find(product => product._id === priceProductId);
  const categories = useQuery(api.catalog.list.listCategories);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [situation, setSituation] = useState("all");
  const filtered = products?.filter(
    (product) =>
      productCanAppearInSale(product, true) && (!category || product.categoryId === category) &&
      (situation === "all" ||
        (situation === "active" ? product.active : !product.active)) &&
      searchText(product.name).includes(searchText(search.trim())),
  );
  const Surface = inlineHome ? "div" : "main";
  const startSale = (selection?: PriceSelection) =>
    unit === access.operator?.units.find(value => value !== "*") || unit === "matriz" && !access.operator?.units.some(value => value !== "*")
      ? selection ? onStartSale(selection) : onStartSale()
      : onStartSale(selection, unit);
  return (
    <Surface
      className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] dark:bg-background dark:text-foreground`}
    >
      <OperationalPageHeader
        home
        inlineHome={inlineHome}
        title="Lista de preços"
        onBack={onBack}
        backLabel={backLabel}
        unit={consolidated ? undefined : unit}
        actions={canSell &&
          <Button
            type="button"
            size="lg"
            className={`min-h-11 font-bold ${catalogReadingTextClassName}`}
            onClick={() => startSale()}
          >
            PDV
          </Button>
        }
      />
      <div className="mx-auto w-full max-w-2xl shrink-0 space-y-3 p-3">
        {units.length > 1 && <label className="grid gap-1 text-sm font-semibold">
          Unidade
          <select className="min-h-11 w-full rounded-md border border-[#a6a997] bg-background px-2 dark:border-[#79836d]"
            value={consolidated ? "consolidado" : unit} onChange={event => {
              setCostProduct(undefined); setPriceProductId(undefined); setSelectedUnit(event.target.value);
            }}>
            {units.map(item => <option key={item} value={item}>{operationalUnitLabel(item)}</option>)}
            {filial && units.includes("matriz") && isOwnerRole(access.operator?.role) && <option value="consolidado">Consolidado</option>}
          </select>
        </label>}
        {filialEditor && units.includes("matriz") && <CopyUnitPrices key={unit} scope={scope} />}
        {manager && !consolidated && <Button type="button" variant="outline" aria-pressed={showMargins}
          onClick={() => setShowMargins(value => !value)}>Margens deste mês</Button>}
        <Input
          type="search"
          aria-label="Buscar produto"
          placeholder="Buscar produto..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={`min-h-11 ${catalogReadingTextClassName}`}
        />
        {manager && (
          <label className="flex items-center gap-3 text-sm font-semibold">
            Situação
            <Select value={situation} onValueChange={setSituation}>
              <SelectTrigger
                aria-label="Situação dos produtos"
                className="min-h-11 min-w-36"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="inactive">Inativos</SelectItem>
              </SelectContent>
            </Select>
          </label>
        )}
        <nav
          aria-label="Categorias"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          <Button
            type="button"
            variant={category === null ? "default" : "outline"}
            aria-pressed={category === null}
            className={`min-h-11 shrink-0 ${catalogReadingTextClassName}`}
            onClick={() => setCategory(null)}
          >
            Todos
          </Button>
          {categories?.map((item) => (
            <Button
              key={item._id}
              type="button"
              variant={category === item._id ? "default" : "outline"}
              aria-pressed={category === item._id}
              className={`min-h-11 shrink-0 ${catalogReadingTextClassName}`}
              onClick={() => setCategory(item._id)}
            >
              {item.name}
            </Button>
          ))}
        </nav>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6">
        <div className="mx-auto w-full max-w-2xl space-y-3">
          {!products || !categories ? (
            <p role="status">Carregando...</p>
          ) : filtered?.length === 0 ? (
            <p className={catalogReadingTextClassName}>
              Nenhum produto encontrado
            </p>
          ) : (
            filtered?.map((product) => {
              const choices = priceChoices(product);
              const compared = comparedRows.get(product._id);
              const localVersion = local?.find(row => row._id === product._id)?.localPriceVersion;
              return (
                <section
                  key={product._id}
                  aria-label={product.name}
                  className="rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card"
                >
                  <div className="flex items-start gap-3">
                    <ProductVisualImage product={operationalProduct(product)} />
                    <div className="min-w-0 flex-1 space-y-2">
                      <h2 className={catalogSectionTitleClassName}>
                        {product.name}
                      </h2>
                      <p
                        className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
                      >
                        {
                          categories.find(
                            (item) => item._id === product.categoryId,
                          )?.name
                        }
                      </p>
                      {consolidated && compared ? <UnitPriceComparison first={product} second={compared} unit={unit} /> : choices.length === 0 ? (
                        <p
                          className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
                        >
                          Preço indisponível
                        </p>
                      ) : (
                        choices.map((choice) => (
                          <div
                            key={choice.optionId ?? choice.legacySizeIndex ?? "base"}
                            className="flex min-w-0 items-center gap-3 border-t border-[#e6dfd5] pt-3 dark:border-border/50"
                          >
                            <div
                              className={`min-w-0 flex-1 ${catalogReadingTextClassName}`}
                            >
                              {choice.label && (
                                <p
                                  className={`break-words ${catalogProductDescriptionToneClassName}`}
                                >
                                  {choice.label}
                                </p>
                              )}
                              <p className="font-extrabold">
                                {money(choice.price)}
                                {product.saleUnit === "kg" ? "/kg" : ""}
                              </p>
                              {manager && !consolidated && showMargins && <PriceMargin price={choice.price}
                                cents={costs.get(product._id)} loading={!margins} minimum={margins?.minimumBps ?? null} />}
                            </div>
                            {canSell && <Button
                              type="button"
                              size="lg"
                              disabled={!canSellChoice(product, choice)}
                              aria-label={`PDV · ${product.name}${choice.label ? ` · ${choice.label}` : ""}`}
                              className={`min-h-11 shrink-0 font-bold ${catalogReadingTextClassName}`}
                              onClick={() =>
                                startSale({
                                  productId: product._id,
                                  name: product.name,
                                  ...(choice.optionId
                                    ? { selectedOptionId: choice.optionId }
                                    : {}),
                                  ...(choice.legacySizeIndex !== undefined && { legacySizeIndex: choice.legacySizeIndex }),
                                })
                              }
                            >
                              PDV
                            </Button>}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  {matrizEditor && categories && (
                    <div className="mt-3">
                      <ProductRowEditor
                        product={product}
                        categories={categories}
                        credential={access.credential!}
                      />
                    </div>
                  )}
                  {filialEditor && <div className="mt-3 space-y-2">
                    {localVersion === 0 && choices.length > 0 && <p className="text-sm text-muted-foreground">Preço da Matriz até cadastrar ou copiar.</p>}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" onClick={() => setPriceProductId(product._id)}>Editar preços</Button>
                      <Button type="button" variant="outline" onClick={() => setCostProduct(product)}>Editar custo</Button>
                    </div>
                  </div>}
                  {consolidated && <Button type="button" variant="outline" className="mt-3" onClick={() => setCostProduct(product)}>Ver custos por unidade</Button>}
                </section>
              );
            })
          )}
        </div>
      </div>
      {filialEditor && priceProduct && <EditUnitPrice scope={scope} product={priceProduct} onClose={() => setPriceProductId(undefined)} />}
      {consolidated && costProduct && <UnitCostComparison scope={scope} product={costProduct} onClose={() => setCostProduct(undefined)} />}
      {filialEditor && costProduct && <UnitCostSettings
        scope={{ ...scope, productId: costProduct._id, measure: costProduct.saleUnit ?? "unidade" }}
        title={costProduct.name} onClose={() => setCostProduct(undefined)} />}
    </Surface>
  );
}

function PriceMargin({ price, cents, minimum, loading }: {
  price: number; cents: number | null | undefined; minimum: number | null; loading: boolean;
}) {
  if (loading) return <p className="text-sm text-muted-foreground">Consultando custo…</p>;
  if (cents == null || price <= 0) return <p className="text-sm text-muted-foreground">Margem pendente de apuração</p>;
  const margin = 1 - cents / (price * 100);
  const below = minimum !== null && margin * 10000 < minimum;
  return <div className="text-sm">
    <p>Custo médio real {money(cents / 100)}</p>
    <p className={below ? "font-bold text-amber-800 dark:text-amber-200" : "text-muted-foreground"}>
      Margem {new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 }).format(margin)}
      {below && " · Abaixo da mínima"}
    </p>
  </div>;
}
