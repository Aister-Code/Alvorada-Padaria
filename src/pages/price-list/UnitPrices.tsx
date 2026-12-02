import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import { ConvexError } from "convex/values";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import {
  productClassLabels,
  resolveProductClass,
  type ProductClass,
} from "@/convex/catalog/productClassContracts";
import { priceChoices, type PriceProduct } from "./selection";

type CatalogApi = ApiFromModules<{
  products: typeof import("@/convex/catalog/products");
  prices: typeof import("@/convex/catalog/unitProductPrices");
  costs: typeof import("@/convex/catalog/unitProductCosts");
}>;
export const listForUnit = makeFunctionReference<
  "query",
  FunctionArgs<CatalogApi["products"]["listForUnit"]>,
  FunctionReturnType<CatalogApi["products"]["listForUnit"]>
>("catalog/products:listForUnit");
export const compareUnitPrices = makeFunctionReference<
  "query",
  FunctionArgs<CatalogApi["products"]["compareUnitPrices"]>,
  FunctionReturnType<CatalogApi["products"]["compareUnitPrices"]>
>("catalog/products:compareUnitPrices");
const save = makeFunctionReference<
  "mutation",
  FunctionArgs<CatalogApi["prices"]["save"]>
>("catalog/unitProductPrices:save");
type CopyResult = FunctionReturnType<CatalogApi["prices"]["copyFromMatriz"]>;
const copyFromMatriz = makeFunctionReference<
  "mutation",
  FunctionArgs<CatalogApi["prices"]["copyFromMatriz"]>,
  CopyResult
>("catalog/unitProductPrices:copyFromMatriz");
const compareCosts = makeFunctionReference<
  "query",
  FunctionArgs<CatalogApi["costs"]["compareForOwner"]>,
  FunctionReturnType<CatalogApi["costs"]["compareForOwner"]>
>("catalog/unitProductCosts:compareForOwner");
const saveClass = makeFunctionReference<
  "mutation",
  FunctionArgs<CatalogApi["products"]["saveProductClass"]>
>("catalog/products:saveProductClass");

type Scope = { credential: string; unit: string };
const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const amount = (value?: number) => value?.toFixed(2).replace(".", ",") ?? "";
function errorText(error: unknown) {
  return error instanceof ConvexError && typeof error.data === "string"
    ? error.data
    : "Não foi possível salvar. Tente novamente.";
}
function parseAmount(value: FormDataEntryValue | null) {
  const normalized = String(value ?? "")
    .trim()
    .replace(",", ".");
  if (!normalized) return undefined;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized))
    throw new ConvexError("Informe os preços com até duas casas decimais.");
  return Number(normalized);
}

