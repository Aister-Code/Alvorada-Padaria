import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  useAction,
  useMutation,
  usePaginatedQuery,
  useQuery,
} from "convex/react";
import { Image, Megaphone, Plus, Smartphone } from "lucide-react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  campaignDateStart,
  campaignDay,
  campaignRunsOn,
} from "@/convex/catalog/campaignContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/providers/operationToast";
import { TrackingBoundary } from "@/pages/catalog/_components/OrderTracking";
import {
  campaignMediaUrl,
  catalogCampaignApi,
  type CampaignDraft,
} from "@/pages/catalog/_components/catalogCampaignApi";
import {
  formatCheckoutMoney,
  parseCheckoutMoney,
} from "@/pages/catalog/_components/checkoutPayment";
import {
  CatalogCampaignComboFields,
  type CampaignComboDraft,
} from "./CatalogCampaignComboFields";
import { CatalogCampaignProductPicker } from "./CatalogCampaignProductPicker";
import { CatalogSettingsSection } from "./CatalogSettingsSection";
import {
  campaignFilePayload,
  campaignShareFile,
  campaignVerticalArt,
} from "./catalogCampaignMedia";

type Management = FunctionReturnType<typeof catalogCampaignApi.management>;
type Campaign = Management["campaigns"][number];
type Asset = Management["assets"][number];
type Slot = CampaignDraft["slots"][number];
type Draft = Omit<CampaignDraft, "productId" | "combo"> & {
  productId: NonNullable<CampaignDraft["productId"]> | "";
  mode: "single" | "combo";
  bundle: CampaignComboDraft;
};
type Edit = { campaign?: Campaign; draft: Draft };
const all = "all";
const unitLabel = (unit: string) =>
  unit === "matriz" ? "Matriz" : unit === "filial-1" ? "Filial 1" : unit;
const social = [
  { key: "whatsapp", label: "Status do WhatsApp" },
  { key: "instagram", label: "Stories do Instagram" },
] as const;
const assetTypes = "image/jpeg,image/png,image/webp,video/mp4,video/webm";
const selectStyle =
  "min-h-11 w-full min-w-0 rounded-md border bg-background px-2 text-foreground";
const tile = "space-y-3 rounded-xl border bg-card p-3";

