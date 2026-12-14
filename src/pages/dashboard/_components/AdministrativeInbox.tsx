import { useEffect, useRef, useState, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { useQuery } from "convex/react";
import {
  Search,
  Plus,
  ChevronRight,
  ChevronDown,
  UserRound,
  UsersRound,
  Funnel,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { OperationalDialog } from "./OperationalDialog";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import {
  centralKindLabels,
  centralStatusLabels,
  type CentralEntry,
} from "@/convex/administration/contracts";
import {
  attentionAreaLabels,
  type AttentionArea,
} from "@/convex/catalog/managerIssueContracts";
import {
  ManagerFilterSelect,
  ManagerSectorHeading,
  SelectItem,
} from "./ManagerIssuePrimitives";
import { AdministrativeCompose } from "./AdministrativeCompose";
import { AdministrativeMessageDetail } from "./AdministrativeMessageDetail";
import { conferenceNoticePresentation } from "./conferenceNoticePresentation";
import type { InterfaceScale } from "./InterfaceScalePopover";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { AdministrativeEntryStatus } from "./ManagerIssuePrimitives";
import type { Id } from "@/convex/_generated/dataModel";
import { cancellationSnapshotRef } from "@/pages/operations/cancellationReferences";
import { CancellationAccessCard } from "./CancellationAccessCard";
import { useOperationalPortalContainer } from "./OperationalViewport";
import { refundSnapshotRef } from "@/pages/operations/refundReferences";
export function AdministrativeInbox({
  credential,
  unit,
  units,
  manager,
  onUnitChange,
  onBusyChange,
  onOpenSource,
  scale,
  renderHeader,
  initialKey,
  refundAccess = false,
  pendingGroup,
  messagesOnly = false,
  onReturnToOrigin,
  direct = false,
}: {
  credential: string;
  unit: string;
  units: string[];
  manager: boolean;
  onUnitChange: (u: string) => void;
  onBusyChange: (v: boolean) => void;
  onOpenSource: (
    s:
      | "catalog"
      | "agenda"
      | "fulfillment"
      | "correction"
      | "cancellations"
      | "cancellation-mine"
      | "refunds"
      | "refund-result",
    order?: BasketOrder,
    changeId?: Id<"orderChanges">,
    recordId?: Id<"orderFinancialRecords">,
  ) => void;
  scale?: InterfaceScale;
  renderHeader?: (actions: ReactNode) => ReactNode;
  initialKey?: string;
  refundAccess?: boolean;
  pendingGroup?: "other" | "administrative";
  messagesOnly?: boolean;
  onReturnToOrigin?: () => void;
  direct?: boolean;
}) {
  const portalContainer = useOperationalPortalContainer();
  const refundSnapshot = useQuery(
    refundSnapshotRef,
    refundAccess && !direct && !messagesOnly ? { credential, unit } : "skip",
  );
  const [view, setView] = useState<"received" | "sent" | "history">("received"),
    [unitScope, setUnitScope] = useState(false),
    [search, setSearch] = useState(""),
    [area, setArea] = useState("all"),
    [kind, setKind] = useState("all"),
    [offset, setOffset] = useState(0),
    [selected, setSelected] = useState<CentralEntry | null>(null),
    [creating, setCreating] = useState(false),
    [scopeOpen, setScopeOpen] = useState(false),
    [filtersOpen, setFiltersOpen] = useState(false),
    [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const requestedKey =
    initialKey && initialKey !== dismissedKey ? initialKey : null;
  const requested = useQuery(
    api.administration.central.detail,
    requestedKey ? { credential, unit, key: requestedKey } : "skip",
  );
  const selectedEntry = selected ?? (requestedKey ? requested : null);
  const cancellationAccess = manager && unit === "matriz";
  const cancellationSnapshot = useQuery(
    cancellationSnapshotRef,
    cancellationAccess && !direct && !messagesOnly ? { credential, unit: "matriz" } : "skip",
  );
  const routedCancellation = useRef<string | null>(null);
  const requestedCancellation =
    requestedKey &&
    requested?.source === "cancellation" &&
    requested.changeId &&
    requested.key === requestedKey &&
    requestedKey === `cancellation:${requested.changeId}` &&
    (cancellationAccess || (unit === "matriz" && requested.sent))
      ? requested
      : null;
  useEffect(() => {
    if (
      !requestedCancellation ||
      routedCancellation.current === requestedCancellation.key
    )
      return;
    routedCancellation.current = requestedCancellation.key;
    onOpenSource(
      requestedCancellation.cancellationReply || !manager
        ? "cancellation-mine"
        : "cancellations",
      undefined,
      requestedCancellation.changeId as Id<"orderChanges">,
    );
  }, [requestedCancellation, onOpenSource]);
  const data = useQuery(
    api.administration.central.list,
    direct
      ? "skip"
      : {
          credential,
          unit,
          view,
          unitScope,
          search,
          offset,
          ...(area !== "all" ? { area: area as AttentionArea } : {}),
          ...(kind !== "all" ? { kind } : {}),
          ...(pendingGroup && view === "received" ? { pendingGroup } : {}),
          ...(messagesOnly ? { messagesOnly } : {}),
        },
  );
  const detail =
    selectedEntry && !requestedCancellation ? (
      <AdministrativeMessageDetail
        key={selectedEntry.key + selectedEntry.fingerprint}
        entry={selectedEntry}
        credential={credential}
        unit={unit}
        manager={manager}
        scale={scale}
        onClose={() => {
          if (onReturnToOrigin && requestedKey === selectedEntry.key) {
            onReturnToOrigin();
            return;
          }
          setSelected(null);
          if (requestedKey) setDismissedKey(requestedKey);
        }}
        onBusyChange={onBusyChange}
        onOpenSource={onOpenSource}
      />
    ) : null;
  if (direct)
    return (
      <>
        {requestedKey && requested === undefined ? (
          <OperationalDialog
            open
            title="Central Administrativa"
            onClose={() => onReturnToOrigin?.()}
            scale={scale}
          >
            <p role="status">Carregando assunto…</p>
          </OperationalDialog>
        ) : !requestedKey || requested === null ? (
          <OperationalDialog
            open
            title="Central Administrativa"
            onClose={() => onReturnToOrigin?.()}
            scale={scale}
          >
            <p>
              Este assunto não está disponível para sua sessão nesta unidade.
            </p>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => onReturnToOrigin?.()}
            >
              Voltar para a tela anterior
            </Button>
          </OperationalDialog>
        ) : (
          detail
        )}
      </>
    );
  const areas = Object.keys(attentionAreaLabels) as AttentionArea[];
  const reset = () => setOffset(0);
  const ScopeIcon = unitScope ? UsersRound : UserRound;
  const headerActions = (
    <div className="flex items-center gap-1">
      {manager && (
        <Popover.Root open={scopeOpen} onOpenChange={setScopeOpen}>
          <Popover.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Abrangência: ${unitScope ? "Da unidade" : "Minhas"}`}
              title={unitScope ? "Da unidade" : "Minhas"}
              className="h-11 w-11 gap-0.5 rounded-full text-current hover:bg-white/10 hover:text-current"
            >
              <ScopeIcon aria-hidden className="size-5 stroke-[1.8]" />
              <ChevronDown aria-hidden className="size-3.5" />
            </Button>
          </Popover.Trigger>
          <Popover.Portal container={portalContainer}>
            <Popover.Content
              align="end"
              sideOffset={8}
              collisionPadding={8}
              aria-label="Abrangência"
              className="z-50 w-[min(14rem,calc(100vw-15.6px))] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overscroll-contain rounded-[16px] border border-[#ded9cf] bg-[#fffdfa] text-[#27251f] shadow-[0_18px_40px_rgba(25,25,20,0.22)] outline-none dark:border-white/12 dark:bg-[#171712] dark:text-[#f4eee4]"
            >
              <OperationalReadingSurface scale={scale}>
                <div className="grid gap-1 p-2">
                  {(
                    [
                      [false, "Minhas", UserRound],
                      [true, "Da unidade", UsersRound],
                    ] as const
                  ).map(([scope, label, Icon]) => (
                    <Button
                      key={label}
                      variant={unitScope === scope ? "secondary" : "ghost"}
                      aria-pressed={unitScope === scope}
                      className="min-h-11 justify-start"
                      onClick={() => {
                        setUnitScope(scope);
                        setScopeOpen(false);
                        reset();
                      }}
                    >
                      <Icon aria-hidden className="size-4" />
                      {label}
                    </Button>
                  ))}
                </div>
              </OperationalReadingSurface>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-11 w-11 rounded-full text-current hover:bg-white/10 hover:text-current"
        aria-label="Nova mensagem"
        title="Nova mensagem"
        onClick={() => setCreating(true)}
      >
        <Plus aria-hidden className="size-5 stroke-[1.8]" />
      </Button>
    </div>
  );
  return (
    <>
      {renderHeader ? renderHeader(headerActions) : headerActions}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-2xl p-3 md:p-4">
          <section aria-label="Central Administrativa" className="space-y-4">
            {cancellationAccess && !messagesOnly && (
              <CancellationAccessCard
                pendingCount={cancellationSnapshot?.count}
                onOpen={() => onOpenSource("cancellations")}
              />
            )}
            {refundAccess && !messagesOnly && (
              <CancellationAccessCard
                label="Devoluções"
                ariaLabel="Abrir devoluções"
                pendingCount={refundSnapshot?.count}
                onOpen={() => onOpenSource("refunds")}
              />
            )}
            <div
              aria-label="Mensagens administrativas"
              className="grid grid-cols-3 gap-1 rounded-xl border border-border/60 bg-background p-1"
            >
              {(
                [
                  ["received", "Recebidos"],
                  ["sent", "Enviados"],
                  ["history", "Histórico"],
                ] as const
              ).map(([v, label]) => (
                <Button
                  key={v}
                  className="min-h-11 min-w-0 px-1 text-sm"
                  aria-pressed={view === v}
                  variant={view === v ? "secondary" : "ghost"}
                  onClick={() => {
                    setView(v);
                    reset();
                  }}
                >
                  {label}
                </Button>
              ))}
            </div>
            <InputGroup
              aria-label="Busca de mensagens"
              className="h-12 rounded-xl bg-background"
            >
              <InputGroupAddon>
                <Search aria-hidden className="size-5" />
              </InputGroupAddon>
              <InputGroupInput
                aria-label="Buscar mensagens"
                placeholder="Buscar mensagens"
                className="min-w-0 text-base"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  reset();
                }}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-sm"
                  className="relative size-11 rounded-full"
                  aria-label="Filtros"
                  title="Filtros"
                  aria-haspopup="dialog"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen(true)}
                >
                  <Funnel aria-hidden className="size-5 stroke-[1.8]" />
                  {(area !== "all" || kind !== "all") && (
                    <span
                      className="absolute right-2 top-2 size-1.5 rounded-full bg-[#685c20] dark:bg-[#f3c4a2]"
                      aria-label="Filtros ativos"
                    />
                  )}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <OperationalDialog
              open={filtersOpen}
              title="Filtros"
              onClose={() => setFiltersOpen(false)}
              scale={scale}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <ManagerFilterSelect
                  label="Área"
                  value={area}
                  onChange={(v) => {
                    setArea(v);
                    reset();
                  }}
                >
                  <SelectItem value="all">Todas</SelectItem>
                  {areas.map((a) => (
                    <SelectItem key={a} value={a}>
                      {attentionAreaLabels[a]}
                    </SelectItem>
                  ))}
                </ManagerFilterSelect>
                <ManagerFilterSelect
                  label="Tipo"
                  value={kind}
                  onChange={(v) => {
                    setKind(v);
                    reset();
                  }}
                >
                  <SelectItem value="all">Todos</SelectItem>
                  {Object.entries(centralKindLabels).map(([v, label]) => (
                    <SelectItem key={v} value={v}>
                      {label}
                    </SelectItem>
                  ))}
                </ManagerFilterSelect>
                {units.length > 1 && (
                  <ManagerFilterSelect
                    label="Unidade"
                    value={unit}
                    onChange={(v) => {
                      onUnitChange(v);
                      reset();
                    }}
                  >
                    {units.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u === "matriz" ? "Matriz" : u}
                      </SelectItem>
                    ))}
                  </ManagerFilterSelect>
                )}
              </div>
              {manager && (
                <Button
                  className="min-h-11 w-full justify-between"
                  variant="outline"
                  onClick={() => {
                    setFiltersOpen(false);
                    onOpenSource("catalog");
                  }}
                >
                  Pendências por área
                  <ChevronRight aria-hidden className="size-4" />
                </Button>
              )}
            </OperationalDialog>
            {!data ? (
              <p role="status" className="py-6 text-center text-sm">
                Carregando mensagens…
              </p>
            ) : data.page.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Nenhuma mensagem nesta seleção.
              </p>
            ) : (
              areas.map((a) => {
                const items = data.page.filter((e) => e.area === a);
                return (
                  items.length > 0 && (
                    <section key={a} className="space-y-2">
                      <ManagerSectorHeading
                        area={a}
                        count={data.areaCounts?.[a] ?? items.length}
                      />
                      {items.map((e) => (
                        <button
                          key={e.key}
                          type="button"
                          className="flex min-h-11 w-full items-center gap-3 rounded-xl border border-border bg-background p-3 text-left hover:bg-muted/40"
                          onClick={() => {
                            if (e.source === "correction") {
                              onOpenSource("correction", e.order);
                              return;
                            }
                            if (e.source === "refund" && e.recipient) {
                              onOpenSource(
                                e.refundReply ? "refund-result" : "refunds",
                                undefined,
                                e.refundReply && e.refundChangeId
                                  ? (e.refundChangeId as Id<"orderChanges">)
                                  : undefined,
                                !e.refundReply && e.financialRecordId
                                  ? (e.financialRecordId as Id<"orderFinancialRecords">)
                                  : undefined,
                              );
                              return;
                            }
                            if (
                              e.source === "cancellation" &&
                              e.changeId &&
                              (cancellationAccess ||
                                (unit === "matriz" && e.sent)) &&
                              e.key === `cancellation:${e.changeId}`
                            )
                              onOpenSource(
                                e.cancellationReply || !manager
                                  ? "cancellation-mine"
                                  : "cancellations",
                                undefined,
                                e.changeId as Id<"orderChanges">,
                              );
                            else setSelected(e);
                          }}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="break-words text-sm font-semibold">
                              {conferenceNoticePresentation(e)?.title ??
                                e.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {e.source === "fulfillment" ? (
                                <>
                                  {e.conferenceLabel && (
                                    <>{e.conferenceLabel} · </>
                                  )}
                                  <AdministrativeEntryStatus entry={e} />
                                </>
                              ) : (
                                <>
                                  {centralKindLabels[e.kind]} ·{" "}
                                  {e.assumed
                                    ? "Assumida"
                                    : e.acknowledged
                                      ? "Ciente"
                                      : (centralStatusLabels[e.status] ??
                                        e.status)}
                                </>
                              )}
                            </p>
                            <p className="line-clamp-2 break-words text-sm text-muted-foreground">
                              {conferenceNoticePresentation(e)?.note ?? e.note}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {conferenceNoticePresentation(e)?.showSender !==
                                false && <>{e.sender} · </>}
                              {new Date(e.date).toLocaleDateString("pt-BR")}
                              {e.priority === 0 ? " · Prioridade alta" : ""}
                            </p>
                          </div>
                          <ChevronRight
                            aria-hidden
                            className="size-4 shrink-0"
                          />
                        </button>
                      ))}
                    </section>
                  )
                );
              })
            )}
            {requestedKey && requested === undefined && (
              <p role="status" className="text-sm">
                Carregando assunto…
              </p>
            )}
            {requestedKey && requested === null && (
              <div
                role="status"
                className="space-y-2 rounded-xl border border-border p-3"
              >
                <p>
                  Este assunto não está disponível para sua sessão nesta
                  unidade.
                </p>
                <Button
                  variant="outline"
                  className="min-h-11"
                  onClick={() => {
                    if (onReturnToOrigin) onReturnToOrigin();
                    else setDismissedKey(requestedKey);
                  }}
                >
                  {onReturnToOrigin
                    ? "Voltar para a tela anterior"
                    : "Voltar às mensagens"}
                </Button>
              </div>
            )}
            {data && data.total > 20 && (
              <div className="flex items-center gap-2">
                <Button
                  className="min-h-11"
                  variant="outline"
                  disabled={!offset}
                  onClick={() => setOffset(Math.max(0, offset - 20))}
                >
                  Anterior
                </Button>
                <span className="flex-1 text-center text-sm">
                  {offset + 1}–{Math.min(offset + 20, data.total)} de{" "}
                  {data.total}
                </span>
                <Button
                  className="min-h-11"
                  variant="outline"
                  disabled={offset + 20 >= data.total}
                  onClick={() => setOffset(offset + 20)}
                >
                  Próxima
                </Button>
              </div>
            )}
            {detail}
            {creating && (
              <AdministrativeCompose
                credential={credential}
                unit={unit}
                manager={manager}
                scale={scale}
                onClose={() => setCreating(false)}
                onBusyChange={onBusyChange}
              />
            )}
          </section>
        </div>
      </main>
    </>
  );
}