export function CopyUnitPrices({ scope }: { scope: Scope }) {
  const copy = useMutation(copyFromMatriz);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  async function confirm() {
    setBusy(true);
    setError("");
    let copied = 0;
    let cursor: string | null = null;
    try {
      for (;;) {
        const batch: CopyResult = await copy({
          ...scope,
          paginationOpts: { cursor, numItems: 24 },
        });
        copied += batch.copied;
        if (batch.done) break;
        cursor = batch.cursor;
      }
      setResult(
        copied
          ? `${copied} itens receberam preços da Matriz.`
          : "A Filial já tem todos os preços disponíveis para cópia.",
      );
      setOpen(false);
    } catch {
      setError(
        copied
          ? "Parte dos preços foi copiada. Tente novamente para concluir."
          : "Não foi possível copiar os preços. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant="outline"
        className="min-h-11 whitespace-normal"
        onClick={() => {
          setOpen(true);
          setResult("");
        }}
      >
        Copiar preços base da Matriz para Filial
      </Button>
      {result && (
        <p role="status" className="text-sm">
          {result}
        </p>
      )}
      {open && (
        <OperationalDialog
          open
          title="Copiar preços para a Filial"
          onClose={() => {
            if (!busy) setOpen(false);
          }}
        >
          <div className="space-y-3 p-4">
            <p>
              Preenche os preços de venda e das opções que ainda faltam em{" "}
              {operationalUnitLabel(scope.unit)}. Os preços locais e os custos
              permanecem como estão.
            </p>
            {error && <p role="alert">{error}</p>}
            <Button disabled={busy} onClick={() => void confirm()}>
              {busy ? "Copiando…" : "Confirmar cópia"}
            </Button>
          </div>
        </OperationalDialog>
      )}
    </>
  );
}

export function EditUnitPrice({
  scope,
  product,
  onClose,
}: {
  scope: Scope;
  product: PriceProduct & {
    localPriceVersion?: number;
    legacySizeLabels?: string[];
  };
  onClose: () => void;
}) {
  const write = useMutation(save);
  const [version] = useState(product.localPriceVersion ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sizes = product.legacySizeLabels ?? [];
  const hasBase = !product.hasOptions || sizes.length > 0;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const basePrice = hasBase ? parseAmount(data.get("base")) : undefined;
      const options = product.options.flatMap((option) => {
        const price = parseAmount(data.get(option._id));
        return price === undefined ? [] : [{ optionId: option._id, price }];
      });
      const legacySizes = sizes.length
        ? sizes.map((label, index) => {
            const extraPrice = parseAmount(data.get(`size-${index}`));
            if (extraPrice === undefined)
              throw new ConvexError(
                "Informe o acréscimo de cada opção. Use zero quando não houver acréscimo.",
              );
            return { label, extraPrice };
          })
        : undefined;
      if (basePrice === undefined && !options.length)
        throw new ConvexError("Informe pelo menos um preço de venda.");
      await write({
        ...scope,
        productId: product._id,
        expectedVersion: version,
        basePrice,
        options,
        legacySizes,
      });
      onClose();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title="Preços de venda"
      subtitle={`${product.name} · ${operationalUnitLabel(scope.unit)}`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="space-y-3 p-4" onSubmit={submit}>
        {product.options.map((option) => (
          <label key={option._id} className="grid gap-1">
            {option.label} · Venda (R$)
            <Input
              name={option._id}
              inputMode="decimal"
              defaultValue={version ? amount(option.price) : ""}
            />
          </label>
        ))}
        {hasBase && (
          <label className="grid gap-1">
            Preço de venda (R$)
            <Input
              name="base"
              inputMode="decimal"
              defaultValue={version ? amount(product.basePrice) : ""}
            />
          </label>
        )}
        {sizes.map((label, index) => (
          <label key={label} className="grid gap-1">
            {label} · Acréscimo (R$)
            <Input
              name={`size-${index}`}
              inputMode="decimal"
              defaultValue={
                version ? amount(product.legacySizes?.[index]?.extraPrice) : ""
              }
            />
          </label>
        ))}
        {error && <p role="alert">{error}</p>}
        <Button
          type="submit"
          disabled={busy || (!hasBase && !product.options.length)}
        >
          Salvar preços
        </Button>
      </form>
    </OperationalDialog>
  );
}

export function UnitPriceComparison({
  first,
  second,
  unit,
}: {
  first: PriceProduct;
  second: PriceProduct;
  unit: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        { product: first, label: "Matriz" },
        { product: second, label: operationalUnitLabel(unit) },
      ].map(({ product, label }) => {
        const choices = priceChoices(product);
        return (
          <div key={label} className="rounded-md border p-2">
            <h3 className="font-semibold">{label}</h3>
            {choices.length ? (
              choices.map((choice) => (
                <p
                  key={choice.optionId ?? choice.legacySizeIndex ?? "base"}
                  className="text-sm"
                >
                  {choice.label && `${choice.label} · `}
                  {currency.format(choice.price)}
                </p>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                Preço indisponível
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function UnitCostComparison({
  scope,
  product,
  onClose,
}: {
  scope: Scope;
  product: PriceProduct;
  onClose: () => void;
}) {
  const costs = useQuery(compareCosts, {
    ...scope,
    productId: product._id,
    measure: product.saleUnit ?? "unidade",
  });
  return (
    <OperationalDialog
      open
      title="Custos por unidade"
      subtitle={product.name}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-3 p-4">
        {costs ? (
          (["matriz", "filial"] as const).map((key) => {
            const data = costs[key];
            const cents = data.source
              ? data.sources[data.source].cents
              : undefined;
            return (
              <div key={key} className="rounded-md border p-2">
                <h3 className="font-semibold">
                  {key === "matriz"
                    ? "Matriz"
                    : operationalUnitLabel(scope.unit)}
                </h3>
                <p>
                  {cents === undefined
                    ? "Sem custo cadastrado"
                    : currency.format(cents / 100)}
                </p>
              </div>
            );
          })
        ) : (
          <p role="status">Carregando custos…</p>
        )}
      </div>
    </OperationalDialog>
  );
}

export function ProductClassEditor({
  categories,
  credential,
  product,
  onClose,
}: {
  categories: { _id: PriceProduct["categoryId"]; name: string }[];
  credential: string;
  product?: PriceProduct;
  onClose: () => void;
}) {
  const write = useMutation(saveClass);
  const [kind, setKind] = useState<ProductClass | "">(
    product ? (resolveProductClass(product) ?? "") : "",
  );
  const [internal, setInternal] = useState(product?.internalSale ?? false);
  const [version] = useState(product?.version ?? "0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!kind) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await write({
        credential,
        unit: "matriz",
        productId: product?._id,
        expectedVersion: version,
        productClass: kind,
        internalSale: kind === "supply" && internal,
        name: String(data.get("name") ?? ""),
        categoryId: String(data.get("category")) as PriceProduct["categoryId"],
        saleUnit: data.get("measure") === "kg" ? "kg" : "unidade",
      });
      onClose();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }
  const control =
    "min-h-11 w-full rounded-md border border-input bg-background px-2";
  return (
    <OperationalDialog
      open
      title={product ? "Editar cadastro do item" : "Novo item"}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="space-y-3 p-4" onSubmit={submit}>
        <label className="grid gap-1">
          Nome
          <Input
            name="name"
            required
            maxLength={200}
            defaultValue={product?.name}
          />
        </label>
        <label className="grid gap-1">
          Categoria
          <select
            name="category"
            className={control}
            required
            defaultValue={product?.categoryId ?? ""}
          >
            <option value="">Selecionar</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Classe do item
          <select
            className={control}
            required
            value={kind}
            onChange={(event) =>
              setKind(event.target.value as ProductClass | "")
            }
          >
            <option value="">Selecionar</option>
            {Object.entries(productClassLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Unidade de medida
          <select
            name="measure"
            className={control}
            defaultValue={product?.saleUnit ?? "unidade"}
          >
            <option value="unidade">Unidade</option>
            <option value="kg">Quilograma</option>
          </select>
        </label>
        {kind === "supply" && (
          <label className="flex items-center gap-2">
            <Switch checked={internal} onCheckedChange={setInternal} />
            Vender avulso no Balcão e PDV
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <Button type="submit" disabled={busy}>
          Salvar cadastro
        </Button>
      </form>
    </OperationalDialog>
  );
}
