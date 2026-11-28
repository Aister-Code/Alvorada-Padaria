import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ConvexError } from "convex/values";
import { useMutation, useQuery } from "convex/react";
import { useLocation } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  History,
  ListChecks,
  LoaderCircle,
} from "lucide-react";
import { operationalHeaderMetaControlClassName } from "./OperationalPageHeader";
import { operationalTableLabel } from "@/pages/catalog/_components/OperationalTableIdentity";
import {
  useAdministrativeArrivalHost,
  usePublishAdministrativeAttention,
} from "./AdministrativeArrivalPlacement";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { api } from "@/convex/_generated/api";
import {
  hasOperationalRole,
  operationalRoles,
} from "@/convex/auth/rolePermissions";
import {
  centralEntryStatusLabel,
  type CentralNotification,
} from "@/convex/administration/contracts";
import { Button } from "@/components/ui/button";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { conferenceNoticePresentation } from "./conferenceNoticePresentation";
import {
  catalogPanelTitleClassName,
  catalogReadingTextClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
import { AuthorizationNotice } from "./AuthorizationNotice";
import {
  routineInformation,
  summarizeAttention,
  attentionWithoutMirrors,
  groupCorrectionPresentation,
} from "./administrativeAttention";

import { OperationalActionsMenu } from "./OperationalActionsMenu";
import { OperationalDialog } from "./OperationalDialog";
import { OperationalOrderHistoryDialog } from "@/pages/operations/OperationalOrderHistoryDialog";
import { operationalReasonLabel } from "@/convex/operations/reasonMediaContracts";
import {
  OperationalPersistentNotice,
  OperationalPortalScope,
} from "./OperationalViewport";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import {
  OperationalAttentionSource,
  useOperationalRequestPlacement,
} from "./OperationalAttention";
import { orderSearchArrivalGuidanceMs } from "@/pages/catalog/_components/halfGuidance";

const isCorrection = (entry: CentralNotification) =>
  entry.source === "correction" ||
  Boolean(
    entry.order &&
    (entry.conferenceDifference ||
      (entry.source === "fulfillment" &&
        entry.status === "correction_pending")),
  );

type Props = {
  onOpen: (key: string, unit: string, order?: BasketOrder) => void;
  hidden?: boolean;
  disabled?: boolean;
};

const identity = (entry: Pick<CentralNotification, "key" | "fingerprint">) =>
  JSON.stringify([entry.key, entry.fingerprint]);

const arrivalActions: Record<CentralNotification["kind"], string> = {
  notice: "Ver comunicado",
  request: "Ver solicitação",
  task: "Ver tarefa",
  result: "Ver resposta",
  issue: "Ver pendência",
};

function orderIdentity(entry: CentralNotification) {
  return entry.order
    ? JSON.stringify(
        Object.entries(entry.order).sort(([a], [b]) => a.localeCompare(b)),
      )
    : null;
}

function canAcknowledge(entry: CentralNotification) {
  return (
    !entry.requiresAuthorization &&
    entry.canAcknowledge !== false &&
    !["correction", "refund", "cancellation"].includes(entry.source ?? "")
  );
}

function acknowledgeError(cause: unknown) {
  const message = cause instanceof ConvexError ? String(cause.data) : "";
  if (
    /client_unauthenticated|client_forbidden|autorizad|sessão|destinado/i.test(
      message,
    )
  )
    return "Acesso não autorizado. Faça login novamente.";
  if (/alterado|indisponível/i.test(message)) return message;
  return "Não foi possível registrar sua ciência. Tente novamente.";
}

/** Presentation never acknowledges, resolves or navigates without its authorized handlers. */
export function AdministrativeArrivalsPanel({
  entries,
  busy = new Set<string>(),
  errors = {},
  onAcknowledge,
  onOpen,
  onHistory,
  reopenKey = 0,
  triggerLabel,
  loading = false,
  sector,
  triggerPresentation,
  hideTrigger = false,
}: {
  entries: CentralNotification[];
  busy?: Set<string>;
  errors?: Record<string, string>;
  onAcknowledge: (entry: CentralNotification) => void;
  onOpen: (entry: CentralNotification) => void;
  onHistory?: (entry: CentralNotification) => void;
  reopenKey?: number;
  triggerLabel?: string;
  loading?: boolean;
  sector?: string;
  triggerPresentation?: "header";
  hideTrigger?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [trackingOrder, setTrackingOrder] = useState<string | null>(null);
  const cleanCorrections = triggerLabel === "A corrigir";
  const headerTrigger = triggerPresentation === "header";
  const reopened = useRef(reopenKey);
  useEffect(() => {
    if (hideTrigger && !entries.length && trackingOrder === null)
      setExpanded(false);
  }, [hideTrigger, entries.length, trackingOrder]);
  useEffect(() => {
    if (reopenKey > reopened.current) setExpanded(true);
    reopened.current = reopenKey;
  }, [reopenKey]);
  const contentId = useId();
  const groups = new Map<string, CentralNotification[]>();
  for (const entry of cleanCorrections
    ? attentionWithoutMirrors(entries)
    : summarizeAttention(entries)) {
    const key = orderIdentity(entry) ?? identity(entry);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const orderCount = [...groups.values()].filter(
    (group) => group[0].order,
  ).length;
  const noticeCount = groups.size - orderCount;
  if (!entries.length && !triggerLabel) return null;
  const heading = `Pendências${orderCount ? ` · ${orderCount} ${orderCount === 1 ? "pedido" : "pedidos"}` : " da operação"}${noticeCount && orderCount ? ` · ${noticeCount} ${noticeCount === 1 ? "aviso" : "avisos"}` : ""}`;
  return (
    <section
      aria-label="Pendências da operação"
      className={`min-w-0 ${catalogReadingTextClassName}`}
    >
      {!hideTrigger && (!expanded || headerTrigger) && (
        <Button
          type="button"
          variant="ghost"
          aria-expanded={expanded}
          aria-controls={contentId}
          aria-label={
            headerTrigger
              ? `${triggerLabel ?? "Pendências"}${sector ? ` · ${sector}` : ""}, ${loading ? "carregando" : `${orderCount} ${orderCount === 1 ? "pedido" : "pedidos"}`}`
              : "Pendências da operação"
          }
          disabled={loading || !entries.length}
          className={
            headerTrigger
              ? `${operationalHeaderMetaControlClassName} max-w-full justify-end whitespace-normal px-0 hover:bg-transparent hover:text-current`
              : `flex h-auto min-h-[62px] max-w-full justify-between gap-2 whitespace-normal px-3 py-2 ${triggerLabel === "A corrigir" ? "text-[#865700] dark:text-[#edc38a]" : "text-[#35422d] dark:text-foreground"} ${triggerLabel ? "w-full" : "ml-auto w-auto"}`
          }
          onClick={() => setExpanded((previous) => !previous)}
        >
          <span
            data-operational-header-attention={headerTrigger || undefined}
            className={
              headerTrigger
                ? "inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-[10px] bg-[#ffd8ca] px-2.5 py-1 text-[#6d3029] dark:bg-[#ecb4a6] dark:text-[#472b2d]"
                : "contents"
            }
          >
            <span role="status" className={"min-w-0 font-semibold"}>
              {triggerLabel
                ? headerTrigger
                  ? `${triggerLabel} · ${loading ? "—" : orderCount}`
                  : `${triggerLabel}${sector ? ` · ${sector}` : ""}`
                : heading}
            </span>
            {triggerLabel && !headerTrigger && (
              <span className="ml-auto px-2 font-bold tabular-nums">
                {loading ? "—" : orderCount}
              </span>
            )}
            {headerTrigger ? (
              <ChevronDown
                aria-hidden="true"
                className={`size-3.5 shrink-0 ${expanded ? "rotate-180" : ""}`}
              />
            ) : (
              triggerLabel !== "A corrigir" && (
                <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
              )
            )}
          </span>
        </Button>
      )}
      <OperationalDialog
        compact
        open={expanded}
        title={`${triggerLabel === "A corrigir" ? "A corrigir" : "Pendências"}${sector ? ` · ${sector}` : ""}`}
        onClose={() => setExpanded(false)}
      >
        <div id={contentId} className="divide-y divide-border/50">
          {[...groups].map(([key, updates]) => {
            const hasCorrection = updates.some(
              (entry) => entry.source === "correction",
            );
            const hasOperationalTask = updates.some(
              (entry) =>
                entry.source === "correction" || entry.source === "fulfillment",
            );
            // The automatic impediment mirror is already represented by its task
            // and recorded order history. Keep the receipt/fingerprint untouched.
            const visible = updates.filter(
              (entry) =>
                !(
                  hasCorrection &&
                  entry.source === "fulfillment" &&
                  entry.status === "correction_pending"
                ) &&
                !(
                  hasOperationalTask &&
                  entry.source === "result" &&
                  entry.key.startsWith("fulfillment-result:")
                ),
            );
            const ordered = [...visible].sort(
              (a, b) =>
                (a.source === "correction" ? -1 : (a.priority ?? 2)) -
                (b.source === "correction" ? -1 : (b.priority ?? 2)),
            );
            const first = ordered[0];
            const customerName = ordered
              .find((entry) => entry.customerName?.trim())
              ?.customerName?.trim();
            const number = ordered
              .find((entry) => entry.orderNumber?.trim())
              ?.orderNumber?.replace(/^Pedido\s+/, "");
            const orderSectorLabel = ordered.find(
              (entry) => entry.orderSectorLabel,
            )?.orderSectorLabel;
            const table = ordered.find(
              (entry) => entry.mesaNumero !== undefined,
            );
            return (
              <article
                key={key}
                aria-label={first.title}
                className="min-w-0 space-y-3 py-4 first:pt-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className={`${catalogPanelTitleClassName} break-words`}>
                      {(table?.mesaNumero !== undefined
                        ? operationalTableLabel(table.mesaNumero)
                        : undefined) ||
                        customerName ||
                        (first.conferenceDifference
                          ? "Pedido ajustado"
                          : (conferenceNoticePresentation(first)?.title ??
                            (first.order
                              ? number
                                ? `Pedido ${number}`
                                : "Pedido vinculado"
                              : first.title)))}
                    </h2>
                    {table?.mesaNumero !== undefined ? (
                      <p className="mt-1 break-words text-sm text-muted-foreground">
                        {[
                          customerName,
                          number ? `Pedido ${number}` : undefined,
                          table.mesaArea === "salao"
                            ? "Salão"
                            : table.mesaArea === "calcada"
                              ? "Calçada"
                              : undefined,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : (
                      ((customerName && number) || orderSectorLabel) && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {customerName && number ? `Pedido ${number}` : null}
                          {customerName && number && orderSectorLabel
                            ? " · "
                            : null}
                          {orderSectorLabel}
                        </p>
                      )
                    )}
                  </div>
                  {first.order && (
                    <OperationalActionsMenu
                      title="Opções da pendência"
                      label={`Opções da pendência ${number ?? "do pedido"}`}
                      closeOnAction
                      orientation={cleanCorrections ? "vertical" : "horizontal"}
                    >
                      {cleanCorrections && (
                        <Button
                          type="button"
                          variant="ghost"
                          className="min-h-11 w-full justify-start"
                          onClick={() => {
                            setExpanded(false);
                            setTrackingOrder(key);
                          }}
                        >
                          <ListChecks aria-hidden="true" className="size-4" />
                          Acompanhamento
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11 w-full justify-start"
                        disabled={!onHistory}
                        onClick={() => {
                          setExpanded(false);
                          onHistory?.(first);
                        }}
                      >
                        <History aria-hidden="true" className="size-4" />
                        Histórico
                      </Button>
                    </OperationalActionsMenu>
                  )}
                </div>
                {(cleanCorrections
                  ? groupCorrectionPresentation(ordered)
                  : ordered.map((entry) => ({ entry, members: [entry] }))
                ).map(({ entry, members }) => {
                  const id = identity(entry),
                    saving = members.some((member) =>
                      busy.has(identity(member)),
                    ),
                    conference = conferenceNoticePresentation(entry);
                  const correction = entry.source === "correction";
                  const correctionPrefix =
                    entry.status === "correction_check"
                      ? "A conferir"
                      : entry.status === "correction_delivery"
                        ? "A entregar"
                        : "A corrigir";
                  const correctionText = operationalReasonLabel(
                    entry.correctionReason?.trim() ||
                      entry.note?.trim() ||
                      (cleanCorrections ? entry.title : ""),
                  );
                  const summary = correction
                    ? `A corrigir: ${entry.correctionReason?.trim() || entry.note?.trim() || entry.title}`
                    : entry.conferenceDifference
                      ? entry.note
                      : conference
                        ? entry.note?.startsWith("Impedimento:")
                          ? entry.note
                          : conference.title.includes("Definir")
                            ? conference.title
                            : "A conferir"
                        : entry.source === "delivery_pending" && number
                          ? "Recebimento pendente"
                          : entry.title;
                  const action = correction
                    ? "Abrir correção"
                    : conference
                      ? "Abrir pedido"
                      : arrivalActions[entry.kind];
                  return (
                    <div
                      key={id}
                      aria-label={entry.title}
                      aria-busy={saving}
                      className="min-w-0 space-y-2"
                    >
                      {!entry.conferenceDifference ? (
                        <Button
                          type="button"
                          variant="ghost"
                          aria-label={action}
                          className="h-auto min-h-11 w-full justify-start gap-2 whitespace-normal rounded-xl px-0 py-2 text-left hover:bg-black/5 hover:text-current dark:hover:bg-white/5"
                          disabled={
                            saving ||
                            Boolean((correction || conference) && !entry.order)
                          }
                          onClick={() => {
                            setExpanded(false);
                            onOpen(entry);
                          }}
                        >
                          <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                            {correction ? (
                              <>
                                <strong className="font-semibold text-[#a43a24] dark:text-[#ffa38b]">
                                  {correctionPrefix}:{" "}
                                </strong>
                                {correctionText}
                              </>
                            ) : (
                              summary
                            )}
                            {!cleanCorrections &&
                              entry.responsibleSectorLabel && (
                                <span className="mt-1 block text-sm font-medium text-muted-foreground">
                                  {entry.responsibleSectorLabel}
                                </span>
                              )}
                          </span>
                          <ChevronRight
                            aria-hidden="true"
                            className="size-5 shrink-0"
                          />
                        </Button>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">
                          {summary}
                        </p>
                      )}
                      {correction && entry.status === "correction_waiting" && (
                        <p className="text-sm font-semibold">
                          Aguardando autorização da gerência
                        </p>
                      )}
                      {canAcknowledge(entry) && (
                        <Button
                          type="button"
                          variant="contextual"
                          className="min-h-11"
                          disabled={saving}
                          onClick={() => onAcknowledge(entry)}
                        >
                          {saving && (
                            <LoaderCircle
                              aria-hidden="true"
                              className="size-4 animate-spin"
                            />
                          )}
                          {saving
                            ? "Registrando…"
                            : conference
                              ? "Entendi"
                              : "Ciente"}
                        </Button>
                      )}
                      {[
                        ...new Set(
                          members
                            .map((member) => errors[identity(member)])
                            .filter(Boolean),
                        ),
                      ].map((message) => (
                        <p
                          key={message}
                          role="alert"
                          className="break-words text-destructive"
                        >
                          {message}
                        </p>
                      ))}
                    </div>
                  );
                })}
              </article>
            );
          })}
        </div>
      </OperationalDialog>
      {cleanCorrections && (
        <CorrectionTrackingDialog
          open={trackingOrder !== null}
          entries={trackingOrder ? (groups.get(trackingOrder) ?? []) : []}
          onClose={() => {
            setTrackingOrder(null);
            setExpanded(entries.length > 0);
          }}
        />
      )}
    </section>
  );
}

/** Read-only view of the same authorized occurrences; opening never acknowledges. */
function CorrectionTrackingDialog({
  open,
  entries,
  onClose,
}: {
  open: boolean;
  entries: CentralNotification[];
  onClose: () => void;
}) {
  const customer = entries.find((entry) => entry.customerName)?.customerName;
  const number = entries.find((entry) => entry.orderNumber)?.orderNumber;
  return (
    <OperationalDialog
      compact
      open={open}
      title="Acompanhamento"
      onClose={onClose}
    >
      {entries.length ? (
        <>
          <div>
            {customer && (
              <h2 className={catalogPanelTitleClassName}>{customer}</h2>
            )}
            {number && (
              <p className="text-sm text-muted-foreground">
                Pedido {number.replace(/^Pedido\s+/, "")}
              </p>
            )}
          </div>
          <div className="divide-y divide-border/50">
            {entries.map((entry, index) => {
              const updatedAt = new Date(entry.date);
              const rows = [
                ...(entry.correctionItemName
                  ? [["Item", entry.correctionItemName]]
                  : []),
                ["Setor", entry.responsibleSectorLabel || "Não informado"],
                [
                  "Responsável",
                  entry.responsibleName ||
                    (entry.source === "fulfillment"
                      ? entry.conferenceResponsibleName
                      : undefined) ||
                    "Não definido",
                ],
                ...(entry.substituteForName
                  ? [["Substitui", entry.substituteForName]]
                  : []),
                [
                  "Situação",
                  entry.status
                    ? centralEntryStatusLabel({
                        source: entry.source ?? "correction",
                        status: entry.status,
                        conferenceDifference: entry.conferenceDifference,
                        acknowledged: entry.acknowledged,
                      })
                    : "Não informada",
                ],
                ["Informado por", entry.sender],
              ];
              return (
                <section
                  key={identity(entry)}
                  aria-label={`Ocorrência ${index + 1}`}
                  className="space-y-2 py-3 first:pt-0"
                >
                  {entries.length > 1 && (
                    <h3 className="text-sm font-semibold text-muted-foreground">
                      Ocorrência {index + 1}
                    </h3>
                  )}
                  <p className="whitespace-pre-wrap break-words font-semibold">
                    {operationalReasonLabel(
                      entry.correctionReason?.trim() ||
                        entry.note?.trim() ||
                        entry.title,
                    )}
                  </p>
                  <dl className="space-y-2">
                    {rows.map(([label, value]) => (
                      <div key={label} className="flex flex-wrap gap-x-2">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="min-w-0 break-words font-medium">
                          {value}
                        </dd>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-x-2">
                      <dt className="text-muted-foreground">Atualização</dt>
                      <dd className="font-medium">
                        {Number.isNaN(updatedAt.getTime()) ? (
                          "Não informada"
                        ) : (
                          <time dateTime={entry.date}>
                            {updatedAt.toLocaleString("pt-BR")}
                          </time>
                        )}
                      </dd>
                    </div>
                  </dl>
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <p>Esta pendência não está mais disponível.</p>
      )}
    </OperationalDialog>
  );
}

function SessionArrivals({
  credential,
  unit,
  onOpen,
  hidden,
  disabled = false,
}: Props & { credential: string; unit: string; hidden: boolean }) {
  const host = useAdministrativeArrivalHost();
  const requestsInQueue = useOperationalRequestPlacement();
  const publishAttention = usePublishAdministrativeAttention();
  const [snapshot, setSnapshot] = useState<CentralNotification[] | undefined>();
  const [history, setHistory] = useState<CentralNotification | null>(null);
  const [historyReturn, setHistoryReturn] = useState(0);
  const [correctionOpen, setCorrectionOpen] = useState(0);
  const [correctionPortal, setCorrectionPortal] = useState<HTMLElement | null>(
    null,
  );
  const [correctionPulse, setCorrectionPulse] = useState(false);
  const observedCorrections = useRef<Set<string> | null>(null);
  const historyFromList = useRef(false);
  const historyFromCorrections = useRef(false);
  const openCardHistory = useCallback((entry: CentralNotification) => {
    historyFromList.current = false;
    historyFromCorrections.current = false;
    setHistory(entry);
  }, []);
  const openEntry = useCallback(
    (entry: CentralNotification) => {
      if (disabled) return;
      const conference = conferenceNoticePresentation(entry);
      if (conference || entry.source === "correction") {
        if (entry.order) onOpen(entry.key, unit, entry.order);
      } else onOpen(entry.key, unit);
    },
    [onOpen, unit, disabled],
  );
  useEffect(
    () =>
      snapshot && publishAttention
        ? publishAttention({
            credential,
            unit,
            entries: snapshot,
            open: openEntry,
            history: openCardHistory,
          })
        : undefined,
    [snapshot, publishAttention, openEntry, openCardHistory, unit, credential],
  );
  const acknowledge = useMutation(
    api.administration.central.acknowledgeNotification,
  );
  const [pending, setPending] = useState<CentralNotification[]>([]);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const initialized = useRef(false);
  const seen = useRef(new Set<string>());
  const confirmed = useRef(new Set<string>());
  const writes = useRef(new Set<string>());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // Undefined is still loading, never an empty initial snapshot.
    if (snapshot === undefined) return;
    const routine = snapshot.filter(
      (entry) =>
        !entry.requiresAuthorization &&
        !routineInformation(entry) &&
        !["refund", "cancellation"].includes(entry.source ?? ""),
    );
    if (!initialized.current) {
      initialized.current = true;
      for (const entry of snapshot) seen.current.add(identity(entry));
      const criticalOrders = new Set(
        routine
          .filter(
            (entry) => entry.source === "correction" && !entry.acknowledged,
          )
          .map(orderIdentity)
          .filter(Boolean),
      );
      setPending(
        routine.filter(
          (entry) =>
            !entry.acknowledged &&
            (entry.conferenceDifference ||
              entry.source === "correction" ||
              Boolean(
                orderIdentity(entry) &&
                criticalOrders.has(orderIdentity(entry)),
              )),
        ),
      );
      return;
    }
    const available = new Map(routine.map((entry) => [identity(entry), entry]));
    const arrivals = routine.filter((entry) => {
      const id = identity(entry);
      const fresh = !seen.current.has(id);
      seen.current.add(id);
      return fresh && !entry.acknowledged && !confirmed.current.has(id);
    });
    setPending((previous) => {
      const retained = previous.flatMap((entry) => {
        const id = identity(entry);
        const current = available.get(id);
        return current && !current.acknowledged && !confirmed.current.has(id)
          ? [current]
          : [];
      });
      const next = [...retained, ...arrivals];
      return next.length === previous.length &&
        next.every((entry, index) => entry === previous[index])
        ? previous
        : next;
    });
  }, [snapshot]);

  async function confirm(entry: CentralNotification) {
    if (!canAcknowledge(entry)) return;
    const id = identity(entry);
    if (writes.current.has(id)) return;
    writes.current.add(id);
    setBusy((previous) => new Set(previous).add(id));
    setErrors((previous) => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
    try {
      await acknowledge({
        credential,
        unit,
        key: entry.key,
        fingerprint: entry.fingerprint,
      });
      confirmed.current.add(id);
      if (mounted.current)
        setPending((previous) =>
          previous.filter((item) => identity(item) !== id),
        );
    } catch (cause) {
      if (mounted.current)
        setErrors((previous) => ({
          ...previous,
          [id]: acknowledgeError(cause),
        }));
    } finally {
      writes.current.delete(id);
      if (mounted.current)
        setBusy((previous) => {
          const next = new Set(previous);
          next.delete(id);
          return next;
        });
    }
  }

  const orderEntries =
    snapshot?.filter(
      (entry) =>
        entry.order &&
        (!entry.acknowledged || entry.kind === "task") &&
        (!entry.requiresAuthorization || isCorrection(entry)) &&
        !routineInformation(entry) &&
        !["refund", "cancellation"].includes(entry.source ?? ""),
    ) ?? [];
  const correctionEntries = orderEntries.filter(
    (entry) =>
      isCorrection(entry) &&
      (!host?.sector || entry.orderSectorLabel === host.sector),
  );
  const correctionFingerprint = JSON.stringify(
    correctionEntries.map(identity).sort(),
  );
  const correctionsReady = snapshot !== undefined;
  useEffect(() => {
    if (!correctionsReady) return;
    const current = new Set<string>(JSON.parse(correctionFingerprint));
    const fresh =
      observedCorrections.current &&
      [...current].some((id) => !observedCorrections.current!.has(id));
    observedCorrections.current = current;
    if (!fresh) {
      setCorrectionPulse(false);
      return;
    }
    setCorrectionPulse(true);
    const timer = window.setTimeout(
      () => setCorrectionPulse(false),
      orderSearchArrivalGuidanceMs,
    );
    return () => window.clearTimeout(timer);
  }, [correctionFingerprint, correctionsReady]);
  const correctionCount = new Set(correctionEntries.map(orderIdentity)).size;
  const correctionItems = [
    {
      key: `corrections:${unit}:${host?.sector ?? "all"}`,
      fingerprint: correctionFingerprint,
      group: "correction" as const,
      unit,
      sector: host?.sector,
      requestMembers: attentionWithoutMirrors(correctionEntries).map(
        ({ key, fingerprint }) => ({ key, fingerprint }),
      ),
      level: "pending" as const,
      title: `${host?.sector ? `${host.sector} · ` : ""}${correctionCount} ${correctionCount === 1 ? "pedido" : "pedidos"}`,
      actionLabel: `A corrigir${host?.sector ? ` · ${host.sector}` : ""}, ${correctionCount} ${correctionCount === 1 ? "pedido" : "pedidos"}`,
      count: correctionCount,
      pulse: correctionPulse,
      disabled,
      open: (container?: HTMLElement | null) => {
        if (!disabled) {
          setCorrectionPortal(container ?? null);
          setCorrectionOpen((value) => value + 1);
        }
      },
    },
  ];
  const otherEntries = (host?.label ? orderEntries : pending).filter(
    (entry) =>
      !isCorrection(entry) &&
      !(
        requestsInQueue &&
        (entry.changeId || entry.source === "authorization")
      ),
  );
  const arrival =
    hidden || host?.label === "A corrigir" || !otherEntries.length ? null : (
      <AdministrativeArrivalsPanel
        entries={otherEntries}
        triggerLabel={host?.label}
        triggerPresentation={host?.presentation}
        sector={host?.sector}
        loading={snapshot === undefined}
        busy={busy}
        errors={errors}
        onAcknowledge={(entry) => void confirm(entry)}
        onOpen={openEntry}
        onHistory={(entry) => {
          historyFromList.current = true;
          historyFromCorrections.current = false;
          setHistory(entry);
        }}
        reopenKey={historyReturn}
      />
    );
  return (
    <AdministrativeReadBoundary
      scopeKey={JSON.stringify([credential, unit])}
      hidden={hidden}
      renderRecovery={(recovery) =>
        recovery ? (
          <div className="p-3" role="status">
            {recovery}
          </div>
        ) : null
      }
    >
      <ArrivalSnapshot
        credential={credential}
        unit={unit}
        onSnapshot={setSnapshot}
      />
      <AuthorizationNotice
        entries={snapshot}
        onOpen={openEntry}
        disabled={disabled}
      />
      {correctionCount > 0 && (
        <OperationalPersistentNotice>
          <OperationalReadingSurface>
            <OperationalAttentionSource items={correctionItems} />
          </OperationalReadingSurface>
        </OperationalPersistentNotice>
      )}
      <OperationalPortalScope value={correctionPortal}>
        <AdministrativeArrivalsPanel
          hideTrigger
          triggerLabel="A corrigir"
          sector={host?.sector}
          entries={correctionEntries}
          busy={busy}
          errors={errors}
          onAcknowledge={(entry) => void confirm(entry)}
          onOpen={openEntry}
          onHistory={(entry) => {
            historyFromList.current = true;
            historyFromCorrections.current = true;
            setHistory(entry);
          }}
          reopenKey={correctionOpen}
        />
      </OperationalPortalScope>
      {arrival && host && createPortal(arrival, host.node)}
      <OperationalPortalScope
        value={historyFromCorrections.current ? correctionPortal : null}
      >
        <OperationalOrderHistoryDialog
          entry={
            history?.order
              ? {
                  order: history.order,
                  customerName: history.customerName,
                  orderNumber: history.orderNumber,
                }
              : null
          }
          scope={{ credential, unit }}
          onClose={() => {
            setHistory(null);
            if (historyFromList.current) {
              if (historyFromCorrections.current)
                setCorrectionOpen((value) => value + 1);
              else setHistoryReturn((value) => value + 1);
            }
          }}
        />
      </OperationalPortalScope>
    </AdministrativeReadBoundary>
  );
}

function ArrivalSnapshot({
  credential,
  unit,
  onSnapshot,
}: {
  credential: string;
  unit: string;
  onSnapshot: (snapshot: CentralNotification[]) => void;
}) {
  const snapshot = useQuery(api.administration.central.notificationSnapshot, {
    credential,
    unit,
  });
  useEffect(() => {
    if (snapshot !== undefined)
      onSnapshot(
        snapshot.filter(
          (entry) =>
            entry.source !== "refund" &&
            (entry.source !== "fulfillment" ||
              entry.note?.startsWith("Impedimento: ") ||
              (entry.conferenceReady !== false &&
                !entry.conferenceSelfAssigned)),
        ),
      );
  }, [snapshot, onSnapshot]);
  return null;
}

export function AdministrativeArrivalNotice({
  onOpen,
  hidden = false,
  disabled = false,
}: Props) {
  const { operator, credential } = useOperatorAccess();
  const location = useLocation();
  const unit =
    operator?.units.find((candidate) => candidate !== "*") ?? "matriz";
  if (
    !credential ||
    !hasOperationalRole(operator?.role, operationalRoles) ||
    location.pathname !== "/"
  )
    return null;
  return (
    <SessionArrivals
      key={JSON.stringify([credential, unit])}
      credential={credential}
      unit={unit}
      onOpen={onOpen}
      hidden={hidden}
      disabled={disabled}
    />
  );
}
