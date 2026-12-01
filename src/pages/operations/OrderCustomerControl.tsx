import { useContext, useRef, useState } from "react";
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
import CustomerPicker from "@/pages/clientes/CustomerPicker";
import { OperatorContext } from "@/auth/sessionCredential";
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
  clientReceivableScope,
  receivablesNoticeRef,
} from "./clientFinanceReferences";
import { ClientCreditTerms } from "./ClientCreditTerms";
import { ClientReceivables } from "./ClientReceivables";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalActionReadBoundary } from "../dashboard/_components/OperationalActionReadBoundary";

/** State stays with the order when its menu closes or becomes a popover. */
export function useOrderCustomerControl({
  credential,
  unit,
  order,
  choose,
}: {
  credential: string;
  unit: string;
  order: BasketOrder | null;
  choose: (action: () => void) => void;
}) {
  const data = useQuery(
    customerContextRef,
    order ? { credential, unit, order } : "skip",
  );
  const http = useClientRequests();
  const card = useOrderCardControls();
  const operator = useContext(OperatorContext)?.operator;
  const [editing, setEditing] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false),
    [receivablesOpen, setReceivablesOpen] = useState(false);
  const [linkForCredit, setLinkForCredit] = useState(false);
  const [linkError, setLinkError] = useState("");
  const financeScope = clientReceivableScope(credential, operator ?? null, unit);
  const notice = useQuery(
    receivablesNoticeRef,
    data?.clientId && data.canReceive && order && financeScope
      ? { ...financeScope, order }
      : "skip",
  );
  const [linking, setLinking] = useState(false);
  const linkInFlight = useRef(false);
  function selectClientForCredit() {
    setLinkError("");
    setCreditOpen(false);
    setLinkForCredit(true);
  }
  async function saved(client: ClientSummary, openCredit = false) {
    if (!data || !order || linkInFlight.current) return;
    linkInFlight.current = true;
    setLinking(true);
    setLinkError("");
    try {
      if (data.clientId !== client._id) {
        await http.mutation(customerLinkRef, {
          credential,
          unit,
          order,
          clientId: client._id,
          expectedId: data.source.id,
          expectedName: data.source.name,
          expectedPhone: data.source.phone,
        });
        toast.success("Cliente vinculado ao pedido.");
      }
      setEditing(false);
      if (openCredit) {
        setLinkForCredit(false);
        setCreditOpen(true);
      }
    } catch (error) {
      const message = clientErrorMessage(error);
      if (openCredit) setLinkError(message);
      else toast.error(message);
    } finally {
      linkInFlight.current = false;
      setLinking(false);
    }
  }
  return {
    data,
    overlayOpen: editing || linkForCredit || creditOpen || receivablesOpen,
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
        {data.canReceive && financeScope && (
          <Button
            variant="ghost"
            className="min-h-11 w-full justify-start gap-3 whitespace-normal text-left"
            onClick={() => choose(data.clientId ? () => setCreditOpen(true) : selectClientForCredit)}
          >
            <CalendarClock aria-hidden="true" className="size-5 shrink-0" />
            Venda a prazo / convênio
          </Button>
        )}
        {data.clientId && data.canReceive && financeScope && (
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
        {linkForCredit && order && financeScope && (
          <OperationalDialog open title="Vincular cliente para vender a prazo" busy={linking}
            onClose={() => { if (!linking) setLinkForCredit(false); }}>
            <p className="mb-3">Selecione um cliente existente ou cadastre um novo para vincular a este pedido.</p>
            <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível consultar os clientes. Confira o acesso à unidade e abra a opção novamente.</p>}>
              <CustomerPicker unit={unit} delivery value={null} showHeading={false} selectAfterCreate
                disabled={linking} onChange={(client) => void saved(client, true)} />
            </OperationalActionReadBoundary>
            {linkError && <p role="alert">{linkError}</p>}
          </OperationalDialog>
        )}
        {creditOpen && order && financeScope && (
          <OperationalActionReadBoundary fallback={
            <OperationalDialog open title="Venda a prazo" onClose={() => setCreditOpen(false)}>
              <p role="alert">Não foi possível consultar as condições deste pedido. Confira o vínculo do cliente e o acesso à unidade.</p>
            </OperationalDialog>
          }>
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
              onSelectCustomer={!data?.clientId ? selectClientForCredit : undefined}
            />
          </OperationalActionReadBoundary>
        )}
        {receivablesOpen && data?.clientId && financeScope && (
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
