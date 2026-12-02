import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as ChangesApi from "@/convex/operations/changes";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { api } from "@/convex/_generated/api";
import {
  bagUnavailableMessage,
  type BagInput,
} from "@/convex/catalog/bagContracts";
import type { FinanceScope } from "@/pages/operations/PaymentControl";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import ProductSheet, {
  type Product,
  type ProductCartSelection,
  type PizzaCartSelection,
} from "./ProductSheet";
import PizzaBuilder from "./PizzaBuilder";
import { buildPizzaFlavorChoices, withPizzaKind } from "./catalogPizzaProducts";
import { withApprovedCatalogImages } from "./catalogProductImages";
import { operationalInputs, operationalProduct } from "./operationalProducts";
import { OperationalCatalogLayer } from "./OperationalCatalogLayer";
import { operationalSaveErrorMessage } from "./operationalFeedback";

const draftRef = makeFunctionReference<
  "query",
  FunctionArgs<Changes["configurationDraft"]>,
  FunctionReturnType<Changes["configurationDraft"]>
>("operations/changes:configurationDraft");
type Changes = ApiFromModules<{ changes: typeof ChangesApi }>["changes"];
type Draft = NonNullable<FunctionReturnType<Changes["configurationDraft"]>>;
const commercialSelection = (input: BagInput) =>
  JSON.stringify({
    productKey: input.productKey,
    optionKey: input.optionKey,
    legacySizeIndex: input.legacySizeIndex,
    upgradeKey: input.upgradeKey,
    complements: [...input.complements]
      .filter((part) => part.quantity > 0)
      .sort((a, b) => a.key.localeCompare(b.key)),
    pizza: input.pizza
      ? {
          mode: input.pizza.mode,
          size: input.pizza.size,
          flavorKeys: input.pizza.flavorKeys,
          borderKey: input.pizza.borderKey ?? "none",
          removed: {
            flavor1: [...input.pizza.removed.flavor1].sort(),
            flavor2: [...input.pizza.removed.flavor2].sort(),
          },
          previewComplements: [...input.pizza.previewComplements]
            .filter((part) => part.quantity > 0)
            .sort((a, b) => a.key.localeCompare(b.key)),
        }
      : null,
  });
