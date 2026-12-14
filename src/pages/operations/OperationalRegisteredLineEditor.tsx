import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import {
  OperationalSaleLineDialog,
  type OperationalSaleLine,
} from "../catalog/_components/OperationalSaleReceipt";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";

export function OperationalRegisteredLineEditor({
  scope,
  pedidoId,
  line,
  onClose,
  itemDetails,
}: {
  scope: { credential: string; unit: string };
  pedidoId: Id<"pedidos">;
  line: OperationalSaleLine;
  onClose: () => void;
  itemDetails?: ReactNode;
}) {
  const card = useOrderCardControls();
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const current = useQuery(api.operations.changes.detail, {
    ...scope,
    unit: "matriz",
    mode: "atendimento",
    order: { kind: "presencial", pedidoId },
  });
  const pinned = useRef<FunctionReturnType<
    typeof api.operations.changes.detail
  > | null>(null);
  if (!pinned.current && current) pinned.current = current;
  const [pending, setPending] = useState<{
    signature: string;
    id: string;
  } | null>(null);
  if (!pinned.current)
    return (
      <OperationalDialog open title="Editar item" onClose={onClose}>
        <p role="status">Carregando...</p>
      </OperationalDialog>
    );
  const initial = pinned.current;
  async function save(quantity: number, note: string, reason = "") {
    if (scope.unit !== "matriz" || !current || current.cancelled)
      throw new ConvexError("change_unavailable");
    const payload = {
      ...scope,
      unit: "matriz" as const,
      mode: "atendimento" as const,
      order: { kind: "presencial" as const, pedidoId },
      input: {
        lines: initial.items.map((item) => ({
          key: item.key,
          quantity: item.key === line.key ? quantity : item.quantity,
          unitCents: item.unitCents,
          note: item.key === line.key ? note : item.note,
        })),
        additions: [],
        additionPrices: [],
      },
      expectedFingerprint: initial.fingerprint,
      reason,
    };
    const signature = JSON.stringify(payload);
    if (
      current.fingerprint !== initial.fingerprint &&
      pending?.signature !== signature
    )
      throw new ConvexError("change_conflict");
    const operation =
      pending?.signature === signature
        ? pending
        : { signature, id: clientRequestId() };
    setPending(operation);
    const result = await http.mutation(api.operations.changes.save, {
      ...payload,
      operationId: operation.id,
    });
    if (result.state !== "approved" && result.state !== "pending")
      throw new Error("operation_result_unconfirmed");
    feedback.show({
      kind: result.state === "approved" ? "success" : "info",
      message:
        result.state === "approved"
          ? "Alteração salva."
          : "Solicitação registrada. Aguarda autorização.",
    });
    if (
      result.state === "approved" &&
      (quantity > 0 ||
        initial.items.some(
          (item) => item.key !== line.key && item.quantity > 0,
        ))
    )
      card?.revealPrimaryAction();
    onClose();
  }
  return (
    <>
      <OperationalSaleLineDialog
        line={line}
        onClose={onClose}
        disabled={scope.unit !== "matriz"}
        onSave={(quantity, note) => save(quantity, note)}
        saveLabel={initial.canSaveDirect ? "Salvar" : "Solicitar alteração"}
        removalReasonRequired={initial.items.length === 1}
        onRemove={
          initial.canRemoveItems &&
          (initial.items.length > 1 || initial.canCancelDirect)
            ? (reason) => save(0, line.note ?? "", reason)
            : undefined
        }
      >
        {itemDetails && (
          <details>
            <summary className="min-h-11 py-2">Detalhes do produto</summary>
            {itemDetails}
          </details>
        )}
      </OperationalSaleLineDialog>
      {feedback.node}
    </>
  );
}
