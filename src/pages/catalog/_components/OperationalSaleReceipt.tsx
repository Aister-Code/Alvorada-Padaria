import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { saleTotalCents, type SaleUnit } from "@/convex/catalog/saleQuantity";
import {
  OperationalQuantityField,
  parseOperationalQuantity,
} from "./OperationalQuantityField";
import { catalogContactFieldClassName } from "./CatalogContactFields";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";
import { operationalSaveErrorMessage } from "./operationalFeedback";
import { OrderItemDetailText } from "./OrderItemDetailText";
import type { OrderItemNotePart } from "./orderItemSectionPresentation";

export type OperationalSaleLine = {
  key: string;
  name: string;
  description?: string;
  quantity: number;
  saleUnit?: SaleUnit;
  unitCents: number;
  totalCents: number;
  note?: string;
  noteParts?: readonly OrderItemNotePart[];
  readOnly?: boolean;
  actions?: ReactNode;
};
const money = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type OperationalSaleReadLine = Omit<OperationalSaleLine, "unitCents" | "totalCents"> & {
  totalCents?: number;
};

function SaleLineContent({ line }: { line: OperationalSaleReadLine }) {
  return (
    <>
      <strong className="shrink-0 tabular-nums">
        {formatItemQuantity(line.quantity, line.saleUnit)}
      </strong>
      <span className="min-w-0 flex-1">
        <strong className="block break-words">{line.name}</strong>
        {line.description && <span className="block break-words">{line.description}</span>}
        {line.note && (
          <span className="block break-words text-sm text-muted-foreground">
            <OrderItemDetailText text={line.note} parts={line.noteParts} />
          </span>
        )}
      </span>
      {line.totalCents !== undefined && (
        <strong className="shrink-0 tabular-nums">{money(line.totalCents)}</strong>
      )}
    </>
  );
}

export function OperationalSaleReading({ lines }: { lines: readonly OperationalSaleReadLine[] }) {
  if (!lines.length) return <p className="py-1.5 text-muted-foreground">Sem itens neste pedido.</p>;
  return (
    <ul data-order-sale-reading className={`min-w-0 divide-y divide-border/50 ${catalogReadingTextClassName}`}>
      {lines.map((line) => (
        <li key={line.key} data-order-item-key={line.key}
          className="flex min-w-0 items-baseline gap-2 py-1.5">
          <SaleLineContent line={line} />
        </li>
      ))}
    </ul>
  );
}

export function OperationalSaleReceipt({
  lines,
  onEdit,
  disabled,
  totalCents,
  title = "Cupom",
  showEmptyMessage = true,
  compact = false,
  hideLastDivider = false,
}: {
  lines: OperationalSaleLine[];
  onEdit?: (line: OperationalSaleLine) => void;
  disabled?: boolean;
  totalCents?: number;
  title?: "Cupom" | "Itens da mesa";
  showEmptyMessage?: boolean;
  compact?: boolean;
  hideLastDivider?: boolean;
}) {
  return (
    <section
      aria-label="Itens do pedido"
      className={`min-w-0 ${compact ? "" : "border-t border-border pt-4"} ${catalogReadingTextClassName}`}
    >
      {!compact && <h2 className="mb-2 font-bold">{title}</h2>}
      {!lines.length && showEmptyMessage && (
        <p className="py-5 text-muted-foreground">Nenhum item adicionado</p>
      )}
      {lines.map((line, index) => (
        <div key={line.key} data-order-item-key={line.key}>
          <button
            type="button"
            disabled={disabled || line.readOnly || !onEdit}
            aria-label={`Editar ${line.name}`}
            data-sale-receipt-last={index === lines.length - 1 || undefined}
            style={{ columnGap: "var(--catalog-receipt-gap,12px)" }}
            onClick={() => onEdit?.(line)}
            className={`flex min-h-16 w-full items-center gap-3 ${hideLastDivider && index === lines.length - 1 ? "" : "border-b"} border-border/50 py-4 text-left disabled:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30`}
          >
            <SaleLineContent line={line} />
            {onEdit && !line.readOnly && (
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0" />
            )}
          </button>
          {line.actions && (
            <div className="flex min-w-0 justify-end [&:not(:has(button))]:hidden">
              {line.actions}
            </div>
          )}
        </div>
      ))}
      {totalCents !== undefined && (
        <div className="flex justify-between gap-3 py-5 text-xl font-bold">
          <span>Total</span>
          <span>{money(totalCents)}</span>
        </div>
      )}
    </section>
  );
}

