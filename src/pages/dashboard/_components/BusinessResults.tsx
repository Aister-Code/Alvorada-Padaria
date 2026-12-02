import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { commercialSectorLabels } from "@/convex/catalog/productReviewContracts";
import type { Id } from "@/convex/_generated/dataModel";
import {
  formatCheckoutMoney as money,
  parseCheckoutMoney,
} from "../../catalog/_components/checkoutPayment";
import { operationalUnitLabel } from "../_lib/unitLabel";
import { OperationalDialog } from "./OperationalDialog";
import { OperationalActionReadBoundary } from "./OperationalActionReadBoundary";
import {
  businessCommissions,
  businessReport,
  businessSettings,
  businessToday,
  saveCommercialRule,
  saveFixedCost,
  saveMargin,
} from "./businessResultsApi";

type Scope = { unit: string; credential: string };
type Settings = (typeof businessSettings)["_returnType"];
type Totals = (typeof businessReport)["_returnType"]["current"]["total"];
const field =
  "min-h-11 min-w-0 rounded-md border border-input bg-background px-2";
const block = "space-y-2 rounded-lg border bg-card p-3";
const periodText = (from: string, to: string) =>
  [from, to].map((day) => day.split("-").reverse().join("/")).join(" a ");
const percent = (value: number) =>
  new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value) +
  "%";
const sectorName = (value: string) =>
  commercialSectorLabels[value as keyof typeof commercialSectorLabels] ??
  "Não atribuído";
const figures = [
  ["confirmed", "Vendas confirmadas"],
  ["discounts", "Descontos"],
  ["returns", "Devoluções e cancelamentos"],
  ["adjustment", "Outros ajustes"],
  ["net", "Receita líquida"],
  ["variable", "Custo variável"],
  ["losses", "Perdas de bancada"],
  ["fixed", "Custo fixo rateado"],
  ["fee", "Taxas de recebimento"],
  ["commissions", "Comissões"],
  ["profit", "Lucro líquido"],
] as const;

