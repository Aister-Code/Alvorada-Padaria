/* eslint-disable react-refresh/only-export-components -- QR-only catalog context is shared with its checkout. */
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "convex/react";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { maskBrazilianPhone } from "@/lib/brazilianPhone";
import type { BagInput } from "@/convex/catalog/bagContracts";
import { recipe } from "@/convex/catalog/preparationRecipe";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import type { Product } from "./ProductSheet";
import { OrderItemCard } from "./OrderItemCard";
import { toCheckoutBag } from "./checkoutBag";
import { CatalogChoiceMarker } from "./CatalogChoicePrimitives";
import { OperationalDialog } from "../../dashboard/_components/OperationalDialog";
import { useClientRequests } from "../../clientes/clientRequests";
import { dineInRefs } from "../../operations/dineInReferences";
import {
  dineInError,
  dineInField,
  dineInKey,
} from "../../operations/dineInPresentation";
import { ServiceDot, useServiceClock } from "./OrderServiceIndicator";
import {
  ServicePriorityCard,
  ServiceStageCounts,
  ServiceItemProgress,
} from "./ServiceCommunication";
import {
  guestCredential,
  pendingGuestSubmission,
  saveGuestSubmission,
  clearGuestSubmission,
} from "./dineInGuestClient";
const GuestContext = createContext<{
  token: string;
  credential: string;
  openOrders: (preparing?: boolean) => void;
} | null>(null);
export const useDineInGuest = () => useContext(GuestContext);
export function DineInGuestProvider({ children }: { children: ReactNode }) {
  const [token] = useState(() =>
    new URLSearchParams(window.location.search).get("local"),
  );
  return token && /^[a-f0-9]{64}$/.test(token) ? (
    <GuestSession token={token}>{children}</GuestSession>
  ) : (
    children
  );
}
function GuestSession({
  token,
  children,
}: {
  token: string;
  children: ReactNode;
}) {
  const [credential] = useState(() => guestCredential(token)),
    [orders, setOrders] = useState(false);
  const [preparing, setPreparing] = useState(false);
  return (
    <GuestContext.Provider
      value={{ token, credential, openOrders: (confirmed = false) => { setPreparing(confirmed); setOrders(true); } }}
    >
      {children}
      {orders && (
        <GuestOrders
          token={token}
          credential={credential}
          preparing={preparing}
          onClose={() => setOrders(false)}
        />
      )}
    </GuestContext.Provider>
  );
}
export function DineInGuestBanner() {
  const guest = useDineInGuest();
  return guest ? <GuestBanner {...guest} /> : null;
}
function GuestBanner({
  token,
  credential,
  openOrders,
}: {
  token: string;
  credential: string;
  openOrders: () => void;
}) {
  const data = useQuery(dineInRefs.guestRead, { token, credential });
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
      <div className="flex items-center gap-2">
        <QrCode className="size-5" aria-hidden="true" />
        <strong>{data?.label ?? "Atendimento pelo QR"}</strong>
        {data?.name && <span>· {data.name}</span>}
        {data?.summary && (
          <ServiceDot summary={data.summary} onClick={() => openOrders()} />
        )}
      </div>
      <Button variant="outline" onClick={() => openOrders()}>
        {data?.name ? "Meus pedidos" : "Como funciona"}
      </Button>
    </div>
  );
}
function GuestOrders({
  token,
  credential,
  preparing,
  onClose,
}: {
  token: string;
  credential: string;
  preparing: boolean;
  onClose: () => void;
}) {
  const data = useQuery(dineInRefs.guestRead, { token, credential }),
    http = useClientRequests(),
    [alias, setAlias] = useState(""),
    [editing, setEditing] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    now = useServiceClock(data?.summary?.serverNow ?? 0);
  return (
    <OperationalDialog open title="Meu consumo" onClose={onClose} busy={busy}>
      {preparing && <p role="status" className="rounded-lg bg-primary/10 p-3 font-medium">A cozinha recebeu seu pedido e já está preparando.</p>}
      {!data ? (
        <p role="status">Carregando consumo...</p>
      ) : (
        <div className="space-y-3">
          <h3 className="font-bold">
            {data.label}
            {data.name ? ` · ${data.name}` : ""}
          </h3>
          {data.orderNumber && (
            <p className="font-bold">Pedido {data.orderNumber}</p>
          )}
          {!data.name ? (
            <p>
              Escolha os itens e envie o pedido. Seu consumo será identificado
              automaticamente, sem exigir nome ou celular. {data.automatic
                ? "Seu pedido segue direto para a cozinha."
                : "O atendente confirma antes do preparo."}
            </p>
          ) : (
            <>
              {data.closed && <p>Este atendimento foi encerrado.</p>}
              <Button
                variant="outline"
                onClick={() => {
                  setEditing(!editing);
                  setAlias("");
                }}
              >
                Nome (opcional)
              </Button>
              {editing && (
                <div className="space-y-2">
                  <label>
                    Como prefere ser chamado?
                    <input
                      maxLength={60}
                      className={dineInField}
                      value={alias}
                      disabled={busy}
                      onChange={(e) => setAlias(e.target.value)}
                    />
                  </label>
                  <Button
                    disabled={busy || data.closed}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await http.mutation(dineInRefs.alias, {
                          token,
                          credential,
                          name: alias,
                        });
                        setEditing(false);
                      } catch (e) {
                        setError(dineInError(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Salvar nome
                  </Button>
                </div>
              )}
              {data.summary && (
                <>
                  <ServicePriorityCard summary={data.summary} now={now} />
                  <ServiceStageCounts summary={data.summary} />
                </>
              )}
              {data.requests
                .filter((r) => r.state !== "accepted")
                .map((r) =>
                  r.state === "pending" ? (
                    <div key={r.id}>
                      {r.items.map((item, index) => (
                        <ServiceItemProgress
                          key={index}
                          name={item.name}
                          quantity={item.quantity}
                          timer={{
                            stage: "requested",
                            startedAt: r.createdAt,
                            dueAt:
                              data.summary?.timers.find((t) => t.key === r.id)
                                ?.dueAt ?? null,
                          }}
                          now={now}
                          showTiming={
                            data.items.length +
                              data.requests.filter((r) => r.state === "pending")
                                .length >
                            1
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <section
                      key={r.id}
                      className="space-y-1 rounded-xl border border-border p-3"
                    >
                      <strong>Não confirmado</strong>
                      <p>
                        {r.items
                          .map((i) => `${i.quantity} × ${i.name}`)
                          .join(" · ")}
                      </p>
                      {r.reason && <p>{r.reason}</p>}
                    </section>
                  ),
                )}
              {data.items.map((i) => (
                <ServiceItemProgress
                  key={i.key}
                  name={i.name}
                  quantity={i.quantity}
                  saleUnit={i.saleUnit}
                  timer={i}
                  now={now}
                  servedQuantity={i.servedQuantity}
                  showTiming={
                    data.items.length +
                      data.requests.filter((r) => r.state === "pending")
                        .length >
                    1
                  }
                >
                  {i.details.map((d, n) => (
                    <p className="text-sm" key={n}>
                      {d}
                    </p>
                  ))}
                </ServiceItemProgress>
              ))}
              <p className="text-sm">
                Cada celular acompanha apenas os itens enviados neste consumo. O
                pagamento pode ser conferido com o atendente.
              </p>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </OperationalDialog>
  );
}
type CartItem = { product: Product; quantity: number };
export function DineInGuestCheckout({
  open,
  items,
  onClose,
  onSent,
  onEdit,
  onRemove,
}: {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onSent: (items: BagInput[]) => void;
  onEdit: (item: CartItem) => void;
  onRemove: (key: string) => void;
}) {
  const guest = useDineInGuest();
  return guest && open ? (
    <GuestCheckout
      {...guest}
      items={items}
      onClose={onClose}
      onSent={onSent}
      onEdit={onEdit}
      onRemove={onRemove}
    />
  ) : null;
}
function GuestCheckout({
  token,
  credential,
  openOrders,
  items,
  onClose,
  onSent,
  onEdit,
  onRemove,
}: NonNullable<ReturnType<typeof useDineInGuest>> & {
  items: CartItem[];
  onClose: () => void;
  onSent: (items: BagInput[]) => void;
  onEdit: (item: CartItem) => void;
  onRemove: (key: string) => void;
}) {
  const [pending, setPending] = useState(() =>
    pendingGuestSubmission(token, credential),
  );
  const inputs = useMemo(() => {
    try {
      return toCheckoutBag(items);
    } catch {
      return null;
    }
  }, [items]);
  const quote = useQuery(
      dineInRefs.guestPreview,
      (pending?.items ?? inputs)?.length
        ? { token, credential, items: pending?.items ?? inputs! }
        : "skip",
    ),
    location = useQuery(dineInRefs.publicLocation, { token });
  const http = useClientRequests(),
    [alias, setAlias] = useState(""),
    [notify, setNotify] = useState(false),
    [phone, setPhone] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    flight = useRef(false),
    [reviewed, setReviewed] = useState("");
  const shownInputs = pending?.items ?? inputs;
  const optIn = Boolean(notify && location?.whatsappAvailable);
  const validPhone = /^\d{10,11}$/.test(phone.replace(/\D/g, ""));
  async function submit() {
    if (flight.current || (!pending && (!quote || !inputs || (optIn && !validPhone)))) return;
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      const args = pending ?? {
        token,
        credential,
        operationId: dineInKey(),
        expectedConditionsHash: quote!.conditionsHash,
        items: inputs!.map((i) => ({
          ...i,
          expectedUnitCents: quote!.items.find((r) => r.itemKey === i.itemKey)!
            .unitCents,
        })),
        ...(alias.trim() ? { alias: alias.trim() } : {}),
        ...(optIn ? { whatsappOptInPhone: phone } : {}),
      };
      saveGuestSubmission(args);
      setPending(args);
      const result = await http.mutation(dineInRefs.guestSubmit, args);
      clearGuestSubmission(token, credential);
      setPending(null);
      onSent(args.items);
      onClose();
      openOrders(result?.preparing);
    } catch (e) {
      if (typeof e === "object" && e && "data" in e) {
        clearGuestSubmission(token, credential);
        setPending(null);
      }
      setError((e as { data?: string })?.data === "dine_in_whatsapp_phone_invalid"
        ? "Confira o telefone ou desmarque o aviso pelo WhatsApp."
        : dineInError(e));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title="Conferir pedido"
      subtitle={location?.label}
      busy={busy}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <Button
          className="min-h-11 w-full font-bold"
          disabled={
            busy ||
            (!pending &&
              ((optIn && !validPhone) || !inputs?.length ||
                !quote ||
                quote.issues.length > 0 ||
                (!pending &&
                  quote.priceChanged &&
                  reviewed !== quote.conditionsHash)))
          }
          onClick={() => void submit()}
        >
          {pending ? "Tentar envio novamente" : location?.automatic ? "Enviar à cozinha" : "Enviar ao atendente"}
        </Button>
      }
    >
      <div className="space-y-3">
        {!shownInputs ? (
          <p role="alert">Revise as opções dos itens antes de enviar.</p>
        ) : !shownInputs.length ? (
          <p>Sua sacola está vazia.</p>
        ) : !quote ? (
          <p role="status">Conferindo cardápio...</p>
        ) : (
          <>
            {quote.items.map((item) => {
              const r = recipe(item),
                cart = items.find(
                  (c) =>
                    String(c.product.cartKey ?? c.product._id) === item.itemKey,
                );
              return (
                <OrderItemCard
                  key={item.itemKey}
                  name={item.name}
                  quantity={item.quantity}
                  saleUnit={item.saleUnit}
                  totalCents={item.totalCents}
                  note={r.note}
                  composition={[]}
                  size={r.size}
                  border={r.border}
                  sections={r.sections}
                  review
                  onEdit={
                    !busy && !pending && cart ? () => onEdit(cart) : undefined
                  }
                  actions={
                    !busy && !pending ? (
                      <Button
                        variant="ghost"
                        onClick={() => onRemove(item.itemKey)}
                      >
                        Remover item
                      </Button>
                    ) : undefined
                  }
                />
              );
            })}
            {quote.issues.map((issue, i) => (
              <p role="alert" key={i}>
                {issue.productName} · Revise a disponibilidade e as opções no
                cardápio.
              </p>
            ))}
            {quote.priceChanged && reviewed !== quote.conditionsHash && (
              <Button
                variant="outline"
                onClick={() => setReviewed(quote.conditionsHash)}
              >
                Conferi os preços atualizados
              </Button>
            )}
            <p className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span>{money(quote.subtotalCents ?? 0)}</span>
            </p>
            <label className="block">
              Nome (opcional)
              <input
                maxLength={60}
                value={alias}
                disabled={busy || Boolean(pending)}
                className={dineInField}
                onChange={(e) => setAlias(e.target.value)}
              />
            </label>
            {location?.whatsappAvailable && !pending && <div className="space-y-2">
              <Button type="button" variant="ghost" role="checkbox" aria-checked={notify} disabled={busy}
                className="h-auto min-h-11 justify-start gap-2 whitespace-normal px-0 text-left" onClick={() => setNotify(!notify)}>
                <CatalogChoiceMarker active={notify} disabled={busy} />
                Quero receber o aviso de preparo pelo WhatsApp
              </Button>
              {notify && <label className="block">
                Celular (DDD)
                <input type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(99) 99999-9999"
                  value={phone} className={dineInField} disabled={busy} onChange={event => setPhone(maskBrazilianPhone(event.target.value))} />
              </label>}
            </div>}
            <p className="text-sm">
              {location?.automatic ? "Os itens seguem direto para a cozinha." : "O atendente confirma os itens antes do preparo."}
              {" Cada celular recebe um código de consumo automaticamente."}
            </p>
          </>
        )}
        {pending && (
          <p role="status">
            Confira o resultado reenviando a mesma solicitação. Isso evita
            duplicar o pedido.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </OperationalDialog>
  );
}
