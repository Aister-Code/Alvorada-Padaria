import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { BagInput } from "@/convex/catalog/bagContracts";
import ProductSheet, {
  type Product,
  type ProductCartSelection,
  type PizzaCartSelection,
} from "./ProductSheet";
import PizzaBuilder from "./PizzaBuilder";
import { buildPizzaFlavorChoices, withPizzaKind } from "./catalogPizzaProducts";
import { withApprovedCatalogImages } from "./catalogProductImages";
import { operationalInputs, operationalProduct } from "./operationalProducts";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { bagUnavailableMessage } from "@/convex/catalog/bagContracts";
import { OperationalCatalogLayer } from "./OperationalCatalogLayer";
import { CatalogItemRemove } from "./CatalogItemActions";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import {
  operationalSavedMessage,
  operationalSaveErrorMessage,
} from "./operationalFeedback";

type Draft = FunctionReturnType<typeof api.venda.cart.draft>;
type Props = {
  credential: string;
  unit: string;
  allowSupplies?: boolean;
  pedidoId: Id<"pedidos">;
  itemId: Id<"itensPedido">;
  busy?: boolean;
  feedbackOwner?: "editor" | "caller";
  recoveryControl?: ReactNode;
  initialOverride?: { quantity: number; note: string };
  initialInput?: BagInput;
  onDraftChange?: (draft: { quantity: number; note: string }, originVersion: string) => void;
  onSave: (input: BagInput, revision: string) => Promise<void>;
  onClose: () => void;
  onRemove?: () => void;
};
export function OperationalItemEditor(props: Props) {
  const [returnFocus] = useState(() =>
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  const [pinned, setPinned] = useState<{
    draft: Draft;
    products: FunctionReturnType<typeof api.catalog.list.listProducts>;
  } | null>(null);
  const current = useQuery(
    api.venda.cart.draft,
    pinned
      ? "skip"
      : {
          credential: props.credential,
          unit: props.unit,
          pedidoId: props.pedidoId,
          itemId: props.itemId,
        },
  );
  const products = useQuery(api.catalog.list.listProducts, {
    operational: { credential: props.credential, unit: props.unit, allowSupplies: props.allowSupplies ?? true },
  });
  // Stop refreshing the draft once captured; unsaved choices and revision stay intact.
  useEffect(() => {
    if (!pinned && current && products) setPinned({ draft: current, products });
  }, [pinned, current, products]);
  if (!pinned)
    return (
      <OperationalDialog open title="Editar" onClose={props.onClose}>
        <p role="status">Carregando...</p>
      </OperationalDialog>
    );
  return (
    <EditorForm
      {...props}
      draft={pinned.draft}
      products={pinned.products}
      returnFocus={returnFocus}
    />
  );
}
function EditorForm({
  draft,
  products,
  busy: externalBusy,
  feedbackOwner = "editor",
  recoveryControl,
  onSave,
  onClose,
  onRemove,
  returnFocus,
  initialOverride,
  initialInput,
  onDraftChange,
  credential,
  unit,
  allowSupplies = true,
}: Props & {
  draft: Draft;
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
  const product = catalog?.find((p) => p._id === draft.item.produtoId) ?? null;
  const catalogScope = { credential, unit, allowSupplies };
  const configuration = useQuery(api.catalog.customizations.getProductConfiguration, product && draft.input.pizza ? {
    productId: product._id, operational: catalogScope,
  } : "skip");
  const initial = useMemo(() => {
    const input = { ...(initialInput ?? draft.input), ...initialOverride },
      selectedComplements = Object.fromEntries(
        input.complements.map((part) => [part.key, part.quantity]),
      );
    if (input.pizza)
      return {
        mode: input.pizza.mode,
        selectedFlavorKind:
          draft.item.configurationSnapshot?.pizza?.kind === "doce"
            ? "sweet"
            : draft.item.configurationSnapshot?.pizza?.kind === "salgada"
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
        selectedPreviewComplements: {},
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
  }, [draft, flavors, initialOverride, initialInput]);
  const [busy, setBusy] = useState(false);
  const queued = useRef<{ product: Product; quantity: number } | null>(null),
    errorToken = useRef<number | undefined>(undefined),
    flight = useRef(false);
  function collect(product: Product, quantity = 1) {
    if (!flight.current && !externalBusy)
      queued.current = { product, quantity };
  }
  async function close() {
    if (flight.current || externalBusy) return;
    if (!queued.current) {
      if (errorToken.current !== undefined) feedback.clear(errorToken.current);
      errorToken.current = undefined;
      onClose();
      return;
    }
    flight.current = true;
    setBusy(true);
    const loadingToken =
      feedbackOwner === "editor"
        ? feedback.show({
            kind: "loading",
            message: "Salvando...",
            source: returnFocus,
          })
        : undefined;
    const selected = queued.current;
    queued.current = null;
    let delegated = false;
    try {
      const [input] = operationalInputs([selected]);
      delegated = true;
      await onSave({ ...input, itemKey: draft.input.itemKey }, draft.revision);
      errorToken.current = undefined;
      if (feedbackOwner === "editor")
        feedback.show({ kind: "success", message: operationalSavedMessage });
    } catch (reason) {
      if (feedbackOwner === "editor" || !delegated)
        errorToken.current = feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(reason),
          ...(!delegated ? { source: returnFocus } : {}),
        });
    } finally {
      if (loadingToken !== undefined) feedback.clear(loadingToken);
      flight.current = false;
      setBusy(false);
    }
  }
  if (!product)
    return (
      <OperationalDialog open title="Editar" onClose={onClose}>
        <p role="alert">{bagUnavailableMessage}</p>
      </OperationalDialog>
    );
  const removeControl = onRemove ? (
    <CatalogItemRemove
      name={product.name}
      locked={busy || externalBusy}
      onRemove={onRemove}
    />
  ) : undefined;
  return (
    <OperationalCatalogLayer
      title={draft.input.pizza ? "Editar pizza" : "Editar produto"}
      onClose={() => void close()}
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
                    (flavor) => flavor._id === draft.item.produtoId,
                  ) ?? null
                }
                flavors={flavors}
                fallbackConfiguration={configuration}
                initialSelection={initial as PizzaCartSelection}
                footerHelpControl={footerHelp}
                onDraftFieldsChange={(fields) => onDraftChange?.(fields, draft.revision)}
                editBackLabel="Voltar para a sacola"
                editHeaderActions={removeControl}
                onSave={collect}
                onAdd={collect}
                onClose={() => void close()}
                onBackToList={() => void close()}
              />
            ) : (
              <ProductSheet
                product={product}
                catalogScope={catalogScope}
                isEditing
                initialSelection={initial as ProductCartSelection}
                footerHelpControl={footerHelp}
                onDraftFieldsChange={(fields) => onDraftChange?.(fields, draft.revision)}
                editBackLabel="Voltar para a sacola"
                editHeaderActions={removeControl}
                onSave={collect}
                onAdd={collect}
                onClose={() => void close()}
              />
            )}
          </fieldset>
          {recoveryControl}
          {feedback.node}
        </>
      )}
    </OperationalCatalogLayer>
  );
}
