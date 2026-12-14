import { useState } from "react";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { ClientChoice } from "../clientes/CustomerAddressFields";
import { formatCheckoutMoney as money } from "../catalog/_components/checkoutPayment";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import {
  receivablesListRef,
  receivableDate,
  type ClientFinanceScope,
} from "./clientFinanceReferences";
import { ClientReceivableDetails } from "./ClientReceivableDetails";
import { ClientReceivablesPrint } from "./ClientReceivablesPrint";
import { Printer } from "lucide-react";

export function ClientAccountsView({
  scope,
  clientId,
  onClose,
  onReceive,
}: {
  scope: ClientFinanceScope;
  clientId: Id<"clientRegistrations">;
  onClose: () => void;
  onReceive: () => void;
}) {
  const data = useQuery(receivablesListRef, { ...scope, clientId });
  const [selection, setSelection] = useState<string[] | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const keys = (selection ?? data?.accounts.map((a) => a.key) ?? []).filter(
    (key) => data?.accounts.some((a) => a.key === key),
  );
  if (detail)
    return (
      <ClientReceivableDetails
        scope={scope}
        clientId={clientId}
        accountKey={detail}
        onClose={() => setDetail(null)}
      />
    );
  if (printing && keys.length > 0)
    return (
      <ClientReceivablesPrint
        scope={scope}
        clientId={clientId}
        keys={keys}
        onClose={() => setPrinting(false)}
      />
    );
  return (
    <OperationalDialog
      open
      title="Contas do cliente"
      navigation={{
        backLabel: "Voltar",
        subtitle: data ? `${data.code} | ${data.name}` : undefined,
      }}
      onClose={onClose}
      footer={
        data && data.accounts.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              size="lg"
              className="h-auto min-h-14 whitespace-normal py-3 leading-snug"
              disabled={!keys.length || keys.length > 100}
              onClick={() => setPrinting(true)}
            >
              <Printer className="mr-2 h-5 w-5" aria-hidden />
              Extrato
            </Button>
            <Button
              size="lg"
              className="h-auto min-h-14 whitespace-normal py-3 leading-snug"
              onClick={onReceive}
            >
              Receber pagamento
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className={`space-y-4 ${catalogReadingTextClassName}`}>
        {!data ? (
          <p role="status">Carregando contas…</p>
        ) : (
          <>
            <section
              className="rounded-xl border border-border p-4 space-y-2"
              aria-label="Resumo das contas"
            >
              <p className="flex justify-between gap-3">
                <span>Total a receber</span>
                <strong className="text-xl tabular-nums">
                  {money(data.balanceCents)}
                </strong>
              </p>
              {data.overdueCents > 0 && (
                <p className="flex justify-between gap-3 font-bold text-red-800 dark:text-red-200">
                  <span>Vencido</span>
                  <span>{money(data.overdueCents)}</span>
                </p>
              )}
            </section>
            {!data.accounts.length ? (
              <p>Cliente sem saldo a receber.</p>
            ) : (
              <>
                <ClientChoice
                  active={keys.length === data.accounts.length}
                  onChange={() =>
                    setSelection(
                      keys.length === data.accounts.length
                        ? []
                        : data.accounts.map((a) => a.key),
                    )
                  }
                >
                  Selecionar todas para o extrato
                </ClientChoice>
                <p className="text-sm text-muted-foreground">
                  {keys.length} selecionada(s) · Mais antigas primeiro
                </p>
                {keys.length > 100 && (
                  <p role="status">Selecione até 100 contas por extrato.</p>
                )}
                <div className="divide-y divide-border">
                  {data.accounts.map((a) => (
                    <article key={a.key} className="py-4 space-y-2">
                      <ClientChoice
                        active={keys.includes(a.key)}
                        onChange={() =>
                          setSelection(
                            keys.includes(a.key)
                              ? keys.filter((k) => k !== a.key)
                              : [...keys, a.key],
                          )
                        }
                      >
                        <strong>
                          Pedido {a.number}
                          {a.installment ? ` · Parcela ${a.installment}` : ""}
                        </strong>
                      </ClientChoice>
                      <p>Compra: {receivableDate(a.purchasedAt)}</p>
                      <p
                        className={
                          a.dueAt !== null && a.dueAt < data.serverNow
                            ? "font-bold text-red-800 dark:text-red-200"
                            : ""
                        }
                      >
                        {a.dueAt === null
                          ? a.awaitingInvoice
                            ? "Aguardando faturamento"
                            : "Vencimento não iniciado"
                          : `Vencimento: ${receivableDate(a.dueAt)}`}
                      </p>
                      <p className="flex justify-between gap-3">
                        <span>
                          {a.installment
                            ? "Valor da parcela"
                            : "Valor da venda"}
                        </span>
                        <strong>{money(a.amountCents)}</strong>
                      </p>
                      {a.appliedCents > 0 && (
                        <p className="flex justify-between gap-3 text-emerald-800 dark:text-emerald-200">
                          <span>Parcial recebido</span>
                          <strong>{money(a.appliedCents)}</strong>
                        </p>
                      )}
                      <p className="flex justify-between gap-3 font-bold">
                        <span>Saldo a pagar</span>
                        <span className="text-xl">{money(a.balanceCents)}</span>
                      </p>
                      <Button
                        variant="outline"
                        className="min-h-11 w-full"
                        onClick={() => setDetail(a.key)}
                      >
                        Ver itens e vendedor
                      </Button>
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </OperationalDialog>
  );
}
