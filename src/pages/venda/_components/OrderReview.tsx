import { nativeChargeSummary } from "@/pages/catalog/_components/OrderFinancialBreakdown";
import type { ReactNode } from "react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { Button } from "@/components/ui/button";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import {
  bagReviewMessage,
  bagUnavailableMessage,
} from "@/convex/catalog/bagContracts";
import Carrinho from "./Carrinho";
import { OrderItemDetailLabel } from "@/pages/catalog/_components/OrderItemDetailText";
import { OperationalTableIdentity } from "@/pages/catalog/_components/OperationalTableIdentity";
import { CANAIS_ORIGEM, MODALIDADES } from "./NovoPedidoModal";
export type CartReview = FunctionReturnType<typeof api.venda.cart.review>;
export function OrderReview({
  review,
  recovery,
  changed,
  busy,
  onConfirm,
  onClose,
  onEdit = onClose,
  onJourney,
}: {
  review: CartReview;
  recovery?: ReactNode;
  changed: boolean;
  busy: boolean;
  onConfirm: () => void;
  onEdit?: () => void;
  onJourney?: () => void;
  onClose: () => void;
}) {
  const order = review.pedido,
    address = order.enderecoEntrega;
  const channel =
    CANAIS_ORIGEM.find((row) => row.value === order.canalOrigem)?.label ??
    order.canalOrigem;
  const fulfillment =
    MODALIDADES.find((row) => row.value === order.modalidadeAtendimento)
      ?.label ?? order.modalidadeAtendimento.replaceAll("_", " ");
  return (
    <OperationalDialog
      open
      title="Revisar pedido"
      subtitle={`#${order.numero}`}
      onClose={onClose}
      busy={busy}
      footer={
        <div className="space-y-3">
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="min-h-11 flex-1 font-bold"
              disabled={busy}
              onClick={onEdit}
            >
              Editar
            </Button>
            <Button
              className="min-h-11 flex-1 font-bold"
              disabled={busy || changed || Boolean(review.issues.length)}
              onClick={onConfirm}
            >
              {busy ? "Processando..." : "Confirmar pedido"}
            </Button>
          </div>
          {recovery}
        </div>
      }
    >
      <div className={`space-y-2 ${catalogReadingTextClassName}`}>
        <p className="flex min-w-0 items-start" data-order-review-identity>
          <strong className="shrink-0 whitespace-nowrap">{channel}</strong>
          <span
            aria-hidden="true"
            data-order-review-identity-divider
            className="mx-1.5 mt-0.5 inline-block h-[1em] w-px shrink-0 bg-[var(--order-card-divider,#b9b6a7)] dark:bg-[var(--order-card-divider,var(--catalog-divider))]"
          />
          <strong className="min-w-0 flex-1 break-words">
            {order.clienteNomeSnapshot ?? "Consumidor final"}
          </strong>
        </p>
        {order.clienteTelefoneSnapshot && (
          <p>{order.clienteTelefoneSnapshot}</p>
        )}
        {order.modalidadeAtendimento !== "consumo_local" &&
          (order.modalidadeAtendimento === "mesa" &&
          order.mesaNumeroSnapshot !== undefined ? (
            <OperationalTableIdentity
              number={order.mesaNumeroSnapshot}
              area={order.mesaAreaSnapshot}
            />
          ) : (
            <p>{fulfillment}</p>
          ))}
        {order.modalidadeAtendimento === "delivery" && address && (
          <p>
            {[
              address.logradouro,
              address.numero,
              address.bairro,
              address.complemento,
              address.referencia,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        )}
        {order.observacoes && (
          <p>
            <OrderItemDetailLabel>Observação:</OrderItemDetailLabel>{" "}
            {order.observacoes}
          </p>
        )}
      </div>
      {onJourney && <Button type="button" variant="ghost" className="min-h-11 px-0 underline"
        disabled={busy} aria-haspopup="dialog" onClick={onJourney}>Jornada 360º</Button>}
      {(changed || review.issues.length > 0) && (
        <p role="alert" className={catalogReadingTextClassName}>
          {changed ? bagReviewMessage : bagUnavailableMessage}
          {review.issues.length
            ? ` ${review.issues.map((item) => item.name).join(", ")}`
            : ""}
        </p>
      )}
      <Carrinho
        embedded
        readOnly
        items={review.itens}
        charges={nativeChargeSummary(order)}
        totalLiquido={order.totalLiquido}
      />
    </OperationalDialog>
  );
}
