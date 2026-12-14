/* eslint-disable react-refresh/only-export-components -- The controller and menu share the authenticated preference. */
import { useQuery, useMutation } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ListChecks } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { OperatorContext, OperatorDelegationContext } from "@/auth/sessionCredential";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OperationalMenuGroup } from "../dashboard/_components/OperationalMenuSection";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";
import "./operationalGuide.css";

type GuideApi = ApiFromModules<{ guide: typeof import("@/convex/operations/operationalGuide") }>["guide"];
const mine = makeFunctionReference<"query", GuideApi["mine"]["_args"], GuideApi["mine"]["_returnType"]>("operations/operationalGuide:mine");
const settings = makeFunctionReference<"query", GuideApi["settings"]["_args"], GuideApi["settings"]["_returnType"]>("operations/operationalGuide:settings");
const setEnabled = makeFunctionReference<"mutation", GuideApi["setEnabled"]["_args"], GuideApi["setEnabled"]["_returnType"]>("operations/operationalGuide:setEnabled");
const GuideContext = createContext<{ credential: string; unit: string; enabled: readonly string[]; manager: boolean } | null>(null);
const areas = "[data-operational-order-card], [data-operational-guide-scope]";
const marked = "[data-operational-guide-step]";
const ambient = "[data-operational-guide-ambient]";
const dialogSelector = "[role='dialog'], [role='alertdialog']";
const centeredPendingNotice = "[data-pending-action-notice='true']";
const blockingNotice = `${centeredPendingNotice}, [data-operational-guide-wait], [data-operational-guide-blocker]`;
const interactive = "button, input, select, textarea, [role='checkbox'], [role='combobox']";
const visible = (element: HTMLElement) => element.isConnected &&
  !element.closest("[hidden], [inert], [aria-hidden='true']") &&
  element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
const usable = (element: HTMLElement) => visible(element) &&
  !element.closest(":disabled, [aria-disabled='true'], [aria-busy='true']");

/** Consider the active impediment before the available controls. */
export function guideStep(area: HTMLElement, enabled: readonly string[], unit: string) {
  const dialog = area.matches(dialogSelector);
  const eligible = (node: HTMLElement) => {
    const owner = node.closest(areas);
    const owningUnit = node.closest<HTMLElement>("[data-operational-guide-unit]")?.dataset.operationalGuideUnit ?? unit;
    return enabled.includes(owningUnit) &&
      (dialog ? node.closest(dialogSelector) === area : owner === area);
  };
  const notice = Array.from(area.querySelectorAll<HTMLElement>(blockingNotice))
    .find((node) => eligible(node) && visible(node));
  if (notice) return notice;
  const candidates = Array.from(area.querySelectorAll<HTMLElement>(marked));
  candidates.sort((a, b) => Number(a.dataset.operationalGuideStep) - Number(b.dataset.operationalGuideStep));
  for (const node of candidates) {
    if (!eligible(node)) continue;
    const control = node.matches(interactive) ? node : Array.from(node.querySelectorAll<HTMLElement>(interactive)).find(usable);
    if (control && usable(control)) return control;
  }
  return null;
}

function visibleAmbientStep(enabled: readonly string[], unit: string) {
  return Array.from(document.querySelectorAll<HTMLElement>(ambient)).find((control) => {
    const owner = control.closest<HTMLElement>(areas);
    if (!owner || !usable(control)) return false;
    const { top, bottom, height, left, right, width } = control.getBoundingClientRect();
    const visibleHeight = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
    const visibleWidth = Math.min(right, window.innerWidth) - Math.max(left, 0);
    return visibleHeight > 0 && visibleWidth > 0 && visibleHeight * visibleWidth >= height * width * 0.6 &&
      guideStep(owner, enabled, unit) === control;
  }) ?? null;
}

