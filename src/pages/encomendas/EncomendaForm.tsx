import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Plus, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { BagInput } from "@/convex/catalog/bagContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import CustomerPicker from "../clientes/CustomerPicker";
import {
  clientRequestId,
  useClientRequests,
  type ClientSummary,
} from "../clientes/clientRequests";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalProductPicker } from "../catalog/_components/OperationalProductPicker";
import { OperationalCatalogLayer } from "../catalog/_components/OperationalCatalogLayer";
import { CatalogPanelHeader } from "../catalog/_components/CatalogPanelHeader";
import { OperationalItemCard } from "../catalog/_components/OperationalItemCard";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import { encomendaCreate, encomendaQuote } from "./api";

type Scope = { credential: string; unit: string };
function defaultDue() {
  const shifted = new Date(Date.now() - 4 * 3600000 + 86400000);
  return `${shifted.toISOString().slice(0, 10)}T12:00`;
}
export function EncomendaForm({
  scope,
  onClose,
  onSaved,
}: {
  scope: Scope;
  onClose: () => void;
  onSaved: (id: Id<"pedidos">, dueAt: number) => void;
}) {
  const [client, setClient] = useState<ClientSummary | null>(null),
    [due, setDue] = useState(defaultDue),
    [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("pickup"),
    [addressId, setAddressId] = useState("");
  const [details, setDetails] = useState({
    flavors: "",
    measure: "",
    decoration: "",
    note: "",
  });
  const [items, setItems] = useState<BagInput[]>([]),
    [quoted, setQuoted] = useState<FunctionReturnType<typeof encomendaQuote>>(
      [],
    ),
    [productsOpen, setProductsOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    lock = useRef(false),
    intent = useRef<{ signature: string; requestId: string } | null>(null);
  const contact = useQuery(
    api.clients.manage.deliveryContact,
    client ? { ...scope, clientId: client._id } : "skip",
  );
  const addresses = contact?.addresses.filter((a) => a.locationConfirmed) ?? [];
  const selectedAddress = addresses.length === 1 ? addresses[0].id : addressId;
  const dueAt = Date.parse(`${due}:00-04:00`);
  async function save() {
    if (lock.current || !client) return;
    if (
      !Number.isFinite(dueAt) ||
      dueAt <= Date.now() ||
      !items.length ||
      (fulfillment === "delivery" && !selectedAddress)
    ) {
      feedback.show({
        kind: "error",
        message: "Confira cliente, prazo, produtos e endereço.",
      });
      return;
    }
    lock.current = true;
    setBusy(true);
    const payload = {
        ...scope,
        clientId: client._id,
        dueAt,
        details,
        items,
        fulfillment,
        ...(fulfillment === "delivery" ? { addressId: selectedAddress } : {}),
      },
      signature = JSON.stringify(payload);
    if (intent.current?.signature !== signature)
      intent.current = { signature, requestId: clientRequestId() };
    try {
      const result = await http.mutation(encomendaCreate, {
        ...payload,
        requestId: intent.current.requestId,
      });
      feedback.show({ kind: "success", message: "Encomenda salva." });
      onSaved(result.pedidoId, dueAt);
    } catch (error) {
      feedback.show({
        kind: "error",
        message: operationalSaveErrorMessage(error),
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <OperationalDialog
        open
        title="Nova encomenda"
        busy={busy || productsOpen}
        onClose={onClose}
        footer={
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={onClose}
              disabled={busy}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-11 flex-1 whitespace-normal font-bold"
              disabled={busy || !client || !items.length}
              onClick={() => void save()}
            >
              {busy ? "Salvando..." : "Salvar encomenda"}
            </Button>
          </div>
        }
      >
        <div className={`min-w-0 space-y-4 ${catalogReadingTextClassName}`}>
          <CustomerPicker
            unit={scope.unit}
            delivery
            value={client}
            disabled={busy}
            onChange={(value) => {
              setClient(value);
              setAddressId("");
            }}
          />
          <label className="block space-y-1 font-bold">
            Data e hora
            <Input
              type="datetime-local"
              aria-label="Data e hora da encomenda"
              value={due}
              disabled={busy}
              onChange={(e) => setDue(e.target.value)}
              className={catalogContactFieldClassName}
            />
          </label>
          <label className="block space-y-1 font-bold">
            Entrega ou retirada
            <select
              value={fulfillment}
              aria-label="Entrega ou retirada"
              disabled={busy}
              onChange={(e) =>
                setFulfillment(e.target.value as typeof fulfillment)
              }
              className={`${catalogContactFieldClassName} min-h-12 w-full`}
            >
              <option value="pickup">Retirada no balcão</option>
              {scope.unit === "matriz" && (
                <option value="delivery">Entrega</option>
              )}
            </select>
          </label>
          {fulfillment === "delivery" &&
            (addresses.length > 1 ? (
              <label className="block space-y-1 font-bold">
                Endereço
                <select
                  aria-label="Endereço de entrega"
                  value={addressId}
                  onChange={(e) => setAddressId(e.target.value)}
                  className={`${catalogContactFieldClassName} min-h-12 w-full`}
                >
                  <option value="">Selecionar endereço</option>
                  {addresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.logradouro}, {a.numero} · {a.bairro}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p>
                {addresses[0]
                  ? `${addresses[0].logradouro}, ${addresses[0].numero} · ${addresses[0].bairro}`
                  : "Cadastre um endereço confirmado no cliente para entrega."}
              </p>
            ))}
          <section className="space-y-2" aria-label="Produtos da encomenda">
            <h3 className="font-extrabold">Produtos</h3>
            {quoted.map((item, index) => (
              <OperationalItemCard
                key={item.itemKey}
                item={item}
                showPrice
                actions={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    className="size-11"
                    aria-label={`Retirar ${item.name} da nova encomenda`}
                    onClick={() => {
                      setItems((rows) => rows.filter((_, i) => i !== index));
                      setQuoted((rows) => rows.filter((_, i) => i !== index));
                    }}
                  >
                    <Trash2 aria-hidden className="size-5" />
                  </Button>
                }
              />
            ))}
            <Button
              type="button"
              variant="outline"
              className="min-h-11 whitespace-normal"
              disabled={busy}
              onClick={() => setProductsOpen(true)}
            >
              <Plus aria-hidden className="size-5" />
              Adicionar produto
            </Button>
          </section>
          <InlineOrderSection title="Especificações" defaultOpen>
            {(
              [
                ["flavors", "Sabores"],
                ["measure", "Peso / unidades"],
                ["decoration", "Decoração"],
                ["note", "Observações"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block space-y-1 font-bold">
                {label}
                <Textarea
                  aria-label={label}
                  maxLength={2000}
                  value={details[key]}
                  disabled={busy}
                  onChange={(e) =>
                    setDetails((current) => ({
                      ...current,
                      [key]: e.target.value,
                    }))
                  }
                  className={`${catalogContactFieldClassName} min-h-20`}
                />
              </label>
            ))}
          </InlineOrderSection>
        </div>
      </OperationalDialog>
      {productsOpen && (
        <OperationalCatalogLayer
          title="Adicionar produto"
          onClose={() => setProductsOpen(false)}
        >
          {() => (
            <div className="mx-auto flex h-[var(--operational-editor-height,100dvh)] max-w-md flex-col bg-[#fffdfa] text-[#171b12] dark:bg-[#171711] dark:text-[#f7eadf]">
              <CatalogPanelHeader
                title="Adicionar produto"
                onBack={() => setProductsOpen(false)}
                backLabel="Voltar à encomenda"
              />
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                <OperationalProductPicker
                  successMessage={null}
                  onInclude={async (additional) => {
                    const merged = [
                        ...items,
                        ...additional.map((item) => ({
                          ...item,
                          itemKey: clientRequestId(),
                        })),
                      ],
                      quote = await http.query(encomendaQuote, {
                        ...scope,
                        items: merged,
                      });
                    setItems(merged);
                    setQuoted(quote);
                    setProductsOpen(false);
                  }}
                />
              </div>
            </div>
          )}
        </OperationalCatalogLayer>
      )}
      {feedback.node}
    </>
  );
}
