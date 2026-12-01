/* eslint-disable react-refresh/only-export-components -- One canonical presentation and its read-only registry share the same authorized occurrences. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ChevronRight } from "lucide-react";
import type { CentralNotification } from "@/convex/administration/contracts";
import { Button } from "@/components/ui/button";
import { HeaderSurfaceCloseButton } from "@/pages/catalog/_components/HeaderSurfaceCloseButton";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { OperationalMenuGroup } from "./OperationalMenuSection";
import { OperationalDialog } from "./OperationalDialog";
import { halfGuidancePulseCss } from "@/pages/catalog/_components/halfGuidance";
import { useOperationalPortalContainer } from "./OperationalViewport";

export type AttentionLevel = "urgent" | "pending" | "informative";
export const attentionLabels = {
  urgent: "Urgente",
  pending: "Pendente",
  informative: "Informativo",
};
const rank = { urgent: 0, pending: 1, informative: 2 };
const tones = {
  urgent: "bg-[#fae9e4] text-[#982e26] dark:bg-[#3e2c2c] dark:text-[#ffb0aa]",
  pending: "bg-[#f2eccf] text-[#765315] dark:bg-[#393626] dark:text-[#f2cf83]",
  informative:
    "bg-[#e9eddf] text-[#4d593c] dark:bg-[#343e35] dark:text-[#d5e6c7]",
};
export const attentionDotClasses = {
  urgent: "bg-red-600 dark:bg-red-400",
  pending: "bg-amber-500 dark:bg-amber-300",
  informative: "bg-emerald-600 dark:bg-emerald-400",
};
export function attentionLevel(entry: CentralNotification): AttentionLevel {
  if (entry.requiresAuthorization && entry.financialAuthorization)
    return "urgent";
  if (
    !entry.requiresAuthorization &&
    !entry.conferenceDifference &&
    (entry.kind === "notice" || entry.kind === "result")
  )
    return "informative";
  return "pending";
}
export type OperationalAttentionItem = {
  key: string;
  fingerprint: string;
  level: AttentionLevel;
  sector?: string;
  unit?: string;
  financial?: boolean;
  requestQueue?: boolean;
  requestMembers?: { key: string; fingerprint: string }[];
  title: string;
  description?: string;
  count?: number;
  actionLabel?: string;
  regionLabel?: string;
  foreground?: boolean;
  disabled?: boolean;
  group?: "correction";
  pulse?: boolean;
  open: (container?: HTMLElement | null) => void;
};
const identity = (item: OperationalAttentionItem) =>
  JSON.stringify([item.key, item.fingerprint, item.level]);
type Registry = {
  urgentInFooter: boolean;
  items: OperationalAttentionItem[];
  backgrounded: Set<string>;
  publish: (source: string, items: OperationalAttentionItem[]) => () => void;
  background: (items: OperationalAttentionItem[]) => void;
};
const AttentionContext = createContext<Registry | null>(null);
const RequestPlacementContext = createContext(false);
export function OperationalAttentionProvider({
  children,
  urgentInFooter = false,
}: {
  children: ReactNode;
  urgentInFooter?: boolean;
}) {
  const [sources, setSources] = useState<
    Map<string, OperationalAttentionItem[]>
  >(() => new Map());
  const [backgrounded, setBackgrounded] = useState<Set<string>>(
    () => new Set(),
  );
  const publish = useCallback(
    (source: string, items: OperationalAttentionItem[]) => {
      setSources((previous) => new Map(previous).set(source, items));
      return () =>
        setSources((previous) => {
          const next = new Map(previous);
          next.delete(source);
          return next;
        });
    },
    [],
  );
  const background = useCallback(
    (items: OperationalAttentionItem[]) =>
      setBackgrounded(
        (previous) => new Set([...previous, ...items.map(identity)]),
      ),
    [],
  );
  const items = useMemo(
    () =>
      [
        ...new Map(
          [...sources.values()].flat().map((item) => [item.key, item]),
        ).values(),
      ].sort((a, b) => rank[a.level] - rank[b.level]),
    [sources],
  );
  return (
    <RequestPlacementContext.Provider value={urgentInFooter}>
      <AttentionContext.Provider
        value={{ items, backgrounded, publish, background, urgentInFooter }}
      >
        {children}
      </AttentionContext.Provider>
    </RequestPlacementContext.Provider>
  );
}
function belongsToRequests(item: OperationalAttentionItem) {
  return Boolean(
    item.requestQueue ||
    item.group === "correction" ||
    /^(authorization:|correction:|cancellations:|cancellation-replies:|refunds:|refund-replies:)/.test(
      item.key,
    ),
  );
}
export function useOperationalRequestPlacement() {
  return useContext(RequestPlacementContext);
}
export function useOperationalAttentionLevel(unit?: string, includeRequests = false) {
  const registry = useContext(AttentionContext);
  return registry?.items.find(
    (item) => item.count !== 0 && (!unit || !item.unit || item.unit === unit) &&
      (includeRequests || !registry.urgentInFooter || !belongsToRequests(item)),
  )?.level;
}
export function useOperationalRequestItems(sector?: string, unit?: string) {
  return (useContext(AttentionContext)?.items ?? []).filter(
    (item) =>
      belongsToRequests(item) &&
      item.level !== "urgent" &&
      item.count !== 0 &&
      (!unit || !item.unit || item.unit === unit) &&
      (!sector || !item.sector || sector === item.sector),
  );
}
export function useOperationalUrgentItems(sector?: string, unit?: string) {
  const items = useContext(AttentionContext)?.items ?? [];
  return items.filter(
    (item) =>
      item.level === "urgent" &&
      item.count !== 0 &&
      (!unit || !item.unit || item.unit === unit) &&
      (!sector ||
        item.sector === sector ||
        (sector === "Caixa" && item.financial)),
  );
}
export function useOperationalRefundItems(unit: string) {
  return (useContext(AttentionContext)?.items ?? []).filter(
    (item) => item.key === `refunds:${unit}` && item.count !== 0,
  );
}
/** Recollecting never acknowledges, archives or completes a business occurrence. */
export function OperationalAttentionSource({
  items,
}: {
  items: OperationalAttentionItem[];
}) {
  const registry = useContext(AttentionContext);
  const portalContainer = useOperationalPortalContainer();
  const source = useId();
  const publish = registry?.publish;
  const populated = useMemo(
    () => items.filter((item) => item.count !== 0),
    [items],
  );
  useEffect(() => publish?.(source, populated), [publish, source, populated]);
  const [selectedLevel, setSelectedLevel] = useState<AttentionLevel | null>(
    null,
  );
  const visible = (registry?.items ?? populated)
    .filter(
      (item) =>
        item.foreground !== false &&
        !(
          registry?.urgentInFooter &&
          (item.level === "urgent" || belongsToRequests(item))
        ) &&
        !registry?.backgrounded.has(identity(item)),
    )
    .sort((a, b) => rank[a.level] - rank[b.level]);
  // Persistent-notice readers can project this same source into a modal. Each
  // projection renders the one canonical bar; other sources only publish.
  if (
    !visible.length ||
    (registry && !populated.some((item) => item.key === visible[0].key))
  )
    return null;
  const regular = visible.find((item) => item.group !== "correction");
  const correction = visible.find((item) => item.group === "correction");
  const displayed = (registry ? [regular, correction] : visible).filter(
    (item): item is OperationalAttentionItem => Boolean(item),
  );
  const choices = (registry?.items ?? items).filter(
    (item) => item.group !== "correction" && item.level === selectedLevel,
  );
  return (
    <>
      <style>{halfGuidancePulseCss}</style>
      {displayed.length > 0 && (
        <aside
          aria-label={
            displayed.length === 1
              ? (displayed[0].regionLabel ?? "Avisos da operação")
              : "Avisos da operação"
          }
          className={`flex min-w-0 items-center gap-1 px-3 py-1 ${catalogReadingTextClassName} ${tones[regular?.level ?? "pending"]}`}
        >
          {displayed.map((first, index) => (
            <div
              key={first.key}
              role={first.level === "urgent" ? "alert" : "status"}
              aria-label={
                first.level === "urgent" ? first.regionLabel : undefined
              }
              className={`min-w-0 flex-1 ${index ? "border-l border-current/25 pl-2" : ""} ${first.group === "correction" ? "text-[#765315] dark:text-[#f2cf83]" : ""}`}
            >
              <Button
                type="button"
                variant="ghost"
                className="h-auto min-h-11 w-full justify-between gap-2 whitespace-normal px-0 text-left text-inherit hover:bg-transparent hover:text-inherit"
                disabled={first.disabled}
                data-order-search-arrival={first.pulse ? "true" : undefined}
                onClick={() => {
                  const sameLevel = visible.filter(
                    (item) =>
                      item.group !== "correction" && item.level === first.level,
                  );
                  if (
                    first.group !== "correction" &&
                    registry &&
                    sameLevel.length > 1
                  )
                    setSelectedLevel(first.level);
                  else first.open(portalContainer);
                }}
                aria-label={
                  first.actionLabel ??
                  `${attentionLabels[first.level]} · ${first.title}`
                }
              >
                <span className="min-w-0 break-words">
                  <strong
                    className={
                      displayed.length > 1 ? "whitespace-nowrap" : undefined
                    }
                  >
                    {first.group === "correction"
                      ? "A corrigir"
                      : attentionLabels[first.level]}{" "}
                    ·{" "}
                    {registry
                      ? visible
                          .filter((item) =>
                            first.group === "correction"
                              ? item.group === "correction"
                              : item.group !== "correction" &&
                                item.level === first.level,
                          )
                          .reduce((sum, item) => sum + (item.count ?? 1), 0)
                      : (first.count ?? 1)}
                  </strong>
                  {first.actionLabel &&
                    first.group !== "correction" &&
                    displayed.length === 1 && (
                      <span className="block text-sm">{first.title}</span>
                    )}
                  {first.description &&
                    first.actionLabel &&
                    first.group !== "correction" &&
                    displayed.length === 1 && (
                      <span className="block text-sm">{first.description}</span>
                    )}
                </span>
                {first.actionLabel &&
                first.group !== "correction" &&
                displayed.length === 1 ? (
                  <span className="shrink-0 font-semibold">
                    {first.actionLabel}
                  </span>
                ) : (
                  <ChevronRight
                    className={
                      displayed.length > 1
                        ? "hidden size-5 shrink-0 min-[360px]:block"
                        : "size-5 shrink-0"
                    }
                    aria-hidden="true"
                  />
                )}
              </Button>
            </div>
          ))}
          {registry && (
            <HeaderSurfaceCloseButton
              ariaLabel="Recolher avisos para o menu"
              disabled={visible.some((item) => item.disabled)}
              onClose={() => registry.background(visible)}
            />
          )}
        </aside>
      )}
      {selectedLevel !== null && choices.length > 0 && (
        <OperationalDialog
          open={selectedLevel !== null && choices.length > 0}
          title={selectedLevel ? attentionLabels[selectedLevel] : "Urgente"}
          onClose={() => setSelectedLevel(null)}
        >
          <OperationalAttentionEntries
            items={choices}
            onSelect={() => setSelectedLevel(null)}
          />
        </OperationalDialog>
      )}
    </>
  );
}
export function OperationalAttentionMenu({
  onSelect,
  unit,
  includeRequests = false,
}: { onSelect?: () => void; unit?: string; includeRequests?: boolean } = {}) {
  const registry = useContext(AttentionContext);
  const items =
    registry?.items.filter(
      (item) => (!unit || !item.unit || item.unit === unit) &&
        (includeRequests || !registry.urgentInFooter || !belongsToRequests(item)),
    ) ?? [];
  if (!items.length) return null;
  return (
    <section aria-label="Pendências e avisos" className="space-y-1 py-2">
      {(
        [
          [
            "Urgente",
            items.filter(
              (item) => item.group !== "correction" && item.level === "urgent",
            ),
          ],
          ["A corrigir", items.filter((item) => item.group === "correction")],
          [
            "Pendente",
            items.filter(
              (item) => item.group !== "correction" && item.level === "pending",
            ),
          ],
          [
            "Informativo",
            items.filter(
              (item) =>
                item.group !== "correction" && item.level === "informative",
            ),
          ],
        ] as const
      ).map(([label, items]) => {
        const visible = items.filter((item) => item.count !== 0);
        if (!visible.length) return null;
        const count = visible.reduce((sum, item) => sum + (item.count ?? 1), 0);
        return (
          <OperationalMenuGroup key={label} title={label} summary={count}>
            <OperationalAttentionEntries items={visible} onSelect={onSelect} />
          </OperationalMenuGroup>
        );
      })}
    </section>
  );
}
export function OperationalAttentionEntries({
  items,
  onSelect,
  direct = false,
}: {
  items: OperationalAttentionItem[];
  onSelect?: () => void;
  direct?: boolean;
}) {
  const portalContainer = useOperationalPortalContainer();
  return (
    <>
      {items.map((item) => (
        <Button
          key={item.key}
          type="button"
          variant="ghost"
          disabled={item.disabled}
          className="h-auto min-h-11 w-full justify-start gap-3 whitespace-normal text-left"
          onClick={() => {
            onSelect?.();
            item.open(portalContainer);
          }}
        >
          <span
            aria-hidden="true"
            className={`size-2.5 shrink-0 rounded-full ${attentionDotClasses[item.level]}`}
          />
          <span className="min-w-0 break-words">
            <span className="block font-semibold">
              {!direct && (
                <>
                  {item.group === "correction"
                    ? "A corrigir"
                    : attentionLabels[item.level]}{" "}
                  ·{" "}
                </>
              )}
              {item.title}
            </span>
            {item.description && (
              <span className="block text-sm text-muted-foreground">
                {item.description}
              </span>
            )}
          </span>
        </Button>
      ))}
    </>
  );
}
export function OperationalAttentionSignal({
  level,
}: {
  level: AttentionLevel | undefined;
}) {
  return level ? (
    <span
      data-operational-attention-signal={level}
      role="status"
      aria-label={`${attentionLabels[level]}: há assuntos no menu`}
      className={`absolute right-0.5 top-0.5 size-2.5 rounded-full ring-2 ring-background ${attentionDotClasses[level]}`}
    />
  ) : null;
}
