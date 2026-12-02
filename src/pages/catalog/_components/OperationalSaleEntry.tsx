import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { saleTotalCents } from "@/convex/catalog/saleQuantity";
import { normalizeSearchText, rankNameMatch } from "@/convex/textSearch";
import { NameSearchResults } from "./NameSearchResults";
import { api } from "@/convex/_generated/api";
import type { BagInput } from "@/convex/catalog/bagContracts";
import type { OperationalCatalogScope } from "@/convex/catalog/productClassContracts";
import type { PriceSelection } from "@/pages/price-list/selection";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { CatalogSearchField } from "./CatalogSearchField";
import {
  OperationalQuantityField,
  parseOperationalQuantity,
} from "./OperationalQuantityField";
import {
  operationalInitialSelection,
  operationalInputs,
  operationalProduct,
} from "./operationalProducts";
import ProductSheet, { type Product } from "./ProductSheet";
import PizzaBuilder from "./PizzaBuilder";
import {
  buildPizzaFlavorChoices,
  isPizzaProduct,
  operationalProductDisplayName,
  withPizzaKind,
} from "./catalogPizzaProducts";
import { OperationalCatalogLayer } from "./OperationalCatalogLayer";
import { operationalSaveErrorMessage } from "./operationalFeedback";
import { withApprovedCatalogImages } from "./catalogProductImages";
import { PizzaTwoFlavorsEntryCard } from "../page";

export type SaleEntryDraft = {
  productId: string;
  quantity: string;
  mode: "single" | "double";
  fields?: { quantity: number; note: string };
};

