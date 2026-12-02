import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { ConvexError } from "convex/values";
import type * as ManagerTurn from "@/convex/dashboard/managerTurn";
import { CATALOG_STORE_TIME_ZONE } from "@/convex/catalog/merchandisingUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatCheckoutMoney } from "../../catalog/_components/checkoutPayment";
import { useCourierMinute } from "../../operations/courierPeriodApi";
import { CatalogAutomationSettings } from "./CatalogOnlineSettings";

type Api = ApiFromModules<{
  "dashboard/managerTurn": typeof ManagerTurn;
}>["dashboard"]["managerTurn"];
type Scope = Api["sectors"]["_args"];
type Sector = Api["sectors"]["_returnType"][number];
const overview = makeFunctionReference<
  "query",
  Api["overview"]["_args"],
  Api["overview"]["_returnType"]
>("dashboard/managerTurn:overview");
const sectors = makeFunctionReference<"query", Scope, Sector[]>(
  "dashboard/managerTurn:sectors",
);
const save = makeFunctionReference<
  "mutation",
  Api["saveSector"]["_args"],
  Api["saveSector"]["_returnType"]
>("dashboard/managerTurn:saveSector");
const clock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: CATALOG_STORE_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const count = (value: { count: number; limited: boolean }) =>
  `${value.count}${value.limited ? "+" : ""}`;

export function ManagerTurnOverview({
  scope,
  onSales,
  onCash,
  onCancellations,
  onRefunds,
  onEquipment,
  onAgenda,
}: {
  scope: Scope;
  onSales?: () => void;
  onCash?: () => void;
  onCancellations?: () => void;
  onRefunds?: () => void;
  onEquipment?: () => void;
  onAgenda: () => void;
}) {
  const data = useQuery(overview, {
    ...scope,
    refreshMinute: useCourierMinute(),
  });
  return (
    <section className="grid gap-2 rounded-xl border border-border bg-card p-3">
      <h2 className="font-bold leading-snug">
        Resumo do Turno · Decisões e Pontas Soltas
      </h2>
      {!data ? (
        <p role="status">Carregando resumo…</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {data.hasOpenShift
              ? `Desde a abertura do Caixa · ${clock.format(data.start)}`
              : "Hoje · Sem turno de Caixa aberto"}
          </p>
          <div className="rounded-lg border border-border p-2">
            <SummaryRow
              label="Vendas confirmadas"
              value={`${formatCheckoutMoney(data.sales.cents)}${data.sales.limited ? "+" : ""}`}
              action={onSales}
            />
            <p className="px-1 text-xs text-muted-foreground">
              {count(data.sales)} vendas
            </p>
          </div>
          <div className="divide-y divide-border">
            <SummaryRow
              label="Diferenças de caixa"
              value={count(data.cash)}
              action={onCash}
            />
            <SummaryRow
              label="Cancelamentos pendentes"
              value={count(data.cancellations)}
              action={onCancellations}
            />
            <SummaryRow
              label="Devoluções e conferências"
              value={count(data.refunds)}
              action={onRefunds}
            />
            <SummaryRow
              label="Tarefas vencidas da escala"
              value={count(data.schedule)}
              action={onAgenda}
            />
            <SummaryRow
              label="Equipamentos"
              value={
                [
                  data.equipment.printOffline && "Impressora indisponível",
                  data.equipment.printPending > 0 &&
                    `${data.equipment.printPending} na fila de impressão`,
                  data.equipment.terminalIssues > 0 &&
                    `${data.equipment.terminalIssues} maquinetas com problema`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Sem alerta registrado"
              }
              action={onEquipment}
            />
            <SummaryRow label="Alertas de estoque" value={data.stock ? [
              !data.stock.active && "Aguardando contagem inicial",
              data.stock.negative.count > 0 && `${count(data.stock.negative)} com saldo negativo`,
              data.stock.pendingInventory && "Inventário em aprovação",
            ].filter(Boolean).join(" · ") || "Sem alerta registrado" : "Indisponível"} />
          </div>
        </>
      )}
    </section>
  );
}

function SummaryRow({
  label,
  value,
  action,
}: {
  label: string;
  value: string;
  action?: () => void;
}) {
  const content = (
    <>
      <span className="text-start">{label}</span>
      <strong className="max-w-[53%] text-end tabular-nums">{value}</strong>
    </>
  );
  const classes =
    "flex w-full min-w-0 items-center justify-between gap-2 whitespace-normal px-1 py-2 text-sm";
  return action ? (
    <Button
      type="button"
      variant="ghost"
      className={`${classes} h-auto min-h-11`}
      onClick={action}
    >
      {content}
    </Button>
  ) : (
    <div className={classes}>{content}</div>
  );
}

export function ManagerAutomationSettings({
  scope,
  onEquipment,
}: {
  scope: Scope;
  onEquipment?: () => void;
}) {
  return (
    <div className="grid gap-3">
      {scope.unit === "matriz" && <CatalogAutomationSettings scope={scope} />}
      <section className="grid gap-2 rounded-xl border border-border bg-card p-3">
        <h2 className="font-bold">Rotinas automáticas</h2>
        <p className="text-sm">
          Pedidos pelo QR de Mesa seguem para o preparo. No QR de Balcão, o
          aceite é manual.
        </p>
        {scope.unit === "matriz" && (
          <p className="text-sm">
            Avisos de WhatsApp dependem do consentimento do cliente e da
            integração ativa.
          </p>
        )}
        {onEquipment && (
          <Button type="button" variant="outline" onClick={onEquipment}>
            Configurar impressão automática
          </Button>
        )}
      </section>
      <section className="grid gap-1 rounded-xl border border-border bg-card p-3">
        <h2 className="font-bold">Aprovação humana</h2>
        <p className="text-sm">
          Diferenças de caixa, cancelamentos, devoluções e ajustes de estoque
          seguem as aprovações de cada rotina.
        </p>
      </section>
    </div>
  );
}

export function SectorCells({ scope }: { scope: Scope }) {
  const data = useQuery(sectors, scope);
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">
        As células desta unidade têm uma chave permanente. Os setores dos
        produtos existentes são preservados.
      </p>
      {!data ? (
        <p role="status">Carregando células setoriais…</p>
      ) : (
        data.map((row) => (
          <SectorForm
            key={`${row.key}:${row.version}`}
            scope={scope}
            sector={row}
          />
        ))
      )}
    </div>
  );
}

