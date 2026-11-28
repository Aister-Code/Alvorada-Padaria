import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import {
  HistoryGroup,
  HistoryRecord,
  useCombinedHistory,
} from "./OperationalHistory";
import { GeneralHistorySearch } from "./GeneralHistorySearch";
import { useState } from "react";
import { useQuery } from "convex/react";
import type { FunctionArgs } from "convex/server";
import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { ReasonMediaList } from "./ReasonMedia";
import {
  correctionTaskRefs,
  type CorrectionTaskScope,
} from "./correctionTaskReferences";
type Filters = {
  scope: string;
  collaborator: string;
  number: string;
  item: string;
  from: string;
  to: string;
  table: string;
  channel: string;
  kind: string;
  state: string;
};
const empty: Filters = {
  scope: "order",
  collaborator: "",
  number: "",
  item: "",
  from: "",
  to: "",
  table: "",
  channel: "",
  kind: "",
  state: "",
};
const names: Record<string, string> = {
  requested: "Correção solicitada",
  authorize: "Correção autorizada",
  correct: "Correção executada",
  receive: "Conferido e recebido",
  deliver: "Entregue",
  reopen: "Devolvido para correção",
  exchange: "Troca registrada",
  exchange_delivered: "Troca concluída e entregue",
};
export function OperationalHistorySearch({
  scope,
  order,
}: {
  scope: CorrectionTaskScope;
  order?: BasketOrder;
}) {
  const [filters, setFilters] = useState(empty),
    [applied, setApplied] = useState(empty),
    [open, setOpen] = useState(false);
  const args = {
    ...scope,
    ...(order && applied.scope === "order" ? { order } : {}),
    ...Object.fromEntries(
      Object.entries(applied).filter(
        ([key, value]) =>
          value && key !== "from" && key !== "to" && key !== "scope",
      ),
    ),
    ...(applied.from
      ? { from: new Date(applied.from + "T00:00:00-04:00").getTime() }
      : {}),
    ...(applied.to
      ? { to: new Date(applied.to + "T23:59:59.999-04:00").getTime() }
      : {}),
  };
  const filter = (key: keyof Filters, value: string) =>
    setFilters((f) => ({ ...f, [key]: value }));
  return (
    <section
      className="space-y-3"
      aria-label="Histórico pesquisável de correções e trocas"
    >
      <GeneralHistorySearch scope={scope} />
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-bold">Correções e trocas</h3>
        <Button
          type="button"
          variant="contextual"
          size="icon"
          className="size-11 rounded-xl"
          aria-label="Pesquisar histórico"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <ListFilter aria-hidden="true" className="size-5" />
        </Button>
      </div>
      {open && (
        <form
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            setApplied(filters);
            setOpen(false);
          }}
        >
          {order && (
            <label className="block space-y-1 sm:col-span-2">
              <span>Consultar</span>
              <select
                className={field}
                value={filters.scope}
                onChange={(e) => filter("scope", e.target.value)}
              >
                <option value="order">Este pedido</option>
                <option value="all">Todos os pedidos autorizados</option>
              </select>
            </label>
          )}
          {(
            [
              ["collaborator", "Colaborador"],
              ["number", "Pedido"],
              ["item", "Item"],
              ["table", "Mesa"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block space-y-1">
              <span>{label}</span>
              <Input
                className={field}
                value={filters[key]}
                onChange={(e) => filter(key, e.target.value)}
              />
            </label>
          ))}
          {(
            [
              ["from", "De"],
              ["to", "Até"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block space-y-1">
              <span>{label}</span>
              <Input
                type="date"
                min={key === "to" ? filters.from || undefined : undefined}
                max={key === "from" ? filters.to || undefined : undefined}
                className={field}
                value={filters[key]}
                onChange={(e) => filter(key, e.target.value)}
              />
            </label>
          ))}
          {(
            [
              [
                "channel",
                "Canal",
                [
                  ["", "Todos"],
                  ["Mesas", "Mesas"],
                  ["Delivery", "Delivery"],
                  ["Balcão", "Balcão"],
                ],
              ],
              [
                "kind",
                "Tipo",
                [
                  ["", "Todos"],
                  ["exchange", "Troca"],
                  ["correction", "Correção"],
                ],
              ],
              [
                "state",
                "Situação",
                [
                  ["", "Todas"],
                  ["pending", "A corrigir"],
                  ["corrected", "A conferir"],
                  ["received", "A entregar"],
                  ["delivered", "Concluída"],
                ],
              ],
            ] as const
          ).map(([key, label, choices]) => (
            <label key={key} className="block space-y-1">
              <span>{label}</span>
              <select
                className={field}
                value={filters[key]}
                onChange={(e) => filter(key, e.target.value)}
              >
                {choices.map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <Button type="submit" className="min-h-12 sm:col-span-2">
            Consultar
          </Button>
        </form>
      )}
      <HistoryPage key={JSON.stringify(args)} scope={scope} args={args} />
    </section>
  );
}
function HistoryPage({
  scope,
  args,
  cursor = null,
  found = false,
}: {
  scope: CorrectionTaskScope;
  args: Omit<FunctionArgs<typeof correctionTaskRefs.history>, "paginationOpts">;
  cursor?: string | null;
  found?: boolean;
}) {
  const combined = useCombinedHistory();
  const data = useQuery(correctionTaskRefs.history, {
      ...args,
      ...scope,
      paginationOpts: { numItems: 30, cursor },
    }),
    [more, setMore] = useState(false);
  if (!data) return <p role="status">Carregando histórico...</p>;
  return (
    <>
      <HistoryGroup as="ol" className="space-y-3" enabled={Boolean(args.order)}>
        {data.page.map((event) => (
          <HistoryRecord
            key={event._id}
            as="li"
            eventKey={`correction:${event._id}`}
            at={event.fact.at}
            enabled={Boolean(args.order)}
          >
            <InlineOrderSection
              title={names[event.action] ?? event.action}
              summary={`${event.fact.actor.name} · ${new Date(event.fact.at).toLocaleString("pt-BR", { timeZone: "America/Porto_Velho" })}`}
              chevronOnly
            >
              <p className="font-semibold">
                {event.task.customer} · {event.task.number}
              </p>
              <p>
                {formatItemQuantity(event.task.quantity)} {event.task.itemName}
                {event.task.replacementItemName
                  ? ` → ${event.task.replacementItemName}`
                  : ""}
              </p>
              <p>{event.note}</p>
              {event.snapshot.previousTotalCents !== undefined &&
                event.snapshot.totalCents !== undefined && (
                  <p>
                    {money(event.snapshot.previousTotalCents)} →{" "}
                    {money(event.snapshot.totalCents)}
                  </p>
                )}
              {event.attachmentIds?.length ? (
                <ReasonMediaList
                  scope={{
                    ...scope,
                    order: event.task.order,
                    mode: "atendimento",
                    purpose: "correction_task",
                  }}
                  ids={event.attachmentIds}
                />
              ) : null}
            </InlineOrderSection>
          </HistoryRecord>
        ))}
      </HistoryGroup>
      {!data.isDone ? (
        more ? (
          <HistoryPage
            scope={scope}
            args={args}
            cursor={data.continueCursor}
            found={found || data.page.length > 0}
          />
        ) : (
          <Button
            type="button"
            variant="contextual"
            className="min-h-11 w-full"
            onClick={() => setMore(true)}
          >
            {data.page.length ? "Carregar mais" : "Continuar pesquisa"}
          </Button>
        )
      ) : !combined && !found && !data.page.length ? (
        <p className="text-sm text-muted-foreground">
          Nenhum registro para estes filtros.
        </p>
      ) : null}
    </>
  );
}
