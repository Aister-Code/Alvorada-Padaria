import { useState } from "react";
import { useQuery } from "convex/react";
import { createPortal } from "react-dom";
import {
  Check,
  UserRound,
  CalendarClock,
  Wallet,
  CircleAlert,
} from "lucide-react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import CustomerEditor from "@/pages/clientes/CustomerEditor";
import {
  clientErrorMessage,
  useClientRequests,
  type ClientSummary,
} from "@/pages/clientes/clientRequests";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/providers/operationToast";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import {
  customerContextRef,
  customerLinkRef,
  receivablesNoticeRef,
} from "./clientFinanceReferences";
import { ClientCreditTerms } from "./ClientCreditTerms";
import { ClientReceivables } from "./ClientReceivables";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";

/** State stays with the order when its menu closes or becomes a popover. */
export function useOrderCustomerControl({
  credential,
  unit,
  order,
  choose,
  mode = "atendimento",
}: {
  credential: string;
  unit: string;
  order: BasketOrder | null;
  choose: (action: () => void) => void;
  mode?: string;
}) {
  const data = useQuery(
    customerContextRef,
    order ? { credential, unit, order } : "skip",
  );
  const http = useClientRequests();
  const card = useOrderCardControls();
  const [editing, setEditing] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false),
    [receivablesOpen, setReceivablesOpen] = useState(false);
  const financeScope = {
    credential,
    unit,
    mode: mode === "caixa" ? ("caixa" as const) : ("atendimento" as const),
  };
  const notice = useQuery(
    receivablesNoticeRef,
    data?.clientId && data.canReceive && order && unit === "matriz"
      ? { ...financeScope, order }
      : "skip",
  );
  const [linking, setLinking] = useState(false);
  async function saved(client: ClientSummary) {
    if (!data || !order) return;
    if (data.clientId === client._id) {
      setEditing(false);
      return;
    }
    setLinking(true);
    try {
      await http.mutation(customerLinkRef, {
        credential,
        unit,
        order,
        clientId: client._id,
        expectedId: data.source.id,
        expectedName: data.source.name,
        expectedPhone: data.source.phone,
      });
      setEditing(false);
      toast.success("Cliente vinculado ao pedido.");
    } catch (error) {
      toast.error(clientErrorMessage(error));
    } finally {
      setLinking(false);
    }
  }
  return {
    data,
    actions: data?.canManage ? (
      <>
        <Button
          variant="ghost"
          className="min-h-11 w-full justify-start gap-3 whitespace-normal text-left"
          disabled={linking}
          onClick={() => choose(() => setEditing(true))}
        >
          <UserRound aria-hidden="true" className="size-5 shrink-0" />
          {data.clientId
            ? data.complete
              ? "Ver ou editar cadastro"
              : "Complementar cadastro"
            : "Cadastrar cliente"}
        </Button>
        {data.clientId && data.canReceive && unit === "matriz" && (
          <>
            <Button
              variant="ghost"
              className="min-h-11 w-full justify-start gap-3 whitespace-normal text-left"
              onClick={() => choose(() => setCreditOpen(true))}
            >
              <CalendarClock aria-hidden="true" className="size-5 shrink-0" />
              Venda a prazo / licitação
            </Button>
            <Button
              variant="ghost"
              className="min-h-11 w-full justify-start gap-3 whitespace-normal text-left"
              onClick={() => choose(() => setReceivablesOpen(true))}
            >
              <Wallet aria-hidden="true" className="size-5 shrink-0" />
              Contas do cliente
              {notice?.overdueCents
                ? ` · Vencido ${formatCheckoutMoney(notice.overdueCents)}`
                : ""}
            </Button>
          </>
        )}
      </>
    ) : null,
    overlays: (
      <>
        {notice &&
          notice.overdueCents > 0 &&
          card?.customerDebtHost &&
          createPortal(
            <Button
              variant="ghost"
              className="h-auto min-h-11 max-w-full gap-2 rounded-lg border border-red-200 bg-red-50 px-2 text-left whitespace-normal font-semibold text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
              onClick={() => choose(() => setReceivablesOpen(true))}
            >
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              Débitos vencidos do cliente ·{" "}
              {formatCheckoutMoney(notice.overdueCents)}
            </Button>,
            card.customerDebtHost,
          )}
        {creditOpen && order && (
          <ClientCreditTerms
            scope={financeScope}
            order={order}
            initialOpen
            hideTrigger
            onExit={() => setCreditOpen(false)}
            onReturn={() => {
              setCreditOpen(false);
              card?.revealHeading();
            }}
          />
        )}
        {receivablesOpen && data?.clientId && (
          <ClientReceivables
            scope={financeScope}
            clientId={data.clientId}
            onClose={() => {
              setReceivablesOpen(false);
              card?.revealHeading();
            }}
          />
        )}
        {data?.complete &&
          card?.customerBadgeHost &&
          createPortal(
            <span
              title="Cadastro completo"
              aria-label="Cliente com cadastro completo"
              className="relative inline-flex size-6 items-center text-[#246451] dark:text-emerald-200"
            >
              <UserRound className="size-5" aria-hidden="true" />
              <Check
                className="absolute -right-0.5 bottom-0 size-3 rounded-full bg-background stroke-[3]"
                aria-hidden="true"
              />
            </span>,
            card.customerBadgeHost,
          )}
        {editing && data && (
          <CustomerEditor
            unit={unit}
            clientId={data.clientId ?? undefined}
            saveLabel={data.clientId ? undefined : "Cadastrar e vincular"}
            onClose={() => {
              if (!linking) setEditing(false);
            }}
            onSaved={(client) => void saved(client)}
          />
        )}
      </>
    ),
  };
}
