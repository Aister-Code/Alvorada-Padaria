import { EditIconButton } from "@/components/ui/EditIconButton";
import { useId, useState } from "react";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { PriceProduct } from "./selection";
import { productClassLabels } from "@/convex/catalog/productClassContracts";
import { ProductCostValue, useProductCostOrigins } from "./ProductCostOrigin";
import {
  commercialSectorLabels, productCostSourceLabels, suggestCommercialSector,
  type CommercialSector, type ProductCostSource,
} from "@/convex/catalog/productReviewContracts";

type Category = { _id: Id<"categories">; name: string };
type Draft = {
  name: string;
  categoryId: string;
  origin: "produzido" | "revendido" | "misto" | "";
  description: string;
  imageUrl: string;
  basePrice: string;
  optionPrices: Record<string, string>;
  version: string;
  optionVersions: Record<string, string>;
  sector?: CommercialSector;
  costSource?: ProductCostSource;
};
const priceText = (value?: number) =>
  value === undefined ? "" : value.toFixed(2).replace(".", ",");
function message(error: unknown) {
  if (error instanceof ConvexError)
    return typeof error.data === "string"
      ? error.data
      : "Não foi possível salvar. Verifique seu acesso e tente novamente.";
  return "Não foi possível salvar. Tente novamente.";
}
function parsePrice(value: string) {
  const cleaned = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned))
    throw new ConvexError(
      "Informe um preço válido com até duas casas decimais.",
    );
  return Number(cleaned);
}
export function ProductRowEditor({
  product,
  categories,
  credential,
  initiallyEditing = false,
  beforeSave,
  onSaved,
  onCancel,
  onBusyChange,
  saveLabel = "Salvar",
  reviewAvailability = false,
  approvedImageUrl,
  reviewPhoto = false,
  compactReview = false,
}: {
  product: PriceProduct & { commercialSector?: CommercialSector };
  categories: Category[];
  credential: string;
  initiallyEditing?: boolean;
  beforeSave?: () => Promise<void>;
  onSaved?: () => Promise<void>;
  onCancel?: () => void;
  onBusyChange?: (busy: boolean) => void;
  saveLabel?: string;
  reviewAvailability?: boolean;
  approvedImageUrl?: string;
  reviewPhoto?: boolean;
  compactReview?: boolean;
}) {
  const id = useId();
  const compact = compactReview && !!product.origin;
  const availability = useQuery(
    api.catalog.products.availabilityForManagement,
    reviewAvailability
      ? { credential, unit: "matriz", productId: product._id }
      : "skip",
  );
  const [availabilityDraft, setAvailabilityDraft] = useState<{
    choice: string;
    fingerprint: string;
    reason: string;
  } | null>(null);
  const feedback = useCatalogOperationFeedback();
  const edit = useMutation(api.catalog.products.editForManagement);
  const setActive = useMutation(api.catalog.products.setActiveForManagement);
  const [draft, setDraft] = useState<Draft | null>(
    initiallyEditing ? initialDraft : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const costScope = { credential, unit: "matriz", productId: product._id, measure: product.saleUnit ?? "unidade" as const };
  const costDetails = useProductCostOrigins(costScope, draft !== null && !compact);
  const costSource = draft?.costSource ?? costDetails?.source;
  const suggestedSector = draft && suggestCommercialSector(categories.find(category => category._id === draft.categoryId)?.name, draft.name);
  const sector = draft?.sector ?? suggestedSector ?? undefined;
  function initialDraft(): Draft {
    return {
      name: product.name,
      categoryId: product.categoryId,
      origin: product.origin ?? "",
      sector: product.commercialSector,
      description: product.shortDescription ?? product.description ?? "",
      imageUrl: product.imageUrl ?? "",
      basePrice: priceText(product.basePrice ?? product.price),
      optionPrices: Object.fromEntries(
        product.options.map((option) => [option._id, priceText(option.price)]),
      ),
      version: product.version ?? "0",
      optionVersions: Object.fromEntries(
        product.options.map((option) => [option._id, option.version ?? "0"]),
      ),
    };
  }
  const update = (patch: Partial<Draft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));
  async function toggle(active: boolean) {
    setBusy(true);
    setError("");
    feedback.clear();
    try {
      await setActive({
        credential,
        unit: "matriz",
        productId: product._id,
        expectedVersion: product.version ?? "0",
        active,
      });
      feedback.show({
        kind: "success",
        message: active ? "Produto ativado." : "Produto desativado.",
      });
    } catch (error) {
      feedback.show({ kind: "error", message: message(error) });
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!draft) return;
    feedback.clear();
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      if (!draft.origin)
        throw new ConvexError("Selecione a origem do produto.");
      if (reviewAvailability && (!availabilityDraft?.choice || !availability))
        throw new ConvexError(
          "Confirme a disponibilidade da Matriz antes de salvar.",
        );
      const initial = initialDraft();
      // Register the source snapshot before saving, so a corrected issue remains auditable.
      if (beforeSave) await beforeSave();
      await edit({
        credential,
        unit: "matriz",
        productId: product._id,
        expectedVersion: draft.version,
        name: draft.name,
        categoryId: draft.categoryId as Id<"categories">,
        origin: draft.origin,
        ...(!compact && sector ? { commercialSector: sector } : {}),
        ...(!compact && costSource ? { costSource } : {}),
        description: draft.description,
        ...(draft.imageUrl !== initial.imageUrl
          ? { imageUrl: draft.imageUrl }
          : {}),
        ...(!product.hasOptions && draft.basePrice !== initial.basePrice
          ? { basePrice: parsePrice(draft.basePrice) }
          : {}),
        ...(reviewAvailability && availabilityDraft
          ? {
              availability: {
                available: availabilityDraft.choice === "available",
                expectedFingerprint: availabilityDraft.fingerprint,
                reason: availabilityDraft.reason,
              },
            }
          : {}),
        optionPrices: product.options
          .filter(
            (option) =>
              draft.optionPrices[option._id] !==
              initial.optionPrices[option._id],
          )
          .map((option) => ({
            optionId: option._id,
            expectedVersion: draft.optionVersions[option._id],
            price: parsePrice(draft.optionPrices[option._id]),
          })),
      });
      await onSaved?.();
      setDraft(null);
      if (!onSaved)
        feedback.show({ kind: "success", message: "Produto salvo." });
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  return (
    <div className="min-w-0 space-y-3">
      {feedback.node}
      {!initiallyEditing && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
            <Switch
              aria-label={`Ativar ${product.name}`}
              checked={product.active}
              disabled={busy || Boolean(draft)}
              onCheckedChange={toggle}
            />
            {product.active ? "Ativo" : "Inativo"}
          </label>
          <EditIconButton
            label={`Editar ${product.name}`}
            disabled={busy || Boolean(draft)}
            onClick={() => {
              setDraft(initialDraft());
              setError("");
              feedback.clear();
            }}
          />
        </div>
      )}
      {draft && (
        <form
          aria-label={`Edição de ${product.name}`}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
          className={
            compact
              ? "grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"
              : "grid min-w-0 grid-cols-1 gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 sm:grid-cols-2"
          }
        >
          {reviewAvailability && (
            <div className="grid gap-2 sm:col-span-2">
              <label className="grid gap-1 text-sm font-semibold">
                Disponibilidade na Matriz
                <select
                  aria-label="Disponibilidade na Matriz"
                  className="min-h-11 rounded-md border bg-background px-2"
                  disabled={busy || !availability}
                  value={availabilityDraft?.choice ?? ""}
                  onChange={(event) =>
                    setAvailabilityDraft((previous) => ({
                      choice: event.target.value,
                      fingerprint:
                        previous?.fingerprint ?? availability!.fingerprint,
                      reason: previous?.reason ?? "",
                    }))
                  }
                >
                  <option value="">Selecione após conferir</option>
                  <option value="available">Disponível</option>
                  <option value="unavailable">Indisponível</option>
                </select>
              </label>
              {availabilityDraft?.choice === "unavailable" && (
                <label className="grid gap-1 text-sm font-semibold">
                  Motivo da indisponibilidade
                  <Input
                    maxLength={500}
                    disabled={busy}
                    value={availabilityDraft.reason}
                    onChange={(event) =>
                      setAvailabilityDraft({
                        ...availabilityDraft,
                        reason: event.target.value,
                      })
                    }
                  />
                </label>
              )}
              {(availability?.activeCount ?? 0) > 1 && (
                <p className="text-xs text-muted-foreground">
                  Ao salvar, os vínculos duplicados serão consolidados em uma
                  configuração ativa; os registros anteriores serão preservados.
                </p>
              )}
              {availabilityDraft &&
                availability &&
                availabilityDraft.fingerprint !== availability.fingerprint && (
                  <p role="alert" className="text-sm text-destructive">
                    Disponibilidade alterada. Reabra a revisão antes de salvar.
                  </p>
                )}
            </div>
          )}
          {!compact && (
            <>
              <label
                className="min-w-0 space-y-1 text-sm font-semibold sm:col-span-2"
                htmlFor={`${id}-name`}
              >
                Nome
                <Input
                  id={`${id}-name`}
                  className="min-h-11"
                  required
                  maxLength={200}
                  value={draft.name}
                  disabled={busy}
                  onChange={(event) => update({ name: event.target.value })}
                />
              </label>
              <label className="min-w-0 space-y-1 text-sm font-semibold">
                Categoria
                <Select
                  value={draft.categoryId}
                  disabled={busy}
                  onValueChange={(categoryId) => update({ categoryId })}
                >
                  <SelectTrigger
                    aria-label="Categoria do produto"
                    className="min-h-11 w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category._id} value={category._id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              {product.productClass ? <div className="min-w-0 space-y-1 text-sm">
                <p className="font-semibold">Classe do item</p>
                <p>{productClassLabels[product.productClass]}</p>
              </div> : <label className="min-w-0 space-y-1 text-sm font-semibold">
                Origem
                <Select
                  value={draft.origin}
                  disabled={busy}
                  onValueChange={(origin) =>
                    update({ origin: origin as Draft["origin"] })
                  }
                >
                  <SelectTrigger
                    aria-label="Origem do produto"
                    className="min-h-11 w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="produzido">
                      Produção da Alvorada
                    </SelectItem>
                    <SelectItem value="revendido">Revenda</SelectItem>
                    <SelectItem value="misto">Misto</SelectItem>
                  </SelectContent>
                </Select>
              </label>}
              <div className="grid min-w-0 gap-1 text-sm font-semibold sm:col-span-2">
                <label htmlFor={`${id}-sector`}>Setor comercial</label>
                <select id={`${id}-sector`} className="min-h-11 w-full rounded-md border border-[#a6a997] bg-background px-2 dark:border-[#79836d]"
                  aria-describedby={!draft.sector && suggestedSector ? `${id}-sector-suggestion` : undefined}
                  value={sector ?? ""} disabled={busy} onChange={event => update({ sector: event.target.value as CommercialSector })}>
                  <option value="" disabled>Selecionar</option>
                  {Object.entries(commercialSectorLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                {!draft.sector && suggestedSector && <span id={`${id}-sector-suggestion`} className="text-xs font-normal text-muted-foreground">Setor sugerido</span>}
              </div>
              <label
                htmlFor={`${id}-description`}
                className="space-y-1 text-sm font-semibold sm:col-span-2"
              >
                Descrição
                <Input
                  id={`${id}-description`}
                  className="min-h-11"
                  maxLength={2000}
                  value={draft.description}
                  disabled={busy}
                  onChange={(event) =>
                    update({ description: event.target.value })
                  }
                />
              </label>
            </>
          )}
          {(!compact || reviewPhoto) && (
            <>
              <label
                htmlFor={`${id}-image`}
                className="min-w-0 space-y-1 text-sm font-semibold sm:col-span-2"
              >
                Foto (URL)
                <Input
                  id={`${id}-image`}
                  className="min-h-11"
                  inputMode="url"
                  value={draft.imageUrl}
                  disabled={busy}
                  onChange={(event) => update({ imageUrl: event.target.value })}
                />
              </label>
              {approvedImageUrl && approvedImageUrl !== draft.imageUrl && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 sm:col-span-2"
                  disabled={busy}
                  onClick={() => update({ imageUrl: approvedImageUrl })}
                >
                  Usar foto aprovada
                </Button>
              )}
            </>
          )}
          {!compact && (
            <>
              <label className="grid min-w-0 gap-1 text-sm font-semibold sm:col-span-2" htmlFor={`${id}-cost-source`}>
                Fonte do custo
                <select id={`${id}-cost-source`} className="min-h-11 w-full rounded-md border border-[#a6a997] bg-background px-2 dark:border-[#79836d]"
                  value={costSource ?? ""} disabled={busy} onChange={event => update({ costSource: event.target.value as ProductCostSource })}>
                  <option value="" disabled>Selecionar</option>
                  {Object.entries(productCostSourceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              <div className="grid min-w-0 gap-1 sm:col-span-2">
                <label htmlFor={`${id}-cost`} className="text-sm font-semibold">Preço de custo ({costScope.measure === "kg" ? "R$/kg" : "R$/un."})</label>
                <ProductCostValue id={`${id}-cost`} scope={costScope} source={costSource} origins={costDetails?.sources} disabled={busy} />
              </div>
              {!product.hasOptions && (
                <label
                  htmlFor={`${id}-price`}
                  className="space-y-1 text-sm font-semibold"
                >
                  {product.saleUnit === "kg"
                    ? "Preço por kg (R$)"
                    : "Preço (R$)"}
                  <Input
                    id={`${id}-price`}
                    className="min-h-11"
                    inputMode="decimal"
                    value={draft.basePrice}
                    disabled={busy}
                    onChange={(event) =>
                      update({ basePrice: event.target.value })
                    }
                  />
                </label>
              )}
              {product.options.map((option) => (
                <label
                  key={option._id}
                  htmlFor={`${id}-${option._id}`}
                  className="min-w-0 space-y-1 text-sm font-semibold"
                >
                  {option.label} (R$)
                  <Input
                    id={`${id}-${option._id}`}
                    className="min-h-11"
                    inputMode="decimal"
                    value={draft.optionPrices[option._id]}
                    disabled={busy}
                    onChange={(event) =>
                      update({
                        optionPrices: {
                          ...draft.optionPrices,
                          [option._id]: event.target.value,
                        },
                      })
                    }
                  />
                </label>
              ))}
            </>
          )}
          <div
            className={
              initiallyEditing
                ? "sticky bottom-0 flex flex-wrap gap-2 border-t border-border bg-background py-3 sm:col-span-2"
                : "flex flex-wrap gap-2 sm:col-span-2"
            }
          >
            <Button type="submit" disabled={busy} className="min-h-11 flex-1">
              {busy ? "Salvando…" : saveLabel}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              className="min-h-11 flex-1"
              onClick={() => {
                setDraft(null);
                setError("");
                onCancel?.();
              }}
            >
              {initiallyEditing ? "Cancelar edição" : "Cancelar"}
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="break-words text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