function MonthField({
  month,
  setMonth,
}: {
  month: string;
  setMonth: (value: string) => void;
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold">
      Mês
      <Input
        type="month"
        value={month}
        onChange={(event) => event.target.value && setMonth(event.target.value)}
      />
    </label>
  );
}
function useSave() {
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  async function submit(write: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus("");
    try {
      await write();
      setStatus("Salvo.");
    } catch (error) {
      setStatus(
        error instanceof ConvexError && typeof error.data === "string"
          ? error.data
          : "Não foi possível salvar.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { status, busy, submit };
}
function monetary(value: FormDataEntryValue | null) {
  const amount = parseCheckoutMoney(String(value ?? ""));
  if (amount === null) throw new ConvexError("Informe um valor válido.");
  return amount;
}
function bps(value: FormDataEntryValue | null) {
  const original = String(value ?? "")
    .trim()
    .replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(original))
    throw new ConvexError("Informe o percentual.");
  return Math.round(Number(original) * 100);
}
const decimal = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export function BusinessResults({
  scope: initial,
  units,
  owner,
  mode,
  onClose,
}: {
  scope: Scope;
  units: string[];
  owner: boolean;
  mode: "result" | "fixed";
  onClose: () => void;
}) {
  const allowed = [
    ...new Set([
      initial.unit,
      ...units.flatMap((unit) =>
        unit === "*" ? ["matriz", "filial-1"] : [unit],
      ),
    ]),
  ].filter((unit) => unit === "matriz" || unit === "filial-1");
  const [unit, setUnit] = useState(initial.unit);
  const scope = { ...initial, unit };
  const consolidated =
    mode === "result" &&
    owner &&
    allowed.includes("matriz") &&
    allowed.includes("filial-1");
  return (
    <OperationalDialog
      open
      title={mode === "fixed" ? "Custos fixos" : "Resultados e comparativo"}
      onClose={onClose}
    >
      <div className="space-y-3">
        <label className="grid gap-1 text-sm font-semibold">
          Unidade
          <select
            className={field}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
          >
            {allowed.map((value) => (
              <option key={value} value={value}>
                {operationalUnitLabel(value)}
              </option>
            ))}
            {consolidated && <option value="all">Consolidado</option>}
          </select>
        </label>
        <OperationalActionReadBoundary
          key={unit}
          fallback={
            <p role="alert">
              Não foi possível consultar esta unidade ou período.
            </p>
          }
        >
          {mode === "fixed" ? (
            <FixedCosts scope={scope} />
          ) : (
            <Report scope={scope} />
          )}
        </OperationalActionReadBoundary>
      </div>
    </OperationalDialog>
  );
}

function Dates({
  label,
  dates,
  onChange,
}: {
  label: string;
  dates: { from: string; to: string };
  onChange: (dates: { from: string; to: string }) => void;
}) {
  return (
    <fieldset className="grid grid-cols-2 gap-2">
      <legend className="font-semibold">{label}</legend>
      <label className="min-w-0 text-sm">
        De
        <Input
          type="date"
          required
          value={dates.from}
          onChange={(e) => onChange({ ...dates, from: e.target.value })}
        />
      </label>
      <label className="min-w-0 text-sm">
        Até
        <Input
          type="date"
          required
          min={dates.from}
          value={dates.to}
          onChange={(e) => onChange({ ...dates, to: e.target.value })}
        />
      </label>
    </fieldset>
  );
}
function Report({ scope }: { scope: Scope }) {
  const today = businessToday();
  const [current, setCurrent] = useState({
    from: today.slice(0, 7) + "-01",
    to: today,
  });
  const [previous, setPrevious] = useState(current);
  const [custom, setCustom] = useState(false);
  const [selection, setSelection] = useState<(typeof businessReport)["_args"]>({
    ...scope,
    current,
  });
  return (
    <div className="space-y-3">
      <form
        className={block}
        onSubmit={(e) => {
          e.preventDefault();
          setSelection({ ...scope, current, ...(custom ? { previous } : {}) });
        }}
      >
        <Dates label="Período atual" dates={current} onChange={setCurrent} />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={custom}
            onChange={(event) => setCustom(event.target.checked)}
          />{" "}
          Personalizar comparação
        </label>
        {custom && (
          <Dates
            label="Período comparado"
            dates={previous}
            onChange={setPrevious}
          />
        )}
        <Button type="submit">Atualizar resultados</Button>
      </form>
      <OperationalActionReadBoundary
        key={JSON.stringify(selection)}
        fallback={
          <p role="alert">
            Não foi possível consultar o intervalo. Confira as datas ou compare
            períodos menores.
          </p>
        }
      >
        <ReportData selection={selection} />
      </OperationalActionReadBoundary>
    </div>
  );
}
function ReportData({
  selection,
}: {
  selection: (typeof businessReport)["_args"];
}) {
  const [sector, setSector] = useState("");
  const report = useQuery(businessReport, selection);
  const actual = sector
    ? report?.current.rows.find((row) => row.sector === sector)
    : report?.current.total;
  const prior = sector
    ? report?.previous.rows.find((row) => row.sector === sector)
    : report?.previous.total;
  return report && actual && prior ? (
    <>
      <p className="text-sm">
        {periodText(selection.current.from, selection.current.to)} · comparado
        com {periodText(report.previousPeriod.from, report.previousPeriod.to)}
      </p>
      {report.current.partial && (
        <p className="text-sm text-muted-foreground">
          O período atual ainda está em andamento.
        </p>
      )}
      {(report.current.total.missing > 0 ||
        report.previous.total.missing > 0) && (
        <p role="status" className="rounded-lg border p-3 text-sm">
          Há dados de custo ou despesa fixa a conferir. O lucro fica pendente
          nos recortes incompletos.
        </p>
      )}
      <label className="grid gap-1 text-sm">
        Setor
        <select
          className={field}
          value={sector}
          onChange={(event) => setSector(event.target.value)}
        >
          <option value="">Todos os setores</option>
          {report.current.rows.map((row) => (
            <option key={row.sector} value={row.sector}>
              {sectorName(row.sector)}
            </option>
          ))}
        </select>
      </label>
      <dl className="divide-y rounded-lg border bg-card px-3">
        {figures.map(([key, label]) => (
          <Figure
            key={key}
            label={label}
            current={actual[key]}
            previous={prior[key]}
          />
        ))}
      </dl>
      <details className={block}>
        <summary className="font-semibold">Composição por setor</summary>
        {report.current.rows.map((row) => (
          <div
            key={row.sector}
            className="grid grid-cols-2 gap-x-2 border-t pt-2 text-sm"
          >
            <strong>{sectorName(row.sector)}</strong>
            <span>{money(row.net)} líquidos</span>
            <span>Sachês e embalagens</span>
            <span>{money(row.packaging)}</span>
            <span>Lucro líquido</span>
            <strong>
              {row.profit === null ? "Pendente" : money(row.profit)}
            </strong>
          </div>
        ))}
      </details>
      {report.current.units.length > 1 && (
        <details className={block}>
          <summary className="font-semibold">Composição por unidade</summary>
          {report.current.units.map((row) => (
            <p key={row.unit}>
              {operationalUnitLabel(row.unit)} · {money(row.total.net)} líquidos
              ·{" "}
              {row.total.profit === null
                ? "Lucro pendente"
                : money(row.total.profit)}
            </p>
          ))}
        </details>
      )}
    </>
  ) : (
    <p role="status">Carregando resultados…</p>
  );
}
function Figure({
  label,
  current,
  previous,
}: {
  label: string;
  current: Totals["profit"];
  previous: Totals["profit"];
}) {
  const delta =
    current !== null && previous !== null ? current - previous : null;
  return (
    <div className="flex flex-wrap justify-between gap-x-2 py-2">
      <dt className="font-semibold">{label}</dt>
      <dd className="ml-auto text-right tabular-nums">
        <strong>{current === null ? "Pendente" : money(current)}</strong>
        <span className="block text-xs text-muted-foreground">
          Anterior {previous === null ? "pendente" : money(previous)}
          {delta !== null &&
            ` · ${delta > 0 ? "+" : ""}${money(delta)} · ${previous ? percent((delta * 100) / Math.abs(previous)) : "Sem base percentual"}`}
        </span>
      </dd>
    </div>
  );
}
function FixedCosts({ scope }: { scope: Scope }) {
  const [month, setMonth] = useState(businessToday().slice(0, 7));
  const data = useQuery(businessSettings, { ...scope, month });
  return (
    <div className="space-y-3">
      <MonthField month={month} setMonth={setMonth} />
      {data ? (
        <>
          <MarginForm
            key={data.margin ?? "missing"}
            scope={scope}
            minimum={data.margin}
          />
          {data.fixed
            .filter((row) => row.active)
            .map((row) => (
              <FixedForm key={row._id} scope={scope} month={month} row={row} />
            ))}
          <FixedForm key={month} scope={scope} month={month} />
        </>
      ) : (
        <p role="status">Carregando custos fixos…</p>
      )}
    </div>
  );
}
function MarginForm({
  scope,
  minimum,
}: {
  scope: Scope;
  minimum: number | null;
}) {
  const write = useMutation(saveMargin);
  const action = useSave();
  return (
    <form
      className={block}
      onSubmit={(e) => {
        e.preventDefault();
        const values = new FormData(e.currentTarget);
        void action.submit(() =>
          write({ ...scope, minimumBps: bps(values.get("margin")) }),
        );
      }}
    >
      <label className="grid gap-1">
        Margem mínima na Lista de Preços (%)
        <Input
          name="margin"
          inputMode="decimal"
          defaultValue={minimum === null ? "" : decimal(minimum)}
          required
        />
      </label>
      <Button type="submit" disabled={action.busy}>
        Salvar margem
      </Button>
      {action.status && <p role="status">{action.status}</p>}
    </form>
  );
}
function FixedForm({
  scope,
  month,
  row,
}: {
  scope: Scope;
  month: string;
  row?: Settings["fixed"][number];
}) {
  const write = useMutation(saveFixedCost);
  const action = useSave();
  const key = useRef(row?.key ?? globalThis.crypto.randomUUID());
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    void action.submit(async () => {
      await write({
        ...scope,
        month,
        key: key.current,
        expectedVersion: row?.version ?? 0,
        active:
          (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") !==
          "remove",
        label: String(fields.get("label") ?? ""),
        category: String(fields.get("category") ?? ""),
        monthlyCents: monetary(fields.get("amount")),
      });
      if (!row) {
        key.current = globalThis.crypto.randomUUID();
        form.reset();
      }
    });
  }
  return (
    <form className={block} onSubmit={save}>
      <h3 className="font-semibold">{row ? row.label : "Novo custo fixo"}</h3>
      <label className="grid gap-1">
        Descrição
        <Input
          name="label"
          defaultValue={row?.label}
          required
          maxLength={100}
        />
      </label>
      <label className="grid gap-1">
        Categoria
        <Input
          name="category"
          placeholder="Aluguel, energia, folha…"
          defaultValue={row?.category}
          required
          maxLength={60}
        />
      </label>
      <label className="grid gap-1">
        Valor mensal (R$)
        <Input
          name="amount"
          inputMode="decimal"
          defaultValue={row && decimal(row.monthlyCents)}
          required
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={action.busy}>
          Salvar custo
        </Button>
        {row && (
          <Button
            type="submit"
            value="remove"
            variant="outline"
            disabled={action.busy}
          >
            Retirar deste mês
          </Button>
        )}
      </div>
      {action.status && <p role="status">{action.status}</p>}
    </form>
  );
}

export function CommercialCommissions({ scope }: { scope: Scope }) {
  const [month, setMonth] = useState(businessToday().slice(0, 7));
  const data = useQuery(businessSettings, { ...scope, month });
  const statement = useQuery(businessCommissions, { ...scope, month });
  return (
    <div className="space-y-3">
      <MonthField month={month} setMonth={setMonth} />
      {data && (
        <CommissionRuleForm
          key={scope.unit + month}
          scope={scope}
          data={data}
        />
      )}
      {statement && (
        <section className={block}>
          <h3 className="font-semibold">Resumo individual para pagamento</h3>
          {statement.partial && (
            <p className="text-sm text-muted-foreground">
              Parcial do mês. Pode mudar com vendas e devoluções.
            </p>
          )}
          {statement.rows.length ? (
            <ul className="divide-y">
              {statement.rows.map((row) => (
                <li
                  key={row.sellerId}
                  className="flex justify-between gap-2 py-2"
                >
                  <div>
                    <strong>{row.sellerName}</strong>
                    <p className="text-sm">
                      Base líquida {money(row.baseCents)}
                    </p>
                  </div>
                  <strong>{money(row.cents)}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nenhuma comissão comercial no período.</p>
          )}
        </section>
      )}
    </div>
  );
}
function CommissionRuleForm({ scope, data }: { scope: Scope; data: Settings }) {
  const [targetKey, setTarget] = useState("sector:padaria");
  const row = data.rules.find((rule) => rule.key === targetKey);
  const write = useMutation(saveCommercialRule);
  const action = useSave();
  const today = businessToday();
  return (
    <form
      key={targetKey + (row?.version ?? 0)}
      className={block}
      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const [kind, value] = targetKey.split(":");
        void action.submit(() =>
          write({
            ...scope,
            target:
              kind === "operator"
                ? { kind, operatorId: value as Id<"operators"> }
                : {
                    kind: "sector",
                    sector: value as keyof typeof commercialSectorLabels,
                  },
            starts: String(fields.get("starts") ?? ""),
            bps: bps(fields.get("bps")),
            goalCents: monetary(fields.get("goal")),
            expectedVersion: row?.version ?? 0,
          }),
        );
      }}
    >
      <label className="grid gap-1">
        Regra para
        <select
          value={targetKey}
          onChange={(e) => setTarget(e.target.value)}
          className={field}
        >
          <optgroup label="Setores">
            {Object.entries(commercialSectorLabels).map(([key, label]) => (
              <option key={key} value={`sector:${key}`}>
                {label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Colaboradores">
            {data.operators.map((person) => (
              <option key={person.id} value={`operator:${person.id}`}>
                {person.name}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <label className="grid gap-1">
        Vigência a partir de
        <Input
          name="starts"
          type="date"
          min={today}
          defaultValue={row && row.starts > today ? row.starts : today}
          required
        />
      </label>
      <label className="grid gap-1">
        Percentual (%)
        <Input
          name="bps"
          inputMode="decimal"
          defaultValue={row ? decimal(row.bps) : ""}
          required
        />
      </label>
      <label className="grid gap-1">
        Meta mensal (R$)
        <Input
          name="goal"
          inputMode="decimal"
          defaultValue={row ? decimal(row.goalCents) : "0,00"}
          required
        />
      </label>
      <Button type="submit" disabled={action.busy}>
        Salvar regra comercial
      </Button>
      {action.status && <p role="status">{action.status}</p>}
    </form>
  );
}