function SectorForm({ scope, sector }: { scope: Scope; sector: Sector }) {
  const saveSector = useMutation(save);
  const [label, setLabel] = useState(sector.label);
  const [position, setPosition] = useState(String(sector.position + 1));
  const [active, setActive] = useState(sector.active);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const order = Number(position) - 1;
  const dirty =
    label.trim() !== sector.label ||
    order !== sector.position ||
    active !== sector.active;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !dirty) return;
    setBusy(true);
    setError("");
    try {
      await saveSector({
        ...scope,
        key: sector.key,
        label,
        position: order,
        active,
        expectedVersion: sector.version,
      });
    } catch (cause) {
      setError(
        cause instanceof ConvexError && cause.data === "sector_cell_changed"
          ? "A configuração mudou. Reabra a ficha para conferir."
          : "Não foi possível salvar esta célula.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      aria-label={`Setor ${sector.label}`}
      onSubmit={submit}
      className="grid gap-2 rounded-xl border border-border bg-card p-3"
    >
      <p className="text-xs text-muted-foreground">{sector.key}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
        <label>
          Nome
          <Input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            required
            maxLength={60}
            disabled={busy}
          />
        </label>
        <label>
          Ordem
          <Input
            type="number"
            value={position}
            onChange={(event) => setPosition(event.target.value)}
            min={1}
            max={100}
            required
            disabled={busy}
          />
        </label>
      </div>
      <label className="flex min-h-11 items-center justify-between">
        Célula ativa
        <Switch checked={active} onCheckedChange={setActive} disabled={busy} />
      </label>
      {error && <p role="alert">{error}</p>}
      <Button
        type="submit"
        variant="outline"
        disabled={!dirty || busy || !label.trim()}
      >
        {busy ? "Salvando…" : "Salvar célula"}
      </Button>
    </form>
  );
}