function revealBlockingNotice(notice: HTMLElement) {
  const card = notice.closest<HTMLElement>("[data-operational-order-card]");
  const atCardTop = card && (card.firstElementChild === notice || notice.closest("[data-order-card-header]"));
  const queue = card?.closest("[data-order-queue-layout]") ?? card?.parentElement;
  const firstCard = atCardTop && Array.from(queue?.querySelectorAll<HTMLElement>("[data-operational-order-card]") ?? [])
    .find((candidate) => !candidate.parentElement?.closest("[data-operational-order-card]") && visible(candidate));
  notice.scrollIntoView?.({ block: firstCard === card ? "nearest" : "center", inline: "nearest", behavior: "instant" });
}

function useGuidePulse(enabled: readonly string[] | undefined, unit: string, scopeKey: string) {
  useEffect(() => {
    if (!enabled?.length) return;
    let activity: HTMLElement | null = null;
    let target: HTMLElement | null = null;
    let inView = false;
    let frame: number | undefined;
    const revealed = new WeakMap<HTMLElement, string>();
    const pulse = () => {
      if (target) {
        if (inView && !document.hidden) target.setAttribute("data-operational-guide-pulse", "");
        else target.removeAttribute("data-operational-guide-pulse");
      }
    };
    const viewport = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
      const current = entries.find((entry) => entry.target === target);
      if (current) {
        inView = current.isIntersecting && current.intersectionRatio >= 0.6;
        pulse();
      }
    }, { threshold: 0.6 }) : undefined;
    const pick = () => {
      frame = undefined;
      const dialog = Array.from(document.querySelectorAll<HTMLElement>(dialogSelector)).filter(visible).at(-1);
      const menuOpen = document.querySelector("[data-operational-menu-trigger][aria-expanded='true'], [data-operational-guide-menu][aria-expanded='true']");
      const openActivities = Array.from(document.querySelectorAll<HTMLElement>("[data-operational-guide-active='true']")).filter(visible);
      const area = dialog ?? (!menuOpen && activity && visible(activity) ? activity : !menuOpen ? openActivities[0] : undefined);
      const next = area ? guideStep(area, enabled, unit) : !menuOpen ? visibleAmbientStep(enabled, unit) : null;
      if (next?.matches(blockingNotice) && !next.matches(centeredPendingNotice) && !document.hidden) {
        const message = next.textContent ?? "";
        if (revealed.get(next) !== message) {
          revealed.set(next, message);
          revealBlockingNotice(next);
        }
      }
      if (next === target) return;
      if (target) {
        viewport?.unobserve(target);
        target.removeAttribute("data-operational-guide-pulse");
      }
      target = next;
      inView = !viewport && Boolean(next);
      if (next) viewport?.observe(next);
      pulse();
    };
    const schedule = () => { if (frame === undefined) frame = requestAnimationFrame(pick); };
    const select = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      const next = event.target.closest<HTMLElement>(areas);
      if (next) activity = next;
      schedule();
    };
    const changes = new MutationObserver(schedule);
    changes.observe(document.body, {
      subtree: true, childList: true, attributes: true,
      characterData: true,
      attributeFilter: ["hidden", "class", "inert", "aria-hidden", "aria-expanded", "aria-disabled", "aria-busy", "disabled",
        "data-operational-guide-step", "data-operational-guide-active", "data-operational-guide-unit", "data-operational-guide-ambient",
        "data-operational-guide-wait", "data-operational-guide-blocker", "data-pending-action-notice"],
    });
    document.addEventListener("pointerdown", select, true);
    document.addEventListener("focusin", select);
    document.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    const onVisibilityChange = () => { pulse(); schedule(); };
    document.addEventListener("visibilitychange", onVisibilityChange);
    schedule();
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      viewport?.disconnect();
      changes.disconnect();
      target?.removeAttribute("data-operational-guide-pulse");
      document.removeEventListener("pointerdown", select, true);
      document.removeEventListener("focusin", select);
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled, scopeKey, unit]);
}

