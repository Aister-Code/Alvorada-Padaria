import { useState } from "react";
import { useQuery } from "convex/react";
import qrcode from "qrcode-generator";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOperatorAccess } from "@/auth/sessionCredential";
import type { ServiceLimits } from "@/convex/operations/dineInContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { useClientRequests } from "../clientes/clientRequests";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { PaymentMethodSelect } from "../catalog/_components/PaymentMethodSelect";

import { dineInRefs } from "./dineInReferences";
import { dineInError, dineInField, dineInKey } from "./dineInPresentation";

export function DineInQr({ token, label }: { token: string; label: string }) {
  const url = new URL("/catalogo", window.location.origin);
  url.searchParams.set("local", token);
  const qr = qrcode(0, "M");
  qr.addData(url.href);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  return (
    <section className="space-y-3 text-center">
      <strong>{label}</strong>
      <div
        className="mx-auto w-full max-w-64 rounded-xl bg-white p-3"
        aria-label={`QR de ${label}`}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <p className="text-sm">
        Abra o cardápio para este atendimento. Nome e celular são opcionais.
      </p>
      <a
        className="block break-all underline"
        href={url.href}
        target="_blank"
        rel="noreferrer"
      >
        Abrir cardápio deste local
      </a>
      <Button
        variant="outline"
        onClick={() => {
          const blob = new Blob([svg], { type: "image/svg+xml" }),
            href = URL.createObjectURL(blob),
            a = document.createElement("a");
          a.href = href;
          a.download = `QR-${label.replace(/[^a-z0-9]/gi, "-")}.svg`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(href), 1000);
        }}
      >
        Baixar QR
      </Button>
    </section>
  );
}
export function DineInAdministration({ unit = "matriz" }: { unit?: string }) {
  const { credential } = useOperatorAccess(),
    [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        className="min-h-11 justify-start gap-3"
        onClick={() => setOpen(true)}
      >
        <QrCode aria-hidden="true" className="size-5" />
        QR e acompanhamento
      </Button>
      {open && credential && (
        <Settings
          credential={credential}
          unit={unit}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
function Settings({
  credential,
  unit,
  onClose,
}: {
  credential: string;
  unit: string;
  onClose: () => void;
}) {
  const data = useQuery(dineInRefs.administration, { credential, unit });
  return (
    <OperationalDialog open title="QR e acompanhamento" onClose={onClose}>
      {data ? (
        <SettingsForm
          key={
            data.version + ":" + data.locations.map((l) => l.version).join(",")
          }
          data={data}
          credential={credential}
          unit={unit}
        />
      ) : (
        <p role="status">Carregando configuração...</p>
      )}
    </OperationalDialog>
  );
}
type SettingsData = NonNullable<
  ReturnType<typeof useQuery<typeof dineInRefs.administration>>
>;
function SettingsForm({
  data,
  credential,
  unit,
}: {
  data: SettingsData;
  credential: string;
  unit: string;
}) {
  const http = useClientRequests(),
    [tab, setTab] = useState<"qr" | "time">("qr"),
    [key, setKey] = useState("balcao"),
    [person, setPerson] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [qr, setQr] = useState<{ token: string; label: string } | null>(null),
    [limits, setLimits] = useState(data.limits),
    [categories, setCategories] = useState(data.categories);
  const location = data.locations.find((l) => l.key === key),
    responsible = person || location?.responsibleId || "";
  const labels: Record<keyof ServiceLimits, string> = {
    confirmationMinutes: "Confirmar solicitação (min)",
    preparationMinutes: "Preparar item (min)",
    deliveryMinutes: "Servir item pronto (min)",
    warningMinutes: "Avisar antes do prazo (min)",
  };
  async function run(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(dineInError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button
          variant={tab === "qr" ? "default" : "outline"}
          onClick={() => setTab("qr")}
        >
          QR por local
        </Button>
        <Button
          variant={tab === "time" ? "default" : "outline"}
          onClick={() => setTab("time")}
        >
          Prazos
        </Button>
      </div>
      {tab === "qr" ? (
        <>
          <label className="block">
            Local
            <PaymentMethodSelect
              className={dineInField}
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                setPerson("");
                setQr(null);
              }}
            >
              <option value="balcao">Balcão</option>
              {data.tableKeys.map((k) => (
                <option key={k} value={k}>
                  {k.startsWith("salao:") ? "Salão" : "Calçada"} · Mesa{" "}
                  {k.split(":")[1]}
                </option>
              ))}
            </PaymentMethodSelect>
          </label>
          <label className="block">
            Atendente responsável
            <PaymentMethodSelect
              className={dineInField}
              value={responsible}
              disabled={!data.canConfigure || busy}
              onChange={(e) => setPerson(e.target.value)}
            >
              <option value="">Selecionar</option>
              {data.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </PaymentMethodSelect>
          </label>
          {data.canConfigure && (
            <Button
              disabled={busy || !responsible}
              onClick={() =>
                void run(async () => {
                  setQr(
                    await http.mutation(dineInRefs.saveLocation, {
                      token: location?.token ?? dineInKey(),
                      credential,
                      unit,
                      key,
                      responsibleId: responsible as Id<"operators">,
                      enabled: true,
                      expectedVersion: location?.version ?? 0,
                    }),
                  );
                })
              }
            >
              Salvar e mostrar QR
            </Button>
          )}
          {location?.enabled && (
            <>
              <Button variant="outline" onClick={() => setQr(location)}>
                Mostrar QR atual
              </Button>
              {data.canConfigure && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(() =>
                      http.mutation(dineInRefs.saveLocation, {
                        credential,
                        unit,
                        key,
                        responsibleId: location.responsibleId,
                        enabled: false,
                        expectedVersion: location.version,
                      }),
                    )
                  }
                >
                  Desativar QR
                </Button>
              )}
            </>
          )}
          {qr && <DineInQr {...qr} />}
        </>
      ) : (
        <>
          <p className="text-sm">
            Campos vazios deixam o prazo sem configuração. A leitura do
            indicador não reinicia o tempo.
          </p>
          {(Object.keys(labels) as (keyof ServiceLimits)[]).map((k) => (
            <label className="block" key={k}>
              {labels[k]}
              <input
                type="number"
                min="1"
                max="1440"
                className={dineInField}
                value={limits[k] ?? ""}
                disabled={!data.canConfigure || busy}
                onChange={(e) =>
                  setLimits((c) => ({
                    ...c,
                    [k]: e.target.value === "" ? null : Number(e.target.value),
                  }))
                }
              />
            </label>
          ))}
          <details>
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">
              Prazo de preparo por categoria
            </summary>
            {data.availableCategories.map((c) => (
              <label className="mb-3 block" key={c.id}>
                {c.name}
                <input
                  type="number"
                  min="1"
                  max="1440"
                  className={dineInField}
                  value={
                    categories.find((x) => x.categoryId === c.id)
                      ?.preparationMinutes ?? ""
                  }
                  disabled={!data.canConfigure || busy}
                  onChange={(e) =>
                    setCategories((old) => [
                      ...old.filter((x) => x.categoryId !== c.id),
                      {
                        categoryId: c.id,
                        preparationMinutes:
                          e.target.value === "" ? null : Number(e.target.value),
                      },
                    ])
                  }
                />
              </label>
            ))}
          </details>
          {data.canConfigure && (
            <Button
              disabled={busy}
              onClick={() =>
                void run(() =>
                  http.mutation(dineInRefs.saveSettings, {
                    credential,
                    unit,
                    expectedVersion: data.version,
                    limits,
                    categories,
                  }),
                )
              }
            >
              Salvar prazos
            </Button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <p className="text-sm">
        Pedidos do QR aguardam confirmação do responsável. O código de consumo
        identifica o celular nesta visita.
      </p>
    </div>
  );
}
