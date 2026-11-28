import { useId, useRef, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Id } from "@/convex/_generated/dataModel";
import { normalizeSearchText } from "@/convex/textSearch";
import { CatalogChoiceMarker } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { CatalogSearchField } from "@/pages/catalog/_components/CatalogSearchField";
import { OperationalDialog } from "./OperationalDialog";

type ProductId = Id<"products">;
type Product = { _id: ProductId; name: string; sellable: boolean };

export function CatalogCampaignProductPicker({
  products,
  value,
  onChange,
  actionLabel,
}: {
  products: readonly Product[] | undefined;
  value: ProductId | "";
  onChange: (product: ProductId | "") => void;
  actionLabel?: string;
}) {
  const labelId = useId();
  const valueId = useId();
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const eligible = products?.filter((product) => product.sellable);
  const selection = eligible?.find((product) => product._id === value);
  const label = value
    ? (selection?.name ??
      (products ? "Produto indisponível" : "Carregando produto…"))
    : "Escolha o produto";
  const term = normalizeSearchText(search);
  const options = term
    ? eligible?.filter((product) =>
        normalizeSearchText(product.name).includes(term),
      )
    : eligible;
  const select = (product: ProductId | "") => {
    onChange(product);
    setOpen(false);
  };

  return (
    <div className="grid min-w-0 gap-1 text-sm font-medium">
      {!actionLabel && <span id={labelId}>Ao tocar</span>}
      <Button
        type="button"
        variant="outline"
        className={
          actionLabel
            ? "min-h-11 justify-self-start"
            : "h-auto min-h-11 w-full min-w-0 justify-between whitespace-normal text-left"
        }
        aria-labelledby={actionLabel ? valueId : `${labelId} ${valueId}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setSearch("");
          setOpen(true);
        }}
      >
        {actionLabel && <Plus aria-hidden />}
        <span id={valueId} className="min-w-0 [overflow-wrap:anywhere]">
          {actionLabel ?? label}
        </span>
        {!actionLabel && (
          <ChevronDown aria-hidden className="text-muted-foreground" />
        )}
      </Button>
      <OperationalDialog
        open={open}
        title="Escolha o produto"
        onClose={() => setOpen(false)}
        compact
      >
        <div className="sticky top-0 z-10 bg-[#fffdfa] py-1 dark:bg-card">
          <CatalogSearchField
            ariaLabel="Buscar produto"
            placeholder="Buscar produto"
            fullWidth
            value={search}
            onValueChange={(value) => {
              setSearch(value);
              const body = list.current?.closest<HTMLElement>(
                "[data-operational-dialog-body]",
              );
              if (body) body.scrollTop = 0;
            }}
          />
        </div>
        <div ref={list}>
          {!term && value && (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 scroll-mt-16"
              onClick={() => select("")}
            >
              Limpar seleção
            </Button>
          )}
          {options?.length ? (
            <ul className="divide-y">
              {options.map((product) => (
                <li key={product._id}>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-pressed={value === product._id}
                    className="h-auto min-h-11 w-full min-w-0 scroll-mt-16 justify-between gap-3 whitespace-normal px-2 text-left"
                    onClick={() => select(product._id)}
                  >
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      {product.name}
                    </span>
                    <CatalogChoiceMarker active={value === product._id} />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p
              role="status"
              className="px-2 py-3 text-sm text-muted-foreground"
            >
              {options ? "Nenhum produto encontrado." : "Carregando produtos…"}
            </p>
          )}
        </div>
      </OperationalDialog>
    </div>
  );
}