type Props = {
  scope: FinanceScope & { unit: "matriz" };
  order: BasketOrder;
  itemKey: string;
  expectedFingerprint: string;
  draftInput?: BagInput;
  previewDraft?: Draft;
  quantity?: number;
  note?: string;
  busy?: boolean;
  unitCents?: number;
  saveLabel?: string;
  headerActions?: ReactNode;
  actions?: ReactNode;
  onSave: (
    input: BagInput,
    fingerprint: string,
    summary?: { name: string; configurationChanged?: boolean },
  ) => Promise<void>;
  onClose: () => void;
};
export function OrderConfiguredItemEditor(props: Props) {
  const owner = JSON.stringify([
    props.scope,
    props.order,
    props.itemKey,
    props.expectedFingerprint,
  ]);
  return <ConfiguredDraft key={owner} {...props} />;
}
function ConfiguredDraft(props: Props) {
  const [returnFocus] = useState(() =>
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const [pinned, setPinned] = useState<{
    draft: Draft;
    sourceInput: BagInput;
    products: FunctionReturnType<typeof api.catalog.list.listProducts>;
  } | null>(null);
  const draft = useQuery(
    draftRef,
    pinned || props.previewDraft
      ? "skip"
      : {
          ...props.scope,
          order: props.order,
          itemKey: props.itemKey,
          expectedFingerprint: props.expectedFingerprint,
        },
  );
  const products = useQuery(api.catalog.list.listProducts, {});
  useEffect(() => {
    const source = props.previewDraft ?? draft;
    if (!pinned && source && products)
      setPinned({
        sourceInput: source.input,
        draft: {
          ...source,
          input: {
            ...(props.draftInput ?? source.input),
            quantity:
              props.quantity ?? (props.draftInput ?? source.input).quantity,
            note: props.note ?? (props.draftInput ?? source.input).note,
          },
        },
        products,
      });
  }, [
    pinned,
    draft,
    products,
    props.draftInput,
    props.previewDraft,
    props.quantity,
    props.note,
  ]);
  if (draft === null && !pinned && !props.previewDraft)
    return (
      <OperationalDialog open title="Editar" onClose={props.onClose}>
        <p role="alert">{bagUnavailableMessage}</p>
      </OperationalDialog>
    );
  if (!pinned)
    return (
      <OperationalDialog open title="Editar" onClose={props.onClose}>
        <p role="status">Carregando...</p>
      </OperationalDialog>
    );
  return (
    <ConfiguredForm
      {...props}
      draft={pinned.draft}
      sourceInput={pinned.sourceInput}
      products={pinned.products}
      returnFocus={returnFocus}
    />
  );
}
function ConfiguredForm({
  scope,
  draft,
  sourceInput,
  products,
  busy: externalBusy,
  unitCents,
  saveLabel = "Salvar alterações",
  headerActions,
  actions,
  onSave,
  onClose,
  returnFocus,
}: Props & {
  draft: Draft;
  sourceInput: BagInput;
  products: FunctionReturnType<typeof api.catalog.list.listProducts>;
  returnFocus: HTMLElement | null;
}) {
  const feedback = useCatalogOperationFeedback();
  const catalog = useMemo(
    () => withApprovedCatalogImages(products.map(operationalProduct)),
    [products],
  );
  const flavors = useMemo(
    () => withPizzaKind(buildPizzaFlavorChoices(catalog ?? [])),
    [catalog],
  );
  const product = catalog?.find((row) => row._id === draft.productId) ?? null;
  const initial = useMemo(() => {
    const input = draft.input,
      selectedComplements = Object.fromEntries(
        input.complements.map((part) => [part.key, part.quantity]),
      );
    if (input.pizza)
      return {
        mode: input.pizza.mode,
        selectedFlavorKind:
          draft.pizzaKind === "doce"
            ? "sweet"
            : draft.pizzaKind === "salgada"
              ? "savory"
              : null,
        selectedSize: input.pizza.size,
        flavor1Key: input.pizza.flavorKeys[0],
        flavor2Key: input.pizza.flavorKeys[1] ?? null,
        borderKey: input.pizza.borderKey ?? "none",
        quantity: input.quantity,
        observation: input.note,
        removedIngredients: input.pizza.removed,
        selectedComplements,
        selectedPreviewComplements: Object.fromEntries(
          input.pizza.previewComplements.map((part) => [
            part.key,
            part.quantity,
          ]),
        ),
        availableFlavors: flavors,
      } satisfies PizzaCartSelection;
    return {
      quantity: input.quantity,
      sizeIdx: input.legacySizeIndex ?? 0,
      selectedOptionKey: input.optionKey,
      selectedComplements,
      selectedUpgradeKey: input.upgradeKey,
      selectedSecondFlavorKey: null,
      observation: input.note,
    } satisfies ProductCartSelection;
  }, [draft, flavors]);
  const [busy, setBusy] = useState(false);
  const flight = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  function close() {
    if (flight.current || externalBusy) return;
    feedback.clear();
    onClose();
  }
  async function save(product: Product, quantity = 1) {
    if (flight.current || externalBusy) return;
    flight.current = true;
    setBusy(true);
    const loadingToken = feedback.show({
      kind: "loading",
      message: "Salvando...",
    });
    const selected = { product, quantity };
    try {
      const [input] = operationalInputs([selected]);
      if (!mounted.current) return;
      await onSave(
        { ...input, itemKey: draft.input.itemKey },
        draft.fingerprint,
        {
          name: selected.product.name,
          configurationChanged:
            commercialSelection(input) !== commercialSelection(sourceInput),
        },
      );
    } catch (reason) {
      if (mounted.current)
        feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(reason),
        });
    } finally {
      flight.current = false;
      feedback.clear(loadingToken);
      if (mounted.current) setBusy(false);
    }
  }
  if (!product || scope.unit !== "matriz")
    return (
      <OperationalDialog open title="Editar" onClose={onClose}>
        <p role="alert">{bagUnavailableMessage}</p>
      </OperationalDialog>
    );
  return (
    <OperationalCatalogLayer
      title={draft.input.pizza ? "Editar pizza" : "Editar produto"}
      onClose={close}
      busy={busy || externalBusy}
      delegateEscape={Boolean(draft.input.pizza)}
      returnFocusTo={() => returnFocus}
    >
      {(footerHelp) => (
        <>
          <fieldset
            disabled={busy || externalBusy}
            inert={busy || externalBusy || undefined}
            className="contents"
            aria-busy={busy || externalBusy}
          >
            {draft.input.pizza ? (
              <PizzaBuilder
                open
                nameContext="general"
                mode={draft.input.pizza.mode}
                initialFlavor={
                  flavors.find(
                    (flavor) =>
                      (flavor.documentKey ?? flavor._id) ===
                      draft.input.pizza?.flavorKeys[0],
                  ) ?? null
                }
                flavors={flavors}
                initialSelection={initial as PizzaCartSelection}
                footerHelpControl={footerHelp}
                editBackLabel="Voltar para o pedido"
                editActionLabel={saveLabel}
                editHeaderActions={headerActions}
                editActions={actions}
                closeAfterSave={false}
                persistedUnitCents={
                  commercialSelection(draft.input) ===
                  commercialSelection(sourceInput)
                    ? (unitCents ?? draft.unitCents)
                    : undefined
                }
                onSave={(product, quantity) => void save(product, quantity)}
                onAdd={(product) =>
                  void save(
                    product,
                    product.cartPizzaSelection?.quantity ??
                      draft.input.quantity,
                  )
                }
                onClose={close}
                onBackToList={close}
              />
            ) : (
              <ProductSheet
                product={product}
                isEditing
                initialSelection={initial as ProductCartSelection}
                footerHelpControl={footerHelp}
                editBackLabel="Voltar para o pedido"
                editActionLabel={saveLabel}
                editHeaderActions={headerActions}
                editActions={actions}
                closeAfterSave={false}
                persistedUnitCents={
                  commercialSelection(draft.input) ===
                  commercialSelection(sourceInput)
                    ? (unitCents ?? draft.unitCents)
                    : undefined
                }
                onSave={(product, quantity) => void save(product, quantity)}
                onAdd={(product, quantity) => void save(product, quantity)}
                onClose={close}
              />
            )}
          </fieldset>
          {feedback.node}
        </>
      )}
    </OperationalCatalogLayer>
  );
}
