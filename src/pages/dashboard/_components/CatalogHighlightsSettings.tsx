import {
  CatalogPinSettingsAccess,
  type CatalogPinSettingsProps,
} from "./CatalogPinSettingsAccess";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { Tag, Trash2Icon } from "lucide-react";
import { CatalogSettingsSection } from "./CatalogSettingsSection";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type {
  HighlightsConfig,
  ManualHighlightTag,
} from "@/convex/catalog/highlightsUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function CatalogHighlightsSettings({
  operatorId,
  collapsible,
}: {
  operatorId: string;
  collapsible?: boolean;
}) {
  return (
    <CatalogPinSettingsAccess operatorId={operatorId}>
      {(props) => <Settings {...props} collapsible={collapsible} />}
    </CatalogPinSettingsAccess>
  );
}
function Settings({
  access,
  isCurrent,
  collapsible,
}: CatalogPinSettingsProps & { collapsible?: boolean }) {
  const settings = useQuery(api.catalog.highlights.get, {});
  const products = useQuery(api.catalog.list.listProducts, {});
  const save = useMutation(api.catalog.highlights.save);
  const startCounting = useMutation(api.catalog.highlights.startCounting);
  const [draft, setDraft] = useState<HighlightsConfig | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [selectedTag, setSelectedTag] =
    useState<ManualHighlightTag>("promocao");

  useEffect(() => {
    if (settings && !dirty)
      setDraft({
        ...settings,
        categoryLimits: settings.categories.map(({ categoryId, limit }) => ({
          categoryId,
          limit,
        })),
      });
  }, [settings, dirty]);
  const update = (patch: Partial<HighlightsConfig>) => {
    setDirty(true);
    setDraft((current) => (current ? { ...current, ...patch } : current));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    try {
      await save({
        ...access,
        pinHash: `pin_${pin}`,
        categoryLimits: draft.categoryLimits.map((item) => ({
          ...item,
          categoryId: item.categoryId as Id<"categories">,
        })),
        manualTags: draft.manualTags.map((item) => ({
          ...item,
          productId: item.productId as Id<"products">,
        })),
      });
      if (!isCurrent()) return;
      setDirty(false);
      setPin("");
      toast.success("Destaques atualizados");
    } catch (error) {
      if (!isCurrent()) return;
      toast.error(
        error instanceof Error ? error.message : "Não foi possível salvar.",
      );
    } finally {
      if (isCurrent()) setBusy(false);
    }
  };
  const activate = async () => {
    if (!settings) return;
    setBusy(true);
    try {
      await startCounting({
        ...access,
        pinHash: `pin_${pin}`,
        action: settings.mode === "demo" ? "start" : "restart",
      });
      if (!isCurrent()) return;
      setPin("");
      toast.success(
        settings.mode === "demo"
          ? "Contagem real iniciada"
          : "Contagem reiniciada",
      );
    } catch (error) {
      if (!isCurrent()) return;
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível iniciar a contagem.",
      );
    } finally {
      if (isCurrent()) setBusy(false);
    }
  };
  const categories = settings?.categories ?? [];
  const availableProducts = (products ?? []).filter((product) =>
    categories.some((category) => category.categoryId === product.categoryId),
  );
  const names = new Map(
    availableProducts.map((product) => [product._id as string, product.name]),
  );
  const categoryNames = new Map(
    categories.map((category) => [
      category.categoryId as string,
      category.name,
    ]),
  );
  const limitFor = (categoryId: string) =>
    draft?.categoryLimits.find((item) => item.categoryId === categoryId)
      ?.limit ?? 0;
  const manualCount = (categoryId: string) =>
    (draft?.manualTags ?? []).filter(
      (item) =>
        availableProducts.find((product) => product._id === item.productId)
          ?.categoryId === categoryId,
    ).length;
  const canAdd = availableProducts.filter(
    (product) =>
      !draft?.manualTags.some((item) => item.productId === product._id) &&
      manualCount(product.categoryId) < limitFor(product.categoryId),
  );
  const startedAt = settings?.startedAt
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Manaus",
      }).format(new Date(settings.startedAt))
    : null;

  return (
    <CatalogSettingsSection
      id="catalog-highlights"
      title="Destaques e tags"
      icon={Tag}
      disclosure={collapsible ? "page" : undefined}
    >
      {!settings || !draft || !products ? (
        <p className="mt-4 text-sm">Carregando destaques…</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <p className="text-sm font-medium">
            {settings.mode === "demo"
              ? "Modo demonstração"
              : "Contagem real ativada"}
          </p>
          <p className="text-sm text-muted-foreground">
            {settings.mode === "demo"
              ? "Os destaques são exemplos para começar. Inicie a contagem real quando a padaria entrar em operação."
              : `Contando desde ${startedAt}, no horário da loja. “Mais pedido” considera a quantidade em vendas pagas.`}
          </p>
          <fieldset disabled={busy} className="space-y-4">
            <fieldset className="space-y-3 rounded-lg border p-3">
              <legend className="px-1 text-sm font-medium">
                Quantidade por categoria
              </legend>
              <p className="text-sm text-muted-foreground">
                Até dois destaques com cinco ou mais produtos; um nas categorias
                menores.
              </p>
              {categories.map((category) => (
                <div
                  key={category.categoryId}
                  className="flex items-center gap-3"
                >
                  <label
                    className="min-w-0 flex-1 text-sm"
                    htmlFor={`highlight-limit-${category.categoryId}`}
                  >
                    {category.name}
                    <span className="block text-xs text-muted-foreground">
                      {category.productCount} produtos
                    </span>
                  </label>
                  <Select
                    value={String(limitFor(category.categoryId))}
                    disabled={busy || category.maximum === 0}
                    onValueChange={(value) =>
                      update({
                        categoryLimits: draft.categoryLimits.map((item) =>
                          item.categoryId === category.categoryId
                            ? { ...item, limit: Number(value) }
                            : item,
                        ),
                      })
                    }
                  >
                    <SelectTrigger
                      id={`highlight-limit-${category.categoryId}`}
                      className="w-20"
                      aria-label={`Destaques em ${category.name}`}
                    >
                      <SelectValue>
                        {String(limitFor(category.categoryId))}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from(
                        { length: category.maximum + 1 },
                        (_, limit) => (
                          <SelectItem key={limit} value={String(limit)}>
                            {limit}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </fieldset>
            <fieldset className="space-y-3 rounded-lg border p-3">
              <legend className="px-1 text-sm font-medium">
                Promoção e Novidade
              </legend>
              <p className="text-sm text-muted-foreground">
                Escolha as tags manuais. Elas ocupam uma das vagas da categoria.
              </p>
              {draft.manualTags.map((item) => (
                <div key={item.productId} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 text-sm">
                    {names.get(item.productId) ?? "Produto indisponível"}
                  </span>
                  <Select
                    value={item.tag}
                    disabled={busy}
                    onValueChange={(tag) =>
                      update({
                        manualTags: draft.manualTags.map((entry) =>
                          entry.productId === item.productId
                            ? { ...entry, tag: tag as ManualHighlightTag }
                            : entry,
                        ),
                      })
                    }
                  >
                    <SelectTrigger
                      className="w-32"
                      aria-label={`Tag de ${names.get(item.productId) ?? "produto"}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="promocao">Promoção</SelectItem>
                      <SelectItem value="novidade">Novidade</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover tag de ${names.get(item.productId) ?? "produto"}`}
                    onClick={() =>
                      update({
                        manualTags: draft.manualTags.filter(
                          (entry) => entry.productId !== item.productId,
                        ),
                      })
                    }
                  >
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
              ))}
              <Select
                value={selectedProduct}
                disabled={busy || canAdd.length === 0}
                onValueChange={setSelectedProduct}
              >
                <SelectTrigger
                  className="w-full"
                  aria-label="Produto para tag manual"
                >
                  <SelectValue placeholder="Escolher produto" />
                </SelectTrigger>
                <SelectContent>
                  {canAdd.map((product) => (
                    <SelectItem key={product._id} value={product._id}>
                      {product.name} · {categoryNames.get(product.categoryId)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex gap-2">
                <Select
                  value={selectedTag}
                  disabled={busy}
                  onValueChange={(value) =>
                    setSelectedTag(value as ManualHighlightTag)
                  }
                >
                  <SelectTrigger className="flex-1" aria-label="Tag manual">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="promocao">Promoção</SelectItem>
                    <SelectItem value="novidade">Novidade</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    !canAdd.some((product) => product._id === selectedProduct)
                  }
                  onClick={() => {
                    update({
                      manualTags: [
                        ...draft.manualTags,
                        { productId: selectedProduct, tag: selectedTag },
                      ],
                    });
                    setSelectedProduct("");
                  }}
                >
                  Adicionar tag
                </Button>
              </div>
            </fieldset>
            <label htmlFor="catalog-highlights-pin" className="block text-sm">
              Confirme seu PIN
              <Input
                id="catalog-highlights-pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={(event) => setPin(event.target.value)}
              />
            </label>
            <Button type="submit" disabled={!dirty || !pin}>
              Salvar destaques
            </Button>
            <div className="space-y-2 border-t pt-4">
              <p className="text-sm text-muted-foreground">
                {settings.mode === "demo"
                  ? "Ao iniciar, as tags demonstrativas saem. Os exemplos ficam sem tags nas categorias ainda sem vendas."
                  : "Reiniciar usa uma nova data de início. Pedidos e vendas são preservados."}
              </p>
              {dirty && (
                <p className="text-sm">
                  Salve os ajustes antes de iniciar ou reiniciar.
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={!pin || dirty}
                onClick={activate}
              >
                {settings.mode === "demo"
                  ? "Iniciar contagem real"
                  : "Reiniciar contagem"}
              </Button>
            </div>
          </fieldset>
          <p className="text-xs text-muted-foreground">
            Os ajustes valem para novas aberturas do cardápio.
          </p>
        </form>
      )}
    </CatalogSettingsSection>
  );
}
