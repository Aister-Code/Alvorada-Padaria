import { lazy, Suspense, useContext, useEffect, useState } from "react";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { useQuery } from "convex/react";
import type {
  OrderSearchEntry,
  OrderSearchScope,
} from "@/convex/operations/orderSearchContracts";
import { orderSearchLocation } from "@/convex/operations/orderSearchContracts";
import { Button } from "@/components/ui/button";
import { resolveOrderSearch } from "./orderSearchReferences";
import {
  OrderSearchVisitContext,
  OrderSearchVisibilityContext,
} from "./OrderSearchContext";
import { OrderTransferNoticeBoundary, useOrderTransferNotice } from "./OrderQueueTransition";
const PresencialPage = lazy(() => import("../presencial/page"));
const EncomendasPage = lazy(() => import("../encomendas/page"));
const CatalogReceptionPage = lazy(() => import("../catalog-reception/page"));
const DispatchPage = lazy(() =>
  import("./DispatchPage").then((module) => ({ default: module.DispatchPage })),
);
const OrderDraftResume = lazy(() =>
  import("./OrderDraftResume").then((module) => ({
    default: module.OrderDraftResume,
  })),
);
export function OrderSearchDestination({
  scope,
  entry,
  onBack,
  originQueue,
}: {
  scope: OrderSearchScope;
  entry: OrderSearchEntry;
  onBack: () => void;
  originQueue?: string;
}) {
  const navigation = useContext(OperationalNavigationContext);
  const current = useQuery(resolveOrderSearch, {
    ...scope,
    order: entry.order,
  });
  const [resume, setResume] = useState<boolean | null>(null);
  useEffect(() => {
    if (current && resume === null)
      setResume(current.stageLabel === "Rascunho" && scope.mode !== "delivery");
  }, [current, resume, scope.mode]);
  if (current === undefined) return <p role="status">Carregando pedido...</p>;
  if (!current)
    return (
      <div className="space-y-3 p-3">
        <p role="status">Pedido indisponível nesta consulta.</p>
        <Button onClick={onBack}>Voltar à pesquisa</Button>
      </div>
    );
  const target = current.target;
  const showResume =
    (resume ??
      (current.stageLabel === "Rascunho" && scope.mode !== "delivery")) &&
    current.order.kind === "presencial";
  return (
    <OrderTransferNoticeBoundary>
      <OrderSearchVisibilityContext.Provider value={!showResume}>
        <OrderSearchVisitContext.Provider
          key={`${entry.key}:${JSON.stringify(target)}`}
          value={{ order: current.order, unit: scope.unit, onBack }}
        >
          <Suspense fallback={<p role="status">Carregando pedido...</p>}>
            {target.kind === "presencial" ? (
              <PresencialPage
                onBack={onBack}
                onStartSale={() => navigation?.navigate("venda")}
                initialView={target.stage}
                initialSection={target.section}
              />
            ) : target.kind === "encomenda" ? (
              <EncomendasPage onBack={onBack} initialStage={target.stage} />
            ) : target.kind === "catalog" ? (
              <CatalogReceptionPage
                onBack={onBack}
                initialQueue={target.stage}
              />
            ) : (
              <DispatchPage
                onBack={onBack}
                mode={scope.mode}
                initialQueue={target.stage}
              />
            )}
            {originQueue && <SearchLandingNotice entry={current} originQueue={originQueue} />}
          </Suspense>
        </OrderSearchVisitContext.Provider>
      </OrderSearchVisibilityContext.Provider>
      {showResume && current.order.kind === "presencial" && (
        <Suspense fallback={<p role="status">Carregando pedido...</p>}>
          <OrderDraftResume
            backLabel="Voltar à pesquisa"
            scope={{ credential: scope.credential, unit: scope.unit }}
            pedidoId={current.order.pedidoId}
            onClose={() => {
              setResume(false);
              if (current.stageLabel === "Rascunho") onBack();
            }}
          />
        </Suspense>
      )}
    </OrderTransferNoticeBoundary>
  );
}

function SearchLandingNotice({ entry, originQueue }: { entry: OrderSearchEntry; originQueue: string }) {
  const announce = useOrderTransferNotice();
  const { stage, title } = orderSearchLocation(entry);
  const changedQueue = entry.target.kind !== "catalog" || stage !== originQueue;
  const protocol = entry.protocol.replace(/^#/, "");
  useEffect(() => {
    if (changedQueue)
      announce?.({ title: "Mudança de aba", message: `Você está em ${title}. Pedido ${protocol} aberto.` });
  }, [announce, changedQueue, protocol, title]);
  return null;
}