export function OperationalGuideProvider({ children, scopeKey, unit: focusedUnit }: { children: ReactNode; scopeKey: string; unit?: string }) {
  const access = useContext(OperatorContext);
  const delegation = useContext(OperatorDelegationContext);
  const location = useLocation();
  const credential = access?.ready && access.operator ? access.credential : null;
  const operational = location.pathname === "/" || location.pathname.startsWith("/entregas/aviso/");
  const enabled = useQuery(mine, credential && operational ? { credential } : "skip");
  const unit = focusedUnit ?? access?.operator?.units.find((candidate) => candidate !== "*") ?? "matriz";
  useGuidePulse(enabled, unit, scopeKey);
  return (
    <GuideContext.Provider value={credential && operational ? {
      credential, unit, enabled: enabled ?? [], manager: isManagerRole(access?.operator?.role) && !delegation?.active,
    } : null}>{children}</GuideContext.Provider>
  );
}

export function GuideWaiting({ unit, responsible, action }: { unit?: string; responsible: string; action: string }) {
  const guide = useContext(GuideContext);
  if (!guide?.enabled.includes(unit ?? guide.unit) || !responsible || !action) return null;
  return <p role="status" data-operational-guide-wait data-operational-guide-unit={unit ?? guide.unit} className="my-2 grid gap-1 rounded-lg border-s-4 border-[#a84930] bg-[#f5e9d2] p-2 text-sm text-[#684410] dark:bg-[#503b22] dark:text-[#ffe2a9]">
    <strong>Aguardando {responsible}</strong><span>{action}</span>
  </p>;
}

export function GuideMenu({ unit }: { unit?: string }) {
  const guide = useContext(GuideContext);
  const [open, setOpen] = useState(false);
  if (!guide) return null;
  const chosen = unit && unit !== "*" ? unit : guide.unit;
  return (
    <OperationalMenuGroup title="Guia passo a passo" icon={ListChecks} open={open} onOpenChange={setOpen}
      summary={guide.enabled.includes(chosen) ? "Ativado" : "Desativado"}>
      {open && (guide.manager ? <GuideSettings key={chosen} credential={guide.credential} unit={chosen} />
        : <p className="px-3 py-1 text-sm">Guia {guide.enabled.includes(chosen) ? "ativado" : "desativado"} para seu acesso na unidade.</p>)}
    </OperationalMenuGroup>
  );
}

function GuideSettings({ credential, unit }: { credential: string; unit: string }) {
  const people = useQuery(settings, { credential, unit });
  const update = useMutation(setEnabled);
  const [selection, setSelection] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const member = people?.find((person) => person.id === selection) ?? people?.[0];
  if (people === undefined) return <p role="status" className="px-2 py-1 text-sm">Carregando colaboradores…</p>;
  if (!people || !member) return <p className="px-2 py-1 text-sm">Configuração indisponível nesta unidade.</p>;
  return <div className="grid gap-1.5 px-2 pb-1 text-sm">
    <span className="font-semibold">Aplicar para · {operationalUnitLabel(unit)}</span>
    <Select value={member.id} onValueChange={(id) => { setSelection(id); setError(false); }} disabled={busy}>
      <SelectTrigger aria-label="Colaborador do guia" className="min-h-11 w-full"><SelectValue /></SelectTrigger>
      <SelectContent className="z-[200]">{people.map((person) =>
        <SelectItem key={person.id} value={person.id}>{person.name} · {person.self ? "Meu acesso" : person.code}</SelectItem>)}</SelectContent>
    </Select>
    <div className="flex items-center justify-between gap-2">
      <span className="font-medium">{member.enabled ? "Ativado" : "Desativado"}</span>
      <Switch aria-label="Guia passo a passo" checked={member.enabled} disabled={busy} onCheckedChange={async (enabled) => {
        if (busy) return;
        setBusy(true);
        setError(false);
        try {
          await update({ credential, unit, target: member.id, enabled });
        } catch {
          setError(true);
        } finally {
          setBusy(false);
        }
      }} />
    </div>
    {error && <p role="alert">Não foi possível salvar a configuração do guia.</p>}
  </div>;
}
