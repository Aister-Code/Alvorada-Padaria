import { useEffect, useState } from "react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { Button } from "@/components/ui/button";
import {
  clientErrorMessage,
  useClientRequests,
} from "../clientes/clientRequests";
import { OperationalCatalogLayer } from "../catalog/_components/OperationalCatalogLayer";
import { CatalogPanelHeader } from "../catalog/_components/CatalogPanelHeader";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import VendaPage from "../venda/page";
import { TablesPanel } from "../presencial/TablesPanel";
import type { TableScreen } from "../presencial/tableNavigation";
import { OrderActivityTimeline } from "../presencial/OrderActivityTimeline";

type Scope = { credential: string; unit: string };
type Target = FunctionReturnType<typeof api.venda.cart.resumeTarget>;

/** One authenticated routing read; native editors keep their live validations. */
export function OrderDraftResume({
  scope,
  pedidoId,
  onClose,
  backLabel = "Voltar para o Histórico",
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  onClose: () => void;
  backLabel?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <OperationalCatalogLayer
      title="Retomar pedido"
      busy={busy}
      onClose={onClose}
      delegateEscape
    >
      {() => (
        <DraftOrigin
          key={`${scope.credential}:${scope.unit}:${pedidoId}`}
          scope={scope}
          pedidoId={pedidoId}
          onClose={onClose}
          backLabel={backLabel}
          onBusyChange={setBusy}
        />
      )}
    </OperationalCatalogLayer>
  );
}

function DraftOrigin({
  scope,
  pedidoId,
  onClose,
  onBusyChange,
  backLabel,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  backLabel: string;
}) {
  const http = useClientRequests();
  const access = useOperatorAccess();
  const [target, setTarget] = useState<Target | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    void http
      .query(api.venda.cart.resumeTarget, {
        credential: scope.credential,
        unit: scope.unit,
        pedidoId,
      })
      .then((result) => {
        if (live) setTarget(result);
      })
      .catch((failure: unknown) => {
        if (live) setError(failure);
      });
    return () => {
      live = false;
    };
  }, [http, scope.credential, scope.unit, pedidoId, attempt]);
  if (!target || !access.operator)
    return (
      <div className="h-[var(--operational-editor-height,100dvh)] bg-background text-foreground">
        <CatalogPanelHeader
          title="Retomar pedido"
          onBack={onClose}
          backLabel={backLabel}
        />
        <div className={`space-y-3 p-3 ${catalogReadingTextClassName}`}>
          {error ? (
            <>
              <p role="alert">{clientErrorMessage(error)}</p>
              <Button
                variant="outline"
                onClick={() => setAttempt((value) => value + 1)}
              >
                Tentar novamente
              </Button>
            </>
          ) : (
            <p role="status">Carregando...</p>
          )}
        </div>
      </div>
    );
  if (target.kind === "pdv")
    return (
      <VendaPage
        operator={access.operator}
        initialOrder={target}
        onBack={onClose}
        backLabel={backLabel}
        onOrderClosed={onClose}
        onBusyChange={onBusyChange}
      />
    );
  return (
    <DraftTable
      scope={scope}
      target={target}
      onClose={onClose}
      onBusyChange={onBusyChange}
      backLabel={backLabel}
    />
  );
}

function DraftTable({
  scope,
  target,
  onClose,
  onBusyChange,
  backLabel,
}: {
  scope: Scope;
  target: Extract<Target, { kind: "table" }>;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  backLabel: string;
}) {
  const access = useOperatorAccess();
  const [screen, setScreen] = useState<TableScreen>({
    kind: "comanda",
    key: target.tableKey,
    id: target.comandaId,
  });
  const [busy, setBusy] = useState(false);
  return (
    <main className="flex h-[var(--operational-editor-height,100dvh)] flex-col bg-background text-foreground">
      <OperationalPageHeader
        title="Mesas"
        backLabel={backLabel}
        unit={scope.unit}
        onBack={() => {
          if (!busy) onClose();
        }}
      />
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <TablesPanel
          scope={scope}
          manager={isManagerRole(access.operator?.role ?? "")}
          screen={screen}
          navigate={(next) => {
            if (next.kind === "home") onClose();
            else setScreen(next);
          }}
          onBusyChange={(next) => {
            setBusy(next);
            onBusyChange(next);
          }}
          renderEvents={(id) => (
            <OrderActivityTimeline scope={scope} pedidoId={id} />
          )}
        />
      </div>
    </main>
  );
}
