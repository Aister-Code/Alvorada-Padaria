import type { FunctionReturnType } from "convex/server";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { FinanceScope } from "./PaymentControl";
import { EditIconButton } from "@/components/ui/EditIconButton";
import { useOrderCardControls, useOrderCardDirectAction } from "../catalog/_components/OrderSummaryCard";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import {
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
  catalogReadingTextClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { catalogContactFieldClassName } from "../catalog/_components/CatalogContactFields";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { CustomerAddressFields } from "../clientes/CustomerAddressFields";
import {
  defaultClientCity,
  defaultClientUf,
  defaultClientCep,
  type ClientAddress,
} from "@/convex/clients/contracts";
const newAddress = (): ClientAddress => ({
  id: clientRequestId(),
  logradouro: "",
  numero: "",
  bairro: "",
  complemento: "",
  referencia: "",
  cidade: defaultClientCity,
  uf: defaultClientUf,
  cep: defaultClientCep,
  locationConfirmed: false,
});
export function OrderFulfillmentControl({
  scope,
  order,
}: {
  scope: FinanceScope;
  order: BasketOrder;
}) {
  const card = useOrderCardControls();
  return scope.unit === "matriz" && !card?.deliveryAddressProvided ? (
    <Control
      key={`${scope.credential}:${scope.unit}:${JSON.stringify(order)}`}
      scope={{ ...scope, unit: "matriz" }}
      order={order}
    />
  ) : null;
}
function Control({
  scope,
  order,
}: {
  scope: FinanceScope & { unit: "matriz" };
  order: BasketOrder;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const data = useQuery(api.operations.changes.detail, { ...scope, order });
  useOrderCardDirectAction("fulfillment", Boolean(data?.canChangeFulfillment && data.fulfillmentOptions?.eligible && !busy));
  if (!data?.canChangeFulfillment || !data.fulfillmentOptions?.eligible)
    return null;
  return (
    <>
      <EditIconButton
        label="Alterar entrega"
        disabled={busy}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      />
      <OperationalDialog
        open={open}
        title="Alterar entrega"
        busy={busy}
        onClose={() => !busy && setOpen(false)}
      >
        <FulfillmentForm
          scope={scope}
          order={order}
          initial={data.fulfillmentOptions}
          onBusyChange={setBusy}
        />
      </OperationalDialog>
    </>
  );
}
export function FulfillmentForm({
  scope,
  order,
  initial,
  onBusyChange,
  target,
  onSaved,
  beforeSave,
}: {
  scope: FinanceScope & { unit: "matriz" };
  order: BasketOrder;
  onBusyChange: (busy: boolean) => void;
  target?: "delivery" | "pickup";
  onSaved?: (state: "approved" | "pending" | "rejected") => void;
  beforeSave?: () => void;
  initial: NonNullable<
    FunctionReturnType<
      typeof api.operations.changes.detail
    >["fulfillmentOptions"]
  >;
}) {
  const [choice, setChoice] = useState<{
      fulfillment: "delivery" | "pickup";
      addressId: string | null;
    }>({
      fulfillment: target ?? initial.current,
      addressId: initial.addressId ?? initial.addresses[0]?.id ?? null,
    }),
    [busy, setBusy] = useState(false),
    flight = useRef(false),
    pending = useRef<{ signature: string; id: string } | null>(null);
  useEffect(() => {
    onBusyChange(busy);
    return () => onBusyChange(false);
  }, [busy, onBusyChange]);
  const [registering, setRegistering] = useState(
    target !== "pickup" && initial.addresses.length === 0,
  );
  const [address, setAddress] = useState(newAddress);
  const changed =
    initial.feeMissing ||
    (target === "pickup" && initial.pickupTransfer) ||
    choice.fulfillment !== initial.current ||
    (choice.fulfillment === "delivery" &&
      choice.addressId !== initial.addressId);
  const missing = choice.fulfillment === "delivery" && !choice.addressId;
  const preview = useQuery(
    api.operations.changes.fulfillmentPreview,
    changed && !missing ? { ...scope, order, fulfillment: choice } : "skip",
  );
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  async function saveAddress() {
    if (flight.current) return;
    if (
      !address.logradouro.trim() ||
      !address.numero.trim() ||
      !address.bairro.trim()
    ) {
      feedback.show({
        kind: "error",
        message: "Preencha endereço, número e bairro.",
      });
      return;
    }
    flight.current = true;
    setBusy(true);
    try {
      const result = await http.mutation(api.operations.changes.saveAddress, {
        ...scope,
        order,
        address,
        expectedVersion: initial.contextVersion,
      });
      setChoice({ ...choice, addressId: result.addressId });
      setRegistering(false);
      feedback.show({
        kind: "success",
        message: "Endereço cadastrado. Revise a entrega.",
      });
    } catch (error) {
      const code = error instanceof ConvexError ? String(error.data) : "";
      feedback.show({
        kind: "error",
        message:
          code === "change_conflict"
            ? "Cadastro atualizado. Revise antes de salvar."
            : code === "invalid_customer_data"
              ? "Confira o endereço e o cadastro de nome e celular do cliente."
              : "Não foi possível salvar. Tente novamente.",
      });
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  async function save() {
    if (!preview?.available || flight.current) return;
    const payload = {
      ...scope,
      order,
      input: preview.input,
      expectedFingerprint: preview.fingerprint,
      reason: "",
    };
    const signature = JSON.stringify(payload);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    const token = feedback.show({
      kind: "loading",
      message: "Atualizando entrega...",
    });
    try {
      beforeSave?.();
      const result = await http.mutation(api.operations.changes.save, {
        ...payload,
        operationId: pending.current.id,
      });
      feedback.show({
        kind: result.state === "approved" ? "success" : "info",
        message:
          result.state === "approved"
            ? "Entrega atualizada."
            : "Alteração enviada para autorização gerencial.",
      });
      onSaved?.(result.state);
    } catch (error) {
      const code = error instanceof ConvexError ? String(error.data) : "";
      feedback.show({
        kind: "error",
        message:
          code === "change_conflict"
            ? "Pedido atualizado. Feche e reabra para revisar."
            : code === "change_courier_settlement_required"
              ? "Regularize o acerto do entregador no Caixa antes de alterar a entrega."
              : "Não foi possível salvar. Tente novamente.",
      });
    } finally {
      feedback.clear(token);
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <div className={`space-y-3 ${catalogReadingTextClassName}`}>
      <fieldset disabled={busy} className="space-y-3">
        {!target && (
          <div role="group" aria-label="Forma de entrega">
            {(
              [
                ["delivery", "Entrega"],
                ["pickup", "Retirada no balcão"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="checkbox"
                aria-checked={choice.fulfillment === value}
                className={`flex w-full items-center gap-3 ${catalogChoiceRowClassName}`}
                onClick={() => setChoice({ ...choice, fulfillment: value })}
              >
                <CatalogChoiceMarker active={choice.fulfillment === value} />
                {label}
              </button>
            ))}
          </div>
        )}
        {choice.fulfillment === "delivery" && initial.addresses.length > 1 && (
          <label className="block">
            Endereço
            <select
              className={catalogContactFieldClassName}
              value={choice.addressId ?? ""}
              onChange={(e) =>
                setChoice({ ...choice, addressId: e.target.value || null })
              }
            >
              <option value="">Selecione o endereço</option>
              {initial.addresses.map((address) => (
                <option key={address.id} value={address.id}>
                  {address.logradouro}, {address.numero} · {address.bairro}
                </option>
              ))}
            </select>
          </label>
        )}
        {choice.fulfillment === "delivery" &&
          initial.addresses.length === 1 && (
            <p>
              {initial.addresses[0].logradouro}, {initial.addresses[0].numero} ·{" "}
              {initial.addresses[0].bairro}
            </p>
          )}
        {choice.fulfillment === "delivery" &&
          (registering ? (
            <div className="space-y-3">
              <h4 className="font-bold">Novo endereço</h4>
              <CustomerAddressFields
                address={address}
                onChange={(patch) => setAddress({ ...address, ...patch })}
              />
              <Button
                type="button"
                className="min-h-11 w-full"
                onClick={() => void saveAddress()}
              >
                Salvar endereço
              </Button>
              {initial.addresses.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setRegistering(false)}
                >
                  Voltar aos endereços
                </Button>
              )}
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              onClick={() => {
                setAddress(newAddress());
                setRegistering(true);
              }}
            >
              Cadastrar novo endereço
            </Button>
          ))}
        {preview?.available && (
          <div aria-live="polite">
            <p>
              Taxa de entrega · {formatCheckoutMoney(preview.deliveryCents)}
            </p>
            <p className="font-bold">
              Total do pedido · {formatCheckoutMoney(preview.totalCents)}
            </p>
          </div>
        )}
        {preview && !preview.available && (
          <p role="alert">
            {preview.error === "change_courier_settlement_required"
              ? "Regularize o acerto do entregador no Caixa antes de alterar a entrega."
              : "Revise a modalidade e selecione um endereço cadastrado completo."}
          </p>
        )}
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={
            busy ||
            (registering && choice.fulfillment === "delivery") ||
            !preview?.available ||
            !changed ||
            missing
          }
          onClick={() => void save()}
        >
          {busy
            ? "Salvando..."
            : preview?.available && preview.canSaveDirect
              ? target
                ? "Transferir atendimento"
                : "Salvar entrega"
              : "Solicitar alteração"}
        </Button>
      </fieldset>
      {feedback.node}
    </div>
  );
}