function reveal(
  target: Element | null | undefined,
  block: ScrollLogicalPosition = "nearest",
) {
  target?.scrollIntoView?.({
    block,
    inline: "nearest",
    behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}

function revealCampaignFields(section: HTMLDetailsElement) {
  const focused = document.activeElement;
  reveal(
    focused?.matches("input, select") && section.contains(focused)
      ? (focused.closest("label") ?? focused)
      : section.querySelector("label"),
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
function showError(error: unknown) {
  toast.error(
    error instanceof ConvexError && typeof error.data === "string"
      ? error.data
      : error instanceof Error
        ? error.message
        : "Não foi possível concluir a ação.",
  );
}
function toDraft(row?: Campaign): Draft {
  const bundle: CampaignComboDraft = {
    items: row?.combo?.items ?? [],
    priceMode: row?.combo?.fixedCents === undefined ? "sum" : "fixed",
    amount:
      row?.combo?.fixedCents === undefined
        ? ""
        : (row.combo.fixedCents / 100).toFixed(2).replace(".", ","),
  };
  return row
    ? {
        title: row.title,
        productId: row.productId ?? "",
        mode: row.combo ? "combo" : "single",
        bundle,
        accountId: row.accountId,
        enabled: row.enabled,
        from: row.from,
        to: row.to,
        slots: row.slots,
        whatsapp: row.whatsapp,
        instagram: row.instagram,
      }
    : {
        title: "",
        productId: "",
        mode: "single",
        bundle,
        enabled: false,
        slots: [],
      };
}

export default function CatalogCampaignSettings({
  credential,
}: {
  credential: string;
}) {
  const [visited, setVisited] = useState(false);
  const sectionRef = useRef<HTMLDetailsElement>(null);
  return (
    <div className="has-[details[open]_[data-catalog-campaign-editor]]:min-h-[calc(100dvh-4.25rem)]">
      <CatalogSettingsSection
        id="catalog-campaign"
        title="Campanhas do cardápio"
        icon={Megaphone}
        disclosure="page"
        sectionRef={sectionRef}
        onOpen={(section) => {
          setVisited(true);
          if (section.querySelector("[data-catalog-campaign-editor]")) {
            reveal(section, "start");
          } else {
            reveal(section.querySelector("[data-catalog-campaign-new]"));
          }
        }}
      >
        {visited && (
          <TrackingBoundary audience="operator" key={credential}>
            <CampaignWorkspace
              credential={credential}
              alignCampaign={() => reveal(sectionRef.current, "start")}
            />
          </TrackingBoundary>
        )}
      </CatalogSettingsSection>
    </div>
  );
}

function CampaignWorkspace({
  credential,
  alignCampaign,
}: {
  credential: string;
  alignCampaign: () => void;
}) {
  const management = useQuery(catalogCampaignApi.management, { credential });
  const [view, setView] = useState<"config" | "results" | "history">("config");
  const [editing, setEditing] = useState(false);
  if (!management) return <p role="status">Carregando campanhas…</p>;
  const current = management.canManage ? view : "results";
  return (
    <div className="space-y-3">
      {(!editing || current !== "config") && (
        <div className="flex flex-wrap gap-1.5" aria-label="Área de campanhas">
          {management.canManage && (
            <Button
              type="button"
              variant={current === "config" ? "contextual" : "ghost"}
              aria-pressed={current === "config"}
              onClick={() => setView("config")}
            >
              Configurar
            </Button>
          )}
          <Button
            type="button"
            variant={current === "results" ? "contextual" : "ghost"}
            aria-pressed={current === "results"}
            onClick={() => setView("results")}
          >
            Resultados
          </Button>
          {management.canManage && (
            <Button
              type="button"
              variant={current === "history" ? "contextual" : "ghost"}
              aria-pressed={current === "history"}
              onClick={() => setView("history")}
            >
              Histórico
            </Button>
          )}
        </div>
      )}
      {management.canManage && (
        <div hidden={current !== "config"}>
          <CampaignEditor
            credential={credential}
            management={management}
            editing={editing}
            onEditChange={setEditing}
            alignCampaign={alignCampaign}
          />
        </div>
      )}
      {current === "results" && (
        <CampaignResults credential={credential} management={management} />
      )}
      {current === "history" && <CampaignHistory credential={credential} />}
    </div>
  );
}

function CampaignEditor({
  credential,
  management,
  editing,
  onEditChange,
  alignCampaign,
}: {
  credential: string;
  management: Management;
  editing: boolean;
  onEditChange: (editing: boolean) => void;
  alignCampaign: () => void;
}) {
  const setBoard = useMutation(catalogCampaignApi.setBoard);
  const save = useMutation(catalogCampaignApi.save);
  const upload = useAction(catalogCampaignApi.upload);
  const products = useQuery(api.catalog.list.listProducts, {});
  const [edit, setEdit] = useState<Edit | null>(null);
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const editorTrigger = useRef<HTMLButtonElement | null>(null);
  const focusPending = useRef(false);
  const [newAssets, setNewAssets] = useState<Asset[]>([]);
  const assets = [
    ...management.assets,
    ...newAssets.filter(
      (asset) => !management.assets.some((row) => row.id === asset.id),
    ),
  ];
  const { board } = management;
  const draft = edit?.draft;
  const fixedCents =
    draft?.bundle.priceMode === "fixed"
      ? parseCheckoutMoney(draft.bundle.amount)
      : undefined;
  const destination =
    draft?.mode === "combo"
      ? draft.bundle.items.reduce(
          (sum, item) => sum + item.input.quantity,
          0,
        ) >= 2 &&
        (draft.bundle.priceMode === "sum" || (fixedCents ?? 0) > 0)
        ? {
            combo: {
              items: draft.bundle.items,
              ...(fixedCents == null ? {} : { fixedCents }),
            },
          }
        : null
      : draft?.productId
        ? { productId: draft.productId }
        : null;
  useLayoutEffect(() => {
    if (!focusPending.current) return;
    focusPending.current = false;
    if (editing) titleRef.current?.focus({ preventScroll: true });
    else editorTrigger.current?.focus({ preventScroll: true });
    alignCampaign();
  }, [alignCampaign, editing]);
  const openEditor = (trigger: HTMLButtonElement, campaign?: Campaign) => {
    setEdit((current) =>
      current && current.campaign?._id === campaign?._id
        ? current
        : { campaign, draft: toDraft(campaign) },
    );
    editorTrigger.current = trigger;
    focusPending.current = true;
    onEditChange(true);
  };
  const update = (change: Partial<Draft>) =>
    setEdit((current) =>
      current
        ? { ...current, draft: { ...current.draft, ...change } }
        : current,
    );
  const guarded = async (work: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      showError(error);
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  const toggleBoard = (
    change: Partial<Pick<Management["board"], "enabled" | "includeCover">>,
  ) =>
    guarded(async () => {
      const { enabled, includeCover } = { ...board, ...change };
      await setBoard({
        credential,
        enabled,
        includeCover,
        expectedVersion: board.version,
      });
    });
  function updateSlot(position: number, change: Partial<Slot>) {
    if (!draft) return;
    const previous = draft.slots.find((slot) => slot.position === position);
    const next = { ...previous, ...change };
    const slots = draft.slots.filter((slot) => slot.position !== position);
    if (next.assetId)
      slots.push({
        position,
        assetId: next.assetId,
        seconds: next.seconds ?? 6,
        enabled: next.enabled ?? true,
      });
    update({ slots });
  }
  const clearSlot = (position: number) =>
    draft &&
    update({ slots: draft.slots.filter((slot) => slot.position !== position) });
  async function uploadFile(file: File) {
    const payload = await campaignFilePayload(file);
    const id = await upload({ credential, ...payload });
    setNewAssets((previous) => [
      ...previous,
      { id, name: payload.name, mime: payload.mime, url: null },
    ]);
    return id;
  }
  function attach(
    file: File | undefined,
    onSaved: (id: Id<"catalogCampaignAssets">) => void,
  ) {
    if (file)
      void guarded(async () => {
        onSaved(await uploadFile(file));
      });
  }
  async function saveDraft() {
    if (!edit || !draft || !destination) return;
    const { title, accountId, enabled, from, to, slots, whatsapp, instagram } =
      draft;
    const value = {
      title,
      accountId,
      enabled,
      from,
      to,
      slots,
      whatsapp,
      instagram,
      ...destination,
    };
    const id = await save({
      credential,
      ...(edit.campaign ? { id: edit.campaign._id } : {}),
      expectedVersion: edit.campaign?.version ?? 0,
      draft: value,
    });
    const stored: Campaign = {
      ...value,
      _id: id,
      _creationTime: edit.campaign?._creationTime ?? Date.now(),
      version: (edit.campaign?.version ?? 0) + 1,
      unit: "matriz",
    };
    setEdit({ campaign: stored, draft: toDraft(stored) });
    toast.success("Campanha salva.");
  }
  const artPhoto = draft?.slots
    .map((slot) => assets.find((asset) => asset.id === slot.assetId))
    .find((asset) => asset?.url && asset.mime.startsWith("image/"));
  const generate = () =>
    guarded(async () => {
      if (!draft?.title.trim() || !artPhoto?.url) return;
      const id = await uploadFile(
        await campaignVerticalArt(artPhoto.url, draft.title.trim()),
      );
      update({ whatsapp: id, instagram: id });
      toast.success(
        "Arte vertical preparada. Salve a campanha para vinculá-la aos canais.",
      );
    });
  return (
    <>
      <div className="space-y-3" hidden={editing}>
        <div className="space-y-2 border-b pb-2">
          <div className="flex items-center justify-between gap-2">
            <span>Promoções no cabeçalho</span>
            <Switch
              aria-label="Promoções no cabeçalho"
              checked={board.enabled}
              disabled={busy}
              onCheckedChange={(enabled) => void toggleBoard({ enabled })}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              Manter a capa na rotação
              <p className="text-xs text-muted-foreground">
                Ocupa uma das três posições.
              </p>
            </div>
            <Switch
              aria-label="Manter a capa na rotação"
              checked={board.includeCover}
              disabled={busy || !board.enabled}
              onCheckedChange={(includeCover) =>
                void toggleBoard({ includeCover })
              }
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="min-h-11"
            variant="contextualSelected"
            data-catalog-campaign-new
            disabled={busy}
            onClick={(event) => openEditor(event.currentTarget)}
          >
            <Plus aria-hidden />
            Nova campanha
          </Button>
          {management.campaigns
            .filter((row) => row.unit === "matriz")
            .map((row) => (
              <Button
                type="button"
                key={row._id}
                disabled={busy}
                variant="outline"
                aria-pressed={edit?.campaign?._id === row._id}
                className="min-h-11 max-w-full whitespace-normal"
                onClick={(event) => openEditor(event.currentTarget, row)}
              >
                {row.title}
              </Button>
            ))}
        </div>
      </div>
      {editing && draft && (
        <form
          className="space-y-3 [&_input]:min-h-11"
          data-catalog-campaign-editor
          onFocus={(event) => {
            if (
              event.currentTarget.contains(event.target) &&
              !titleRef.current?.isSameNode(event.target)
            ) {
              reveal(event.target.closest("label") ?? event.target);
            }
          }}
          onInvalidCapture={(event) => {
            if (!(event.target instanceof HTMLElement)) return;
            const group = event.target.closest("details");
            if (group && group !== event.currentTarget.closest("details")) {
              group.open = true;
            }
          }}
          onSubmit={(event) => {
            event.preventDefault();
            void guarded(saveDraft);
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="min-w-0 break-words font-semibold">
              {edit?.campaign?.title ?? "Nova campanha"}
            </h3>
            <Button
              type="button"
              className="min-h-11 shrink-0"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                focusPending.current = true;
                onEditChange(false);
              }}
            >
              Voltar
            </Button>
          </div>
          <fieldset disabled={busy} className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Campanha">
                <Input
                  ref={titleRef}
                  className="border-border"
                  required
                  maxLength={80}
                  value={draft.title}
                  onChange={(event) => update({ title: event.target.value })}
                />
              </Field>
              <div className="grid grid-cols-2 gap-2 sm:col-span-2">
                <Field label="Início">
                  <Input
                    type="date"
                    className="border-border"
                    value={draft.from ?? ""}
                    onChange={(event) =>
                      update({ from: event.target.value || undefined })
                    }
                  />
                </Field>
                <Field label="Fim">
                  <Input
                    type="date"
                    className="border-border"
                    value={draft.to ?? ""}
                    onChange={(event) =>
                      update({ to: event.target.value || undefined })
                    }
                  />
                </Field>
              </div>
              <Field label="Conta de despesa">
                <select
                  className={selectStyle}
                  value={draft.accountId ?? ""}
                  onChange={(event) =>
                    update({
                      accountId:
                        (event.target.value as Id<"financialAccounts">) ||
                        undefined,
                    })
                  }
                >
                  <option value="">Sem conta vinculada</option>
                  {management.accounts
                    .filter(
                      (account) =>
                        account.active || account.id === draft.accountId,
                    )
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.code} · {account.name}
                      </option>
                    ))}
                </select>
              </Field>
              <div className="flex items-center justify-between gap-2">
                <span>Campanha ativa</span>
                <Switch
                  aria-label="Campanha ativa"
                  checked={draft.enabled}
                  onCheckedChange={(enabled) => update({ enabled })}
                />
              </div>
            </div>
            <div className="space-y-2.5 border-t pt-3">
              <h4 className="text-sm font-semibold">Ao tocar no banner</h4>
              <div
                className="grid grid-cols-2 gap-2"
                aria-label="Destino do banner"
              >
                {(["single", "combo"] as const).map((mode) => (
                  <Button
                    key={mode}
                    type="button"
                    className="min-h-11"
                    variant={draft.mode === mode ? "contextual" : "outline"}
                    aria-pressed={draft.mode === mode}
                    onClick={() => update({ mode })}
                  >
                    {mode === "single" ? "Produto único" : "Combo"}
                  </Button>
                ))}
              </div>
              {draft.mode === "combo" ? (
                <CatalogCampaignComboFields
                  credential={credential}
                  products={products}
                  draft={draft.bundle}
                  onChange={(bundle) => update({ bundle })}
                />
              ) : (
                <CatalogCampaignProductPicker
                  key={edit?.campaign?._id ?? "new"}
                  products={products}
                  value={draft.productId}
                  onChange={(productId) => update({ productId })}
                />
              )}
            </div>
            <CatalogSettingsSection
              id="catalog-campaign-media"
              title="Mídias da vitrine"
              icon={Image}
              disclosure="form"
              onOpen={revealCampaignFields}
            >
              <div className="space-y-2">
                {[1, 2, 3].map((position) => {
                  const slot = draft.slots.find(
                    (item) => item.position === position,
                  );
                  return (
                    <div
                      key={position}
                      className="grid gap-2 rounded-lg border p-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm">Posição {position}</strong>
                        <Switch
                          aria-label={`Ativar posição ${position}`}
                          checked={slot?.enabled ?? false}
                          disabled={!slot}
                          onCheckedChange={(enabled) =>
                            updateSlot(position, { enabled })
                          }
                        />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
                        <Field label={`Mídia da posição ${position}`}>
                          <select
                            className={selectStyle}
                            value={slot?.assetId ?? ""}
                            onChange={(event) =>
                              event.target.value
                                ? updateSlot(position, {
                                    assetId: event.target
                                      .value as Slot["assetId"],
                                  })
                                : clearSlot(position)
                            }
                          >
                            <option value="">Sem mídia</option>
                            {assets.map((asset) => (
                              <option key={asset.id} value={asset.id}>
                                {asset.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label={`Segundos na posição ${position}`}>
                          <Input
                            type="number"
                            min={4}
                            max={15}
                            step={1}
                            disabled={!slot}
                            value={slot?.seconds ?? 6}
                            onChange={(event) =>
                              updateSlot(position, {
                                seconds: event.target.valueAsNumber,
                              })
                            }
                          />
                        </Field>
                      </div>
                      <Field label={`Enviar mídia para a posição ${position}`}>
                        <Input
                          type="file"
                          accept={assetTypes}
                          onChange={(event) => {
                            attach(event.target.files?.[0], (assetId) =>
                              updateSlot(position, { assetId }),
                            );
                            event.target.value = "";
                          }}
                        />
                      </Field>
                    </div>
                  );
                })}
              </div>
            </CatalogSettingsSection>
            <CatalogSettingsSection
              id="catalog-campaign-social"
              title="Artes para redes sociais"
              icon={Smartphone}
              disclosure="form"
              onOpen={revealCampaignFields}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!draft.title.trim() || !artPhoto}
                    onClick={() => void generate()}
                  >
                    Gerar arte 9:16
                  </Button>
                </div>
                {social.map((channel) => {
                  const saved = assets.find(
                    (asset) => asset.id === edit?.campaign?.[channel.key],
                  );
                  return (
                    <div key={channel.key} className="space-y-2">
                      <Field label={channel.label}>
                        <select
                          className={selectStyle}
                          value={draft[channel.key] ?? ""}
                          onChange={(event) =>
                            update({
                              [channel.key]:
                                (event.target
                                  .value as Id<"catalogCampaignAssets">) ||
                                undefined,
                            })
                          }
                        >
                          <option value="">Sem arte</option>
                          {assets.map((asset) => (
                            <option key={asset.id} value={asset.id}>
                              {asset.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label={`Enviar arte para ${channel.label}`}>
                        <Input
                          type="file"
                          accept={assetTypes}
                          onChange={(event) => {
                            attach(event.target.files?.[0], (id) =>
                              update({ [channel.key]: id }),
                            );
                            event.target.value = "";
                          }}
                        />
                      </Field>
                      {saved?.url && saved.id === draft[channel.key] && (
                        <SharePiece
                          key={saved.id}
                          label={channel.label}
                          asset={saved}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </CatalogSettingsSection>
          </fieldset>
          <Button
            type="submit"
            className="min-h-11"
            variant="contextualSelected"
            disabled={busy || !destination}
          >
            {busy ? "Aguarde…" : "Salvar campanha"}
          </Button>
        </form>
      )}
    </>
  );
}

function SharePiece({ asset, label }: { asset: Asset; label: string }) {
  const [piece, setPiece] = useState<{ file: File; url: string } | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(
    () => () => {
      if (piece) URL.revokeObjectURL(piece.url);
    },
    [piece],
  );
  const prepare = async () => {
    if (!asset.url) return;
    setLoading(true);
    try {
      const file = await campaignShareFile(asset.url, asset.name);
      setPiece({ file, url: URL.createObjectURL(file) });
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  };
  const share = async () => {
    if (!piece) return;
    try {
      await navigator.share({ files: [piece.file], title: label });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        showError(error);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {asset.url &&
        (asset.mime.startsWith("image/") ? (
          <img
            alt={label}
            src={campaignMediaUrl(asset.url)}
            loading="lazy"
            className="h-28 max-w-24 rounded object-contain"
          />
        ) : (
          <video
            src={campaignMediaUrl(asset.url)}
            controls
            playsInline
            muted
            preload="metadata"
            className="h-28 max-w-32 rounded"
          />
        ))}
      {!piece ? (
        <Button
          type="button"
          disabled={loading}
          variant="outline"
          onClick={() => void prepare()}
        >
          Preparar para compartilhar
        </Button>
      ) : (
        <>
          {navigator.canShare?.({ files: [piece.file] }) && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void share()}
            >
              Compartilhar arte
            </Button>
          )}
          <Button asChild variant="outline">
            <a href={piece.url} download={piece.file.name}>
              Baixar arte
            </a>
          </Button>
        </>
      )}
    </div>
  );
}

function CampaignResults({
  credential,
  management,
}: {
  credential: string;
  management: Management;
}) {
  const today = campaignDay();
  const [period, setPeriod] = useState("current");
  const [from, setFrom] = useState(today.slice(0, 7) + "-01");
  const [to, setTo] = useState(today);
  const [unit, setUnit] = useState(all);
  const [id, setId] = useState(all);
  const valid =
    Number.isFinite(campaignDateStart(from)) &&
    Number.isFinite(campaignDateStart(to)) &&
    from <= to;
  const results = usePaginatedQuery(
    catalogCampaignApi.results,
    valid ? { credential, unit, from, to } : "skip",
    { initialNumItems: 32 },
  );
  const { status, loadMore } = results;
  useEffect(() => {
    if (status === "CanLoadMore") loadMore(32);
  }, [status, loadMore]);
  const selectPeriod = (next: string) => {
    setPeriod(next);
    if (next === "current") {
      setFrom(today.slice(0, 7) + "-01");
      setTo(today);
    } else if (next === "previous") {
      const end = campaignDay(campaignDateStart(today.slice(0, 7) + "-01") - 1);
      setFrom(end.slice(0, 7) + "-01");
      setTo(end);
    }
  };
  const sales = valid ? results.results : [];
  const campaigns = valid
    ? management.campaigns.filter(
        (row) =>
          (unit === all || row.unit === unit) &&
          (id === all || row._id === id) &&
          (((!row.from || row.from <= to) && (!row.to || row.to >= from)) ||
            sales.some((sale) => sale.campaignId === row._id)),
      )
    : [];
  const selected = new Set(campaigns.map((row) => row._id));
  const revenue = sales
    .filter((sale) => selected.has(sale.campaignId))
    .reduce((sum, sale) => sum + sale.cents, 0);
  return (
    <div className={tile}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Unidade">
          <select
            className={selectStyle}
            value={unit}
            onChange={(event) => {
              setUnit(event.target.value);
              setId(all);
            }}
          >
            <option value={all}>Todas as unidades</option>
            {management.units.map((value) => (
              <option value={value} key={value}>
                {unitLabel(value)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Período">
          <select
            className={selectStyle}
            value={period}
            onChange={(event) => selectPeriod(event.target.value)}
          >
            <option value="current">Mês atual</option>
            <option value="previous">Mês anterior</option>
            <option value="custom">Personalizado</option>
          </select>
        </Field>
        {period === "custom" && (
          <>
            <Field label="De">
              <Input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </Field>
            <Field label="Até">
              <Input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
            </Field>
          </>
        )}
        <Field label="Campanha">
          <select
            className={selectStyle}
            value={id}
            onChange={(event) => setId(event.target.value)}
          >
            <option value={all}>Todas as campanhas</option>
            {management.campaigns
              .filter((row) => unit === all || row.unit === unit)
              .map((row) => (
                <option value={row._id} key={row._id}>
                  {row.title}
                  {row.from ? ` · ${row.from}` : ""}
                </option>
              ))}
          </select>
        </Field>
      </div>
      {!valid ? (
        <p role="alert">Informe um período válido.</p>
      ) : (
        <>
          {status !== "Exhausted" ? (
            <p role="status">Conferindo os pedidos do período…</p>
          ) : (
            <>
              <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-muted p-2">
                <span>
                  {campaigns.length}{" "}
                  {campaigns.length === 1 ? "campanha" : "campanhas"} · {from} a{" "}
                  {to}
                </span>
                <strong>
                  Receita atribuída · {formatCheckoutMoney(revenue)}
                </strong>
              </div>
              {campaigns.length ? (
                campaigns.map((row) => {
                  const attributed = sales.filter(
                    (sale) => sale.campaignId === row._id,
                  );
                  return (
                    <CampaignResult
                      key={row._id}
                      row={row}
                      sales={attributed}
                    />
                  );
                })
              ) : (
                <p>Nenhuma campanha neste filtro.</p>
              )}
            </>
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Pedidos concluídos com origem na campanha. Receita dos itens promovidos
        sem frete, com ajustes e estornos refletidos nos itens vigentes.
      </p>
    </div>
  );
}

type Sale = FunctionReturnType<
  typeof catalogCampaignApi.results
>["page"][number];
function CampaignResult({ row, sales }: { row: Campaign; sales: Sale[] }) {
  const daily = new Map<string, { orders: number; cents: number }>();
  for (const sale of sales) {
    const day = daily.get(sale.day) ?? { orders: 0, cents: 0 };
    daily.set(sale.day, {
      orders: day.orders + 1,
      cents: day.cents + sale.cents,
    });
  }
  const total = sales.reduce((sum, sale) => sum + sale.cents, 0);
  const now = campaignDay();
  const status =
    row.to && row.to < now
      ? "Encerrada"
      : !row.enabled
        ? "Pausada"
        : campaignRunsOn(row, now)
          ? "Em exibição"
          : "Programada";
  return (
    <details className="rounded-lg border px-2">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2">
        <span>
          <strong className="block">{row.title}</strong>
          <small>
            {unitLabel(row.unit)} · {status}
          </small>
        </span>
        <span className="text-right">
          <strong className="block">{formatCheckoutMoney(total)}</strong>
          <small>
            {sales.length} {sales.length === 1 ? "pedido" : "pedidos"}
          </small>
        </span>
      </summary>
      <p className="border-t py-2 text-sm">
        Veiculação · {row.from ?? "Sem início definido"} a{" "}
        {row.to ?? "sem encerramento definido"}
      </p>
      {daily.size > 0 && (
        <table className="mb-2 w-full text-sm tabular-nums">
          <thead>
            <tr>
              <th scope="col" className="text-left">
                Data
              </th>
              <th scope="col" className="text-right">
                Pedidos
              </th>
              <th scope="col" className="text-right">
                Receita
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from(daily)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([day, values]) => (
                <tr key={day} className="border-t">
                  <td>
                    {day.slice(8, 10)}/{day.slice(5, 7)}
                  </td>
                  <td className="text-right">{values.orders}</td>
                  <td className="text-right">
                    {formatCheckoutMoney(values.cents)}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
    </details>
  );
}

function CampaignHistory({ credential }: { credential: string }) {
  const history = usePaginatedQuery(
    catalogCampaignApi.history,
    { credential },
    { initialNumItems: 20 },
  );
  return (
    <div className={tile}>
      {history.results.length ? (
        <ul className="divide-y text-sm">
          {history.results.map((event) => (
            <li key={event.id} className="py-2">
              <strong>
                {event.action}
                {event.title ? ` · ${event.title}` : ""}
              </strong>
              <p className="text-xs text-muted-foreground">
                {event.actor} ·{" "}
                {new Date(event.at).toLocaleString("pt-BR", {
                  timeZone: "America/Manaus",
                })}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          {history.status === "Exhausted"
            ? "Sem alterações registradas."
            : "Carregando histórico…"}
        </p>
      )}
      {history.status === "CanLoadMore" && (
        <Button
          type="button"
          variant="outline"
          onClick={() => history.loadMore(20)}
        >
          Carregar mais
        </Button>
      )}
    </div>
  );
}
