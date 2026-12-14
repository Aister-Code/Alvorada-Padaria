import { useEffect, useState, type ReactNode } from "react";
import { useConvexConnectionState, useMutation, useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, Server } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import type * as Deployment from "@/convex/admin/deployment";
import { operationalUnitLabel } from "@/pages/dashboard/_lib/unitLabel";

type DeploymentApi = ApiFromModules<{ deployment: typeof Deployment }>["deployment"];
type Read = DeploymentApi["read"];
type Result = Read["_returnType"];
type Item = Result["phases"][number]["items"][number];
type Scope = Read["_args"]["access"];
type Unit = Read["_args"]["unit"];
export type DeploymentShortcut = NonNullable<Item["shortcut"]>;
export type OpenDeploymentShortcut = (target: DeploymentShortcut, unit: Unit) => void;
type CanOpenDeploymentShortcut = (target: DeploymentShortcut, unit: Unit) => boolean;

const read = makeFunctionReference<"query", Read["_args"], Result>("admin/deployment:read");
const setCheck = makeFunctionReference<"mutation", DeploymentApi["setCheck"]["_args"]>("admin/deployment:setCheck");
export const technicalCapability = makeFunctionReference<"query", DeploymentApi["capability"]["_args"], DeploymentApi["capability"]["_returnType"]>("admin/deployment:capability");
const environmentLabel = { local: "Local", staging: "Homologação", production: "Produção" };
const formatDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Manaus" });

function status(item: Item, data: Result, now: number, connected: boolean) {
  if (item.kind === "planned") return "Planejado";
  if (item.kind === "manual") return data.checks[item.id]?.confirmed ? "Confirmado" : "A conferir";
  if (item.probe !== "printer") {
    if (item.probe === "convex" && !connected) return "Sem conexão com o Convex";
    return data.indicators[item.probe];
  }
  const { enabled, ready, lastSeenAt } = data.indicators.printer;
  if (!enabled) return "A configurar ou ativar";
  if (!lastSeenAt || now - lastSeenAt > 30_000) return "Sem sinal do agente";
  return ready ? "Agente online · pronta" : "Agente online · verificar impressora";
}

export function useExpiryClock(expiresAt?: number, refreshStatus = false) {
  // A clock still matters when a Convex query receives no new data.
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setClock(Date.now());
    const timeout = expiresAt === undefined ? undefined :
      window.setTimeout(refresh, Math.max(0, expiresAt - Date.now() + 1));
    const interval = refreshStatus ? window.setInterval(refresh, 5_000) : undefined;
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, [expiresAt, refreshStatus]);
  return clock;
}

export function TechnicalDeployment({ access, onOpenShortcut, canOpenShortcut }: {
  access: Scope;
  onOpenShortcut?: OpenDeploymentShortcut;
  canOpenShortcut?: CanOpenDeploymentShortcut;
}) {
  const [unit, setUnit] = useState<Unit>("matriz");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const data = useQuery(read, { access, unit });
  const save = useMutation(setCheck);
  const connected = useConvexConnectionState().isWebSocketConnected;
  const now = useExpiryClock(data?.expiresAt, true);

  async function confirm(item: Item, confirmed: boolean) {
    setFeedback("");
    setBusy(true);
    try {
      await save({ access, unit, itemId: item.id, revision: item.revision, confirmed });
    } catch {
      setFeedback("Não foi possível salvar. Confira a conexão e se a sessão ainda está ativa.");
    } finally {
      setBusy(false);
    }
  }

  if (data === undefined) return <p role="status">Carregando checklist…</p>;
  if (now >= data.expiresAt) return <p role="status">Sessão técnica encerrada. Entre novamente.</p>;
  return <section className="mx-auto w-full max-w-2xl space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold">Checklist de Implantação</h1>
        <p className="text-sm text-muted-foreground">{environmentLabel[data.environment]}</p>
      </div>
      <label className="grid gap-1 text-sm font-semibold">Unidade
        <select disabled={busy} className="min-h-11 rounded-lg border bg-background px-3"
          value={unit} onChange={event => { setFeedback(""); setUnit(event.target.value as Unit); }}>
          {(["matriz", "filial-1"] as const).map(value =>
            <option key={value} value={value}>{operationalUnitLabel(value)}</option>)}
        </select>
      </label>
    </header>
    {feedback && <p role="alert" className="text-sm font-medium text-destructive">{feedback}</p>}
    {data.phases.map((phase, index) => {
      const manual = phase.items.filter(item => item.kind === "manual");
      const done = manual.filter(item => data.checks[item.id]?.confirmed).length;
      return <details key={phase.title} open={index === 0 ? true : undefined} className="group rounded-xl border bg-card text-card-foreground">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold">
          <span className="flex-1">{phase.title}</span>
          {manual.length > 0 && <span className="text-xs tabular-nums text-muted-foreground">{done} de {manual.length} conferidos</span>}
          <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
        </summary>
        <ul className="divide-y border-t px-4">
          {phase.items.map(item => {
            const lastCheck = data.checks[item.id];
            const shortcut = item.shortcut;
            return <li key={item.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{item.title}</h2>
                {item.kind === "manual" ? <Button type="button" variant="outline" className="min-h-11"
                  aria-label={`Confirmar ${item.title}`} aria-pressed={lastCheck?.confirmed ?? false} disabled={busy}
                  onClick={() => void confirm(item, !lastCheck?.confirmed)}>
                  {lastCheck?.confirmed && <Check aria-hidden="true" className="size-4" />}
                  {status(item, data, now, connected)}
                </Button> : <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium">{status(item, data, now, connected)}</span>}
              </div>
              <p className="text-sm text-muted-foreground">{item.instruction}</p>
              {lastCheck && <p className="text-xs text-muted-foreground">Última alteração por {lastCheck.actor} em {formatDate.format(lastCheck.at)}</p>}
              {(shortcut || item.links?.length) && <div className="flex flex-wrap gap-x-3 gap-y-1">
                {shortcut && onOpenShortcut && canOpenShortcut?.(shortcut, unit) && <Button type="button" variant="outline"
                  className="min-h-11" onClick={() => onOpenShortcut(shortcut, unit)}>Abrir no Alvorada <ArrowUpRight aria-hidden="true" className="size-4" /></Button>}
                {item.links?.map(link => <Button key={link.href} asChild variant="link" className="min-h-11">
                  <a href={link.href} target="_blank" rel="noopener noreferrer">{link.label} <ArrowUpRight aria-hidden="true" className="size-4" /></a>
                </Button>)}
              </div>}
            </li>;
          })}
        </ul>
      </details>;
    })}
  </section>;
}

export function TechnicalHeader({ action }: { action?: ReactNode }) {
  return <header className="border-b bg-[#515735] px-3 py-4 text-[#f7c6a8]">
    <div className="mx-auto flex max-w-2xl items-center gap-3">
      <Link to="/" aria-label="Voltar ao Início" className="grid size-11 shrink-0 place-items-center rounded-full border border-current"><ArrowLeft className="size-5" /></Link>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Server aria-hidden="true" className="size-5 shrink-0" />
        <span className="text-lg font-bold">Administração Técnica · RondonIA Apps</span>
      </div>
      {action}
    </div>
  </header>;
}
