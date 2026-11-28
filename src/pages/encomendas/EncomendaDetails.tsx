import { useRef, useState } from "react";
import { HistoryGroup, HistoryRecord } from "../operations/OperationalHistory";
import { historyTimestamp } from "../operations/OperationalHistory";
import { usePaginatedQuery, useQuery } from "convex/react";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import type { Id } from "@/convex/_generated/dataModel";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { OperationalOrderAddress } from "../catalog/_components/OperationalOrderFacts";
import { OperationalOrderTime } from "../catalog/_components/OrderSummaryCard";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { OrderFulfillmentControl } from "../operations/OrderFulfillmentControl";
import { BasketOrderHistoryPrelude } from "../operations/OrderHistoryPrelude";
import { OrderChangeHistory } from "../operations/OrderChanges";
import { ProductionPrintHistory } from "../operations/ProductionPrintHistory";
import { PaymentHistory } from "../operations/PaymentControl";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import {
  encomendaDetail,
  encomendaEvents,
  encomendaImages,
  encomendaUpload,
} from "./api";
type Scope = { credential: string; unit: string };

/** The upload action receives bytes, never an arbitrary storage identifier. */
async function referenceJpeg(file: File) {
  if (
    !/^image\/(jpeg|png|webp|gif)$/.test(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error("encomenda_invalid_photo");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("encomenda_invalid_photo");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let encoded = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
    if (encoded.length > 900000)
      encoded = canvas.toDataURL("image/jpeg", 0.55).split(",")[1];
    if (encoded.length > 900000) throw new Error("encomenda_invalid_photo");
    return encoded;
  } finally {
    bitmap.close();
  }
}
export function EncomendaPhotos({
  scope,
  pedidoId,
  editable = false,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  editable?: boolean;
}) {
  const rows = useQuery(encomendaImages, { ...scope, pedidoId }),
    http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    input = useRef<HTMLInputElement | null>(null),
    lock = useRef(false),
    [busy, setBusy] = useState(false);
  async function upload(file: File) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const base64 = await referenceJpeg(file);
      await http.action(encomendaUpload, {
        ...scope,
        pedidoId,
        fileName: file.name,
        base64,
        operationId: clientRequestId(),
      });
      feedback.show({ kind: "success", message: "Referência salva." });
    } catch (error) {
      feedback.show({
        kind: "error",
        message: operationalSaveErrorMessage(error),
      });
    } finally {
      lock.current = false;
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <section aria-label="Fotos de referência" className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {rows?.map(
          (row) =>
            row.url && (
              <a
                key={row.id}
                href={row.url}
                target="_blank"
                rel="noreferrer"
                className="block min-w-0 rounded-xl border border-border p-1"
              >
                <img
                  src={row.url}
                  alt={`Referência · ${row.fileName}`}
                  className="aspect-square w-full rounded-lg object-contain"
                />
                <span className="block break-words text-[length:var(--catalog-text-sm)]">
                  {row.actorName}
                </span>
              </a>
            ),
        )}
      </div>
      {editable && (
        <>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            aria-label="Anexar referência da encomenda"
            className="sr-only"
            disabled={busy || (rows?.length ?? 0) >= 5}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 max-w-full whitespace-normal"
            disabled={busy || rows === undefined || rows.length >= 5}
            onClick={() => input.current?.click()}
          >
            <ImagePlus aria-hidden className="size-5" />
            {busy ? "Salvando..." : "Anexar referência"}
          </Button>
        </>
      )}
      {feedback.node}
    </section>
  );
}
export function EncomendaDetails({
  scope,
  pedidoId,
  newOrder = false,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  newOrder?: boolean;
}) {
  const card = useOrderCardControls();
  const data = useQuery(encomendaDetail, { ...scope, pedidoId });
  if (!data) return <p role="status">Carregando encomenda...</p>;
  const order = { kind: "presencial" as const, pedidoId },
    actionScope = { ...scope, mode: "atendimento" as const },
    active = data.stage !== "completed" && data.stage !== "cancelled";
  return (
    <>
      <InlineOrderSection title="Especificações" defaultOpen={newOrder}>
        {[
          ["Sabores", data.details.flavors],
          ["Peso / unidades", data.details.measure],
          ["Decoração", data.details.decoration],
          ["Observações", data.details.note],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <p key={label} className="whitespace-pre-wrap break-words">
              <strong>{label}: </strong>
              {value}
            </p>
          ))}
        <EncomendaPhotos scope={scope} pedidoId={pedidoId} editable={active} />
      </InlineOrderSection>
      <InlineOrderSection
        title={
          data.fulfillment === "delivery"
            ? card?.deliveryAddressProvided
              ? "Prazo de entrega"
              : "Entrega"
            : "Retirada"
        }
        summary={<OperationalOrderTime timestamp={data.dueAt} />}
        expandable={!card?.deliveryAddressProvided}
      >
        {!card?.deliveryAddressProvided && (
          <OperationalOrderAddress address={data.address ?? undefined} />
        )}
        {active && (
          <OrderFulfillmentControl scope={actionScope} order={order} />
        )}
      </InlineOrderSection>
      <InlineOrderSection title="Histórico do pedido">
        <EncomendaHistory scope={scope} pedidoId={pedidoId} />
      </InlineOrderSection>
    </>
  );
}
function EncomendaHistory({
  scope,
  pedidoId,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
}) {
  const data = usePaginatedQuery(
      encomendaEvents,
      { ...scope, pedidoId },
      { initialNumItems: 20 },
    ),
    order = { kind: "presencial" as const, pedidoId },
    { operator } = useOperatorAccess();
  const labels: Record<string, string> = {
    encomenda_criada: "Encomenda registrada",
    encomenda_confirmada: "Encomenda confirmada",
    encomenda_preparo_iniciado: "Preparo iniciado",
  };
  return (
    <div className="space-y-3">
      <HistoryGroup as="ol" className="space-y-2">
        {data.results
          .filter((row) => row.tipo.startsWith("encomenda_"))
          .map((row) => (
            <HistoryRecord
              key={row._id}
              as="li"
              eventKey={`presencial:${row._id}`}
              at={historyTimestamp(row.timestamp)}
              summary={labels[row.tipo] ?? row.tipo}
              actor={row.operadorNomeSnapshot}
              className="border-l-2 border-[#986026] pl-3 dark:border-[#edc38a]"
            >
              <strong className="block">{labels[row.tipo] ?? row.tipo}</strong>
              <span>{row.operadorNomeSnapshot} · </span>
              <OperationalOrderTime timestamp={row.timestamp} />
            </HistoryRecord>
          ))}
      </HistoryGroup>
      {data.status === "CanLoadMore" && (
        <Button
          type="button"
          variant="outline"
          onClick={() => data.loadMore(20)}
        >
          Mais registros
        </Button>
      )}
      <BasketOrderHistoryPrelude scope={scope} order={order} />
      <OrderChangeHistory
        scope={{ ...scope, mode: "atendimento" }}
        order={order}
      />
      <ProductionPrintHistory {...scope} order={order} />
      <PaymentHistory
        scope={{
          ...scope,
          mode: hasOperationalRole(operator, ["gerente", "caixa"], scope.unit)
            ? "caixa"
            : "atendimento",
        }}
        order={order}
      />
    </div>
  );
}
