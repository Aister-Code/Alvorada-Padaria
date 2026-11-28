import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { useEffect, useRef, useState } from "react";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as ChangesApi from "@/convex/operations/changes";
type Endpoints = ApiFromModules<{ changes: typeof ChangesApi }>["changes"];
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { saleTotalCents } from "@/convex/catalog/saleQuantity";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import { useClientRequests, clientRequestId } from "../clientes/clientRequests";
import { OrderChangeEditor } from "./OrderChanges";
import type { FinanceScope } from "./PaymentControl";
import {
  RemovalRequesterChoices,
  removalRequesterReason,
  type RemovalRequester,
} from "./OrderItemRemovalDialog";

type Details = FunctionReturnType<Endpoints["detail"]>;
const saveRef = makeFunctionReference<
  "mutation",
  FunctionArgs<Endpoints["save"]>,
  FunctionReturnType<Endpoints["save"]>
>("operations/changes:save");

export function OrderItemRemoval({
  scope,
  order,
  data,
  itemKey,
  onClose,
}: {
  scope: FinanceScope & { unit: "matriz" };
  order: BasketOrder;
  data: Details;
  itemKey: string;
  onClose: () => void;
}) {
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const [busy, setBusy] = useState(false),
    [replace, setReplace] = useState(false);
  const [requester, setRequester] = useState<RemovalRequester | null>(null);
  const flight = useRef(false),
    mounted = useRef(true),
    pending = useRef<{ signature: string; id: string } | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const item = data.items.find((item) => item.key === itemKey);
  if (!item || data.cancelled || !data.canRemoveItems) return null;
  const last = data.items.filter((item) => item.quantity > 0).length === 1;
  if (last) return null;
  async function remove() {
    if (flight.current || last || !requester) return;
    const input = {
      lines: data.items.map((item) => ({
        key: item.key,
        quantity: item.key === itemKey ? 0 : item.quantity,
        unitCents: item.unitCents,
        note: item.note,
      })),
      additions: [],
      additionPrices: [],
    };
    const reason = removalRequesterReason([requester]);
    const signature = JSON.stringify([data.fingerprint, input, reason]);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    try {
      const result = await http.mutation(saveRef, {
        ...scope,
        order,
        input,
        reason,
        expectedFingerprint: data.fingerprint,
        operationId: pending.current.id,
      });
      if (!mounted.current) return;
      feedback.show({
        kind: result.state === "approved" ? "success" : "info",
        message:
          result.state === "approved"
            ? "Item excluído do pedido."
            : "Exclusão enviada para autorização.",
      });
      onClose();
    } catch (error) {
      if (mounted.current)
        feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(error),
        });
    } finally {
      flight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  if (replace)
    return (
      <OrderChangeEditor
        scope={scope}
        order={order}
        initial={data}
        current={data}
        initialAction="add"
        removeItemKey={itemKey}
        onClose={onClose}
      />
    );
  return (
    <>
      <OperationalDialog
        open
        title={last ? "Substituir item" : "Excluir item"}
        onClose={onClose}
        busy={busy}
        footer={
          <Button
            className="min-h-11 w-full"
            disabled={busy || !requester}
            onClick={() => (last ? setReplace(true) : void remove())}
          >
            {busy
              ? "Salvando..."
              : last
                ? "Escolher substituto"
                : data.canRemoveDirect
                  ? "Confirmar exclusão"
                  : "Solicitar exclusão"}
          </Button>
        }
      >
        <p className={`font-bold ${catalogReadingTextClassName}`}>
          {item.name}
        </p>
        <p className={catalogReadingTextClassName}>
          {formatItemQuantity(
            item.quantity,
            item.saleUnit ?? item.configuration?.saleUnit,
          )}{" "}
          ·{" "}
          {formatPaymentCents(
            saleTotalCents(
              item.unitCents,
              item.quantity,
              item.saleUnit ?? item.configuration?.saleUnit,
            ),
          )}
        </p>
        {last && (
          <p className={catalogReadingTextClassName}>
            Adicione o substituto antes de salvar. Para encerrar o pedido, use
            Cancelar pedido.
          </p>
        )}
        <RemovalRequesterChoices
          selected={requester}
          onSelect={setRequester}
          disabled={busy}
        />
      </OperationalDialog>
      {feedback.node}
    </>
  );
}
