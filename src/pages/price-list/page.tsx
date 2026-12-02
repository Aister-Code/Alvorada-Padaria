import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { hasOperationalRole, isManagerRole } from "@/convex/auth/rolePermissions";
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
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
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
  onStartSale: (selection?: PriceSelection) => void;
}) {
  const access = useOperatorAccess();
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (
    !access.credential ||
    !access.operator ||
    !hasOperationalRole(
      access.operator,
      ["gerente", "atendente", "caixa", "estoque"],
      access.operator?.units.find((u) => u !== "*") ?? "matriz",
    ) ||
    !access.operator.units.length
  )
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  return (
    <CatalogReadingSurface>
      <Prices
        key={access.credential}
        onBack={onBack}
        backLabel={backLabel}
        inlineHome={inlineHome}
        onStartSale={onStartSale}
      />
    </CatalogReadingSurface>
  );
}

function Prices({
  onBack,
  onStartSale,
  backLabel,
  inlineHome,
}: {
  onBack: () => void;
  backLabel: string;
  inlineHome: boolean;
  onStartSale: (selection?: PriceSelection) => void;
}) {
  const access = useOperatorAccess();
  const costUnits = access.credential && isManagerRole(access.operator?.role)
    ? [...new Set(access.operator!.units.flatMap(unit => unit === "*" ? ["matriz", "filial-1"] : [unit]))] : [];
  const [costUnit, setCostUnit] = useState("");
  const unit = costUnits.includes(costUnit) ? costUnit : costUnits.includes("matriz") ? "matriz" : costUnits[0];
  const manager = unit === "matriz";
  const [costProduct, setCostProduct] = useState<PriceProduct>();
  const managed = useQuery(
    api.catalog.products.listForManagement,
    manager ? { credential: access.credential!, unit: "matriz" } : "skip",
  );
  const publicProducts = useQuery(
    api.catalog.list.listProducts,
    manager ? "skip" : {},
  );
  const products = withApprovedCatalogImages(
    manager ? managed : publicProducts,
  );
  const categories = useQuery(api.catalog.list.listCategories);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [situation, setSituation] = useState("all");
  const filtered = products?.filter(
    (product) =>
      (!category || product.categoryId === category) &&
      (situation === "all" ||
        (situation === "active" ? product.active : !product.active)) &&
      searchText(product.name).includes(searchText(search.trim())),
  );
  const Surface = inlineHome ? "div" : "main";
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
        actions={
          <Button
            type="button"
            size="lg"
            className={`min-h-11 font-bold ${catalogReadingTextClassName}`}
            onClick={() => onStartSale()}
          >
            PDV
          </Button>
        }
      />
      <div className="mx-auto w-full max-w-2xl shrink-0 space-y-3 p-3">
        {costUnits.length > 1 && <label className="grid gap-1 text-sm font-semibold">
          Unidade do custo
          <select className="min-h-11 w-full rounded-md border border-[#a6a997] bg-background px-2 dark:border-[#79836d]"
            value={unit} onChange={event => { setCostProduct(undefined); setCostUnit(event.target.value); }}>
            {costUnits.map(item => <option key={item} value={item}>{operationalUnitLabel(item)}</option>)}
          </select>
        </label>}
        {unit && !manager && <p className="text-sm text-muted-foreground">Preços do catálogo mestre · custos de {operationalUnitLabel(unit)}</p>}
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
                      {choices.length === 0 ? (
                        <p
                          className={`${catalogReadingTextClassName} ${catalogProductDescriptionToneClassName}`}
                        >
                          Preço indisponível
                        </p>
                      ) : (
                        choices.map((choice) => (
                          <div
                            key={choice.optionId ?? "base"}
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
                            </div>
                            <Button
                              type="button"
                              size="lg"
                              disabled={!canSellChoice(product, choice)}
                              aria-label={`PDV · ${product.name}${choice.label ? ` · ${choice.label}` : ""}`}
                              className={`min-h-11 shrink-0 font-bold ${catalogReadingTextClassName}`}
                              onClick={() =>
                                onStartSale({
                                  productId: product._id,
                                  name: product.name,
                                  ...(choice.optionId
                                    ? { selectedOptionId: choice.optionId }
                                    : {}),
                                })
                              }
                            >
                              PDV
                            </Button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  {manager && categories && (
                    <div className="mt-3">
                      <ProductRowEditor
                        product={product}
                        categories={categories}
                        credential={access.credential!}
                      />
                    </div>
                  )}
                  {unit && !manager && <Button type="button" variant="outline" className="mt-3 min-h-11"
                    onClick={() => setCostProduct(product)}>Editar custo de {product.name}</Button>}
                </section>
              );
            })
          )}
        </div>
      </div>
      {unit && !manager && costProduct && <UnitCostSettings
        scope={{ credential: access.credential!, unit, productId: costProduct._id, measure: costProduct.saleUnit ?? "unidade" }}
        title={costProduct.name} onClose={() => setCostProduct(undefined)} />}
    </Surface>
  );
}