export function OperationalSaleEntry({
  disabled = false,
  onInclude,
  onNeedsOrder,
  initialSelection,
  isActive,
  focusKey,
  onPendingChange,
  initialDraft,
  onDraftChange,
  autoFocus = false,
  catalogScope,
}: {
  disabled?: boolean;
  onInclude: (items: BagInput[]) => Promise<void>;
  onNeedsOrder?: () => boolean;
  initialSelection?: PriceSelection;
  isActive?: () => boolean;
  focusKey?: string;
  onPendingChange?: (pending: boolean) => void;
  initialDraft?: SaleEntryDraft;
  onDraftChange?: (draft: SaleEntryDraft | null) => void;
  autoFocus?: boolean;
  catalogScope?: OperationalCatalogScope;
}) {
  const products = useQuery(api.catalog.list.listProducts, { operational: catalogScope });
  const catalog = useMemo(
    () => withApprovedCatalogImages(products?.map(operationalProduct)) ?? [],
    [products],
  );
  const [search, setSearch] = useState(initialSelection?.name ?? "");
  const [pizzaMode, setPizzaMode] = useState<"single" | "double">("single");
  const [selected, setSelected] = useState<ReturnType<
    typeof operationalProduct
  > | null>(null);
  const [quantity, setQuantity] = useState("01"),
    [staged, setStaged] = useState<BagInput[] | null>(null);
  const [unitPrice, setUnitPrice] = useState<number | undefined>(undefined);
  const [configuring, setConfiguring] = useState(false),
    [busy, setBusy] = useState(false);
  const [restoredFields, setRestoredFields] = useState<SaleEntryDraft["fields"]>();
  const entryStarted = useRef(false);
  useEffect(() => {
    if (!initialDraft || entryStarted.current) return;
    const product = catalog.find(({ _id }) => _id === initialDraft.productId);
    if (!product) return;
    entryStarted.current = true;
    setSelected(product);
    setSearch(operationalProductDisplayName(product));
    setQuantity(initialDraft.quantity);
    setPizzaMode(initialDraft.mode);
    setRestoredFields(initialDraft.fields);
    if (initialDraft.mode === "double") setConfiguring(true);
  }, [catalog, initialDraft]);
  const configuration = useQuery(
    api.catalog.customizations.getProductConfiguration,
    selected ? { productId: selected._id, operational: catalogScope } : "skip",
  );
  const searchRef = useRef<HTMLInputElement>(null),
    quantityRef = useRef<HTMLInputElement>(null);
  const flight = useRef(false),
    focusAfterSuccess = useRef(false),
    queued = useRef<{ product: Product; quantity: number }[]>([]);
  const feedback = useCatalogOperationFeedback();
  const initiallyFocused = useRef(false);
  useEffect(() => {
    if (!autoFocus || disabled || initiallyFocused.current) return;
    if (document.querySelector('[role="dialog"]')) return;
    initiallyFocused.current = true;
    searchRef.current?.focus();
  }, [autoFocus, disabled]);
  const pending = Boolean(selected) || busy;
  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);
  useEffect(() => () => onPendingChange?.(false), [onPendingChange]);
  useEffect(() => {
    if (!busy && focusAfterSuccess.current) {
      focusAfterSuccess.current = false;
      searchRef.current?.focus();
    }
  }, [busy]);
  const focusQuantity = () =>
    requestAnimationFrame(() => {
      quantityRef.current?.focus();
      quantityRef.current?.select();
    });
  // Wait for the authoritative configuration before deciding whether choices are needed.
  useEffect(() => {
    if (!selected || configuration === undefined || staged || configuring)
      return;
    if (configuration === null) return;
    if (
      selected.hasSizes ||
      selected.options.length ||
      isPizzaProduct(selected) ||
      configuration.complementGroups.length ||
      configuration.upgrades.length
    ) {
      queued.current = [];
      setConfiguring(true);
    } else {
      setStaged(operationalInputs([{ product: selected, quantity: 1 }]));
      setUnitPrice(selected.price);
      focusQuantity();
    }
  }, [selected, configuration, staged, configuring]);
  const flavors = useMemo(
    () => withPizzaKind(buildPizzaFlavorChoices(catalog)),
    [catalog],
  );
  const productSelection = useMemo(
    () => {
      if (!selected) return undefined;
      const sizeIdx = initialSelection?.productId === selected._id ? initialSelection.legacySizeIndex : undefined;
      if (sizeIdx !== undefined && selected.legacySizes?.[sizeIdx]) return {
        quantity: 1, sizeIdx, selectedOptionKey: null, selectedComplements: {},
        selectedUpgradeKey: null, selectedSecondFlavorKey: null, observation: "",
      };
      return operationalInitialSelection(selected, initialSelection);
    },
    [selected, initialSelection],
  );
  const rawText = search.trim().toLocaleLowerCase("pt-BR");
  const text = normalizeSearchText(search);
  const lostChoice = (product: ReturnType<typeof operationalProduct>) =>
    initialSelection?.productId === product._id &&
    Boolean(initialSelection.selectedOptionId) &&
    !product.options.some(
      (option) => option._id === initialSelection.selectedOptionId,
    );
  const visible =
    text && !selected
      ? catalog
          .map((product, index) => ({
            product,
            index,
            rank: [product.documentalId, product.documentKey].some((value) =>
              String(value ?? "")
                .toLocaleLowerCase("pt-BR")
                .includes(rawText),
            )
              ? -1
              : rankNameMatch(operationalProductDisplayName(product), text),
          }))
          .filter((entry) => entry.rank !== null)
          .sort((a, b) => a.rank! - b.rank! || a.index - b.index)
          .slice(0, 12)
          .map((entry) => entry.product)
      : [];
  const doublePizzaBase = catalog.find(
    (product) => product.sellable && isPizzaProduct(product),
  );
  const showDoublePizza = Boolean(
    text &&
    !selected &&
    doublePizzaBase &&
    flavors.length > 1 &&
    (["pizza", "piz", "sabor", "montar", "monte"].some((term) =>
      text.includes(term),
    ) ||
      visible.some(isPizzaProduct)),
  );
  function startDoublePizza() {
    if (disabled || busy || flight.current || !doublePizzaBase) return;
    queued.current = [];
    entryStarted.current = true;
    setRestoredFields(undefined);
    onDraftChange?.({ productId: doublePizzaBase._id, quantity: "01", mode: "double" });
    setPizzaMode("double");
    setSelected(doublePizzaBase);
    setQuantity("01");
    setStaged(null);
    setUnitPrice(undefined);
    setConfiguring(true);
  }
  function choose(product: ReturnType<typeof operationalProduct>) {
    if (disabled || flight.current || !product.sellable || lostChoice(product))
      return;
    entryStarted.current = true;
    setRestoredFields(undefined);
    onDraftChange?.({ productId: product._id, quantity: "01", mode: "single" });
    setSelected(product);
    setPizzaMode("single");
    setSearch(operationalProductDisplayName(product));
    setQuantity("01");
    setStaged(null);
    setUnitPrice(undefined);
    focusQuantity();
  }
  function closeConfiguration() {
    if (disabled || flight.current) return;
    if (queued.current.length) {
      const items = operationalInputs(queued.current);
      queued.current = [];
      void launch(items);
    } else {
      onDraftChange?.(null);
      setConfiguring(false);
      setSelected(null);
      setStaged(null);
      setUnitPrice(undefined);
    }
  }
  const parsed = parseOperationalQuantity(quantity, selected?.saleUnit);
  function draftFields(fields: NonNullable<SaleEntryDraft["fields"]>) {
    if (selected) onDraftChange?.({ productId: selected._id, quantity, mode: pizzaMode, fields });
  }
  let subtotal: number | undefined;
  if (unitPrice !== undefined && Number.isFinite(parsed)) {
    try {
      subtotal = saleTotalCents(
        Math.round(unitPrice * 100),
        parsed,
        selected?.saleUnit,
      );
    } catch {
      // Only the server can confirm prices; invalid estimates are not displayed.
    }
  }
  async function launch(configuredItems?: BagInput[]) {
    const items =
      configuredItems ??
      (Number.isFinite(parsed)
        ? staged?.map((item) => ({ ...item, quantity: parsed }))
        : null);
    if (disabled || flight.current || !items?.length || onNeedsOrder?.())
      return;
    flight.current = true;
    setBusy(true);
    try {
      await onInclude(items);
      onDraftChange?.(null);
      setConfiguring(false);
      setSelected(null);
      setStaged(null);
      setSearch("");
      setQuantity("01");
      setUnitPrice(undefined);
      requestAnimationFrame(() => {
        // A mounted entry restores focus once in the effect below. Only recover
        // across the empty-account → populated-account remount here.
        if (document.querySelector('[role="dialog"]')) return;
        const target =
          (searchRef.current?.isConnected ? searchRef.current : null) ??
          (focusKey
            ? Array.from(
                document.querySelectorAll<HTMLElement>(
                  "[data-operational-sale-entry]",
                ),
              )
                .find((node) => node.dataset.operationalSaleEntry === focusKey)
                ?.querySelector<HTMLInputElement>(
                  'input[aria-label="Buscar produto"]',
                )
            : null);
        if (target?.isConnected && !target.disabled) target.focus();
      });
      if (isActive?.() !== false) {
        feedback.show({ kind: "success", message: "Item adicionado." });
        focusAfterSuccess.current = true;
      }
    } catch (error) {
      if (isActive?.() !== false)
        feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(error),
        });
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <section
        aria-label="Lançar produto"
        data-operational-sale-entry={focusKey}
        className="min-w-0 space-y-2"
        onKeyDown={(e) => {
          if (
            e.key !== "Enter" ||
            configuring ||
            !(e.target instanceof HTMLInputElement)
          )
            return;
          e.preventDefault();
          if (selected) void launch();
          else {
            const exact = visible.filter(
              (p) =>
                normalizeSearchText(p.name) === text ||
                normalizeSearchText(operationalProductDisplayName(p)) ===
                  text ||
                [p.documentalId, p.documentKey].some(
                  (v) => String(v ?? "").toLocaleLowerCase("pt-BR") === rawText,
                ),
            );
            if (exact.length === 1) choose(exact[0]);
            else if (visible.length === 1) choose(visible[0]);
          }
        }}
      >
        <div className="min-w-0">
          <CatalogSearchField
            inputRef={searchRef}
            ariaLabel="Buscar produto"
            placeholder="Produto ou código"
            fullWidth
            onClear={
              text
                ? () => {
                    if (disabled || busy) return;
                    setSearch("");
                    setSelected(null);
                    setStaged(null);
                    setQuantity("01");
                    setUnitPrice(undefined);
                  }
                : undefined
            }
            value={search}
            disabled={disabled || busy}
            onValueChange={(value) => {
              setSearch(value);
              setSelected(null);
              setStaged(null);
              setUnitPrice(undefined);
            }}
          />
        </div>
        {selected && (
          <div className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] items-end gap-3">
            <div className="min-w-0">
              <OperationalQuantityField
                compact
                inputRef={quantityRef}
                value={quantity}
                onChange={(quantity) => {
                  setQuantity(quantity);
                  onDraftChange?.({ productId: selected._id, quantity, mode: pizzaMode });
                }}
                saleUnit={selected?.saleUnit}
                disabled={disabled || busy}
              />
            </div>
            <Button
              className="min-h-11 w-full min-w-0 px-2 font-semibold"
              disabled={disabled || busy || !staged || !Number.isFinite(parsed)}
              onClick={() => void launch()}
            >
              <span className="min-w-0 whitespace-normal tabular-nums">
                Adicionar
                {subtotal !== undefined
                  ? ` · ${(subtotal / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                  : ""}
              </span>
            </Button>
          </div>
        )}
        {showDoublePizza && (
          <PizzaTwoFlavorsEntryCard
            flavors={flavors}
            onStart={startDoublePizza}
            disabled={disabled || busy}
            strictSizePrices
          />
        )}
        {visible.length > 0 && (
          <NameSearchResults
            rows={visible}
            rank={(product) =>
              rankNameMatch(operationalProductDisplayName(product), text)
            }
          >
            {(matches) => (
              <ul
                aria-label="Produtos encontrados"
                className="divide-y divide-border/50"
              >
                {matches.map((p) => (
                  <li key={p._id}>
                    <button
                      type="button"
                      className="flex min-h-12 w-full items-center justify-between gap-2 py-2 text-left font-semibold"
                      disabled={
                        disabled || busy || !p.sellable || lostChoice(p)
                      }
                      onClick={() => choose(p)}
                    >
                      <span>{operationalProductDisplayName(p)}</span>
                      <span className="shrink-0 text-sm">
                        {p.price?.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        }) ?? "Indisponível"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </NameSearchResults>
        )}
        {text &&
          !selected &&
          products &&
          !visible.length &&
          !showDoublePizza && <p role="status">Nenhum produto encontrado</p>}
        {selected && !configuring && configuration == null && (
          <p
            role="status"
            className="break-words text-sm text-muted-foreground"
          >
            {configuration === undefined
              ? "Carregando..."
              : configuration === null
                ? "Indisponível"
                : ""}
          </p>
        )}
      </section>
      {selected && configuring && (
        <OperationalCatalogLayer
          title={isPizzaProduct(selected) ? "Monte sua pizza" : "Produto"}
          onClose={closeConfiguration}
          busy={busy}
          delegateEscape={isPizzaProduct(selected)}
          returnFocusTo={() => searchRef.current}
        >
          {(footerHelp) => (
            <fieldset
              disabled={busy}
              inert={busy || undefined}
              className="contents"
              aria-busy={busy}
            >
              {isPizzaProduct(selected) ? (
                <PizzaBuilder
                  open
                  nameContext="general"
                  mode={pizzaMode}
                  initialFlavor={
                    pizzaMode === "double"
                      ? null
                      : (flavors.find((p) => p._id === selected._id) ?? null)
                  }
                  flavors={flavors}
                  fallbackConfiguration={catalogScope ? configuration : undefined}
                  initialDraftFields={restoredFields}
                  onDraftFieldsChange={draftFields}
                  footerHelpControl={footerHelp}
                  onAdd={(product, q = 1) => {
                    if (!flight.current)
                      queued.current.push({ product, quantity: q });
                  }}
                  onClose={closeConfiguration}
                  onBackToList={closeConfiguration}
                />
              ) : (
                <ProductSheet
                  product={selected}
                  catalogScope={catalogScope}
                  initialDraftFields={restoredFields}
                  onDraftFieldsChange={draftFields}
                  initialSelection={productSelection}
                  footerHelpControl={footerHelp}
                  onAdd={(product, q = 1) => {
                    if (!flight.current)
                      queued.current.push({ product, quantity: q });
                  }}
                  onClose={closeConfiguration}
                />
              )}
            </fieldset>
          )}
        </OperationalCatalogLayer>
      )}
      {feedback.node}
    </>
  );
}
