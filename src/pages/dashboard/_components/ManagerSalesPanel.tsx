import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useQueries, type RequestForQueries } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import {
  deliveryPeriod,
  storeDay,
} from "@/convex/operations/deliveryFilterContracts";
import {
  nextDate,
  type saleWorkerRole,
  type ShiftWindows,
} from "@/convex/dashboard/managerSalesModel";
import type {
  salesSector,
  salesShift,
} from "@/convex/dashboard/managerSalesModel";
import { CATALOG_STORE_TIME_ZONE } from "@/convex/catalog/merchandisingUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  catalogReadingTextClassName,
  CatalogChoiceMarker,
  catalogSectionTitleClassName,
  catalogOrderMoneyClassName,
} from "@/pages/catalog/_components/CatalogChoicePrimitives";
import {
  checkoutPaymentLabel,
  formatCheckoutMoney,
} from "@/pages/catalog/_components/checkoutPayment";
import { OperationalDialog } from "./OperationalDialog";
import { OperationalActionsMenu } from "./OperationalActionsMenu";
import { operationalMenuRowClassName } from "./OperationalMenuSection";
import { useOperationalPortalContainer } from "./OperationalViewport";

const sectors = {
  all: "Todos",
  delivery: "Delivery",
  table: "Mesas",
  counter: "Balcão",
  scheduled: "Encomendas",
} as const;
const shifts = { all: "Todos", day: "Dia", night: "Noite" } as const;
const periods = {
  today: "Hoje",
  week: "Últimos 7 dias",
  month: "Este mês",
  dates: "Datas",
} as const;
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: CATALOG_STORE_TIME_ZONE,
  dateStyle: "short",
  timeStyle: "short",
});
const shortDate = (date: string) => date.split("-").reverse().join("/");
type Scope = { credential: string; unit: string };
type PersonOption = { id: string; name: string; detail?: string | null };
type PersonKind = "customer" | "worker";
const peopleLabels = { customer: "Cliente", worker: "Colaborador" } as const;
const workerRoles = {
  attended: "Atendeu o pedido",
  closed: "Fechou a venda",
} as const;
const missingPeople = {
  customer: { id: "none", name: "Consumidor final / sem cadastro" },
  worker: { id: "none", name: "Sem colaborador registrado" },
} as const;
type Filters = {
  period: keyof typeof periods;
  sector: typeof salesSector.type;
  shift: typeof salesShift.type;
  from: string;
  through: string;
  customer: PersonOption | null;
  worker: PersonOption | null;
  workerRole: typeof saleWorkerRole.type;
};
type SalesData = FunctionReturnType<typeof api.dashboard.managerSales.read>;
type SaleRow = NonNullable<SalesData["sales"]>[number];
type SaleDetail = NonNullable<
  FunctionReturnType<typeof api.dashboard.managerSales.detail>
