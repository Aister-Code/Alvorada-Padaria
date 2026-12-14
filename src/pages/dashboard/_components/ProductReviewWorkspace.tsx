import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "convex/react";
import { ChevronDown } from "lucide-react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  commercialSectorLabels, productCostSourceLabels, productReviewPhotoLimit, reviewPriceValid,
  suggestCommercialSector, type ProductCostSource, type ReviewProductFields,
} from "@/convex/catalog/productReviewContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localConvexProxyTarget, resolveConvexClientUrl } from "@/components/providers/convexUrl";
import { parseCheckoutMoney } from "@/pages/catalog/_components/checkoutPayment";
import { useClientRequests } from "@/pages/clientes/clientRequests";
import { OperationalDialog } from "./OperationalDialog";
import { OperationalPageGuide } from "./OperationalPageGuide";
import { OperationalActionReadBoundary } from "./OperationalActionReadBoundary";
import { ProductCostValue, useProductCostOrigins } from "../../price-list/ProductCostOrigin";

type Scope = { credential: string; unit: string };
type Detail = FunctionReturnType<typeof api.catalog.products.reviewDetail>;
type Category = FunctionReturnType<typeof api.catalog.list.listCategories>[number];
type Photo = NonNullable<ReviewProductFields["photo"]>;
type ImageMime = "image/jpeg" | "image/png" | "image/webp";
const fieldAppearance = "min-h-11 border-[#a6a997] bg-background dark:border-[#79836d] dark:bg-background";
const select = `w-full min-w-0 rounded-md border px-2 pr-6 text-base ${fieldAppearance}`;
const money = (value: number | undefined) => value?.toFixed(2).replace(".", ",") ?? "";
const cents = (value: string) => parseCheckoutMoney(value) ?? undefined;
const amount = (value: string) => {
  const parsed = cents(value);
  return parsed === undefined ? undefined : parsed / 100;
};
const errorText = (error: unknown, fallback: string) =>
  error instanceof ConvexError && typeof error.data === "string" ? error.data : fallback;

const origins: Record<NonNullable<ReviewProductFields["origin"]>, string> = {
  produzido: "Produção própria", revendido: "Revenda", misto: "Misto",
};

export function ProductReviewWorkspace({ scope, onClose, initialProductId, onBusyChange, inline = false }: {
  scope: Scope; onClose: () => void; initialProductId?: Id<"products">; inline?: boolean; onBusyChange?: (busy: boolean) => void;
}) {
  return <OperationalActionReadBoundary fallback={<OperationalDialog inline={inline} open title="Revisões de cadastro" onClose={onClose}>
    <p role="alert">Não foi possível consultar as revisões. Feche e tente novamente.</p>
  </OperationalDialog>}>
    <ReviewQueue scope={scope} onClose={onClose} initialProductId={initialProductId} inline={inline} onBusyChange={onBusyChange} />
  </OperationalActionReadBoundary>;
}

