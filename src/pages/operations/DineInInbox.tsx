import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "convex/react";
import { ServiceElapsedHistory } from "../catalog/_components/ServiceCommunication";
import { QrCode } from "lucide-react";
import { OperatorContext } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { useClientRequests } from "../clientes/clientRequests";
import { HistoryGroup, HistoryRecord } from "./OperationalHistory";
import { dineInRefs } from "./dineInReferences";
import { dineInError } from "./dineInPresentation";
import type { BasketOrder } from "@/convex/operations/basketContracts";
const InboxContext = createContext<{ count: number; open: () => void } | null>(
  null,
);
export function DineInInboxProvider({ children }: { children: ReactNode }) {
  const access = useContext(OperatorContext);
  return access?.credential ? (
    <AuthenticatedInbox credential={access.credential}>
      {children}
    </AuthenticatedInbox>
  ) : (
    children
  );
}
function AuthenticatedInbox({
  credential,
  children,
}: {
  credential: string;
  children: ReactNode;
}) {
  const rows = useQuery(dineInRefs.inbox, { credential }),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    seen = useRef(new Set<string>()),
    flight = useRef(false),
    http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  useEffect(() => {
    if (!rows) return;
    const fresh = rows.filter((r) => !seen.current.has(r.id));
    rows.forEach((r) => seen.current.add(r.id));
    if (fresh.length)
      feedback.show({
        kind: "success",
        message: `Novo pedido pelo QR · ${fresh[0].label} · ${fresh[0].consumption}`,
        action: {
          label: "Conferir",
          run: async () => {
            setOpen(true);
            return {
              kind: "success",
              message: "Confira os itens antes de encaminhar ao preparo.",
            };
          },
        },
      });
  }, [rows, feedback]);
  async function decide(
    id: NonNullable<typeof rows>[number]["id"],
    accept: boolean,
  ) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(dineInRefs.decide, {
        credential,
        unit: "matriz",
        requestId: id,
        accept,
      });
      feedback.show({
        kind: "success",
        message: accept
          ? "Pedido confirmado e encaminhado ao preparo."
          : "Solicitação não confirmada.",
      });
    } catch (e) {
      setError(dineInError(e));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <InboxContext.Provider
      value={{ count: rows?.length ?? 0, open: () => setOpen(true) }}
    >
      {children}
      {feedback.node}
      <OperationalDialog
        open={open}
        title="Pedidos pelo QR"
        busy={busy}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
      >
        {!rows ? (
          <p role="status">Carregando solicitações...</p>
        ) : !rows.length ? (
          <p>Nenhuma solicitação pendente para você.</p>
        ) : (
          <div className="space-y-4">
            {rows.map((row) => (
              <section
                key={row.id}
                className="space-y-3 rounded-xl border border-border p-3"
              >
                <h3 className="font-bold">
                  {row.label} · {row.consumption}
                </h3>
                <time className="text-sm">
                  {new Date(row.createdAt).toLocaleString("pt-BR")}
                </time>
                <ul className="divide-y divide-border">
                  {row.items.map((item, i) => (
                    <li className="py-3" key={i}>
                      <div className="flex justify-between gap-3">
                        <strong>
                          {item.quantity} × {item.name}
                        </strong>
                        <span className="shrink-0">
                          {money(item.totalCents)}
                        </span>
                      </div>
                      {item.note && <p>{item.note}</p>}
                    </li>
                  ))}
                </ul>
                <p className="flex justify-between font-bold">
                  <span>Total solicitado</span>
                  <span>{money(row.totalCents)}</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => void decide(row.id, false)}
                  >
                    Não confirmar
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() => void decide(row.id, true)}
                  >
                    Confirmar pedido
                  </Button>
                </div>
              </section>
            ))}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </OperationalDialog>
    </InboxContext.Provider>
  );
}
export function DineInInboxButton() {
  const inbox = useContext(InboxContext);
  if (!inbox) return null;
  return (
    <Button
      variant="ghost"
      className="min-h-11 justify-start gap-3"
      onClick={inbox.open}
    >
      <QrCode className="size-5" aria-hidden="true" />
      Pedidos pelo QR{inbox.count > 0 ? ` · ${inbox.count}` : ""}
    </Button>
  );
}
export function DineInHistory({
  credential,
  unit,
  order,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
}) {
  const rows = useQuery(dineInRefs.history, { credential, unit, order });
  if (!rows?.length) return null;
  return (
    <HistoryGroup
      as="ol"
      aria-label="Consumos e pagamentos por itens"
      className="space-y-3"
    >
      {rows.map((row) => (
        <HistoryRecord
          as="li"
          key={row._id}
          eventKey={`dine-in:${row._id}`}
          at={row.at}
          className="border-l-2 border-orange-600 pl-3"
        >
          <p className="font-semibold">{row.summary}</p>
          {row.fact && <p>{row.fact.actor.name}</p>}
          <time>{new Date(row.at).toLocaleString("pt-BR")}</time>
          {row.action === "qr_requested" && (
            <ServiceElapsedHistory at={row.at} label="Solicitação enviada há" />
          )}
        </HistoryRecord>
      ))}
    </HistoryGroup>
  );
}