>;
const batchSize = 20;
const hour = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}`;
function money(cents: number | null | undefined) {
  return cents === null || cents === undefined
    ? "—"
    : formatCheckoutMoney(cents);
}
function SalesSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
}) {
  const id = useId();
  const portalContainer = useOperationalPortalContainer();
  return (
    <div className="min-w-0 space-y-1">
      <label
        className="text-[length:var(--catalog-text-sm)] font-semibold"
        htmlFor={id}
      >
        {label}
      </label>
      <Select value={value} onValueChange={(next) => onChange(next as T)}>
        <SelectTrigger id={id} className="min-h-11 w-full min-w-0 gap-1 px-2">
          <SelectValue />
        </SelectTrigger>
        <SelectContent container={portalContainer}>
          {(Object.keys(options) as T[]).map((key) => (
            <SelectItem key={key} value={key}>
              {options[key]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function filterSummary(filters: Filters) {
  const period =
    filters.period === "dates"
      ? filters.from === filters.through
        ? shortDate(filters.from)
        : shortDate(filters.from) + " a " + shortDate(filters.through)
      : periods[filters.period];
  const shift =
    filters.shift === "all"
      ? "Todos os turnos"
      : "Turno: " + shifts[filters.shift];
  const sector =
    filters.sector === "all" ? "Todos os setores" : sectors[filters.sector];
  return [
    period,
    filters.shift === "all" && filters.sector === "all"
      ? "Todos os turnos e setores"
      : shift + " · " + sector,
  ].join(" · ");
}

function SalesPersonSearch({
  scope: { credential, unit },
  kind,
  selected,
  onSelect,
}: {
  scope: Scope;
  kind: PersonKind;
  selected: PersonOption | null;
  onSelect: (person: PersonOption | null) => void;
}) {
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const visual = window.visualViewport;
    let frame = 0;
    const reveal = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const input = searchInput.current;
        if (input && document.activeElement === input)
          input.scrollIntoView?.({ block: "nearest" });
      });
    };
    visual?.addEventListener("resize", reveal);
    return () => {
      cancelAnimationFrame(frame);
      visual?.removeEventListener("resize", reveal);
    };
  }, []);
  const queries = useMemo(
    (): RequestForQueries => ({
      people: {
        query: api.dashboard.managerSales.people,
        args: { credential, unit, kind, search },
      },
    }),
    [credential, unit, kind, search],
  );
  const { people }: { people?: PersonOption[] | Error } = useQueries(queries);
  const label = kind === "customer" ? "Buscar cliente" : "Buscar colaborador";
  const all =
    kind === "customer" ? "Todos os clientes" : "Todos os colaboradores";
  const options = [
    { id: "all", name: all },
    missingPeople[kind],
    ...(Array.isArray(people) ? people : []),
  ];
  return (
    <div
      className="space-y-1 rounded-lg border border-border p-2"
      aria-label={label}
    >
      <Input
        ref={searchInput}
        type="search"
        autoFocus
        aria-label={label}
        placeholder={kind === "customer" ? "Nome do cliente" : "Nome ou código"}
        maxLength={100}
        autoComplete="off"
        value={search}
        className="min-h-11 scroll-my-3"
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      <div className="divide-y divide-border">
        {options.map((person: PersonOption) => {
          const active = (selected?.id ?? "all") === person.id;
          return (
            <Button
              key={person.id}
              type="button"
              variant="ghost"
              className={operationalMenuRowClassName}
              aria-pressed={active}
              onClick={() => onSelect(person.id === "all" ? null : person)}
            >
              <CatalogChoiceMarker active={active} />
              <span className="min-w-0 break-words">
                {person.name}
                {person.detail && (
                  <span className="block text-sm text-muted-foreground">
                    {person.detail}
                  </span>
                )}
              </span>
            </Button>
          );
        })}
      </div>
      {!people && <p role="status">Buscando…</p>}
      {people instanceof Error && (
        <p role="status">Busca indisponível agora.</p>
      )}
      {Array.isArray(people) && !people.length && (
        <p role="status">Nenhum resultado.</p>
      )}
    </div>
  );
}

function SalesFilters({
  scope,
  filters,
  today,
  windows,
  onApply,
  onClose,
}: {
  scope: Scope;
  filters: Filters;
  today: string;
  windows?: ShiftWindows;
  onApply: (next: Filters) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(filters);
  const [picker, setPicker] = useState<PersonKind | null>(null);
  const pickerId = useId();
  let valid = true;
  if (draft.period === "dates") {
    try {
      const range = deliveryPeriod(draft);
      valid = Boolean(
        range &&
        range.end - range.start <= 31 * 86_400_000 &&
        draft.through <= today,
      );
    } catch {
      valid = false;
    }
  }
  const shiftWindow = windows?.find(({ id }) => id === draft.shift);
  return (
    <OperationalDialog open title="Filtros de vendas" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onApply(draft);
        }}
      >
        <SalesSelect
          label="Período"
          value={draft.period}
          options={periods}
          onChange={(period) => setDraft({ ...draft, period })}
        />
        {draft.period === "dates" && (
          <div className="grid grid-cols-2 gap-2">
            <label>
              De
              <Input
                type="date"
                value={draft.from}
                max={today}
                onChange={(event) =>
                  setDraft({ ...draft, from: event.target.value })
                }
              />
            </label>
            <label>
              Até
              <Input
                type="date"
                value={draft.through}
                max={today}
                onChange={(event) =>
                  setDraft({ ...draft, through: event.target.value })
                }
              />
            </label>
          </div>
        )}
        <SalesSelect
          label="Turno"
          value={draft.shift}
          options={shifts}
          onChange={(shift) => setDraft({ ...draft, shift })}
        />
        <SalesSelect
          label="Setor"
          value={draft.sector}
          options={sectors}
          onChange={(sector) => setDraft({ ...draft, sector })}
        />
        {shiftWindow && (
          <p className="text-sm text-muted-foreground">
            Turno {shiftWindow.id === "day" ? "do dia" : "da noite"} ·{" "}
            {hour(shiftWindow.startMinute)} às {hour(shiftWindow.endMinute)}
          </p>
        )}
        <fieldset className="min-w-0 space-y-2 border-t border-border pt-2">
          <legend className="pr-2 font-semibold">Pessoas</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["customer", "worker"] as const).map((kind) => (
              <div key={kind} className="min-w-0 space-y-1">
                <span
                  id={pickerId + kind}
                  className="text-[length:var(--catalog-text-sm)] font-semibold"
                >
                  {peopleLabels[kind]}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  id={pickerId + kind + "-trigger"}
                  className="h-auto min-h-11 w-full justify-between gap-1 whitespace-normal px-2 text-left"
                  aria-labelledby={
                    pickerId + kind + " " + pickerId + kind + "-value"
                  }
                  aria-expanded={picker === kind}
                  aria-controls={pickerId}
                  onClick={() => setPicker(picker === kind ? null : kind)}
                >
                  <span
                    id={pickerId + kind + "-value"}
                    className="min-w-0 break-words"
                  >
                    {draft[kind]?.name ?? "Todos"}
                  </span>
                  <ChevronDown className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
          <div id={pickerId} hidden={!picker}>
            {picker && (
              <SalesPersonSearch
                key={picker}
                scope={scope}
                kind={picker}
                selected={draft[picker]}
                onSelect={(person) => {
                  setDraft({
                    ...draft,
                    [picker]: person,
                    workerRole:
                      picker === "worker" && !person
                        ? "attended"
                        : draft.workerRole,
                  });
                  document
                    .getElementById(pickerId + picker + "-trigger")
                    ?.focus();
                  setPicker(null);
                }}
              />
            )}
          </div>
          {draft.worker && (
            <SalesSelect
              label="Participação no pedido"
              options={workerRoles}
              value={draft.workerRole}
              onChange={(workerRole) => setDraft({ ...draft, workerRole })}
            />
          )}
        </fieldset>
        {!valid && (
          <p role="alert" className="text-red-700 dark:text-red-200">
            Escolha um período válido de até 31 dias.
          </p>
        )}
        <Button type="submit" className="min-h-11 w-full" disabled={!valid}>
          Aplicar filtros
        </Button>
      </form>
    </OperationalDialog>
  );
}

function paymentLabel(method: string) {
  switch (method) {
    case "cash":
    case "credit":
    case "debit":
    case "pix":
      return checkoutPaymentLabel(method);
    case "dinheiro":
      return checkoutPaymentLabel("cash");
    case "cartao_credito":
      return checkoutPaymentLabel("credit");
    case "cartao_debito":
      return checkoutPaymentLabel("debit");
    case "mixed":
      return "Pagamento misto";
    default:
      return method;
  }
}

function SaleValues({ values }: { values: [string, string][] }) {
  return (
    <dl className="divide-y divide-border">
      {values.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-2 py-2">
          <dt>{label}</dt>
          <dd className="text-right font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function paymentNames(sale: SaleDetail) {
  return sale.payments.length
    ? sale.payments.map(({ method }) => paymentLabel(method)).join(", ")
    : sale.method
      ? paymentLabel(sale.method)
      : "—";
}

function SaleInformation({
  scope: { credential, unit },
  id,
  full = false,
}: {
  scope: Scope;
  id: SaleRow["id"];
  full?: boolean;
}) {
  const queries = useMemo(
    (): RequestForQueries => ({
      detail: {
        query: api.dashboard.managerSales.detail,
        args: { credential, unit, id },
      },
    }),
    [credential, unit, id],
  );
  const { detail: result }: { detail?: SaleDetail | null | Error } =
    useQueries(queries);
  if (result === undefined) return <p role="status">Carregando venda…</p>;
  if (!result || result instanceof Error)
    return <p role="status">Venda indisponível.</p>;
  const costs =
    result.costCents == null ? "Incompletos" : money(result.costCents);
  if (!full) {
    const units = result.items.every((item) => item.saleUnit === "unidade");
    const count = units
      ? result.items.reduce((sum, item) => sum + item.quantity, 0)
      : result.items.length;
    const label = units
      ? count === 1
        ? " unidade"
        : " unidades"
      : count === 1
        ? " item"
        : " itens";
    return (
      <SaleValues
        values={[
          ["Pagamento", paymentNames(result)],
          ["Itens", count ? count.toLocaleString("pt-BR") + label : "—"],
          ["Custos variáveis", costs],
        ]}
      />
    );
  }
  const hasItems = result.items.length > 0;
  const margin =
    result.costCents == null ? null : result.totalCents - result.costCents;
  const values: [string, string][] = [
    ...(hasItems
      ? [
          [
            "Subtotal",
            money(result.items.reduce((sum, item) => sum + item.totalCents, 0)),
          ] as [string, string],
        ]
      : []),
  ];
  if (result.discountCents)
    values.push(["Desconto", money(result.discountCents)]);
  if (result.deliveryCents)
    values.push(["Entrega", money(result.deliveryCents)]);
  values.push(
    ["Total da venda", money(result.totalCents)],
    ["Recebido", money(result.receivedCents)],
  );
  if (result.balanceCents)
    values.push(["A receber", money(result.balanceCents)]);
  values.push(["Forma de pagamento", paymentNames(result)]);
  for (const { method, amountCents } of result.payments)
    values.push([paymentLabel(method), money(amountCents)]);
  values.push(["Custos variáveis", costs]);
  if (result.knownCostCents != null && result.costCents == null)
    values.push(["Custos já identificados", money(result.knownCostCents)]);
  values.push(["Margem estimada", money(margin)]);
  return (
    <div className={"space-y-3 " + catalogReadingTextClassName}>
      <p className="text-muted-foreground">
        {result.sector ? sectors[result.sector] + " · " : ""}
        {dateTime.format(result.at)}
        {result.orderNumber && " · Pedido " + result.orderNumber}
      </p>
      {hasItems ? (
        <ul className="divide-y divide-border rounded-lg border border-border px-3">
          {result.items.map((item) => (
            <li className="flex justify-between gap-2 py-2" key={item.key}>
              <div className="min-w-0">
                <span className="font-semibold">
                  {item.quantity.toLocaleString("pt-BR")}{" "}
                  {item.saleUnit === "unidade" ? "×" : item.saleUnit}{" "}
                  {item.name}
                </span>
                {!!item.notes.length && (
                  <p className="text-sm text-muted-foreground">
                    {item.notes.join(" · ")}
                  </p>
                )}
              </div>
              <span className="shrink-0 font-semibold tabular-nums">
                {money(item.totalCents)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          Itens indisponíveis para esta venda.
        </p>
      )}
      <SaleValues values={values} />
    </div>
  );
}

function CompletedSaleRow({
  sale,
  scope,
  onOpen,
}: {
  sale: SaleRow;
  scope: Scope;
  onOpen: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const summaryId = useId();
  return (
    <li className="min-w-0 rounded-lg border border-border">
      <div className="flex min-w-0 items-center justify-between gap-1 px-2 py-1">
        <div className="min-w-0 flex-1">
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-11 max-w-full px-1 font-bold text-primary"
            aria-label={"Abrir ficha da venda " + sale.number}
            onClick={onOpen}
          >
            {sale.number}
          </Button>
          <p className="px-1 text-[length:var(--catalog-text-sm)] text-muted-foreground">
            {sale.sector ? sectors[sale.sector] : "Setor não identificado"} ·{" "}
            {dateTime.format(sale.at)}
          </p>
        </div>
        <strong className="shrink-0 tabular-nums">
          {money(sale.totalCents)}
        </strong>
        <OperationalActionsMenu
          title={"Venda " + sale.number}
          label={"Opções da venda " + sale.number}
          closeOnAction
          orientation="vertical"
        >
          <Button
            type="button"
            variant="ghost"
            className={operationalMenuRowClassName}
            aria-expanded={expanded}
            aria-controls={summaryId}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Recolher detalhes" : "Expandir detalhes"}
          </Button>
        </OperationalActionsMenu>
      </div>
      <div
        id={summaryId}
        hidden={!expanded}
        className="border-t border-border bg-muted/50 px-3"
      >
        {expanded && <SaleInformation scope={scope} id={sale.id} />}
      </div>
    </li>
  );
}

export function ManagerSalesPanel({ credential, unit }: Scope) {
  const scope = { credential, unit };
  const today = storeDay(Date.now());
  const [filters, setFilters] = useState<Filters>({
    period: "today",
    sector: "all",
    shift: "all",
    from: today,
    through: today,
    customer: null,
    worker: null,
    workerRole: "attended",
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visible, setVisible] = useState(batchSize);
  const [selected, setSelected] = useState<SaleRow | null>(null);
  const { sector, shift, period, from, through, customer, worker, workerRole } =
    filters;
  const start =
    period === "dates"
      ? from
      : period === "week"
        ? nextDate(today, -6)
        : period === "month"
          ? today.slice(0, 8) + "01"
          : today;
  const end = period === "dates" ? through : today;
  const queries = useMemo((): RequestForQueries => {
    return {
      sales: {
        query: api.dashboard.managerSales.read,
        args: {
          credential,
          unit,
          sector,
          shift,
          from: start,
          through: end,
          includeSales: true,
          ...(customer ? { customer: customer.id } : {}),
          ...(worker ? { worker: { id: worker.id, role: workerRole } } : {}),
        },
      },
    };
  }, [
    credential,
    unit,
    sector,
    shift,
    start,
    end,
    customer,
    worker,
    workerRole,
  ]);
  const { sales }: { sales?: SalesData | Error } = useQueries(queries);
  const data = sales instanceof Error ? undefined : sales;
  const rows = data?.sales ?? [];
  const previousEnd = nextDate(start, -1);
  const days = (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1;
  const previousStart = nextDate(start, -days);
  const countLabel = (count: number) =>
    `${count.toLocaleString("pt-BR")} ${count === 1 ? "venda" : "vendas"}`;
  const rangeLabel = (first: string, last: string) =>
    first === last
      ? shortDate(first)
      : `${shortDate(first)} a ${shortDate(last)}`;
  const metrics = [
    { label: "Total vendido", value: money(data?.soldCents) },
    { label: "Margem estimada", value: money(data?.marginCents), margin: true },
  ];

  return (
    <section
      aria-labelledby="manager-sales-title"
      className={"min-w-0 space-y-4 " + catalogReadingTextClassName}
    >
      <div>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2
            id="manager-sales-title"
            className={
              "flex min-w-0 items-center gap-2 " + catalogSectionTitleClassName
            }
          >
            Vendas e margem
          </h2>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 gap-1.5 px-2.5"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              Filtros
            </Button>
          </div>
        </div>
        <p
          className="mt-2 text-[length:var(--catalog-text-sm)] text-muted-foreground"
          aria-live="polite"
        >
          {filterSummary(filters)}
        </p>
        {(customer || worker) && (
          <div
            className="mt-2 flex flex-wrap gap-2"
            aria-label="Filtros de pessoas ativos"
          >
            {(["customer", "worker"] as const).map((kind) => {
              const person = filters[kind];
              if (!person) return null;
              const label =
                kind === "customer"
                  ? "Cliente"
                  : workerRole === "attended"
                    ? "Atendeu"
                    : "Fechou";
              return (
                <Button
                  key={kind}
                  type="button"
                  variant="contextual"
                  className="h-auto min-h-11 max-w-full gap-1.5 whitespace-normal rounded-full text-left"
                  aria-label={`Remover filtro de ${peopleLabels[kind].toLowerCase()}: ${person.name}`}
                  onClick={() => {
                    setFilters({
                      ...filters,
                      [kind]: null,
                      workerRole: kind === "worker" ? "attended" : workerRole,
                    });
                    setVisible(batchSize);
                  }}
                >
                  <span className="min-w-0 break-words">
                    {label} · {person.name}
                  </span>
                  <X aria-hidden="true" className="size-4" />
                </Button>
              );
            })}
          </div>
        )}
      </div>
      {!data && (
        <p role="status">
          {sales instanceof Error
            ? "Vendas e margem indisponíveis agora."
            : "Carregando vendas…"}
        </p>
      )}
      {data?.limited && (
        <p role="status" className="text-amber-800 dark:text-amber-200">
          Resultado parcial. Reduza o período para conferir o total.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-2" aria-live="polite">
        {metrics.map(({ label, value, margin }) => (
          <div
            key={label}
            className={
              "min-w-0 rounded-lg p-2 " +
              "space-y-1 " +
              (margin
                ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
                : "bg-muted/60")
            }
          >
            <dt className="text-[length:var(--catalog-text-sm)] font-semibold">
              {label}
            </dt>
            <dd className={catalogOrderMoneyClassName}>{value}</dd>
          </div>
        ))}
      </dl>
      <dl className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
        <dt>Custos variáveis</dt>
        <dd className="font-semibold">
          {data?.missingCosts ? "—" : money(data?.costCents)}
        </dd>
      </dl>
      {!!data?.missingCosts && (
        <p className="text-[length:var(--catalog-text-sm)] font-semibold text-amber-800 dark:text-amber-200">
          Custo incompleto · {data.missingCosts}{" "}
          {data.missingCosts === 1 ? "venda" : "vendas"}
          {data.costCents != null && (
            <span className="block">
              Custos já identificados · {money(data.costCents)}
            </span>
          )}
        </p>
      )}
      <section aria-labelledby="manager-sales-comparison">
        <h3
          id="manager-sales-comparison"
          className={catalogSectionTitleClassName}
        >
          Vendas por período
        </h3>
        <dl className="mt-2 grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-muted/60 p-2">
            <dt>{period === "today" ? "Hoje" : "Período selecionado"}</dt>
            <dd className="text-sm text-muted-foreground">
              {rangeLabel(start, end)}
            </dd>
            <dd className="font-semibold">
              {data && !data.limited ? countLabel(data.count) : "—"}
            </dd>
          </div>
          <div className="rounded-lg bg-muted/60 p-2">
            <dt>{period === "today" ? "Ontem" : "Período anterior"}</dt>
            <dd className="text-sm text-muted-foreground">
              {rangeLabel(previousStart, previousEnd)}
            </dd>
            <dd className="font-semibold">
              {data && !data.limited ? countLabel(data.previousCount) : "—"}
            </dd>
          </div>
        </dl>
      </section>
      <details className="border-y border-border">
        <summary className="min-h-11 content-center font-semibold">
          Mais indicadores
        </summary>
        <SaleValues
          values={[
            ["Ticket médio", money(data?.ticketCents)],
            ["Recebido", money(data?.receivedCents)],
            ["A receber", money(data?.receivableCents)],
          ]}
        />
      </details>
      <section aria-label="Vendas concluídas" className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className={catalogSectionTitleClassName}>Vendas concluídas</h3>
          {data && (
            <span className="text-muted-foreground">
              {countLabel(data.count)}
            </span>
          )}
        </div>
        {data && (
          <>
            {rows.length ? (
              <ul className="space-y-2">
                {rows.slice(0, visible).map((sale) => (
                  <CompletedSaleRow
                    key={sale.id}
                    sale={sale}
                    scope={scope}
                    onOpen={() => setSelected(sale)}
                  />
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-border p-3 text-muted-foreground">
                Nenhuma venda concluída neste recorte.
              </p>
            )}
            {rows.length > visible && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full"
                onClick={() => setVisible(visible + batchSize)}
              >
                Carregar mais vendas
              </Button>
            )}
          </>
        )}
      </section>
      {filtersOpen && (
        <SalesFilters
          scope={scope}
          filters={filters}
          today={today}
          windows={data?.windows}
          onClose={() => setFiltersOpen(false)}
          onApply={(next) => {
            setFilters(next);
            setVisible(batchSize);
            setFiltersOpen(false);
          }}
        />
      )}
      {selected && (
        <OperationalDialog
          open
          title={"Venda " + selected.number}
          onClose={() => setSelected(null)}
          footer={
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              onClick={() => setSelected(null)}
            >
              Voltar à lista
            </Button>
          }
        >
          <SaleInformation scope={scope} id={selected.id} full />
        </OperationalDialog>
      )}
    </section>
  );
}
