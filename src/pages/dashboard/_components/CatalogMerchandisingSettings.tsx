import {
  CatalogPinSettingsAccess,
  type CatalogPinSettingsProps,
} from "./CatalogPinSettingsAccess";
import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ListOrdered,
  Trash2Icon,
} from "lucide-react";
import { CatalogSettingsSection } from "./CatalogSettingsSection";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import {
  getMerchandisingProductKey,
  isValidMerchandising,
  MAX_CATALOG_PRIORITIES,
  type CatalogMerchandising,
} from "@/convex/catalog/merchandisingUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CatalogChoiceMarker } from "@/pages/catalog/_components/CatalogChoicePrimitives";

type PriorityField = "dayPriorityKeys" | "nightPriorityKeys";

export default function CatalogMerchandisingSettings({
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
  const settings = useQuery(api.catalog.attendance.getMerchandising, {});
  const products = useQuery(api.catalog.list.listProducts, {});
  const categories = useQuery(api.catalog.categories.list, {});
  const save = useMutation(api.catalog.attendance.saveMerchandising);
  const [draft, setDraft] = useState<CatalogMerchandising | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pin, setPin] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings && !dirty) setDraft(settings);
  }, [settings, dirty]);

  const update = (patch: Partial<CatalogMerchandising>) => {
    setDirty(true);
    setDraft((current) => (current ? { ...current, ...patch } : current));
  };
  const move = (field: PriorityField, index: number, delta: number) => {
    if (!draft) return;
    const keys = [...draft[field]];
    const target = index + delta;
    if (target < 0 || target >= keys.length) return;
    [keys[index], keys[target]] = [keys[target], keys[index]];
    update({ [field]: keys });
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft || !isValidMerchandising(draft)) {
      toast.error(
        "Informe horários diferentes e até oito produtos sem repetição por período.",
      );
      return;
    }
    setSaving(true);
    try {
      const saved = await save({
        ...access,
        pinHash: `pin_${pin}`,
        merchandising: draft,
      });
      if (!isCurrent()) return;
      setDraft(saved);
      setPin("");
      setDirty(false);
      toast.success("Organização do cardápio atualizada");
    } catch (error) {
      if (!isCurrent()) return;
      toast.error(
        error instanceof Error ? error.message : "Não foi possível salvar.",
      );
    } finally {
      if (isCurrent()) setSaving(false);
    }
  };

  const availableProducts = (products ?? []).flatMap((product) => {
    const category = categories?.find(
      (item) => item._id === product.categoryId,
    );
    return category
      ? [
          {
            key: getMerchandisingProductKey(product),
            name: `${product.name} · ${category.name}`,
          },
        ]
      : [];
  });
  const names = new Map(
    availableProducts.map((product) => [product.key, product.name]),
  );

  return (
    <CatalogSettingsSection
      id="catalog-merchandising"
      title="Organização do cardápio"
      icon={ListOrdered}
      disclosure={collapsible ? "page" : undefined}
    >
      <p className="mt-1 text-sm text-muted-foreground">
        Escolha os exemplos de dia e à noite. Padaria e Pizzas alternam entre as
        linhas conforme o período; os produtos continuam disponíveis.
      </p>
      {!draft || !products || !categories ? (
        <p className="mt-4 text-sm">Carregando organização…</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <fieldset disabled={saving} className="space-y-4">
            <Button
              type="button"
              variant="ghost"
              aria-pressed={draft.enabled}
              onClick={() => update({ enabled: !draft.enabled })}
              className="gap-2"
            >
              <CatalogChoiceMarker active={draft.enabled} />
              Organização por horário {draft.enabled ? "ativada" : "desativada"}
            </Button>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm" htmlFor="catalog-day-start">
                Início do dia
                <Input
                  id="catalog-day-start"
                  type="time"
                  required
                  value={draft.dayStartsAt}
                  onChange={(event) =>
                    update({ dayStartsAt: event.target.value })
                  }
                />
              </label>
              <label className="block text-sm" htmlFor="catalog-night-start">
                Início da noite
                <Input
                  id="catalog-night-start"
                  type="time"
                  required
                  value={draft.nightStartsAt}
                  onChange={(event) =>
                    update({ nightStartsAt: event.target.value })
                  }
                />
              </label>
            </div>
            <p className="text-sm text-muted-foreground">
              Horário local da loja. Cada período termina quando o próximo
              começa.
            </p>
            {(
              [
                ["dayPriorityKeys", "Destaques do dia"],
                ["nightPriorityKeys", "Destaques da noite"],
              ] as const
            ).map(([field, title]) => (
              <fieldset key={field} className="space-y-3 rounded-lg border p-3">
                <legend className="px-1 text-sm font-medium">{title}</legend>
                <ol className="space-y-2">
                  {draft[field].map((key, index) => {
                    const name = names.get(key) ?? "Produto indisponível";
                    return (
                      <li key={key} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 text-sm">
                          {index + 1}. {name}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={saving || index === 0}
                          aria-label={`Mover ${name} acima em ${title}`}
                          onClick={() => move(field, index, -1)}
                        >
                          <ChevronUpIcon className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={saving || index === draft[field].length - 1}
                          aria-label={`Mover ${name} abaixo em ${title}`}
                          onClick={() => move(field, index, 1)}
                        >
                          <ChevronDownIcon className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={saving}
                          aria-label={`Retirar ${name} de ${title}`}
                          onClick={() =>
                            update({
                              [field]: draft[field].filter(
                                (selected) => selected !== key,
                              ),
                            })
                          }
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      </li>
                    );
                  })}
                </ol>
                <Select
                  value=""
                  disabled={
                    saving || draft[field].length >= MAX_CATALOG_PRIORITIES
                  }
                  onValueChange={(key) => {
                    if (
                      !draft[field].includes(key) &&
                      draft[field].length < MAX_CATALOG_PRIORITIES
                    ) {
                      update({ [field]: [...draft[field], key] });
                    }
                  }}
                >
                  <SelectTrigger
                    className="w-full"
                    aria-label={`Adicionar produto em ${title}`}
                  >
                    <SelectValue placeholder="Adicionar produto" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableProducts
                      .filter((product) => !draft[field].includes(product.key))
                      .map((product) => (
                        <SelectItem key={product.key} value={product.key}>
                          {product.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Até oito exemplos prioritários, respeitando os limites por
                  categoria. Na contagem real, as vendas definem “Mais pedido”.
                </p>
              </fieldset>
            ))}
            <label
              className="block text-sm"
              htmlFor="catalog-merchandising-pin"
            >
              Confirme seu PIN para salvar
              <Input
                id="catalog-merchandising-pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                required
                value={pin}
                onChange={(event) => setPin(event.target.value)}
              />
            </label>
          </fieldset>
          <p className="text-sm text-muted-foreground">
            As mudanças valem para novas aberturas do cardápio.
          </p>
          <Button type="submit" disabled={saving || !dirty || !pin}>
            {saving ? "Salvando…" : "Salvar organização"}
          </Button>
        </form>
      )}
    </CatalogSettingsSection>
  );
}