function ReviewQueue({ scope, onClose, initialProductId, inline, onBusyChange }: {
  scope: Scope; onClose: () => void; initialProductId?: Id<"products">; inline: boolean; onBusyChange?: (busy: boolean) => void;
}) {
  const queue = useQuery(api.catalog.products.reviewQueue, scope);
  const categories = useQuery(api.catalog.list.listCategories);
  const [id, setId] = useState(initialProductId);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState(10);
  const [busy, setBusy] = useState(false);
  const [footerHost, setFooterHost] = useState<HTMLDivElement | null>(null);
  const reportBusy = useCallback((value: boolean) => {
    setBusy(value);
    onBusyChange?.(value);
  }, [onBusyChange]);
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const detail = useQuery(api.catalog.products.reviewDetail, id ? { ...scope, productId: id } : "skip");
  const searchKey = search.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
  const filtered = queue?.filter(row =>
    row.name.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "").includes(searchKey));
  const notes = queue?.find(row => row.id === id)?.notes;
  function changeProduct(next?: Id<"products">) {
    setNotice("");
    setId(next);
  }
  function approve() {
    const index = filtered?.findIndex(row => row.id === id) ?? -1;
    const next = index < 0 ? filtered?.find(row => row.id !== id) : filtered?.[index + 1];
    setId(next?.id);
    setNotice(next ? "Cadastro aprovado. Próximo produto aberto." : "Cadastro aprovado.");
  }
  return <OperationalDialog inline={inline} open abovePage compact placement="bottom" title={id ? "Revisar cadastro" : "Revisões de cadastro"}
    subtitle="Matriz" busy={busy}
    onClose={() => id ? changeProduct() : onClose()}
    footer={!inline && id && detail && categories ? <div ref={setFooterHost} /> : undefined}
    headerActions={<OperationalPageGuide title="Revisões de cadastro" guideId="productReviews" unit={scope.unit} />}>
    {notice && <p role="status" className="mb-2 text-sm text-muted-foreground">{notice}</p>}
    {id ? detail && categories ? (
      <ReviewEditor key={id + ":" + refresh} scope={scope} productId={id} live={detail} categories={categories}
        notes={notes} onApproved={approve} onBack={() => changeProduct()} reportBusy={reportBusy}
        onReload={() => setRefresh(value => value + 1)} footerHost={footerHost} inline={inline} />
    ) : <p role="status">Carregando cadastro…</p> : (
      <section className="grid gap-3">
        <label className="grid gap-1 text-sm font-medium">Buscar produto
          <Input type="search" className={fieldAppearance} value={search} onChange={event => { setSearch(event.target.value); setShow(10); }} />
        </label>
        {!filtered ? <p role="status">Carregando revisões…</p> : <>
          <p className="text-sm text-muted-foreground" role="status">
            {filtered.length} {filtered.length === 1 ? "cadastro pendente" : "cadastros pendentes"}
          </p>
          <ul className="divide-y divide-border">
            {filtered.slice(0, show).map(row => <li key={row.id}>
              <Button type="button" variant="ghost" className="grid h-auto min-h-12 w-full justify-start whitespace-normal px-2 py-2 text-left"
                onClick={() => changeProduct(row.id)}>
                <strong>{row.name}</strong>
                {row.draft && <small>Rascunho salvo</small>}
                {row.notes[0] && <small className="text-muted-foreground">{row.notes[0]}</small>}
              </Button>
            </li>)}
          </ul>
          {filtered.length > show && <Button type="button" variant="outline" onClick={() => setShow(value => value + 10)}>Ver mais produtos</Button>}
        </>}
        {inline && <Button type="button" variant="ghost" onClick={onClose}>Fechar revisões</Button>}
      </section>
    )}
  </OperationalDialog>;
}

