/* eslint-disable react-refresh/only-export-components -- Shared transfer session is hosted outside cards that leave their queue. */
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  OperationalDialog,
  OperationalPageOverlay,
} from "../dashboard/_components/OperationalDialog";
import { OperationalPortalScope } from "../dashboard/_components/OperationalViewport";
import {
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { FulfillmentForm } from "./OrderFulfillmentControl";
import { OrderSearchDestination } from "./OrderSearchDestination";
import { OrderSearchContext } from "./OrderSearchContext";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import {
  transferDetailRef,
  transferToTableRef,
  transferDestinationRef,
} from "./orderTransferReferences";
type Scope = {
  credential: string;
  unit: "matriz";
  mode: "atendimento" | "caixa";
};
type TransferSession = {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  releaseOrigin?: () => void;
  onReturn?: () => void;
};
const TransferContext = createContext<
  ((session: TransferSession) => void) | null
>(null);
const HistorySearchHostContext = createContext<
  ((content: ReactNode) => void) | null
>(null);
export function useHistorySearchHost() {
  return useContext(HistorySearchHostContext);
}
const TransferOriginContext = createContext<(() => void) | null>(null);
export function useTransferOriginRelease() {
  return useContext(TransferOriginContext);
}
export function TransferOriginBoundary({
  children,
  onRelease,
}: {
  children: ReactNode;
  onRelease: () => void;
}) {
  const parent = useTransferOriginRelease();
  return (
    <TransferOriginContext.Provider
      value={() => {
        onRelease();
        parent?.();
      }}
    >
      {children}
    </TransferOriginContext.Provider>
  );
}
export function useOrderTransfer() {
  return useContext(TransferContext);
}
export function OrderTransferBoundary({ children }: { children: ReactNode }) {
  const parent = useOrderTransfer(),
    [session, setSession] = useState<TransferSession | null>(null),
    [historySearch, setHistorySearch] = useState<ReactNode>(null);
  if (parent) return <>{children}</>;
  return (
    <TransferContext.Provider value={setSession}>
      <HistorySearchHostContext.Provider value={setHistorySearch}>
        {children}
        <OperationalPortalScope value={null}>
          {historySearch}
        </OperationalPortalScope>
        {session && (
          <OperationalPortalScope value={null}>
            <OrderTransferDialog
              scope={session.scope}
              pedidoId={session.pedidoId}
              onClose={() => setSession(null)}
              onBeforeTransfer={() =>
                flushSync(() => session.releaseOrigin?.())
              }
              onTransferredBack={() => {
                setSession(null);
                session.onReturn?.();
              }}
            />
          </OperationalPortalScope>
        )}
      </HistorySearchHostContext.Provider>
    </TransferContext.Provider>
  );
}
export function OrderTransferDialog({
  scope,
  pedidoId,
  onClose,
  onTransferredBack,
  onBeforeTransfer,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  onClose: () => void;
  onTransferredBack?: () => void;
  onBeforeTransfer?: () => void;
}) {
  const [target, setTarget] = useState<"mesa" | "pickup" | "delivery" | null>(
      null,
    ),
    [table, setTable] = useState(""),
    [busy, setBusy] = useState(false),
    [completed, setCompleted] = useState(false);
  const order = { kind: "presencial" as const, pedidoId };
  const data = useQuery(transferDetailRef, {
    credential: scope.credential,
    unit: scope.unit,
    pedidoId,
  });
  const changes = useQuery(api.operations.changes.detail, { ...scope, order });
  const destination = useQuery(
    transferDestinationRef,
    completed
      ? { credential: scope.credential, unit: scope.unit, order }
      : "skip",
  );
  const request = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    flight = useRef(false),
    pending = useRef<{ signature: string; id: string } | null>(null);
  async function transferTable() {
    if (flight.current || !table || !data?.eligible) return;
    const input = {
      credential: scope.credential,
      unit: scope.unit,
      pedidoId,
      tableKey: table,
      expectedFingerprint: data.fingerprint,
    };
    const signature = JSON.stringify(input);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    try {
      onBeforeTransfer?.();
      await request.mutation(transferToTableRef, {
        ...input,
        requestId: pending.current.id,
      });
      feedback.show({ kind: "success", message: "Atendimento transferido." });
      setCompleted(true);
    } catch (error) {
      const code = error instanceof ConvexError ? String(error.data) : "";
      feedback.show({
        kind: "error",
        message:
          code === "mesas_occupied"
            ? "Mesa indisponível. Escolha outra mesa."
            : code === "change_conflict"
              ? "Pedido atualizado. Revise antes de transferir."
              : "Não foi possível transferir. Revise o pedido e tente novamente.",
      });
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  if (completed && destination)
    return (
      <OrderSearchContext.Provider value={null}>
        <OperationalPageOverlay
          title={`Pedido ${destination.entry.protocol}`}
          onClose={onTransferredBack ?? onClose}
        >
          <TrackingBoundary audience="operator">
            <OrderSearchDestination
              scope={destination.scope}
              entry={destination.entry}
              onBack={onTransferredBack ?? onClose}
            />
          </TrackingBoundary>
        </OperationalPageOverlay>
      </OrderSearchContext.Provider>
    );
  return (
    <OperationalDialog
      open
      abovePage
      title="Transferir atendimento"
      navigation={{
        backLabel: "Voltar ao pedido",
        identifier: data?.protocol,
        subtitle: data?.name,
      }}
      busy={busy}
      onClose={onClose}
    >
      <div className={`space-y-3 ${catalogReadingTextClassName}`}>
        {!data ? (
          <p role="status">Carregando pedido...</p>
        ) : completed ? (
          <p role="status">Abrindo atendimento...</p>
        ) : !data.eligible ? (
          <p role="alert">
            Este atendimento não pode ser transferido nesta etapa.
          </p>
        ) : (
          <>
            <div role="group" aria-label="Modalidade de destino">
              {(
                [
                  ["mesa", "Mesa"],
                  ["pickup", "Retirada"],
                  ["delivery", "Delivery"],
                ] as const
              )
                .filter(
                  ([value]) =>
                    value !== "pickup" || data.current !== "retirada",
                )
                .map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    disabled={busy}
                    role="checkbox"
                    aria-checked={target === value}
                    className={`flex w-full items-center gap-3 ${catalogChoiceRowClassName}`}
                    onClick={() => setTarget(value)}
                  >
                    <CatalogChoiceMarker active={target === value} />
                    {label}
                  </button>
                ))}
            </div>
            {target === "mesa" && (
              <>
                <label className="block space-y-1">
                  Mesa
                  <select
                    className={field}
                    value={table}
                    disabled={busy}
                    onChange={(e) => setTable(e.target.value)}
                  >
                    <option value="">Selecione a mesa</option>
                    {data.tableKeys.map((key) => {
                      const [area, n] = key.split(":");
                      return (
                        <option key={key} value={key}>
                          {area === "salao" ? "Salão" : "Calçada"} · Mesa{" "}
                          {Number(n)}
                        </option>
                      );
                    })}
                  </select>
                </label>
                {!data.tableKeys.length && (
                  <p role="status">Nenhuma mesa disponível.</p>
                )}
                <Button
                  className="min-h-11 w-full"
                  disabled={busy || !table || !data.tableKeys.includes(table)}
                  onClick={() => void transferTable()}
                >
                  {busy ? "Transferindo..." : "Transferir atendimento"}
                </Button>
              </>
            )}
            {(target === "pickup" || target === "delivery") &&
              changes?.fulfillmentOptions && (
                <FulfillmentForm
                  key={target}
                  scope={scope}
                  order={order}
                  initial={changes.fulfillmentOptions}
                  target={target}
                  onBusyChange={setBusy}
                  beforeSave={onBeforeTransfer}
                  onSaved={(state) => {
                    if (state === "approved") setCompleted(true);
                    else onClose();
                  }}
                />
              )}
          </>
        )}
        {feedback.node}
      </div>
    </OperationalDialog>
  );
}
