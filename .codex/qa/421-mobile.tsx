import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "/src/index.css";
import { CatalogReadingSurface } from "/src/pages/catalog/page";
import { Button } from "/src/components/ui/button";
import { AdministrativeArrivalsPanel } from "/src/pages/dashboard/_components/AdministrativeArrivalNotice";
import { OperationalDialog } from "/src/pages/dashboard/_components/OperationalDialog";
import { OperationalReasonField } from "/src/pages/dashboard/_components/OperationalReasonField";
import { OperationalActionsMenu } from "/src/pages/dashboard/_components/OperationalActionsMenu";
import {
  CorrectionRecipient,
  selectedCorrectionRecipient,
} from "/src/pages/operations/CorrectionRecipient";
import { ReasonMediaComposer } from "/src/pages/operations/ReasonMedia";
import { OrderStepTimeline } from "/src/pages/catalog/_components/OrderStepTimeline";
import { ClipboardCheck, PackageCheck, Bike } from "lucide-react";
// QA isolated from RPC, credentials, sessions and actual orders. Only real UI components.
const params = new URLSearchParams(location.search);
document.body.style.margin = "0";
document.documentElement.classList.toggle("dark", params.get("night") === "1");
const order = { kind: "presencial", pedidoId: "qa421-only" };
const entries = [
  {
    key: "correction:qa421",
    fingerprint: "1",
    title: "Correção · #000002 · Pizza M",
    customerName: "Maria Oliveira",
    orderNumber: "#000002",
    order,
    source: "correction",
    note: "Separação · Embalagem danificada",
    correctionReason: "Embalagem danificada",
    area: "pedidos",
    sender: "Carlos",
    kind: "task",
    date: "2026-10-21T16:00:00Z",
    status: "correction_working",
    acknowledged: false,
    canAcknowledge: false,
  },
];
const recipients = [
  {
    id: "bruno",
    name: "Bruno",
    role: "atendente",
    target: "separacao",
    label: "Conferência",
    originalId: "rafael",
    originalName: "Rafael",
    requiresReturn: false,
  },
  {
    id: "luiza",
    name: "Luiza",
    role: "atendente",
    target: "separacao",
    label: "Conferência",
    originalId: "rafael",
    originalName: "Rafael",
    requiresReturn: false,
  },
];
function fixtures() {
  const png = Uint8Array.from(
    atob(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    ),
    (char) => char.charCodeAt(0),
  );
  const wave = new ArrayBuffer(44 + 16000),
    view = new DataView(wave),
    string = (at: number, value: string) =>
      [...value].forEach((char, index) =>
        view.setUint8(at + index, char.charCodeAt(0)),
      );
  string(0, "RIFF");
  view.setUint32(4, 16036, true);
  string(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  string(36, "data");
  view.setUint32(40, 16000, true);
  return [
    {
      key: "photo",
      file: new File(
        [png],
        "maria-oliveira_pedido-000002_problema_foto-01.png",
        { type: "image/png" },
      ),
    },
    {
      key: "audio",
      file: new File(
        [wave],
        "maria-oliveira_pedido-000002_problema_audio-01.wav",
        { type: "audio/wav" },
      ),
      durationMs: 1000,
    },
  ];
}
function Fixture() {
  const [form, setForm] = useState(false),
    [history, setHistory] = useState(false),
    [reopen, setReopen] = useState(0),
    [text, setText] = useState(""),
    [recipient, setRecipient] = useState(""),
    [files, setFiles] = useState(fixtures),
    [recording, setRecording] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  return (
    <CatalogReadingSurface>
      <main className="min-h-screen space-y-4 bg-[#fafbf7] px-3 py-4 text-[#26281f] dark:bg-background dark:text-foreground">
        <p className="text-xs text-muted-foreground">
          QA isolada · dados e mídias ilustrativos ·{" "}
          {params.get("night") === "1" ? "Noite" : "Dia"}
        </p>
        <h1 className="text-xl font-bold">Pedidos</h1>
        <AdministrativeArrivalsPanel
          entries={entries as never}
          reopenKey={reopen}
          onOpen={() => setForm(true)}
          onAcknowledge={() => {}}
          onHistory={() => setHistory(true)}
        />
        <Button
          variant="contextual"
          className="min-h-12 w-full"
          onClick={() => setForm(true)}
        >
          Registrar problema
        </Button>
        {message && <p role="status">{message}</p>}
        <OperationalDialog
          compact
          open={history}
          title="Histórico do pedido"
          onClose={() => {
            setHistory(false);
            setReopen((value) => value + 1);
          }}
        >
          <p className="font-bold">Maria Oliveira · #000002</p>
          <OrderStepTimeline
            title="Histórico do pedido"
            presentation="history"
            current={{
              label: "Não recebido",
              caption: "",
              status: "attention",
            }}
            steps={[
              {
                key: "preparo",
                label: "Separação concluída",
                icon: PackageCheck,
                completed: true,
                completedAt: Date.now() - 300000,
                startedAt: null,
                note: "Rafael",
              },
              {
                key: "conferido",
                label: "Conferido",
                icon: ClipboardCheck,
                completed: true,
                completedAt: Date.now() - 120000,
                startedAt: null,
                note: "Carlos",
              },
              {
                key: "problema",
                label: "Não recebido",
                icon: Bike,
                completed: true,
                completedAt: Date.now() - 60000,
                startedAt: null,
                note: "Carlos · Embalagem danificada",
              },
            ]}
          />
        </OperationalDialog>
        <OperationalDialog
          compact
          open={form}
          title="Enviar para correção"
          onClose={() => setForm(false)}
          footer={
            <Button
              className="min-h-12 w-full"
              disabled={recording}
              onClick={() => {
                if (
                  !selectedCorrectionRecipient(recipients as never, recipient)
                ) {
                  setError("Escolha quem vai corrigir.");
                  return;
                }
                if (
                  !text.trim() &&
                  !files.some((file) => file.file.type.startsWith("audio/"))
                ) {
                  setError("Assinale um problema ou registre texto ou áudio.");
                  return;
                }
                setForm(false);
                setMessage(
                  "Envio visual conferido. Nenhum pedido foi alterado.",
                );
              }}
            >
              Enviar
            </Button>
          }
        >
          <p className="font-semibold">Maria Oliveira · #000002</p>
          <CorrectionRecipient
            options={recipients as never}
            value={recipient}
            onChange={setRecipient}
          />
          <OperationalReasonField
            label="Problema"
            quickReasons="separacao"
            multiline
            value={text}
            onChange={setText}
            validationError={error || undefined}
          >
            <ReasonMediaComposer
              files={files}
              onChange={setFiles}
              onRecordingChange={setRecording}
            />
          </OperationalReasonField>
        </OperationalDialog>
      </main>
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
        color: "#fff",
        minHeight: "100vh",
      }}
    >
      {[0, 1].map((night) => (
        <section key={night}>
          <h2 style={{ font: "600 18px sans-serif", margin: "0 0 10px" }}>
            {night ? "Noite" : "Dia"} · 360 px
          </h2>
          <iframe
            title={night ? "Mobile noite" : "Mobile dia"}
            src={`421-mobile.html?frame=1&night=${night}`}
            style={{ width: 360, height: 640, border: 0, borderRadius: 16 }}
          />
        </section>
      ))}
    </main>
  );
}
const qaRoot=createRoot(document.getElementById("root")!);
qaRoot.render(
  params.has("frame") ? <Fixture /> : <Comparison />,
);
if(import.meta.hot)import.meta.hot.dispose(()=>qaRoot.unmount());
