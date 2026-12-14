import { useReasonMedia } from "./useReasonMedia";
import { ReasonMediaComposer } from "./ReasonMedia";
import { ReturnStageSummary } from "./ReturnStageSummary";
/* eslint-disable react-refresh/only-export-components -- Shared hook exposes item actions and their canonical confirmation. */
import { useContext, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionReturnType,
} from "convex/server";
import { ConvexError } from "convex/values";
import { Undo2 } from "lucide-react";
import { OperatorContext } from "@/auth/sessionCredential";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { api } from "@/convex/_generated/api";
import type * as ReturnApi from "@/convex/operations/preparationReturns";
import {
  sectorReturnTargetNames,
  type SectorReturnTarget,
  type SectorReturnOrderRef,
} from "@/convex/operations/returnsContracts";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalReasonField } from "../dashboard/_components/OperationalReasonField";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { ReturnDestinationChoices } from "./ReturnDestinationChoices";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import type { OrderActionScope } from "./OrderActionsMenu";
import { PreparationActionButton } from "./PreparationActionButton";
import type { ProductionStation } from "@/convex/production/contracts";

type Functions = ApiFromModules<{ item: typeof ReturnApi }>["item"];
const availabilityRef = makeFunctionReference<
  "query",
  Functions["availability"]["_args"],
  Functions["availability"]["_returnType"]
>("operations/preparationReturns:availability");
const applyRef = makeFunctionReference<
  "mutation",
  Functions["apply"]["_args"],
  Functions["apply"]["_returnType"]
>("operations/preparationReturns:apply");
type Item = FunctionReturnType<typeof availabilityRef>["items"][number];

