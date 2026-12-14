import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { SearchIcon, UtensilsCrossed } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { BagInput } from "@/convex/catalog/bagContracts";
import type { PriceSelection } from "@/pages/price-list/selection";
import {
  CategoryExpander,
  CategoryTab,
  PizzaTwoFlavorsEntryCard,
  ProductCard,
} from "../page";
import { CatalogSearchField } from "./CatalogSearchField";
import {
  useCatalogCategoryRail,
  catalogCategoryPrimaryRailClassName,
  catalogCategorySecondaryRailClassName,
} from "./useCatalogCategoryRail";
import {
  buildPizzaFlavorChoices,
  isPizzaProduct,
  operationalProductDisplayName,
  withPizzaKind,
} from "./catalogPizzaProducts";
import ProductSheet, { type Product } from "./ProductSheet";
import PizzaBuilder from "./PizzaBuilder";
import { withApprovedCatalogImages } from "./catalogProductImages";
import {
  operationalInitialSelection,
  operationalInputs,
  operationalProduct,
} from "./operationalProducts";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";
import { OperationalCatalogLayer } from "./OperationalCatalogLayer";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { operationalSaveErrorMessage } from "./operationalFeedback";

export function OperationalProductPicker({
  initialSelection,
  disabled = false,
  onInclude,
  onNeedsOrder,
  successKind = "success",
  successMessage = "Item adicionado.",
  isActive,
  allowedProductIds,
}: {
  initialSelection?: PriceSelection;
  disabled?: boolean;
  onInclude: (items: BagInput[]) => Promise<void>;
  onNeedsOrder?: () => boolean;
  successKind?: "success" | "info";
  successMessage?: string | null;
  isActive?: () => boolean;
  allowedProductIds?: readonly string[];
}) {
  const feedback = useCatalogOperationFeedback();
  const products = useQuery(api.catalog.list.listProducts, {}),
    categories = useQuery(api.catalog.list.listCategories);
  const [search, setSearch] = useState(initialSelection?.name ?? ""),
    [category, setCategory] = useState<string | null>(null);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(
    Boolean(initialSelection?.name),
  );
  const searchInput = useRef<HTMLInputElement | null>(null);
  const searchTrigger = useRef<HTMLButtonElement | null>(null);
  const categoryNav = useRef<HTMLElement | null>(null);
  const primaryRail = useRef<HTMLDivElement | null>(null);
  const secondaryRail = useRef<HTMLDivElement | null>(null);
  const restoreSearchFocus = useRef(false);
  const categoryControls = useId();
  const categoryRows = useMemo(
    () => [{ _id: null, name: "Todos" }, ...(categories ?? [])],
    [categories],
  );
  const primaryCategories = categoryRows.slice(0, 4);
  const secondaryCategories = categoryRows.slice(4);
  const [selected, setSelected] = useState<ReturnType<
      typeof operationalProduct
    > | null>(null),
    [double, setDouble] = useState(false);
  const [busy, setBusy] = useState(false);
  const flight = useRef(false),
    errorToken = useRef<number | undefined>(undefined),
    returnFocus = useRef<HTMLElement | null>(null),
    queued = useRef<{ product: Product; quantity: number }[]>([]);
  const initialConfiguration = useMemo(
    () =>
      selected
        ? operationalInitialSelection(selected, initialSelection)
        : undefined,
    [selected, initialSelection],
  );
  const catalog = useMemo(
    () =>
      withApprovedCatalogImages(
        products
          ?.filter(
            (product) =>
              !allowedProductIds ||
              allowedProductIds.includes(String(product._id)),
          )
          .map(operationalProduct),
      ),
    [products, allowedProductIds],
  );
  const flavors = useMemo(
    () => withPizzaKind(buildPizzaFlavorChoices(catalog ?? [])),
    [catalog],
  );
  const entryFlavors = useMemo(
    () =>
      withPizzaKind(
        buildPizzaFlavorChoices(
          catalog?.filter((product) => product.sellable) ?? [],
        ),
      ),
    [catalog],
  );
  function open(
    product: ReturnType<typeof operationalProduct> | null,
    two = false,
  ) {
    if (disabled || flight.current || onNeedsOrder?.()) return;
    returnFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    queued.current = [];
    setSelected(product);
    setDouble(two);
  }
  function collect(product: Product, quantity = 1) {
    if (!flight.current) queued.current.push({ product, quantity });
  }
  async function close() {
    if (flight.current) return;
    if (!queued.current.length) {
      if (errorToken.current !== undefined) feedback.clear(errorToken.current);
      errorToken.current = undefined;
      setSelected(null);
      setDouble(false);
      return;
    }
    flight.current = true;
    setBusy(true);
    const loadingToken =
      isActive?.() !== false
        ? feedback.show({
            kind: "loading",
            message: "Salvando...",
            source: returnFocus.current,
          })
        : undefined;
    const items = queued.current;
    queued.current = [];
    try {
      await onInclude(operationalInputs(items));
      errorToken.current = undefined;
      if (isActive?.() !== false && successMessage !== null)
        feedback.show({ kind: successKind, message: successMessage });
      setSelected(null);
      setDouble(false);
    } catch (reason) {
      if (isActive?.() !== false)
        errorToken.current = feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(reason),
        });
    } finally {
      if (loadingToken !== undefined) feedback.clear(loadingToken);
      flight.current = false;
      setBusy(false);
    }
  }
  const visible = catalog?.filter(
    (product) =>
      (!category || product.categoryId === category) &&
      operationalProductDisplayName(product)
        .toLocaleLowerCase("pt-BR")
        .includes(search.trim().toLocaleLowerCase("pt-BR")),
  );
  const isSearching = search.trim().length > 0;
  const showFullSearch = searchExpanded || isSearching;
  const primaryCategoryRail = useCatalogCategoryRail({
    railRef: primaryRail,
    activeKey: category ?? "all",
    expanded: categoriesExpanded,
    visible: !showFullSearch,
    items: categoryRows,
  });
  const secondaryCategoryRail = useCatalogCategoryRail({
    railRef: secondaryRail,
    activeKey: category ?? "all",
    expanded: categoriesExpanded,
    visible: !showFullSearch && categoriesExpanded,
    items: categoryRows,
  });
  useEffect(() => {
    if (showFullSearch) searchInput.current?.focus({ preventScroll: true });
    else if (restoreSearchFocus.current) {
      const trigger = searchTrigger.current;
      const target =
        trigger && !trigger.closest("[hidden]")
          ? trigger
          : categoryNav.current?.querySelector<HTMLButtonElement>(
              '[aria-pressed="true"]',
            );
      target?.focus({ preventScroll: true });
      restoreSearchFocus.current = false;
    }
  }, [showFullSearch]);
  const groupedResults = new Map<string, NonNullable<typeof catalog>>();
  for (const product of visible ?? []) {
    const label =
      categories?.find((row) => row._id === product.categoryId)?.name ??
      (product.featured ? "Destaques" : "Itens");
    const group = groupedResults.get(label) ?? [];
    group.push(product);
    groupedResults.set(label, group);
  }
  function renderProduct(product: NonNullable<typeof catalog>[number]) {
    const lostChoice =
      initialSelection?.productId === product._id &&
      Boolean(initialSelection.selectedOptionId) &&
      !product.options.some(
        (option) => option._id === initialSelection.selectedOptionId,
      );
    return (
      <fieldset
        key={product._id}
        disabled={disabled || busy || !product.sellable || lostChoice}
        className="min-w-0"
      >
        <ProductCard
          product={product}
          context={
            category || !isPizzaProduct(product) ? "category" : "highlights"
          }
          onSelect={() => open(product)}
          onAdd={() => open(product)}
        />
        {initialSelection?.productId === product._id && (
          <p className={catalogReadingTextClassName}>
            {lostChoice
              ? "Preço indisponível"
              : product.options.find(
                  (option) => option._id === initialSelection.selectedOptionId,
                )?.label}
          </p>
        )}
      </fieldset>
    );
  }
  const compactSearch = (
    <button
      ref={searchTrigger}
      type="button"
      disabled={disabled || busy}
      onClick={() => setSearchExpanded(true)}
      className="flex h-10 w-10 items-center justify-center justify-self-end rounded-[10px] border-l border-[#deded9] bg-transparent text-[#515735] transition-colors hover:bg-[#515735]/6 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-border/35 dark:text-[#f0d0ba] dark:hover:bg-white/8"
      aria-label="Abrir busca"
    >
      <SearchIcon className="h-[18px] w-[18px] stroke-[2.2]" />
    </button>
  );
  const activePizza = double || (selected && isPizzaProduct(selected));
  return (
    <>
      <div className="space-y-3">
        {showFullSearch ? (
          <CatalogSearchField
            inputRef={searchInput}
            ariaLabel="Buscar produto"
            value={search}
            onValueChange={setSearch}
            onClear={() => {
              setSearchExpanded(true);
              setSearch("");
            }}
            onClose={() => {
              restoreSearchFocus.current = true;
              setSearch("");
              setSearchExpanded(false);
            }}
            disabled={disabled || busy}
          />
        ) : (
          <nav
            ref={categoryNav}
            aria-label="Categorias de produtos"
            className="space-y-1 border-y border-[#deded9] py-1 dark:border-border/35"
          >
            <div className="grid h-11 min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-x-0.5">
              <div
                ref={primaryRail}
                data-operational-category-rail="primary"
                className={catalogCategoryPrimaryRailClassName}
                {...primaryCategoryRail}
              >
                {(categoriesExpanded ? primaryCategories : categoryRows).map(
                  (row) => (
                    <span key={row._id ?? "all"} className="shrink-0">
                      <CategoryTab
                        slot={{
                          key: row._id ?? "all",
                          label: row.name,
                          aliases: [],
                          icon: UtensilsCrossed,
                        }}
                        primary
                        active={category === row._id}
                        onClick={() => setCategory(row._id)}
                      />
                    </span>
                  ),
                )}
              </div>
              {secondaryCategories.length > 0 ? (
                <CategoryExpander
                  expanded={categoriesExpanded}
                  onClick={() => setCategoriesExpanded((value) => !value)}
                  controls={categoryControls}
                />
              ) : (
                compactSearch
              )}
            </div>
            <div
              id={categoryControls}
              hidden={!categoriesExpanded}
              className={
                categoriesExpanded
                  ? "grid h-11 min-w-0 grid-cols-[minmax(0,1fr)_40px] items-center gap-x-0.5"
                  : undefined
              }
            >
              {categoriesExpanded && (
                <div
                  ref={secondaryRail}
                  data-operational-category-rail="secondary"
                  className={catalogCategorySecondaryRailClassName}
                  {...secondaryCategoryRail}
                >
                  {secondaryCategories.map((row) => (
                    <span key={row._id} className="shrink-0">
                      <CategoryTab
                        slot={{
                          key: row._id!,
                          label: row.name,
                          aliases: [],
                          icon: UtensilsCrossed,
                        }}
                        secondary
                        active={category === row._id}
                        onClick={() => setCategory(row._id)}
                      />
                    </span>
                  ))}
                </div>
              )}
              {categoriesExpanded &&
                secondaryCategories.length > 0 &&
                compactSearch}
            </div>
          </nav>
        )}
        {!products && (
          <p role="status" className={catalogReadingTextClassName}>
            Carregando...
          </p>
        )}
        {isSearching && Boolean(visible?.length) && (
          <div className="rounded-[13px] border border-[#e2e2de] bg-white px-3 py-2 dark:border-[var(--catalog-control-border)] dark:bg-[var(--catalog-control-surface)]">
            <p className="text-[length:var(--catalog-text-xs)] font-semibold text-[#667078] dark:text-muted-foreground">
              {visible?.length} resultado{visible?.length !== 1 ? "s" : ""} para
              &quot;{search}&quot;
            </p>
            {category && (
              <span className="mt-2 inline-block rounded-full bg-[#f3f1eb] px-2.5 py-1 text-[length:var(--catalog-text-xs)] font-bold text-[#667078] dark:bg-muted/30 dark:text-muted-foreground">
                Filtrando:{" "}
                {categories?.find((row) => row._id === category)?.name}
              </span>
            )}
          </div>
        )}
        <div className="space-y-2">
          {visible?.some(isPizzaProduct) && (
            <PizzaTwoFlavorsEntryCard
              flavors={entryFlavors}
              strictSizePrices
              disabled={disabled || busy}
              onStart={() => open(null, true)}
            />
          )}
          {isSearching
            ? [...groupedResults].map(([label, rows]) => (
                <section key={label} aria-label={label} className="space-y-2">
                  <p className="px-1 text-[length:var(--catalog-text-xs)] font-extrabold uppercase tracking-wide text-[#716c60] dark:text-muted-foreground">
                    {label}
                  </p>
                  {rows.map(renderProduct)}
                </section>
              ))
            : visible?.map(renderProduct)}
        </div>
        {products && !visible?.length && (
          <p className={catalogReadingTextClassName}>
            Nenhum produto encontrado
          </p>
        )}
      </div>
      {(selected || double) && (
        <OperationalCatalogLayer
          title={activePizza ? "Monte sua pizza" : "Produto"}
          onClose={() => void close()}
          busy={busy}
          delegateEscape={Boolean(activePizza)}
          returnFocusTo={() => returnFocus.current}
        >
          {(footerHelp) => (
            <>
              <fieldset disabled={busy} aria-busy={busy} className="contents">
                {activePizza ? (
                  <PizzaBuilder
                    open
                    nameContext={category ? "category" : "general"}
                    mode={double ? "double" : "single"}
                    initialFlavor={
                      flavors.find((flavor) => flavor._id === selected?._id) ??
                      null
                    }
                    flavors={flavors}
                    footerHelpControl={footerHelp}
                    onAdd={collect}
                    onClose={() => void close()}
                    onBackToList={() => void close()}
                  />
                ) : (
                  <ProductSheet
                    product={selected}
                    initialSelection={initialConfiguration}
                    footerHelpControl={footerHelp}
                    onAdd={collect}
                    onClose={() => void close()}
                  />
                )}
              </fieldset>
            </>
          )}
        </OperationalCatalogLayer>
      )}
      {feedback.node}
    </>
  );
}