type Missing = { field: string; label: string };
function ReviewEditor({ scope, productId, live, categories, notes, onApproved, onBack, reportBusy, onReload, footerHost, inline }: {
  scope: Scope; productId: Id<"products">; live: Detail; categories: Category[]; notes?: string[];
  onApproved: () => void; onBack: () => void; reportBusy: (busy: boolean) => void; onReload: () => void;
  footerHost: HTMLDivElement | null; inline: boolean;
}) {
  const transport = useClientRequests();
  const formRef = useRef<HTMLFormElement>(null);
  const pendingToggleRef = useRef<HTMLButtonElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const initial = useRef(live).current;
  const [draftVersion, setDraftVersion] = useState(initial.draftVersion);
  const [draft, setDraft] = useState(initial.fields);
  const [sale, setSale] = useState(money(initial.fields.basePrice));
  const [costSelection, setCostSelection] = useState<ProductCostSource | "" | undefined>();
  const costScope = { ...scope, productId, measure: draft.saleUnit ?? "unidade" as const };
  const costDetails = useProductCostOrigins(costScope);
  const hasSavedDraft = initial.draftVersion > 0 && !initial.staleDraft;
  const source = (costSelection ?? (hasSavedDraft ? draft.costSource : costDetails?.source ?? draft.costSource)) || undefined;
  const costOrigin = source ? costDetails?.sources[source] : undefined;
  const suggestedSector = suggestCommercialSector(categories.find(row => row._id === draft.categoryId)?.name, draft.name);
  const sector = draft.sector ?? suggestedSector;
  const [prices, setPrices] = useState(() => Object.fromEntries(initial.fields.optionPrices.map(row => [row.optionId, money(row.price)])));
  const [photoUrl, setPhotoUrl] = useState(initial.photoUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pulsing, setPulsing] = useState<string>();
  const [pendingOpen, setPendingOpen] = useState(false);
  const lock = useRef(false);
  const labelId = useId();
  const stale = live.fingerprint !== initial.fingerprint || live.draftVersion > draftVersion;
  const hasPhoto = Boolean(photoUrl);
  const update = (patch: Partial<ReviewProductFields>) => setDraft(previous => ({ ...previous, ...patch }));
  const missing: Missing[] = [];
  if (!draft.name.trim()) missing.push({ field: "name", label: "Nome" });
  if (!draft.categoryId) missing.push({ field: "category", label: "Categoria" });
  if (!draft.origin) missing.push({ field: "origin", label: "Origem" });
  if (!sector) missing.push({ field: "sector", label: "Setor" });
  if (!draft.saleUnit) missing.push({ field: "unit", label: "Unidade" });
  if (initial.hasLegacySizes) missing.push({ field: "price", label: "Configuração das opções" });
  else if (!initial.options.length && !reviewPriceValid(amount(sale))) missing.push({ field: "price", label: "Preço" });
  initial.options.forEach(row => {
    if (!reviewPriceValid(amount(prices[row.id] ?? ""))) missing.push({ field: row.id, label: "Preço · " + row.label });
  });
  if (!source) missing.push({ field: "cost-source", label: "Fonte do custo" });
  if (costOrigin?.cents === undefined) missing.push({ field: "cost", label: "Custo" });
  if (draft.available === undefined) missing.push({ field: "availability", label: "Disponibilidade" });
  if (draft.available === false && draft.unavailableReason.trim().length < 3) missing.push({ field: "reason", label: "Motivo" });
  if (!hasPhoto) missing.push({ field: "photo", label: "Foto" });
  const suffix = draft.saleUnit === "kg" ? "R$/kg" : "R$/un.";

  useEffect(() => {
    formRef.current?.scrollIntoView?.({ block: "nearest" });
  }, []);

  function focusField(key: string) {
    const field = Array.from(formRef.current?.querySelectorAll<HTMLElement>("[data-review-field]") ?? [])
      .find(node => node.dataset.reviewField === key);
    const details = field?.closest("details");
    if (details) details.open = true;
    field?.scrollIntoView?.({ block: "center", behavior: "instant" });
    const control = field?.querySelector<HTMLElement>("button") ?? field?.querySelector<HTMLElement>("input, select");
    control?.focus({ preventScroll: true });
    setPulsing(key);
  }
  function renderField(key: string, label: string, child: (props: { id: string; "aria-invalid": boolean }) => ReactNode, wide = false) {
    const absent = missing.some(row => row.field === key);
    const id = labelId + "-" + key;
    return <div key={key} data-review-field={key} onAnimationEnd={() => { if (pulsing === key) setPulsing(undefined); }}
      className={(wide ? "col-span-2 " : "") + "min-w-0 rounded-lg border p-2 " +
        (absent ? "border-amber-700/65 bg-amber-50 dark:bg-amber-950/30 " : "border-transparent ") +
        (absent && (!pulsing || pulsing === key) ? "motion-safe:animate-[pulse_850ms_ease-in-out_2]" : "")}>
      <div className="grid gap-1 text-sm font-medium">
        <label htmlFor={id}>{label}</label>
        {child({ id, "aria-invalid": absent })}
      </div>
    </div>;
  }
  function run(work: () => Promise<void>, fallback: string) {
    if (lock.current || stale) return;
    lock.current = true;
    setBusy(true);
    reportBusy(true);
    setError("");
    setNotice("");
    void work().catch(error => setError(errorText(error, fallback))).finally(() => {
      lock.current = false;
      setBusy(false);
      reportBusy(false);
    });
  }
  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const contentType = file.type as ImageMime;
    if (!["image/png", "image/jpeg", "image/webp"].includes(contentType) || file.size > productReviewPhotoLimit || !file.size) {
      setError("Use JPG, PNG ou WebP de até 8 MB.");
      return;
    }
    run(async () => {
      const bytes = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const sha256 = btoa(String.fromCharCode(...new Uint8Array(digest)));
      const { url, uploadId } = await transport.mutation(api.catalog.products.prepareReviewPhoto, {
        ...scope, productId, contentType, size: file.size, sha256,
      });
      const target = new URL(url);
      const destination = localConvexProxyTarget(url)
        ? resolveConvexClientUrl(import.meta.env.VITE_CONVEX_URL, import.meta.env.DEV, window.location.origin) + target.pathname + target.search
        : url;
      const response = await fetch(destination, { method: "POST", headers: { "Content-Type": contentType }, body: file });
      const uploaded = response.ok ? await response.json() as { storageId?: Photo["storageId"] } : null;
      if (!uploaded?.storageId) throw new Error("Falha ao enviar a foto.");
      const photo = { uploadId, storageId: uploaded.storageId };
      const registered = await transport.mutation(api.catalog.products.attachReviewPhoto, { ...scope, productId, photo });
      if (!registered) throw new Error("Falha ao registrar a foto.");
      update({ photo });
      setPhotoUrl(registered);
    }, "Não foi possível enviar a foto. Tente novamente.");
  }
  function save(approve: boolean) {
    run(async () => {
      const response = await transport.mutation(api.catalog.products.saveProductReview, {
        ...scope, productId, fingerprint: initial.fingerprint, draftVersion, approve,
        ...(approve && costOrigin ? { expectedCostRevision: costOrigin.revision } : {}),
        fields: {
          ...draft, sector, costSource: source, costCents: costOrigin?.cents,
          basePrice: initial.options.length ? undefined : amount(sale),
          optionPrices: initial.options.map(({ id }) => ({ optionId: id, price: amount(prices[id] ?? "") })),
        },
      });
      if (approve) onApproved();
      else {
        setDraftVersion(response.draftVersion);
        setNotice("Rascunho salvo.");
      }
    }, "Não foi possível salvar esta revisão. Confira os dados e tente novamente.");
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (missing.length) {
      setPendingOpen(true);
      pendingToggleRef.current?.scrollIntoView?.({ block: "nearest" });
      pendingToggleRef.current?.focus({ preventScroll: true });
      return;
    }
    save(true);
  }
  const actions = <div role="group" aria-label="Ações da revisão" className="grid gap-1.5 bg-background">
    <Button type="submit" form={labelId} disabled={busy || stale} className="h-auto min-h-11 whitespace-normal">
      Salvar e ir para o próximo
    </Button>
    <div className="grid grid-cols-2 gap-1">
      <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal px-1" disabled={busy || stale} onClick={() => save(false)}>Salvar rascunho</Button>
      <Button type="button" variant="ghost" className="h-auto min-h-11 whitespace-normal px-1" disabled={busy} onClick={onBack}>Voltar à fila</Button>
    </div>
  </div>;
  return <form ref={formRef} id={labelId} className="grid min-w-0 gap-3 pb-3" onSubmit={submit}>
    <div>
      <h2 className="text-lg font-bold">{initial.name}</h2>
      {!initial.active && <p className="text-sm text-muted-foreground">Produto inativo.</p>}
    </div>
    {missing.length > 0 && <section className="rounded-lg border border-amber-700/25 bg-amber-50 text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/30 dark:text-amber-100" aria-label="Campos pendentes">
      <Button ref={pendingToggleRef} type="button" variant="ghost" className="w-full justify-between px-3 text-sm font-semibold"
        aria-expanded={pendingOpen} aria-controls={`${labelId}-pending`} onClick={() => setPendingOpen(open => !open)}>
        <span aria-live="polite">Falta preencher · {missing.length}</span>
        <ChevronDown aria-hidden="true" className={pendingOpen ? "rotate-180" : undefined} />
      </Button>
      <div id={`${labelId}-pending`} hidden={!pendingOpen}>
        <div className="flex flex-wrap gap-x-1 px-2 pb-1">
          {missing.map(item => <Button type="button" key={item.field} variant="ghost" className="min-h-11 px-2 underline"
            onClick={() => focusField(item.field)}>{item.label}</Button>)}
        </div>
      </div>
    </section>}
    {initial.staleDraft && <p role="status" className="text-sm">O produto mudou desde o rascunho anterior. Confira os dados atuais.</p>}
    {stale && <div role="alert" className="space-y-1 text-sm">
      <p>O cadastro mudou enquanto você revisava.</p>
      <Button type="button" variant="outline" onClick={onReload}>Recarregar ficha</Button>
    </div>}
    <fieldset disabled={busy || stale} className="grid min-w-0 gap-2">
      <legend className="font-semibold">Preços de venda</legend>
      <div className="grid grid-cols-2 gap-1">
        {initial.hasLegacySizes ? <p data-review-field="price" className="col-span-2 text-sm">
          Cadastre os preços por opção na configuração do cardápio.
        </p> : initial.options.length ? initial.options.map(option => renderField(option.id, option.label + " · Venda (R$)", props =>
          <Input {...props} className={fieldAppearance} inputMode="decimal" value={prices[option.id] ?? ""} onChange={event =>
            setPrices(previous => ({ ...previous, [option.id]: event.target.value }))} />))
          : renderField("price", draft.saleUnit === "kg" ? "Preço de venda (R$/kg)" : "Preço de venda (R$)", props =>
            <Input {...props} className={fieldAppearance} inputMode="decimal" value={sale} onChange={event => setSale(event.target.value)} />)}
      </div>
    </fieldset>
    <fieldset disabled={busy || stale} className="grid min-w-0 gap-2">
      <legend className="w-full border-t border-border pt-2 font-semibold">Classificação e custo</legend>
      <div className="grid grid-cols-2 gap-1">
        {renderField("sector", "Setor comercial", props => <>
          <select {...props} className={select} value={sector ?? ""}
            onChange={event => update({ sector: (event.target.value || undefined) as ReviewProductFields["sector"] })}>
            <option value="">Selecionar</option>{Object.entries(commercialSectorLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          {!draft.sector && suggestedSector && <p className="text-xs text-muted-foreground">Setor sugerido</p>}
        </>)}
        {renderField("unit", "Unidade de venda", props => <select {...props} className={select} value={draft.saleUnit ?? ""}
          onChange={event => update({ saleUnit: (event.target.value || undefined) as ReviewProductFields["saleUnit"] })}>
          <option value="">Selecionar</option><option value="unidade">Unidade</option><option value="kg">Quilo (kg)</option>
        </select>)}
        {renderField("cost-source", "Fonte do custo", props => <select {...props} className={select} value={source ?? ""}
          onChange={event => setCostSelection(event.target.value as ProductCostSource | "")}>
          <option value="">Selecionar</option>{Object.entries(productCostSourceLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>, true)}
        {renderField("cost", "Preço de custo (" + suffix + ")", props =>
          <ProductCostValue id={props.id} invalid={props["aria-invalid"]} className={fieldAppearance}
            scope={costScope} source={source} origins={costDetails?.sources} disabled={busy || stale} />, true)}
      </div>
    </fieldset>
    <fieldset disabled={busy || stale} className="grid min-w-0 gap-1 border-t border-border pt-3">
      <legend className="font-semibold">Disponibilidade e foto</legend>
      {renderField("availability", "Disponibilidade na Matriz", props => <select {...props} className={select}
        value={draft.available === undefined ? "" : String(draft.available)}
        onChange={event => update({ available: event.target.value ? event.target.value === "true" : undefined })}>
        <option value="">Selecionar após conferir</option><option value="true">Disponível</option><option value="false">Indisponível</option>
      </select>)}
      {draft.available === false && renderField("reason", "Motivo da indisponibilidade", props =>
        <Input {...props} className={fieldAppearance} value={draft.unavailableReason} maxLength={500} onChange={event => update({ unavailableReason: event.target.value })} />)}
      {renderField("photo", "Foto do produto", props => <>
        <input {...props} ref={photoInputRef} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={upload} />
        <Button type="button" variant="outline" className={`h-auto whitespace-normal ${fieldAppearance}`}
          aria-invalid={props["aria-invalid"]} onClick={() => photoInputRef.current?.click()}>
          {hasPhoto ? "Trocar foto" : "Selecionar foto"}
        </Button>
      </>)}
      {photoUrl && <div className="flex items-center gap-2 px-2">
        <img src={photoUrl} alt="Foto selecionada para o produto" className="size-16 rounded-lg object-cover" />
        {draft.photo && <Button type="button" variant="ghost" onClick={() => {
          update({ photo: undefined });
          setPhotoUrl(null);
        }}>Remover foto selecionada</Button>}
      </div>}
    </fieldset>
    <details className="border-t border-border">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">Dados do produto</summary>
      <fieldset disabled={busy || stale} className="grid min-w-0 grid-cols-2 gap-1">
        {renderField("name", "Nome", props => <Input {...props} className={fieldAppearance} value={draft.name} maxLength={200} onChange={event => update({ name: event.target.value })} />, true)}
        {renderField("category", "Categoria", props => <select {...props} className={select} value={draft.categoryId ?? ""}
          onChange={event => update({ categoryId: (event.target.value || undefined) as ReviewProductFields["categoryId"] })}>
          <option value="">Selecionar</option>{categories.map(category => <option key={category._id} value={category._id}>{category.name}</option>)}
        </select>, true)}
        {renderField("origin", "Origem", props => <select {...props} className={select} value={draft.origin ?? ""}
          onChange={event => update({ origin: (event.target.value || undefined) as ReviewProductFields["origin"] })}>
          <option value="">Selecionar</option>{Object.entries(origins).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>, true)}
        {renderField("description", "Descrição", props => <Input {...props} className={fieldAppearance} value={draft.description} maxLength={2000}
          onChange={event => update({ description: event.target.value })} />, true)}
      </fieldset>
    </details>
    {notes?.length ? <details className="border-t border-border text-sm">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">Observações do cadastro</summary>
      <ul className="list-disc space-y-1 pl-5">{notes.map(note => <li key={note}>{note}</li>)}</ul>
    </details> : null}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {inline ? <footer className="border-t border-border pt-2">{actions}</footer> : footerHost && createPortal(actions, footerHost)}
  </form>;
}