export function useItemPreparationControls(
  scope: OrderActionScope,
  order: SectorReturnOrderRef | undefined,
  showStart = true,
  active = true,
) {
  const access = useContext(OperatorContext),
    enabled = active && !!order && isManagerRole(access?.operator?.role ?? ""),
    queried = useQuery(
      availabilityRef,
      enabled && order ? { ...scope, order } : "skip",
    ),
    data = enabled ? queried : undefined,
    http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const [selected, setSelected] = useState<
      (Item & { fingerprint: string; source: HTMLElement }) | null
    >(null),
    [reason, setReason] = useState(""),
    [destination, setDestination] = useState<SectorReturnTarget | null>(null),
    [station, setStation] = useState<ProductionStation | null>(null),
    [requiresReturn, setRequiresReturn] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const media = useReasonMedia(
    order ? { ...scope, order, purpose: "return" } : null,
  );
  const lock = useRef(false),
    pending = useRef<{ signature: string; id: string } | null>(null);
  const stale = !!selected && data?.fingerprint !== selected.fingerprint;
  const destinations =
    selected?.targets ??
    (selected
      ? [
          {
            value: selected.sector,
            label: sectorReturnTargetNames[selected.sector],
            requiresStation: false,
          },
        ]
      : []);
  const destinationOption = destinations.find(
    (option) => option.value === destination,
  );
  const errorMessage = (cause: unknown) =>
    cause instanceof ConvexError &&
    [
      "sector_return_conflict",
      "preparation_review_required",
      "mesas_conflict",
    ].includes(String(cause.data))
      ? "Pedido atualizado. Feche e confira a situação atual antes de retornar."
      : operationalSaveErrorMessage(cause);
  async function save(item: Item, source: HTMLElement, returning: boolean) {
    if (
      lock.current ||
      !order ||
      !data?.canApply ||
      (returning &&
        (!selected ||
          !destinationOption ||
          (destinationOption.requiresStation && !station) ||
          stale ||
          !media.validReason(reason) ||
          media.recording))
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    const signature = JSON.stringify([
      order,
      item.key,
      item.version,
      returning,
      reason.trim(),
      ...(media.drafts.length ? [media.drafts.map((file) => file.key)] : []),
      returning ? selected?.fingerprint : "",
      ...(returning && selected?.targets
        ? [destination, station, requiresReturn]
        : []),
    ]);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    try {
      const attachmentIds =
        returning && media.drafts.length ? await media.upload() : [];
      if (returning)
        await http.mutation(applyRef, {
          ...(attachmentIds.length ? { attachmentIds } : {}),
          ...scope,
          order,
          itemKey: item.key,
          reason: reason.trim(),
          expectedFingerprint: selected!.fingerprint,
          ...(selected?.targets && destination
            ? {
                target: destination,
                requiresReturn,
                ...(station ? { station } : {}),
              }
            : {}),
          operationId: pending.current.id,
        });
      else if (item.orderId)
        await http.mutation(api.catalog.preparation.advance, {
          credential: scope.credential,
          unit: "matriz",
          mode: item.sector === "cozinha" ? "producao" : "atendimento",
          sector: item.sector,
          orderId: item.orderId,
          itemKey: item.key,
          action: "start",
          expectedVersion: item.version,
        });
      else if (item.itemId)
        await http.mutation(api.venda.presencialPreparation.start, {
          credential: scope.credential,
          unit: scope.unit,
          sector: item.sector,
          itemId: item.itemId,
          expectedVersion: item.version,
          requestId: pending.current.id,
        });
      else throw new Error("preparation_unavailable");
      pending.current = null;
      media.committed();
      feedback.show({
        kind: "success",
        message: returning
          ? selected?.targets && !requiresReturn
            ? "Problema encaminhado ao setor."
            : `${item.name}: aguardando preparo.`
          : "Preparo iniciado.",
        source,
      });
      setSelected(null);
    } catch (cause) {
      if (returning) setError(errorMessage(cause));
      else
        feedback.show({ kind: "error", message: errorMessage(cause), source });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function chooseItem(item: Item, source: HTMLElement) {
    if (!data?.canApply) return;
    media.reset();
    setSelected({ ...item, fingerprint: data.fingerprint, source });
    setDestination(null);
    setStation(null);
    setRequiresReturn(true);
    setReason("");
    setError("");
  }
  const eligible = data?.canApply
    ? data.items.filter((item) => item.state === "in_progress")
    : [];
  const action = (key: string) => {
    const item = data?.canApply
      ? data.items.find((item) => item.key === key)
      : undefined;
    if (!item || item.state !== "pending" || !showStart) return undefined;
    return (
      <PreparationActionButton
        phase="start"
        type="button"
        className={
          "h-auto min-h-11 whitespace-normal " + catalogReadingTextClassName
        }
        disabled={busy}
        aria-label={`Iniciar preparo de ${item.name}`}
        onClick={(event) => void save(item, event.currentTarget, false)}
      >
        {busy ? "Salvando..." : "Iniciar preparo"}
      </PreparationActionButton>
    );
  };
  return {
    action,
    busy,
    returnableItems: eligible,
    requestReturn: (key: string, source: HTMLElement) => {
      const item = eligible.find((candidate) => candidate.key === key);
      if (item) chooseItem(item, source);
    },
    loading: enabled && queried === undefined,
    node: (
      <>
        {selected && (
          <OperationalDialog
            open
            compact
            busy={busy}
            title={`Retornar o preparo de ${selected.name}?`}
            onClose={() => {
              media.reset();
              setSelected(null);
            }}
            footer={
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  className="h-auto min-h-11 whitespace-normal"
                  disabled={busy}
                  onClick={() => {
                    media.reset();
                    setSelected(null);
                  }}
                >
                  Manter
                </Button>
                <Button
                  className={
                    "h-auto min-h-11 whitespace-normal " +
                    catalogReadingTextClassName
                  }
                  disabled={
                    busy ||
                    stale ||
                    !data?.canApply ||
                    !destinationOption ||
                    (!!destinationOption.requiresStation && !station) ||
                    !media.validReason(reason) ||
                    media.recording
                  }
                  onClick={() => void save(selected, selected.source, true)}
                >
                  {busy ? "Registrando..." : "Retornar"}
                </Button>
              </div>
            }
          >
            <ReturnStageSummary current={data?.stage ?? "Em preparo"} />
            <div className="space-y-1.5">
              <h3 className={catalogSectionTitleClassName}>
                Setor responsável
              </h3>
              <ReturnDestinationChoices
                targets={destinations}
                selected={destination}
                disabled={busy || stale || !data?.canApply}
                onSelect={(value) => {
                  setDestination(value);
                  setStation(null);
                  setRequiresReturn(value === selected.sector);
                }}
                station={station}
                onStationSelect={setStation}
                returnPreparation={
                  selected.targets
                    ? {
                        value: requiresReturn,
                        onChange: setRequiresReturn,
                        label: sectorReturnTargetNames[selected.sector],
                        destinations: [
                          {
                            value: selected.sector,
                            label: sectorReturnTargetNames[selected.sector],
                          },
                        ],
                        destination: selected.sector,
                      }
                    : undefined
                }
              />
            </div>
            <p className={catalogReadingTextClassName}>Aguardando preparo</p>
            <OperationalReasonField
              audioReason
              value={reason}
              onChange={setReason}
              disabled={busy}
            >
              <ReasonMediaComposer
                files={media.drafts}
                onChange={media.changeDrafts}
                onRecordingChange={media.setRecording}
                disabled={busy}
              />
            </OperationalReasonField>
            <ReturnStageSummary
              responsible={destinationOption?.label}
              destination={requiresReturn ? selected.sector : null}
            />
            {(stale || error) && (
              <p role="alert" className={catalogReadingTextClassName}>
                {stale
                  ? "Pedido atualizado. Feche e confira a situação atual antes de retornar."
                  : error}
              </p>
            )}
          </OperationalDialog>
        )}
        {feedback.node}
      </>
    ),
  };
}

/** Summary shortcut uses exactly the same authorized per-item confirmation. */
export function SummaryPreparationReturn({
  scope,
  order,
  disabled = false,
  fallback,
  targets = [],
  onTarget,
}: {
  scope: OrderActionScope;
  order: SectorReturnOrderRef;
  disabled?: boolean;
  fallback?: ReactNode;
  targets?: Array<{ value: SectorReturnTarget; label: string }>;
  onTarget?: (target: SectorReturnTarget, source: HTMLElement) => void;
}) {
  const menu = usePreparationReturnMenu(scope, order, {
    disabled,
    targets,
    onTarget,
  });
  return (
    <>
      {!menu.loading &&
        (menu.available ? (
          <Button
            type="button"
            variant="contextual"
            size="icon"
            className="size-11 shrink-0 rounded-xl"
            disabled={disabled || menu.busy}
            aria-label="Retornar etapa"
            title="Retornar etapa"
            aria-haspopup="dialog"
            onClick={(event) => menu.request(event.currentTarget)}
          >
            <Undo2 className="size-5" aria-hidden="true" />
          </Button>
        ) : (
          fallback
        ))}
      {menu.node}
    </>
  );
}

/** Shared controller stays mounted when the order menu closes for its dialog. */
export function usePreparationReturnMenu(
  scope: OrderActionScope,
  order: SectorReturnOrderRef,
  {
    disabled = false,
    targets = [],
    onTarget,
    active = true,
  }: {
    disabled?: boolean;
    targets?: Array<{ value: SectorReturnTarget; label: string }>;
    onTarget?: (target: SectorReturnTarget, source: HTMLElement) => void;
    active?: boolean;
  } = {},
) {
  const controls = useItemPreparationControls(scope, order, false, active);
  const [open, setOpen] = useState(false);
  const [sector, setSector] = useState<SectorReturnTarget | null>(null);
  const source = useRef<HTMLElement | null>(null);
  const destinations = ["separacao", "cozinha", "atendimento"]
    .filter(
      (value) =>
        controls.returnableItems.some((item) => item.sector === value) ||
        (onTarget && targets.some((target) => target.value === value)),
    )
    .map((value) => ({
      value: value as SectorReturnTarget,
      label:
        value === "separacao"
          ? "Conferência"
          : sectorReturnTargetNames[value as SectorReturnTarget],
    }));
  const items = controls.returnableItems.filter(
    (item) => item.sector === sector,
  );
  const completed =
    onTarget && targets.find((target) => target.value === sector);
  const selectItem = (key: string) => {
    if (!source.current || disabled || controls.busy) return;
    controls.requestReturn(key, source.current);
    setOpen(false);
  };
  const selectCompleted = (target: SectorReturnTarget) => {
    if (
      !source.current ||
      disabled ||
      controls.busy ||
      !targets.some((t) => t.value === target)
    )
      return;
    onTarget?.(target, source.current);
    setOpen(false);
  };
  const selectSector = (target: SectorReturnTarget) => {
    const currentItems = controls.returnableItems.filter(
      (item) => item.sector === target,
    );
    const hasCompleted = onTarget && targets.some((t) => t.value === target);
    if (currentItems.length === 1 && !hasCompleted)
      selectItem(currentItems[0].key);
    else if (!currentItems.length && hasCompleted) selectCompleted(target);
    else setSector(target);
  };
  return {
    loading: controls.loading,
    busy: controls.busy,
    available: controls.returnableItems.length > 0,
    request: (element: HTMLElement) => {
      if (disabled || controls.busy || controls.loading) return;
      source.current = element;
      if (controls.returnableItems.length === 1 && !targets.length) {
        controls.requestReturn(controls.returnableItems[0].key, element);
      } else {
        setSector(null);
        setOpen(true);
      }
    },
    node: (
      <>
        {open && (
          <OperationalDialog
            open
            compact
            title={
              sector ? "Retornar preparo de qual item?" : "Setor de destino"
            }
            onClose={() => setOpen(false)}
          >
            {sector ? (
              <div className="space-y-1.5">
                <h3 className={catalogSectionTitleClassName}>
                  {
                    destinations.find((target) => target.value === sector)
                      ?.label
                  }
                </h3>
                {completed && (
                  <Button
                    variant="outline"
                    disabled={disabled}
                    className={
                      "h-auto min-h-11 w-full justify-start whitespace-normal " +
                      catalogReadingTextClassName
                    }
                    onClick={() => selectCompleted(completed.value)}
                  >
                    Retornar itens prontos
                  </Button>
                )}
                {items.map((item) => (
                  <Button
                    key={item.key}
                    variant="outline"
                    disabled={disabled}
                    className={
                      "h-auto min-h-11 w-full justify-start whitespace-normal " +
                      catalogReadingTextClassName
                    }
                    onClick={() => selectItem(item.key)}
                  >
                    {item.name}
                  </Button>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                <ReturnDestinationChoices
                  targets={destinations}
                  selected={null}
                  disabled={disabled}
                  onSelect={selectSector}
                />
              </div>
            )}
            {!(sector ? items.length || completed : destinations.length) && (
              <p role="status" className={catalogReadingTextClassName}>
                Nenhum item disponível para retornar.
              </p>
            )}
          </OperationalDialog>
        )}
        {controls.node}
      </>
    ),
  };
}
