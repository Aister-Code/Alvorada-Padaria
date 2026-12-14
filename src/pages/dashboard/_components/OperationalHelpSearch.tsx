import { useContext, useEffect, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { CircleHelp, ImagePlus } from "lucide-react";
import { OperatorContext, OperatorDelegationContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { hasOperationalRole, isManagerRole, isOwnerRole } from "@/convex/auth/rolePermissions";
import { channelPermission } from "@/convex/production/functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hasProductionFunction } from "../_lib/modules";
import { OperationalDialog } from "./OperationalDialog";
import { operationalHelpEntries, searchOperationalHelp, type HelpEntry } from "./operationalHelpEntries";
import { canManageDeliveryEstimates, DeliveryEstimateSettings } from "../../operations/DeliveryEstimateSettings";
import { EquipmentWorkspace } from "../../operations/EquipmentWorkspace";
import { ProductReviewWorkspace } from "./ProductReviewWorkspace";
import { useOpenOperationalAgenda } from "./OperationalRequestsFooter";
import { TurnChecklistsDialog } from "./TurnChecklists";

export function OperationalHelpSearch({ unit, showLabel = false, fromMenu, title = "Busca geral", onOpenManagement }: {
  unit?: string;
  showLabel?: boolean;
  fromMenu?: { open: boolean; onClose: () => void };
  title?: string;
  onOpenManagement?: (section?: "first-sale") => void;
}) {
  const access = useContext(OperatorContext);
  const delegation = useContext(OperatorDelegationContext);
  const navigation = useContext(OperationalNavigationContext);
  const openAgenda = useOpenOperationalAgenda();
  const [open, setOpen] = useState(false);
  const [estimateOpen, setEstimateOpen] = useState(false);
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const [productReviewsOpen, setProductReviewsOpen] = useState(false);
  const [turnChecklistsOpen, setTurnChecklistsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [description, setDescription] = useState("");
  const [searched, setSearched] = useState("");
  const [image, setImage] = useState<{ name: string; url: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);
  const operator = access?.operator;
  const units = operator?.units ?? [];
  const activeUnit = unit ?? units.find((value) => value !== "*") ?? "matriz";
  if (!navigation || !access?.ready || !access.credential || !operator ||
      (!units.includes(activeUnit) && !units.includes("*"))) return null;
  const canOpenEstimates = canManageDeliveryEstimates(operator, activeUnit, Boolean(delegation?.active));
  const entries = operationalHelpEntries.filter(({ matriz, roles, target }) => {
    if (matriz && activeUnit !== "matriz") return false;
    if ("homeManagement" in target) return Boolean(onOpenManagement) && !delegation?.active &&
      (target.homeManagement === "first-sale" ? isOwnerRole(operator.role) : isManagerRole(operator.role));
    if ("deliveryEstimates" in target) return canOpenEstimates;
    if ("equipment" in target) return !delegation?.active && hasOperationalRole(operator, roles, activeUnit);
    if ("productReviews" in target) return !delegation?.active && isManagerRole(operator.role);
    if ("agenda" in target && !openAgenda) return false;
    if ("team" in target || ("settings" in target && target.settings === "catalogo"))
      return !delegation?.active && isManagerRole(operator.role);
    if ("page" in target && target.page === "producao") {
      return hasProductionFunction(operator, activeUnit);
    }
    return hasOperationalRole(operator, roles, activeUnit);
  });
  if (activeUnit === "matriz" && channelPermission(operator, activeUnit, "whatsappAttendance"))
    entries.push({ name: "Atender pelo WhatsApp", path: "Mensagens › conversas",
      terms: "mensagem whatsapp conversa contato responder", roles: [], target: { page: "whatsapp" } });
  const matches = searchOperationalHelp(searched, entries);

  function close() {
    setOpen(false);
    fromMenu?.onClose();
    setQuery("");
    setDescription("");
    setSearched("");
    setImage(null);
    setError("");
  }
  function search(event: FormEvent) {
    event.preventDefault();
    setError(image && !description.trim() && !query.trim() ? "Descreva o que procura no print." : "");
    setSearched([query, description].join(" ").trim());
  }
  function follow(entry: HelpEntry) {
    if (!navigation) return;
    close();
    const target = entry.target;
    if ("deliveryEstimates" in target) setEstimateOpen(true);
    else if ("homeManagement" in target) onOpenManagement?.(target.homeManagement === "first-sale" ? "first-sale" : undefined);
    else if ("turnChecklists" in target) setTurnChecklistsOpen(true);
    else if ("equipment" in target) setEquipmentOpen(true);
    else if ("productReviews" in target) setProductReviewsOpen(true);
    else if ("agenda" in target) openAgenda?.();
    else if ("cash" in target) navigation.openCashSection?.(activeUnit, target.cash);
    else if ("settings" in target) navigation.openReceivingSettings?.(activeUnit, target.settings);
    else if ("central" in target) navigation.openHistory?.();
    else if ("team" in target) navigation.openTeam?.(activeUnit, target.team);
    else navigation.navigate(target.page);
  }
  return <>
    {!fromMenu && <Button variant="ghost" size={showLabel ? "default" : "icon"} type="button"
      className={showLabel ? "min-h-11 gap-2 text-current hover:bg-white/10 hover:text-current" : "size-11 shrink-0"}
      aria-label="Busca geral" title="Busca geral" onClick={() => flushSync(() => setOpen(true))}>
      <CircleHelp aria-hidden="true" className="size-5" />
      {showLabel && "Busca geral"}
    </Button>}
    <OperationalDialog open={fromMenu?.open ?? open} title={title} onClose={close}>
      <form className="space-y-3" onSubmit={search}>
        <label className="block space-y-1">Nome ou descrição da opção
          <Input type="search" autoFocus className="focus:border-ring focus:ring-[3px] focus:ring-ring/50"
            value={query} maxLength={240} placeholder="Ex. a maquininha não aparece"
            onChange={(event) => setQuery(event.target.value)} />
        </label>
        <details className="space-y-2">
          <summary className="min-h-11 py-2 font-semibold">Anexar print da tela</summary>
          <label className="block space-y-1">
            <span className="flex items-center gap-2"><ImagePlus aria-hidden="true" className="size-4" /> Imagem</span>
            <Input type="file" accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                setError("");
                const file = event.target.files?.[0];
                if (!file) { setImage(null); return; }
                if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
                  setImage(null);
                  event.target.value = "";
                  setError("Use uma imagem PNG, JPEG ou WebP de até 5 MB.");
                  return;
                }
                setImage({ name: file.name, url: URL.createObjectURL(file) });
              }} />
          </label>
          {image && <img className="max-h-40 max-w-full rounded-lg border" src={image.url} alt={`Print selecionado: ${image.name}`} />}
          <label className="block space-y-1">O que você quer encontrar?
            <textarea className="w-full rounded-lg border bg-background p-2" value={description} rows={2} maxLength={500}
              placeholder="Ex. onde vejo se o Pix caiu?" onChange={(event) => setDescription(event.target.value)} />
          </label>
          <p className="text-sm text-muted-foreground">O print fica nesta tela. A busca usa o texto informado.</p>
        </details>
        <Button type="submit">Buscar opções</Button>
        {error && <p role="alert">{error}</p>}
      </form>
      {searched && <div className="mt-3 space-y-2" aria-live="polite">
        {matches.length ? matches.map((entry) => <div key={entry.name} className="flex flex-wrap items-center justify-between gap-2 border-t py-2">
          <div><p className="font-semibold">{entry.name}</p><p className="text-sm text-muted-foreground">{entry.path}</p></div>
          <Button type="button" variant="outline" aria-label={`Abrir ${entry.name}`} onClick={() => follow(entry)}>Abrir opção</Button>
        </div>) : <p>Nenhuma opção encontrada para o seu acesso nesta unidade.</p>}
      </div>}
    </OperationalDialog>
    {estimateOpen && canOpenEstimates && (
      <DeliveryEstimateSettings scope={{ credential: access.credential, unit: activeUnit }}
        openFromMenu onClose={() => setEstimateOpen(false)} />
    )}
    {turnChecklistsOpen && <TurnChecklistsDialog key={activeUnit} scope={{ credential: access.credential, unit: activeUnit }}
      onClose={() => setTurnChecklistsOpen(false)} />}
    {productReviewsOpen && activeUnit === "matriz" && !delegation?.active && isManagerRole(operator.role) &&
      <ProductReviewWorkspace scope={{ credential: access.credential, unit: activeUnit }}
        onClose={() => setProductReviewsOpen(false)} />}
    {equipmentOpen && activeUnit === "matriz" && !delegation?.active &&
      hasOperationalRole(operator, ["gerente", "caixa"], activeUnit) && (
        <OperationalDialog open title="Equipamentos do turno" onClose={() => setEquipmentOpen(false)}>
          <EquipmentWorkspace scope={{ credential: access.credential, unit: activeUnit }} />
        </OperationalDialog>
      )}
  </>;
}
