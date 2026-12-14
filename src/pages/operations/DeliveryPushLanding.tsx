import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "convex/react";
import { useOperatorAccess } from "@/auth/sessionCredential";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { isManagerRole } from "@/convex/auth/rolePermissions";
import { Button } from "@/components/ui/button";
import LoginPage from "../login/page";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { CatalogReadingSurface } from "../catalog/page";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import { DispatchRows, type DispatchSelection } from "./DispatchPanel";
import { pushTarget } from "./deliveryPushApi";
export function DeliveryPushLanding() {
  const access = useOperatorAccess();
  const { alertId } = useParams();
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (!access.credential || !access.operator)
    return <LoginPage onOperatorLogin={access.login} />;
  if (!alertId || !/^[a-z0-9]{16,128}$/.test(alertId)) return <Unavailable />;
  return (
    <CatalogReadingSurface>
      <TrackingBoundary audience="operator">
        <Target
          key={`${access.credential}:${alertId}`}
          credential={access.credential}
          alertId={alertId as Id<"deliveryPushAlerts">}
        />
      </TrackingBoundary>
    </CatalogReadingSurface>
  );
}
function Unavailable() {
  return (
    <div className="space-y-3 p-4">
      <p role="status">
        Este aviso não está mais disponível para o seu acesso atual.
      </p>
      <Button onClick={() => window.location.assign("/")}>
        Voltar ao sistema
      </Button>
    </div>
  );
}
function Target({
  credential,
  alertId,
}: {
  credential: string;
  alertId: Id<"deliveryPushAlerts">;
}) {
  const target = useQuery(pushTarget, { credential, alertId });
  if (target === undefined) return <p role="status">Carregando...</p>;
  if (!target) return <Unavailable />;
  return <Order credential={credential} {...target} />;
}
function Order({
  credential,
  unit,
  order,
}: {
  credential: string;
  unit: string;
  order: import("@/convex/operations/basketContracts").BasketOrder;
}) {
  const { operator } = useOperatorAccess();
  const scope = {
    credential,
    unit,
    mode: isManagerRole(operator?.role)
      ? ("atendimento" as const)
      : ("delivery" as const),
  };
  const detail = useQuery(api.operations.dispatch.detail, { ...scope, order });
  const [expanded, setExpanded] = useState(true);
  if (!detail) return <p role="status">Carregando...</p>;
  const row = { ...detail, order };
  const selected: DispatchSelection | null = expanded
    ? { row, source: "push", position: 0 }
    : null;
  return (
    <main className="min-h-dvh bg-background text-foreground">
      <OperationalPageHeader
        home
        title="Delivery"
        unit={unit}
        onBack={() => window.location.assign("/")}
      />
      <div className="mx-auto max-w-2xl p-3">
        <DispatchRows
          rows={[row]}
          scope={scope}
          source="push"
          selected={selected}
          onSelect={() => setExpanded((value) => !value)}
        />
      </div>
    </main>
  );
}
