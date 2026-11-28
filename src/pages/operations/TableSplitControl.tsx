import { useRef, useState } from "react";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import {
  equalTableShares,
  participantReceived,
  type TableParticipant,
} from "@/convex/operations/tableSplitContracts";
import {
  formatPaymentCents as money,
  netReceived,
} from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2 } from "lucide-react";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { CatalogMoneyInput } from "../catalog/_components/CatalogMoneyInput";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import type { FinanceScope } from "./PaymentControl";

type Data = FunctionReturnType<typeof api.operations.finance.detail>;
export function TableSplitControl({
  scope,
  order,
  data: provided,
  onBusyChange,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  data?: Data;
  onBusyChange?: (busy: boolean) => void;
}) {
  const queried = useQuery(
      api.operations.finance.detail,
      provided ? "skip" : { ...scope, order },
    ),
    data = provided ?? queried;
  if (!data?.table || data.cancelled || scope.mode === "delivery") return null;
  return (
    <InlineOrderSection
      title="Dividir conta"
      summary={
        data.splitProgress
          ? `${data.splitProgress.participants.length} participantes`
          : undefined
      }
    >
      <SplitForm
        scope={scope}
        order={order}
        data={data}
        onBusyChange={onBusyChange}
      />
    </InlineOrderSection>
  );
}
function SplitForm({
  scope,
  order,
  data,
  onBusyChange,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  data: Data;
  onBusyChange?: (busy: boolean) => void;
}) {
  const feedback = useCatalogOperationFeedback();
  const http = useClientRequests(),
    flight = useRef(false),
    intent = useRef<{ key: string; id: string } | null>(null);
  const previous = participantReceived(data.record, "previous"),
    paid = netReceived(data.record);
  const create = (count: number) =>
    Number.isInteger(count) &&
    count >= 2 &&
    count <= 40 &&
    data.totalCents - previous >= count
      ? [
          ...(previous > 0
            ? [
                {
                  id: "previous",
                  name: "Recebimentos anteriores",
                  amountCents: previous,
                },
              ]
            : []),
          ...equalTableShares(data.totalCents - previous, count),
        ]
      : [];
  const [rows, setRows] = useState<TableParticipant[]>(
    () =>
      data.record?.tableSplit?.participants ??
      (data.totalCents - previous >= 2 ? create(2) : []),
  );
  const [mode, setMode] = useState<"equal" | "custom">(
      data.record?.tableSplit ? "custom" : "equal",
    ),
    [count, setCount] = useState("2"),
    [busy, setBusy] = useState(false);
  const total = rows.reduce((s, p) => s + p.amountCents, 0),
    remaining = data.totalCents - total;
  const locked = Boolean(data.record?.finalized),
    assignedPaid = paid - previous > 0;
  return (
    <div className={`space-y-3 ${catalogReadingTextClassName}`}>
      {feedback.node}
      {data.splitProgress?.needsReview && (
        <p
          role="alert"
          className="font-bold text-amber-800 dark:text-amber-200"
        >
          Total alterado. Revise a divisão.
        </p>
      )}
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Como dividir a conta"
      >
        <Button
          variant="outline"
          aria-pressed={mode === "equal"}
          disabled={busy || locked || assignedPaid}
          onClick={() => {
            setMode("equal");
            setRows(create(Number(count)));
          }}
        >
          Igualmente
        </Button>
        <Button
          variant="outline"
          aria-pressed={mode === "custom"}
          disabled={busy || locked}
          onClick={() => {
            setMode("custom");
          }}
        >
          Por valor
        </Button>
      </div>
      {mode === "equal" && (
        <label className="block font-semibold">
          Pessoas
          <Input
            className="mt-2 min-h-11"
            type="number"
            inputMode="numeric"
            min={2}
            max={40}
            step={1}
            value={count}
            disabled={busy || locked || assignedPaid}
            onChange={(e) => {
              setCount(e.target.value);
              const n = Number(e.target.value);
              if (
                Number.isInteger(n) &&
                n >= 2 &&
                n <= 40 &&
                data.totalCents - previous >= n
              )
                setRows(create(n));
            }}
          />
        </label>
      )}
      {rows.map((person, index) => {
        const received = participantReceived(data.record, person.id),
          isPrevious = person.id === "previous";
        return (
          <section
            key={person.id}
            className="min-w-0 space-y-2 rounded-[14px] border border-border p-3"
            aria-label={person.name}
          >
            <label className="block font-semibold">
              {isPrevious ? "Já recebido" : `Participante ${index + 1}`}
              <Input
                className="mt-2 min-h-11"
                value={person.name}
                maxLength={60}
                disabled={busy || locked || isPrevious}
                onChange={(e) => {
                  setRows(
                    rows.map((p) =>
                      p.id === person.id ? { ...p, name: e.target.value } : p,
                    ),
                  );
                }}
              />
            </label>
            {mode === "custom" &&
              !locked &&
              rows.length > 2 &&
              !isPrevious &&
              received === 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remover ${person.name} da divisão`}
                  disabled={busy}
                  onClick={() => {
                    setRows(rows.filter((p) => p.id !== person.id));
                  }}
                >
                  <Trash2 className="size-5" />
                </Button>
              )}
            <label className="block font-semibold">
              Valor (R$)
              <CatalogMoneyInput
                className={`${catalogContactFieldClassName} mt-2 w-full`}
                value={(person.amountCents / 100).toFixed(2).replace(".", ",")}
                disabled={busy || locked || mode === "equal" || isPrevious}
                onValueChange={(value) => {
                  setRows(
                    rows.map((p) =>
                      p.id === person.id
                        ? {
                            ...p,
                            amountCents:
                              Math.round(
                                Number(value.replace(",", ".")) * 100,
                              ) || 0,
                          }
                        : p,
                    ),
                  );
                }}
              />
            </label>
            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 font-semibold">
              <dt>Recebido</dt>
              <dd className="text-green-800 dark:text-green-200">
                {money(received)}
              </dd>
              <dt>Restante</dt>
              <dd className="tabular-nums">
                {money(Math.max(0, person.amountCents - received))}
              </dd>
            </dl>
          </section>
        );
      })}
      {mode === "custom" && !locked && rows.length < 40 && (
        <Button
          variant="outline"
          disabled={busy || data.totalCents <= total}
          onClick={() => {
            const index =
              Math.max(
                0,
                ...rows.map((p) => Number(p.id.replace("person-", "")) || 0),
              ) + 1;
            setRows([
              ...rows,
              {
                id: `person-${index}`,
                name: `Pessoa ${index}`,
                amountCents: Math.max(0, data.totalCents - total),
              },
            ]);
          }}
        >
          Adicionar pessoa
        </Button>
      )}
      <div
        role="status"
        className={`flex flex-wrap justify-between gap-2 font-bold ${remaining === 0 ? "text-green-800 dark:text-green-200" : "text-amber-800 dark:text-amber-200"}`}
      >
        <span>
          {remaining < 0
            ? "Excedente"
            : remaining > 0
              ? "A distribuir"
              : "Total distribuído"}
        </span>
        <span>{money(remaining === 0 ? total : Math.abs(remaining))}</span>
      </div>
      {!locked && (
        <Button
          className="min-h-11 w-full"
          disabled={
            busy ||
            remaining !== 0 ||
            rows.some((p) => p.amountCents <= 0 || !p.name.trim()) ||
            (mode === "equal" &&
              (!Number.isInteger(Number(count)) ||
                Number(count) < 2 ||
                Number(count) > 40))
          }
          onClick={() => {
            if (flight.current) return;
            flight.current = true;
            setBusy(true);
            onBusyChange?.(true);
            feedback.clear();
            const key = JSON.stringify([rows, data.record?.version]);
            if (intent.current?.key !== key)
              intent.current = { key, id: clientRequestId() };
            void http
              .mutation(api.operations.finance.change, {
                ...scope,
                order,
                action: "split_account",
                expectedVersion: data.record?.version ?? 0,
                operationId: intent.current.id,
                participants: rows,
              })
              .then(() => {
                intent.current = null;
                feedback.show({ kind: "success", message: "Divisão salva." });
              })
              .catch(() =>
                feedback.show({
                  kind: "error",
                  message:
                    "Não foi possível salvar a divisão. Confira os valores e os recebimentos já registrados.",
                }),
              )
              .finally(() => {
                flight.current = false;
                setBusy(false);
                onBusyChange?.(false);
              });
          }}
        >
          {busy ? "Salvando…" : "Salvar divisão"}
        </Button>
      )}
    </div>
  );
}
