import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import {
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { formatItemQuantity } from "../catalog/_components/catalogQuantityPresentation";
import type { OperationalSaleLine } from "../catalog/_components/OperationalSaleReceipt";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";

const removalRequesterLabels = {
  customer: "Cliente",
  establishment: "Estabelecimento",
} as const;
export type RemovalRequester = keyof typeof removalRequesterLabels;

// eslint-disable-next-line react-refresh/only-export-components -- Pure serializer shared by the two existing save paths; no React state or side effects.
export function removalRequesterReason(requesters: RemovalRequester[]) {
  const selected = (Object.keys(removalRequesterLabels) as RemovalRequester[])
    .filter((value) => requesters.includes(value))
    .map((value) => removalRequesterLabels[value]);
  return selected.length ? `Solicitado por: ${selected.join(" e ")}` : "";
}

export function RemovalRequesterChoices({
  selected,
  onSelect,
  disabled = false,
}: {
  selected: RemovalRequester | null;
  onSelect: (value: RemovalRequester) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-1">
      <legend className={`mb-1 font-bold ${catalogReadingTextClassName}`}>
        Solicitado por:
      </legend>
      {(Object.keys(removalRequesterLabels) as RemovalRequester[]).map(
        (value) => (
          <button
            key={value}
            type="button"
            disabled={disabled}
            aria-pressed={selected === value}
            onClick={() => onSelect(value)}
            className={`${catalogChoiceRowClassName} flex w-full items-center gap-3 disabled:opacity-50 ${catalogReadingTextClassName}`}
          >
            <CatalogChoiceMarker
              active={selected === value}
              disabled={disabled}
            />
            <span>{removalRequesterLabels[value]}</span>
          </button>
        ),
      )}
    </fieldset>
  );
}

export function OrderItemRemovalDialog({
  line,
  lastItem,
  canCancelDirect = true,
  canRemoveDirect = true,
  disabled = false,
  recovery,
  onClose,
  onConfirm,
}: {
  line: Pick<OperationalSaleLine, "name" | "quantity" | "saleUnit">;
  lastItem: boolean;
  canCancelDirect?: boolean;
  canRemoveDirect?: boolean;
  disabled?: boolean;
  recovery?: ReactNode;
  onClose: () => void;
  onConfirm: (requester: RemovalRequester) => Promise<void>;
}) {
  const [requester, setRequester] = useState<RemovalRequester | null>(null);
  const [busy, setBusy] = useState(false);
  const flight = useRef(false),
    mounted = useRef(true);
  const feedback = useCatalogOperationFeedback();
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function confirm() {
    if (!requester || disabled || flight.current) return;
    flight.current = true;
    setBusy(true);
    try {
      await onConfirm(requester);
    } catch (error) {
      if (mounted.current)
        feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(error),
        });
    } finally {
      flight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      compact
      title={lastItem ? "Cancelar este pedido?" : "Excluir este item?"}
      onClose={onClose}
      busy={busy}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            className="min-h-11 h-auto whitespace-normal"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            className="min-h-11 h-auto whitespace-normal"
            disabled={disabled || busy || !requester}
            onClick={() => void confirm()}
          >
            {lastItem
              ? canCancelDirect
                ? "Confirmar cancelamento"
                : "Solicitar cancelamento"
              : canRemoveDirect
                ? "Confirmar exclusão"
                : "Solicitar exclusão"}
          </Button>
        </div>
      }
    >
      <p className={`font-bold ${catalogReadingTextClassName}`}>{line.name}</p>
      <p className={catalogReadingTextClassName}>
        {formatItemQuantity(line.quantity, line.saleUnit)}
      </p>
      {lastItem && (
        <p className={catalogReadingTextClassName}>
          Este é o último item do pedido.
        </p>
      )}
      <RemovalRequesterChoices
        selected={requester}
        onSelect={setRequester}
        disabled={busy || disabled}
      />
      {recovery}
      {feedback.node}
    </OperationalDialog>
  );
}
