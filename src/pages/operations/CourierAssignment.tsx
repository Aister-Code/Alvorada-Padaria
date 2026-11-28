import { EditIconButton } from "@/components/ui/EditIconButton";
import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import {
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { courierAvailable, useCourierMinute } from "./courierPeriodApi";
import { AddCouriersToShift } from "./CourierPeriodsControl";
import { Bike, Motorbike, ChevronDown, Pencil } from "lucide-react";

/** Courier identity owns the delivery symbol; the delivery-fee rows stay plain. */
export function CourierIdentity({ name }: { name?: string }) {
  if (!name) return null;
  return (
    <span
      data-order-courier-name
      className="inline-flex min-w-0 items-start gap-2"
    >
      <span aria-hidden="true" className="flex h-[1lh] shrink-0 items-center">
        <Bike className="size-5" />
      </span>
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}

export function CurrentCourierIdentity({ name }: { name: string }) {
  return (
    <div className={`min-w-0 space-y-1 ${catalogReadingTextClassName}`}>
      <p className="text-muted-foreground">Entregador atual</p>
      <p className="font-bold">
        <CourierIdentity name={name} />
      </p>
    </div>
  );
}

export function CourierAssignment({
  scope: { credential, unit },
  order,
  version = 0,
  currentName,
  currentId,
  presentation = "identity",
  compactShortcut = false,
  disabled = false,
  suggestUnique = presentation === "selector",
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
  version?: number;
  currentName?: string;
  currentId?: Id<"operators">;
  presentation?: "identity" | "icon" | "dialog" | "shortcut" | "selector";
  compactShortcut?: boolean;
  disabled?: boolean;
  suggestUnique?: boolean;
}) {
  const scope = { credential, unit };
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const { operator } = useOperatorAccess();
  const [open, setOpen] = useState(false),
    [addOpen, setAddOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const minute = useCourierMinute();
  const available = useQuery(
    courierAvailable,
    presentation === "shortcut" && !open ? "skip" : { ...scope, refreshMinute: minute },
  );
  const pending = useRef<{
      id: Id<"operators">;
      schedule: number;
      version: number;
      nonce: string;
    } | null>(null),
    locked = useRef(false);
  async function assign(id: Id<"operators">) {
    if (!available || locked.current || disabled) return;
    if (pending.current?.id !== id)
      pending.current = {
        id,
        schedule: available.version,
        version,
        nonce: clientRequestId(),
      };
    locked.current = true;
    setBusy(true);
    setError("");
    feedback.clear();
    try {
      await http.mutation(api.operations.dispatch.change, {
        ...scope,
        mode: "atendimento",
        order,
        action: "assign",
        courierId: id,
        expectedVersion: pending.current.version,
        expectedScheduleVersion: pending.current.schedule,
        operationId: pending.current.nonce,
      });
      pending.current = null;
      setOpen(false);
      feedback.show({ kind: "success", message: "Entregador escolhido." });
    } catch (e) {
      const stale =
        e instanceof ConvexError &&
        ["dispatch_conflict", "dispatch_schedule_changed"].includes(
          String(e.data),
        );
      if (stale) pending.current = null;
      setError(
        stale
          ? "Período ou pedido alterado. Confira a lista e tente novamente."
          : "Não foi possível escolher o entregador. Tente novamente.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const people = available?.people ?? [];
  const suggested = suggestUnique && !currentId && !currentName &&
    available?.configured && people.length === 1 ? people[0] : undefined;
  const explicitChange = presentation === "dialog" || presentation === "shortcut" || presentation === "selector";
  const choices = explicitChange
    ? people.filter((person) => person.id !== currentId)
    : people;
  function chooseCourier() {
    if (disabled) return;
    if (!suggested && !explicitChange && available?.configured && people.length === 1) {
      void assign(people[0].id);
    } else {
      setOpen(true);
    }
  }
  return (
    <div className="min-w-0 space-y-2">
      {presentation === "selector" ? (
        <Button
          type="button"
          variant="orderOutline"
          data-courier-selector
          data-operational-guide-unit={scope.unit}
          data-operational-guide-step={!currentName && !currentId && !suggested && people.length ? 45 : undefined}
          className="grid h-auto min-h-11 w-full max-w-full min-w-0 grid-cols-[18px_minmax(0,1fr)_12px] gap-[7px] rounded-[7px] bg-[var(--order-items-surface)] px-2 text-[length:var(--catalog-text-sm,12px)] font-normal shadow-none"
          aria-label={currentName ? `Alterar entregador · ${currentName}` : suggested
            ? `Entregador pré-selecionado · ${suggested.name}` : "Escolher entregador"}
          disabled={disabled || !available || busy}
          aria-busy={busy}
          aria-haspopup="dialog"
          onClick={chooseCourier}
        >
          <Motorbike className="size-[18px] shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words whitespace-normal">{busy ? "Salvando…" : currentName || suggested?.name || "Selecionar"}</span>
          <ChevronDown className="size-3 shrink-0" aria-hidden="true" />
        </Button>
      ) : presentation === "shortcut" && compactShortcut ? (
        <Button
          type="button"
          variant="ghost"
          data-delivery-courier-compact
          className="h-auto min-h-11 min-w-0 max-w-full justify-start gap-1 px-0 py-1 font-semibold"
          aria-label={currentName ? `Alterar entregador · ${currentName}` : "Escolher entregador"}
          title={currentName || undefined}
          disabled={busy}
          aria-busy={busy}
          aria-haspopup="dialog"
          onClick={chooseCourier}
        >
          <CourierIdentity name={currentName || "Sem entregador"} />
          <Pencil className="size-3.5 shrink-0" aria-hidden="true" />
        </Button>
      ) : presentation === "shortcut" ? (
        <div className={`flex min-w-0 items-center gap-1 text-[length:var(--catalog-text-sm,15px)] font-semibold ${currentName ? "justify-center" : ""}`}>
          <CourierIdentity name={currentName || "Sem entregador"} />
          <EditIconButton
            label={currentName ? `Alterar entregador · ${currentName}` : "Escolher entregador"}
            appearance="plain"
            disabled={busy}
            aria-busy={busy}
            aria-haspopup="dialog"
            onClick={chooseCourier}
          />
        </div>
      ) : currentName ? (
        presentation === "dialog" ? (
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1 basis-32">
              <CurrentCourierIdentity name={currentName} />
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-11 max-w-full gap-1.5 whitespace-normal px-2.5"
              disabled={!available || busy}
              aria-busy={busy}
              aria-haspopup="dialog"
              onClick={chooseCourier}
            >
              {busy ? "Salvando…" : "Trocar entregador"}
            </Button>
          </div>
        ) : (
          <div
            className={`flex min-w-0 items-center gap-2 ${
              presentation === "identity" ? "justify-between" : "justify-end"
            }`}
          >
            {presentation !== "icon" && (
              <span className="min-w-0 break-words font-bold">
                <CourierIdentity name={currentName} />
              </span>
            )}
            <EditIconButton
              label={`Alterar entregador · ${currentName}`}
              appearance="plain"
              disabled={!available || busy}
              aria-busy={busy}
              onClick={chooseCourier}
            />
          </div>
        )
      ) : (
        <Button
          className="h-auto min-h-11 w-full whitespace-normal font-bold"
          disabled={disabled || !available || busy}
          onClick={chooseCourier}
        >
          {busy ? "Salvando…" : suggested?.name ?? "Escolher entregador"}
        </Button>
      )}
      <OperationalDialog
        compact
        open={open}
        title="Escolher entregador"
        busy={busy}
        onClose={() => {
          if (busy) return;
          setAddOpen(false);
          setOpen(false);
        }}
      >
        {addOpen ? (
          <>
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Voltar para escolher entregador
            </Button>
            <AddCouriersToShift
              scope={scope}
              currentCourierId={currentId}
              excluded={[
                ...(currentId ? [currentId] : []),
                ...(available?.configured ? people.map((person) => person.id) : []),
              ]}
              onSaved={() => setAddOpen(false)}
            />
          </>
        ) : <div className="space-y-2">
          {!available ? (
            <p role="status">Carregando entregadores…</p>
          ) : !choices.length ? (
            <p>
              {explicitChange && currentId
                ? "Nenhum outro entregador disponível neste período."
                : "Nenhum entregador neste período. Peça ao gerente para cadastrar."}
            </p>
          ) : (
            <>
              {suggested && <p>Único entregador disponível. A atribuição será confirmada ao liberar para entrega.</p>}
              {choices.map((person) => (
              <button
                key={person.id}
                type="button"
                disabled={busy}
                data-operational-guide-unit={scope.unit}
                data-operational-guide-step={choices.length === 1 ? 10 : undefined}
                className={`flex w-full items-center gap-2 ${catalogChoiceRowClassName}`}
                onClick={() => void assign(person.id)}
              >
                <CatalogChoiceMarker active={false} />
                <span className="font-bold">{person.name}</span>
              </button>
              ))}
            </>
          )}
          {available && isManagerRole(operator?.role) && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => setAddOpen(true)}>
              Adicionar entregadores ao turno
            </Button>
          )}
        </div>}
        {error && (
          <p role="alert" className="mt-2 text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
      </OperationalDialog>
      {!open && error && (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      {feedback.node}
    </div>
  );
}
