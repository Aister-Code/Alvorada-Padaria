import { useState } from "react";
import { useQuery } from "convex/react";
import { Minus, Plus, Trash2 } from "lucide-react";
import type { CampaignCombo } from "@/convex/catalog/campaignContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OperationalProductPicker } from "@/pages/catalog/_components/OperationalProductPicker";
import { catalogCampaignApi } from "@/pages/catalog/_components/catalogCampaignApi";
import {
  formatCheckoutMoney,
  parseCheckoutMoney,
} from "@/pages/catalog/_components/checkoutPayment";
import { CatalogCampaignProductPicker } from "./CatalogCampaignProductPicker";
import { OperationalDialog } from "./OperationalDialog";

type Component = CampaignCombo["items"][number];
export type CampaignComboDraft = {
  items: Component[];
  priceMode: "sum" | "fixed";
  amount: string;
};
type Product = {
  _id: Id<"products">;
  name: string;
  sellable: boolean;
  documentKey?: string;
  saleUnit?: string;
};

export function CatalogCampaignComboFields({
  credential,
  products,
  draft,
  onChange,
}: {
  credential: string;
  products: readonly Product[] | undefined;
  draft: CampaignComboDraft;
  onChange: (draft: CampaignComboDraft) => void;
}) {
  const [configuring, setConfiguring] = useState<number | null>(null);
  const { items } = draft;
  const selected = configuring === null ? null : items[configuring];
  const quantity = items.reduce((sum, item) => sum + item.input.quantity, 0);
  const quote = useQuery(
    catalogCampaignApi.previewCombo,
    items.length ? { credential, items } : "skip",
  );
  const eligible = products?.filter((product) => product.saleUnit !== "kg");
  const total =
    draft.priceMode === "fixed"
      ? parseCheckoutMoney(draft.amount)
      : quote && quote.every((item) => item !== null)
        ? quote.reduce((sum, item) => sum + item.totalCents, 0)
        : null;

  function changeItem(index: number, item: Component | null) {
    onChange({
      ...draft,
      items: item
        ? items.map((current, position) =>
            position === index ? item : current,
          )
        : items.filter((_, position) => position !== index),
    });
  }

  function add(productId: Id<"products"> | "") {
    if (!productId || items.length >= 40) return;
    const product = eligible?.find((item) => item._id === productId);
    if (!product) return;
    const productKey = product.documentKey ?? String(productId);
    onChange({
      ...draft,
      items: [
        ...items,
        {
          productId,
          input: {
            productKey,
            itemKey: productKey,
            quantity: 1,
            optionKey: null,
            legacySizeIndex: null,
            complements: [],
            upgradeKey: null,
            note: "",
            expectedUnitCents: -1,
            pizza: null,
          },
        },
      ],
    });
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <strong>Itens do combo</strong>
        <span className="text-muted-foreground">
          {quantity} {quantity === 1 ? "unidade" : "unidades"}
        </span>
      </div>
      {!!items.length && (
        <ul className="divide-y rounded-lg border">
          {items.map((item, index) => {
            const pricing = quote?.[index];
            const name =
              pricing?.name ??
              products?.find((product) => product._id === item.productId)
                ?.name ??
              "Produto indisponível";
            const count = item.input.quantity;
            return (
              <li
                key={index}
                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-0.5 px-2 py-1"
              >
                <div className="min-w-0 break-words text-sm">
                  <strong>{name}</strong>
                  {pricing?.option && (
                    <span className="block text-xs text-muted-foreground">
                      {pricing.option}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="link"
                    className="min-h-11 px-0 text-xs"
                    onClick={() => setConfiguring(index)}
                  >
                    {pricing === null ? "Definir opções" : "Configurar"}
                  </Button>
                </div>
                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={`Diminuir quantidade de ${name}`}
                    disabled={count <= 1}
                    onClick={() =>
                      changeItem(index, {
                        ...item,
                        input: { ...item.input, quantity: count - 1 },
                      })
                    }
                  >
                    <Minus aria-hidden />
                  </Button>
                  <span className="min-w-4 text-center text-sm tabular-nums">
                    {count}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={`Aumentar quantidade de ${name}`}
                    disabled={count >= 99}
                    onClick={() =>
                      changeItem(index, {
                        ...item,
                        input: { ...item.input, quantity: count + 1 },
                      })
                    }
                  >
                    <Plus aria-hidden />
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={`Remover ${name}`}
                  onClick={() => changeItem(index, null)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {items.length < 40 && (
        <CatalogCampaignProductPicker
          products={eligible}
          value=""
          onChange={add}
          actionLabel="Adicionar item"
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          Preço do combo
          <select
            className="min-h-11 min-w-0 rounded-md border bg-background px-2"
            value={draft.priceMode}
            onChange={(event) =>
              onChange({
                ...draft,
                priceMode: event.target.value === "fixed" ? "fixed" : "sum",
              })
            }
          >
            <option value="sum">Somar itens</option>
            <option value="fixed">Definir valor</option>
          </select>
        </label>
        {draft.priceMode === "fixed" && (
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Valor do combo
            <Input
              inputMode="decimal"
              placeholder="0,00"
              value={draft.amount}
              onChange={(event) =>
                onChange({ ...draft, amount: event.target.value })
              }
            />
          </label>
        )}
      </div>
      <div className="flex justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
        <span>Total do combo</span>
        <strong aria-live="polite">
          {total === null ? "—" : formatCheckoutMoney(total)}
        </strong>
      </div>
      {!!items.length && quantity < 2 && (
        <p className="text-sm text-muted-foreground">
          O combo precisa de pelo menos 2 unidades.
        </p>
      )}
      {selected && configuring !== null && (
        <OperationalDialog
          open
          title="Configurar item do combo"
          onClose={() => setConfiguring(null)}
          compact
        >
          <OperationalProductPicker
            allowedProductIds={[selected.productId]}
            successMessage={null}
            onInclude={async ([input, ...rest]) => {
              if (!input || rest.length)
                throw new Error("Configure apenas este produto do combo.");
              changeItem(configuring, {
                ...selected,
                input: { ...input, quantity: selected.input.quantity },
              });
              setConfiguring(null);
            }}
          />
        </OperationalDialog>
      )}
    </div>
  );
}