export function OperationalSaleLineDialog({
  line,
  onClose,
  onSave,
  onRemove,
  onConfigure,
  initialDraft,
  onDraftChange,
  disabled = false,
  removalReasonRequired = false,
  removalLabel = "Retirar item",
  saveLabel = "Salvar",
  feedbackOwner = "dialog",
  headerActions,
  children,
}: {
  line: OperationalSaleLine;
  onClose: () => void;
  onSave: (quantity: number, note: string) => Promise<void>;
  onRemove?: (reason: string) => Promise<void>;
  onConfigure?: (draft: { quantity: number; note: string }) => void;
  initialDraft?: { quantity: number | string; note: string };
  onDraftChange?: (draft: { quantity: string; note: string }) => void;
  disabled?: boolean;
  removalReasonRequired?: boolean;
  removalLabel?: string;
  saveLabel?: string;
  feedbackOwner?: "dialog" | "caller";
  headerActions?: ReactNode;
  children?: ReactNode;
}) {
  const [quantity, setQuantity] = useState(
    String(initialDraft?.quantity ?? line.quantity),
  );
  const [note, setNote] = useState(initialDraft?.note ?? line.note ?? "");
  const [reason, setReason] = useState("");
  const [showReason, setShowReason] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const flight = useRef(false);
  const parsed = parseOperationalQuantity(quantity, line.saleUnit);
  let total = NaN;
  try {
    total = saleTotalCents(line.unitCents, parsed, line.saleUnit);
  } catch {
    /* Invalid drafts are never submitted. */
  }
  async function run(remove = false) {
    if (flight.current || disabled || (!remove && !Number.isFinite(total)))
      return;
    if (remove && removalReasonRequired && reason.trim().length < 3) {
      setShowReason(true);
      return;
    }
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      if (remove) await onRemove?.(reason.trim());
      else await onSave(parsed, note.trim());
    } catch (e) {
      if (feedbackOwner === "dialog") setError(operationalSaveErrorMessage(e));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      compact
      title={line.name}
      onClose={onClose}
      busy={busy || disabled}
      headerActions={headerActions}
      footer={
        <div className="grid grid-cols-2 gap-2">
          {onRemove && (
            <Button
              variant="ghost"
              className="min-h-11 text-destructive"
              disabled={busy || disabled}
              onClick={() => void run(true)}
            >
              {removalLabel}
            </Button>
          )}
          <Button
            className="min-h-11"
            disabled={busy || disabled || !Number.isFinite(total)}
            onClick={() => void run()}
          >
            {busy ? "Salvando..." : saveLabel}
          </Button>
        </div>
      }
    >
      <OperationalQuantityField
        value={quantity}
        onChange={(quantity) => {
          setQuantity(quantity);
          onDraftChange?.({ quantity, note });
        }}
        saleUnit={line.saleUnit}
        disabled={busy || disabled}
      />
      <label className="grid gap-1">
        <span>Observação</span>
        <textarea
          aria-label="Observação"
          maxLength={500}
          value={note}
          onChange={(e) => {
            const note = e.target.value;
            setNote(note);
            onDraftChange?.({ quantity, note });
          }}
          disabled={busy || disabled}
          className={`${catalogContactFieldClassName} min-h-20 py-2`}
        />
      </label>
      {onConfigure && (
        <Button
          variant="contextual"
          disabled={busy || disabled || !Number.isFinite(total)}
          onClick={() => onConfigure({ quantity: parsed, note })}
        >
          Opções do produto
        </Button>
      )}
      <p className="flex justify-between font-bold">
        <span>Subtotal</span>
        <span>{Number.isFinite(total) ? money(total) : "—"}</span>
      </p>
      {showReason && (
        <label className="grid gap-1">
          Motivo do cancelamento
          <input
            aria-label="Motivo do cancelamento"
            className={catalogContactFieldClassName}
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
      )}
      {children}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </OperationalDialog>
  );
}
