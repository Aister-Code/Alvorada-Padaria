import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionArgs } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { BagInput } from "@/convex/catalog/bagContracts";
import {
  cartItemRevision,
  stableCartValue,
} from "@/convex/venda/cartContracts";
import { operationalLinePatch } from "@/convex/venda/lineEdits";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { OperationalItemEditor } from "@/pages/catalog/_components/OperationalItemEditor";
import { supportsInternalSupplies } from "@/convex/catalog/productClassContracts";
import { OperationalSaleLineDialog } from "@/pages/catalog/_components/OperationalSaleReceipt";
import { parseOperationalQuantity } from "@/pages/catalog/_components/OperationalQuantityField";
import { withApprovedCatalogImages } from "@/pages/catalog/_components/catalogProductImages";
import { operationalProduct } from "@/pages/catalog/_components/operationalProducts";
import { operationalSaveErrorMessage } from "@/pages/catalog/_components/operationalFeedback";
import { useClientRequests } from "@/pages/clientes/clientRequests";
import Carrinho, { type CartItem } from "./Carrinho";
import type { CartReview } from "./OrderReview";

export type ReviewEdits = FunctionArgs<
  typeof api.venda.cart.saveReviewEdits
>["changes"];
type DraftLine = {
  original: CartItem;
  item: CartItem;
  input?: BagInput;
  removed?: boolean;
};
export type ReviewEditorDraft = {
  lines: DraftLine[];
  forms: Record<string, { quantity: string; note: string }>;
  editing: CartItem["_id"] | null;
};

