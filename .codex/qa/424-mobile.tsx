import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { CalendarClock } from "lucide-react";
import "/src/index.css";
import { CatalogReadingSurface } from "/src/pages/catalog/page";
import DashboardHeader from "/src/pages/dashboard/_components/DashboardHeader";
import ManagerSummary from "/src/pages/dashboard/_components/ManagerSummary";
import { ManagerSectorCard } from "/src/pages/dashboard/_components/ManagerSectorCard";
import { ManagerPendingCard } from "/src/pages/dashboard/_components/ManagerPendingPanel";
import {
  AdministrativeArrivalProvider,
  useAdministrativeArrivalHost,
} from "/src/pages/dashboard/_components/AdministrativeArrivalPlacement";
import { AdministrativeArrivalsPanel } from "/src/pages/dashboard/_components/AdministrativeArrivalNotice";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";
import { OperationalDialog } from "/src/pages/dashboard/_components/OperationalDialog";
// Isolated presentation QA. No credential, private query, mutation or real order.
// The client only provides context to the canonical skipped query in ManagerSummary.
const client = new ConvexReactClient("https://qa424.invalid");
const params = new URLSearchParams(location.search),
  night = params.get("night") === "1";
document.documentElement.classList.toggle("dark", night);
document.body.style.margin = "0";
const entries = [
  {
    key: "correction:qa424",
    fingerprint: "1",
    source: "correction",
    kind: "task",
    area: "pedidos",
    sender: "Carlos",
    title: "Correção de embalagem",
    customerName: "Maria Oliveira",
    orderNumber: "#000002",
    order: { kind: "presencial", pedidoId: "qa424-only" },
    date: "2026-10-21T20:00:00Z",
    acknowledged: false,
    canAcknowledge: false,
    correctionReason: "Embalagem danificada",
    status: "correction_working",
    orderSectorLabel: "Delivery",
    responsibleSectorLabel: "Separação/embalo",
  },
  {
    key: "delivery-pending:qa424",
    fingerprint: "1",
    source: "delivery_pending",
    kind: "issue",
    area: "pedidos",
    sender: "Delivery",
    title: "Recebimento pendente · #000003",
    customerName: "Aister",
    orderNumber: "#000003",
    orderSectorLabel: "Delivery",
    order: { kind: "presencial", pedidoId: "qa424-third" },
    date: "2026-10-21T20:00:00Z",
    acknowledged: false,
  },
  {
    key: "correction:qa424:second",
    fingerprint: "1",
    source: "correction",
    kind: "task",
    area: "pedidos",
    sender: "Carlos",
    title: "Correção do pedido",
    customerName: "Ana Costa",
    orderNumber: "#000004",
    orderSectorLabel: "Mesas",
    responsibleSectorLabel: "Cozinha",
    order: { kind: "presencial", pedidoId: "qa424-table" },
    date: "2026-10-21T20:00:00Z",
    acknowledged: false,
    canAcknowledge: false,
    correctionReason: "Item faltando",
    status: "correction_working",
  },
];
const counts = {
  aberto: 0,
  emPreparo: 0,
  pronto: 0,
  entregue: 0,
  concluido: 0,
  limited: false,
};
const result = {
  catalog: {
    recebido: 0,
    aceito: 0,
    emPreparo: 2,
    pronto: 3,
    entrega: 1,
    concluido: 0,
    limited: false,
    available: true,
  },
  balcao: counts,
  mesas: counts,
  presencial: counts,
};
function OrderAccess({
  history,
  open,
}: {
  history: () => void;
  open: () => void;
}) {
  const host = useAdministrativeArrivalHost();
  return host
    ? createPortal(
        <AdministrativeArrivalsPanel
          entries={entries as never}
          triggerLabel={host.label}
          onAcknowledge={() => {}}
          onOpen={open}
          onHistory={history}
        />,
        host.node,
      )
    : null;
}
function Fixture() {
  const [dialog, setDialog] = useState("");
  return (
    <ConvexProvider client={client}>
      <AdministrativeArrivalProvider>
        <CatalogReadingSurface>
          <OperationalViewport>
            <main className="min-h-screen bg-[#f9faf6] text-[#24261f] dark:bg-[#161a18] dark:text-[#f1f3ec]">
              <DashboardHeader
                operatorName="Ruth"
                role="proprietaria"
                unit="matriz"
                interfaceScale="normal"
                onInterfaceScaleChange={() => {}}
                onLogout={() => {}}
                onOpenAgenda={() => setDialog("Agenda")}
                onOpenAttention={() => setDialog("Central Administrativa")}
                hasAttention={false}
                attentionCount={0}
                compactMargins
              />
              <div className="p-3">
                <ManagerSummary
                  result={result as never}
                  onOpenOrders={(destination) =>
                    setDialog(`Fila: ${destination.stage}`)
                  }
                  encomendas={(props) => (
                    <ManagerSectorCard
                      title="Encomendas"
                      icon={CalendarClock}
                      tone="preorders"
                      count={0}
                      {...props}
                    >
                      <p className="px-3 py-4">
                        Nenhuma encomenda nos dados ilustrativos.
                      </p>
                    </ManagerSectorCard>
                  )}
                  pending={(props) => (
                    <ManagerPendingCard
                      {...props}
                      unit="matriz"
                      data={{
                        count: 197,
                        administrativeCount: 4,
                        groups: { cancellations: 0, refunds: 0, other: 197 },
                        first: null,
                      }}
                      onOpenCancellations={() => setDialog("Cancelamentos")}
                      onOpenRefunds={() => setDialog("Devoluções")}
                      onOpenOther={() => setDialog("Administrativo")}
                    />
                  )}
                />
              </div>
              <p className="px-3 pb-4 text-xs text-muted-foreground">
                Dados ilustrativos · componentes do sistema ·{" "}
                {night ? "Noite" : "Dia"}
              </p>
            </main>
            <OrderAccess
              open={() => setDialog("Fluxo canônico de correção")}
              history={() => setDialog("Histórico do pedido")}
            />
            <OperationalDialog
              compact
              open={Boolean(dialog)}
              title={dialog}
              onClose={() => setDialog("")}
            >
              <p>
                Dados ilustrativos. A navegação e os filtros reais são
                verificados nos testes dos componentes.
              </p>
            </OperationalDialog>
          </OperationalViewport>
        </CatalogReadingSurface>
      </AdministrativeArrivalProvider>
    </ConvexProvider>
  );
}
function Comparison() {
  return (
    <main
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 18,
        padding: 14,
        background: "#101613",
        color: "white",
        minHeight: "100vh",
      }}
    >
      {[0, 1].map((n) => (
        <section key={n}>
          <h2 style={{ font: "600 18px sans-serif", margin: "0 0 10px" }}>
            {n ? "Noite" : "Dia"} · 360 px
          </h2>
          <iframe
            title={n ? "Mobile noite" : "Mobile dia"}
            src={`424-mobile.html?frame=1&night=${n}`}
            style={{ width: 360, height: 800, border: 0, borderRadius: 16 }}
          />
        </section>
      ))}
    </main>
  );
}
const root = createRoot(document.getElementById("root")!);
root.render(params.has("frame") ? <Fixture /> : <Comparison />);
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    root.unmount();
    void client.close();
  });
