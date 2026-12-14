import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "/src/index.css";
import { CatalogReadingSurface } from "/src/pages/catalog/page";
import { Button } from "/src/components/ui/button";
import { AdministrativeArrivalsPanel } from "/src/pages/dashboard/_components/AdministrativeArrivalNotice";
import { AuthorizationNotice } from "/src/pages/dashboard/_components/AuthorizationNotice";
import { OperationalViewport } from "/src/pages/dashboard/_components/OperationalViewport";
import { OperationalDialog } from "/src/pages/dashboard/_components/OperationalDialog";
// Isolated QA: illustrative data, no Convex client, credential, RPC or real order writes.
const params = new URLSearchParams(location.search),
  night = params.get("night") === "1";
document.documentElement.classList.toggle("dark", night);
document.body.style.margin = "0";
const correction = {
  key: "correction:qa422:a",
  fingerprint: "1",
  source: "correction",
  kind: "task",
  area: "pedidos",
  sender: "Carlos",
  title: "Correção de embalagem",
  customerName: "Maria Oliveira",
  orderNumber: "#000002",
  order: { kind: "presencial", pedidoId: "qa422-only" },
  date: "2026-10-21T20:00:00Z",
  acknowledged: false,
  canAcknowledge: false,
  correctionReason: "Embalagem danificada",
  status: "correction_working",
};
const request = {
  key: "request:qa422",
  fingerprint: "1",
  source: "message",
  kind: "request",
  area: "pedidos",
  sender: "Ana",
  title: "Mesa 4 · autorizar desconto de 10%",
  date: "2026-10-21T20:01:00Z",
  acknowledged: false,
  requiresAuthorization: true,
};
function Fixture() {
  const [requests, setRequests] = useState([request]),
    [review, setReview] = useState(false),
    [history, setHistory] = useState(false),
    [result, setResult] = useState("");
  return (
    <CatalogReadingSurface>
      <OperationalViewport
        notice={
          <AuthorizationNotice
            entries={requests as never}
            onOpen={() => setReview(true)}
          />
        }
      >
        <main className="min-h-screen bg-background p-3 text-foreground">
          <p className="mb-4 text-xs text-muted-foreground">
            Dados ilustrativos · {night ? "Noite" : "Dia"}
          </p>
          <h1 className="text-xl font-bold">Pedidos</h1>
          <AdministrativeArrivalsPanel
            entries={
              [
                correction,
                { ...correction, key: "correction:qa422:b" },
              ] as never
            }
            onAcknowledge={() => {}}
            onOpen={() => {
              setResult(
                "Acesso ao fluxo canônico conferido. Nenhum pedido alterado.",
              );
            }}
            onHistory={() => setHistory(true)}
          />
          <section className="mt-4 space-y-4">
            <h2 className="text-lg font-bold">Delivery · 6</h2>
            <p>
              Recebidos <strong className="float-right">2</strong>
            </p>
            <p>
              Em preparo <strong className="float-right">2</strong>
            </p>
            <p>
              Prontos <strong className="float-right">1</strong>
            </p>
            <p>
              Entrega <strong className="float-right">1</strong>
            </p>
            <p>
              Concluídos <strong className="float-right">0</strong>
            </p>
          </section>
          <label className="mt-6 block">
            Observação
            <input
              aria-label="Observação do pedido"
              className="mt-2 w-full rounded-xl border border-border bg-background p-3"
              defaultValue="Rascunho preservado"
            />
          </label>
          {result && (
            <p role="status" className="mt-4">
              {result}
            </p>
          )}
        </main>
        <OperationalDialog
          compact
          open={review}
          title="Analisar autorização"
          onClose={() => setReview(false)}
          footer={
            <div className="flex gap-2">
              <Button
                className="min-h-11 flex-1"
                onClick={() => {
                  setRequests([]);
                  setReview(false);
                  setResult(
                    "Resposta ilustrativa: autorizada. Nenhum pedido alterado.",
                  );
                }}
              >
                Autorizar
              </Button>
              <Button
                variant="contextual"
                className="min-h-11 flex-1"
                onClick={() => {
                  setRequests([]);
                  setReview(false);
                  setResult(
                    "Resposta ilustrativa: recusada. Nenhum pedido alterado.",
                  );
                }}
              >
                Recusar
              </Button>
            </div>
          }
        >
          <p className="font-bold">Ana · Mesa 4</p>
          <p>Desconto solicitado · 10%</p>
          <p>
            Exemplo visual de revisão. No sistema, Analisar usa a decisão
            existente e seus valores reais.
          </p>
        </OperationalDialog>
        <OperationalDialog
          compact
          open={history}
          title="Histórico do pedido"
          onClose={() => setHistory(false)}
        >
          <p>Maria Oliveira · #000002</p>
          <p>Carlos registrou a correção · 16:00</p>
          <p>As duas correções originais permanecem no fluxo e no histórico.</p>
          <p className="text-xs text-muted-foreground">
            Dados ilustrativos. Sem busca ou gravação.
          </p>
        </OperationalDialog>
      </OperationalViewport>
    </CatalogReadingSurface>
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
        background: "#111715",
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
            src={`422-mobile.html?frame=1&night=${n}`}
            style={{ width: 360, height: 700, border: 0, borderRadius: 16 }}
          />
        </section>
      ))}
    </main>
  );
}
const qaRoot = createRoot(document.getElementById("root")!);
qaRoot.render(params.has("frame") ? <Fixture /> : <Comparison />);
if (import.meta.hot) import.meta.hot.dispose(() => qaRoot.unmount());