export function OrderReviewEditor({
  review,
  credential,
  unit,
  busy = false,
  recovery,
  initialDraft,
  onDraftChange,
  onSave,
  onClose,
}: {
  review: CartReview;
  credential: string;
  unit: string;
  busy?: boolean;
  recovery?: ReactNode;
  initialDraft?: ReviewEditorDraft;
  onDraftChange?: (draft: ReviewEditorDraft) => void;
  onSave: (changes: ReviewEdits) => Promise<void>;
  onClose: () => void;
}) {
  const http = useClientRequests();
  const feedback = useCatalogOperationFeedback();
  const [lines, setLines] = useState<DraftLine[]>(() =>
    initialDraft?.lines ?? review.itens.map((item) => ({ original: item, item })),
  );
  const single = review.itens.length === 1;
  const [editing, setEditing] = useState(initialDraft ? initialDraft.editing : single ? review.itens[0]._id : null);
  const [forms, setForms] = useState<ReviewEditorDraft["forms"]>(initialDraft?.forms ?? {});
  const edited = useRef(false);
  const saveDraft = useEffectEvent(() => {
    if (edited.current) onDraftChange?.({ lines, forms, editing });
  });
  useEffect(() => { saveDraft(); }, [lines, forms, editing]);
  const [staging, setStaging] = useState(false);
  const [invalid, setInvalid] = useState<Set<string>>(() => new Set());
  const flight = useRef(false);
  const errorToken = useRef<number | undefined>(undefined);
  const allowSupplies = supportsInternalSupplies(review.pedido);
  const products = useQuery(api.catalog.list.listProducts, { operational: { credential, unit, allowSupplies } });
  const images = useMemo(
    () =>
      new Map(
        (withApprovedCatalogImages(products?.map(operationalProduct)) ?? [])
          .filter((product) => product.imageUrl)
          .map((product) => [String(product._id), product.imageUrl!]),
      ),
    [products],
  );
  const active = lines.filter((line) => !line.removed);
  const selected = lines.find((line) => line.item._id === editing);
  const latestForms = useRef(forms);
  latestForms.current = forms;
  const initialOverride = useMemo(
    () =>
      selected
        ? {
            quantity: Number(latestForms.current[selected.item._id]?.quantity) || selected.item.quantidade,
            note:
              latestForms.current[selected.item._id]?.note ??
              selected.item.observacaoItem ??
              selected.item.configurationSnapshot?.note ??
              "",
          }
        : undefined,
    [selected],
  );
  const locked = busy || staging;
  function clearError() {
    if (errorToken.current !== undefined) feedback.clear(errorToken.current);
    errorToken.current = undefined;
  }
  function closeItem() {
    if (locked || flight.current) return;
    clearError();
    if (single) onClose();
    else setEditing(null);
  }
  function patchLine(item: CartItem, quantity: number, note: string) {
    edited.current = true;
    setLines((current) =>
      current.map((line) =>
        line.item._id === item._id
          ? {
              ...line,
              item: {
                ...line.item,
                ...operationalLinePatch(line.item, quantity, note),
              },
              input: line.input ? { ...line.input, quantity, note } : undefined,
            }
          : line,
      ),
    );
  }
  function updateForm(itemId: string, fields: { quantity: string; note: string }) {
    edited.current = true;
    setForms((current) => ({ ...current, [itemId]: fields }));
  }
  async function saveItem(
    quantity: number,
    note: string,
    input?: BagInput,
    revision?: string,
  ) {
    if (!selected || locked || flight.current) return;
    const change = {
      itemId: selected.item._id,
      quantity,
      note,
      ...(input ? { input } : {}),
    };
    if (single) {
      if (revision && revision !== cartItemRevision(selected.original)) {
        const failure = new ConvexError("mesas_conflict");
        errorToken.current = feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(failure),
        });
        throw failure;
      }
      await onSave([change]);
      return;
    }
    flight.current = true;
    setStaging(true);
    try {
      if (input) {
        if (revision !== cartItemRevision(selected.original))
          throw new ConvexError("mesas_conflict");
        const preview = await http.query(api.venda.cart.previewEdit, {
          credential,
          unit,
          pedidoId: review.pedido._id,
          itemId: selected.item._id,
          expectedRevision: cartItemRevision(selected.original),
          input,
        });
        setLines((current) =>
          current.map((line) =>
            line.item._id === selected.item._id
              ? { ...line, item: preview.item, input }
              : line,
          ),
        );
      } else patchLine(selected.item, quantity, note);
      edited.current = true;
      setForms((current) => {
        const next = { ...current };
        delete next[selected.item._id];
        return next;
      });
      clearError();
      setEditing(null);
    } catch (failure) {
      errorToken.current = feedback.show({
        kind: "error",
        message: operationalSaveErrorMessage(failure),
      });
      throw failure;
    } finally {
      flight.current = false;
      setStaging(false);
    }
  }
  async function saveAll() {
    if (locked || flight.current || invalid.size || !active.length) return;
    flight.current = true;
    try {
      const changes: ReviewEdits = [];
      for (const line of lines) {
        const form = forms[line.item._id];
        if (!form && !line.removed && stableCartValue(line.item) === stableCartValue(line.original)) continue;
        const quantity = line.removed ? 0 : form ? parseOperationalQuantity(form.quantity,
          line.item.configurationSnapshot?.saleUnit ?? line.item.catalogSnapshot?.saleUnit) : line.item.quantidade;
        if (!Number.isFinite(quantity)) {
          setEditing(line.item._id);
          return;
        }
        const note = form?.note ?? line.item.observacaoItem ?? line.item.configurationSnapshot?.note ?? "";
        changes.push({
          itemId: line.item._id, quantity, note,
          ...(!line.removed && line.input ? { input: { ...line.input, quantity, note } } : {}),
        });
      }
      await onSave(changes);
    } catch {
      // The caller owns persistence feedback and its identical-request retry.
    } finally {
      flight.current = false;
    }
  }
  if (selected)
    return selected.item.configurationSnapshot ? (
      <OperationalItemEditor
        key={selected.item._id}
        credential={credential}
        unit={unit}
        allowSupplies={allowSupplies}
        pedidoId={review.pedido._id}
        itemId={selected.item._id}
        initialInput={selected.input}
        initialOverride={initialOverride}
        onDraftChange={({ quantity, note }) => updateForm(selected.item._id, { quantity: String(quantity), note })}
        busy={locked}
        feedbackOwner="caller"
        recoveryControl={recovery}
        onSave={(input, revision) =>
          saveItem(input.quantity, input.note, input, revision)
        }
        onClose={closeItem}
      />
    ) : (
      <OperationalSaleLineDialog
        key={selected.item._id}
        feedbackOwner="caller"
        disabled={locked}
        initialDraft={forms[selected.item._id]}
        onDraftChange={(fields) => updateForm(selected.item._id, fields)}
        line={{
          key: selected.item._id,
          name: selected.item.nomeProdutoSnapshot,
          quantity: selected.item.quantidade,
          saleUnit: selected.item.catalogSnapshot?.saleUnit,
          unitCents: Math.round(selected.item.precoProdutoSnapshot * 100),
          totalCents: Math.round(selected.item.subtotal * 100),
          note:
            selected.item.observacaoItem ??
            selected.item.catalogSnapshot?.customerNote,
        }}
        onSave={(quantity, note) => saveItem(quantity, note)}
        onClose={closeItem}
      >
        {recovery}
      </OperationalSaleLineDialog>
    );
  return (
    <OperationalDialog
      open
      title="Editar pedido"
      onClose={onClose}
      busy={locked}
      footer={
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="contextual"
              className="min-h-11"
              disabled={locked}
              onClick={onClose}
            >
              Manter
            </Button>
            <Button
              className="min-h-11"
              disabled={locked || !active.length || Boolean(invalid.size)}
              onClick={() => void saveAll()}
            >
              Salvar alterações
            </Button>
          </div>
          {recovery}
        </div>
      }
    >
      <Carrinho
        items={active.map((line) => line.item)}
        presentation="catalog"
        embedded
        showOrderActions={false}
        loading={locked}
        productImages={images}
        totalLiquido={active.reduce(
          (total, line) => total + line.item.subtotal,
          0,
        )}
        onEdit={setEditing}
        onQuantity={(item, quantity) =>
          patchLine(
            item,
            quantity,
            item.observacaoItem ??
              item.configurationSnapshot?.note ??
              item.catalogSnapshot?.customerNote ??
              "",
          )
        }
        onQuantityValidityChange={(item, valid) =>
          setInvalid((current) => {
            if (current.has(item._id) === !valid) return current;
            const next = new Set(current);
            if (valid) next.delete(item._id);
            else next.add(item._id);
            return next;
          })
        }
        onRemove={(item) => {
          edited.current = true;
          setLines((current) =>
            current.map((line) =>
              line.item._id === item._id ? { ...line, removed: true } : line,
            ),
          );
          setInvalid((current) => {
            const next = new Set(current);
            next.delete(item._id);
            return next;
          });
        }}
      />
    </OperationalDialog>
  );
}
