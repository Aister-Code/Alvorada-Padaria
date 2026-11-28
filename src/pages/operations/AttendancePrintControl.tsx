import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ConvexError } from "convex/values";
import { ClipboardList, Printer, ReceiptText } from "lucide-react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import {
  attendancePrintContextRef,
  enqueueAttendancePrintRef,
  type AttendancePrintContext,
} from "./attendancePrintReferences";
import {
  printErrorMessage,
  printKindName,
  printMethodName,
  printQueuedMessage,
} from "./attendancePrintPresentation";

type PrintKind = "conference" | "payment" | "both" | "production";
type Props = {
  credential: string;
  unit: string;
  order: BasketOrder;
  presentation?: "icon" | "menu" | "protocol";
  protocol?: string;
  directPayment?: boolean;
};
const PrintVisitContext = createContext<((props: Props) => void) | null>(null);
export function AttendancePrintBoundary({
  children,
  onEnter,
}: {
  children: ReactNode;
  onEnter: () => void;
}) {
  const [request, setRequest] = useState<Props | null>(null);
  return (
    <PrintVisitContext.Provider
      value={(props) => {
        setRequest(props);
        onEnter();
      }}
    >
      {children}
      {request && (
        <ScopedAttendancePrintControl
          key={JSON.stringify([
            request.credential,
            request.unit,
            request.order,
          ])}
          {...request}
          autoOpen
          onClosed={() => setRequest(null)}
        />
      )}
    </PrintVisitContext.Provider>
  );
}
function PrintEntry({
  presentation = "menu",
  protocol,
  directPayment = false,
  busy = false,
  onClick,
}: {
  presentation?: "icon" | "menu" | "protocol";
  protocol?: string;
  directPayment?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  const label =
    presentation === "protocol"
      ? `Imprimir pedido ${protocol ?? ""}`.trim()
      : directPayment
        ? "Imprimir recibo"
        : "Imprimir";
  return (
    <Button
      type="button"
      variant={directPayment ? "outline" : "ghost"}
      size={presentation === "icon" ? "icon" : "default"}
      className={
        presentation === "protocol"
          ? "h-auto min-h-11 min-w-0 shrink-0 gap-1 rounded-md px-0 py-0 text-inherit has-[>svg]:px-0"
          : presentation === "icon"
            ? "size-11 shrink-0 rounded-full"
            : "min-h-11 w-full justify-start gap-3 whitespace-normal py-3 text-left text-[length:var(--catalog-choice-label,14px)]"
      }
      aria-label={label}
      data-order-card-protocol-print={presentation === "protocol" || undefined}
      aria-busy={busy}
      disabled={busy}
      onClick={onClick}
    >
      <Printer className="size-5 shrink-0" aria-hidden="true" />
      {presentation === "protocol" ? (
        <strong data-order-feedback-number>Pedido {protocol}</strong>
      ) : (
        presentation !== "icon" && label
      )}
    </Button>
  );
}
export function AttendancePrintControl(props: Props) {
  const visit = useContext(PrintVisitContext);
  if (visit && !props.directPayment)
    return <PrintEntry {...props} onClick={() => visit(props)} />;
  return (
    <ScopedAttendancePrintControl
      key={JSON.stringify([props.credential, props.unit, props.order])}
      {...props}
    />
  );
}
function ScopedAttendancePrintControl({
  credential,
  unit,
  order,
  presentation = "menu",
  protocol,
  directPayment = false,
  autoOpen = false,
  onClosed,
}: Props & { autoOpen?: boolean; onClosed?: () => void }) {
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const showFeedback = feedback.show;
  const [open, setOpen] = useState(autoOpen),
    [busy, setBusy] = useState(autoOpen),
    [data, setData] = useState<AttendancePrintContext | null>(null),
    [selected, setSelected] = useState("");
  const locked = useRef(false);
  const pending = useRef<{
    kind: PrintKind;
    requestId: string;
    fingerprint: string;
    keys: string[];
  } | null>(null);
  const scope = { credential, unit, order };
  const load = useCallback(async () => {
    const value = await http.query(attendancePrintContextRef, {
      credential,
      unit,
      order,
    });
    setData(value);
    setSelected(value.payments.at(-1)?.key ?? "");
    return value;
  }, [http, credential, unit, order]);
  useEffect(() => {
    if (!autoOpen) return;
    let alive = true;
    locked.current = true;
    void load()
      .catch((error) => {
        if (alive)
          showFeedback({ kind: "error", message: printErrorMessage(error) });
      })
      .finally(() => {
        locked.current = false;
        if (alive) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [autoOpen, load, showFeedback]);
  async function showOptions() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await load();
      setOpen(true);
    } catch (error) {
      feedback.show({ kind: "error", message: printErrorMessage(error) });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  async function send(kind: PrintKind) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const current = data ?? (await load());
      if (!current.companyReady && kind !== "production")
        throw new ConvexError("business_profile_missing");
      const keys =
        kind === "conference" || kind === "production"
          ? []
          : [selected || current.payments.at(-1)?.key || ""];
      if (
        (kind === "payment" || kind === "both") &&
        (!keys[0] || current.paymentIssue)
      )
        throw new ConvexError("print_payment_unavailable");
      if (pending.current && pending.current.kind !== kind) {
        feedback.show({
          kind: "error",
          message:
            "Confirme a solicitação anterior antes de escolher outro documento.",
        });
        return;
      }
      const attempt = pending.current ?? {
        kind,
        requestId: clientRequestId(),
        fingerprint:
          kind === "production"
            ? current.productionFingerprint!
            : current.fingerprint,
        keys,
      };
      pending.current = attempt;
      const result = await http.mutation(enqueueAttendancePrintRef, {
        ...scope,
        kind: attempt.kind,
        requestId: attempt.requestId,
        expectedFingerprint: attempt.fingerprint,
        ...(attempt.kind === "payment" || attempt.kind === "both"
          ? { paymentKeys: attempt.keys }
          : {}),
      });
      pending.current = null;
      setOpen(false);
      setData(null);
      onClosed?.();
      feedback.show({
        kind:
          result.station.online && result.station.ready ? "success" : "info",
        message: printQueuedMessage(result.station),
      });
    } catch (error) {
      if (error instanceof ConvexError) {
        pending.current = null;
        if (error.data === "print_conflict") await load().catch(() => {});
      }
      feedback.show({ kind: "error", message: printErrorMessage(error) });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const date = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Manaus",
    dateStyle: "short",
    timeStyle: "short",
  });
  return (
    <>
      {!autoOpen && (
        <PrintEntry
          presentation={presentation}
          protocol={protocol}
          directPayment={directPayment}
          busy={busy}
          onClick={() => void (directPayment ? send("payment") : showOptions())}
        />
      )}
      {open && (
        <OperationalDialog
          open
          title="Imprimir"
          subtitle={data?.number ? `Pedido ${data.number}` : undefined}
          onClose={() => {
            if (!busy) {
              setOpen(false);
              onClosed?.();
            }
          }}
          busy={busy}
        >
          <div className={catalogReadingTextClassName}>
            {!data && <p role="status">Carregando opções de impressão...</p>}
            {data && data.payments.length > 1 && (
              <label className="mb-3 block space-y-2">
                <span>Recebimento do recibo</span>
                <PaymentMethodSelect
                  aria-label="Recebimento do recibo"
                  value={selected}
                  onChange={(event) => setSelected(event.target.value)}
                  disabled={busy}
                >
                  {data.payments.map((payment) => (
                    <option key={payment.key} value={payment.key}>
                      {formatPaymentCents(payment.amountCents)} ·{" "}
                      {printMethodName[payment.method] ?? payment.method} ·{" "}
                      {date.format(payment.at)}
                    </option>
                  ))}
                </PaymentMethodSelect>
              </label>
            )}
            {(["production", "conference", "payment", "both"] as const).map(
              (kind) => {
                const Icon =
                  kind === "conference"
                    ? ClipboardList
                    : kind === "payment"
                      ? ReceiptText
                      : Printer;
                const unavailable =
                  kind === "production"
                    ? !data?.productionAvailable
                    : (kind === "payment" || kind === "both") &&
                      (!data?.payments.length || data.paymentIssue);
                const name =
                  kind === "both" ? "Imprimir ambos" : printKindName[kind];
                return (
                  <Button
                    key={kind}
                    type="button"
                    variant="ghost"
                    disabled={busy || !data || unavailable}
                    className="h-auto min-h-14 w-full justify-start gap-3 whitespace-normal py-3 text-left text-[length:var(--catalog-choice-label,14px)]"
                    onClick={() => void send(kind)}
                  >
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{name}</span>
                      <span className="block text-[length:var(--catalog-text-sm)] font-normal opacity-80">
                        {kind === "production"
                          ? (data?.productionIssue ??
                            (data?.productionAvailable
                              ? "Fichas por setor · letras grandes · sem valores"
                              : "Disponível após enviar para preparo"))
                          : kind === "conference"
                            ? "Itens, total, parcial e saldo"
                            : kind === "both"
                              ? "Uma via de cada documento"
                              : unavailable
                                ? "Disponível após registrar um recebimento"
                                : `Recebimento de ${formatPaymentCents(data?.payments.find((payment) => payment.key === (selected || data.payments.at(-1)?.key))?.amountCents ?? 0)}`}
                      </span>
                    </span>
                  </Button>
                );
              },
            )}
            <p className="mt-3 flex items-center gap-2 border-t border-[#e6dfd5] pt-3 text-[length:var(--catalog-text-sm)] text-muted-foreground dark:border-border/50">
              <Printer className="size-4 shrink-0" aria-hidden="true" />
              Caixa · Elgin i9 · 80 mm
            </p>
          </div>
        </OperationalDialog>
      )}
      {feedback.node}
    </>
  );
}
