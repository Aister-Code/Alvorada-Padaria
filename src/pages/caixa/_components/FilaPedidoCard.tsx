import { formatItemCount } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { useEffect, useState, type ReactNode } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
} from "../../catalog/_components/OrderSummaryCard";
import { OrderCardStatus } from "../../catalog/_components/ServiceCommunication";
import { Button } from "@/components/ui/button";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import { InlineOrderSection } from "../../catalog/_components/InlineOrderSection";
import { catalogReadingTextClassName } from "../../catalog/_components/CatalogChoicePrimitives";

type Props = {
  numero: string;
  modalidade: string;
  canalOrigem: string;
  dataAbertura: string;
  totalBruto: number;
  onClick: () => void;
  customer?: string;
  itemSummary?: string;
  itemCount?: number;
  orderItems?: ReactNode;
  basketNumbers?: string[];
  tools?: ReactNode;
  contact?: ReactNode;
  facts?: OrderCardSummary;
  paymentControl?:
    ReactNode | ((onBusyChange: (busy: boolean) => void) => ReactNode);
  sections?: ReactNode;
};

function formatDecorrido(ms: number): string {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "< 1min";
  const h = Math.floor(m / 60);
  if (h < 1) return `${m}min`;
  return `${h}h${m % 60}min`;
}

export default function FilaPedidoCard({
  numero,
  modalidade,
  canalOrigem,
  dataAbertura,
  totalBruto,
  onClick,
  customer,
  itemSummary,
  itemCount,
  orderItems,
  tools,
  contact,
  facts,
  paymentControl,
  sections,
}: Props) {
  const [agora, setAgora] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const decorrido = agora - new Date(dataAbertura).getTime();
  const urgente = Math.floor(decorrido / 60_000) >= 10;

  return (
    <OrderSummaryCard
      compact
      operational
      itemCount={itemCount}
      attention={
        urgente ? (
          <OrderCardStatus tone="warning">
            {formatDecorrido(decorrido)} · Atenção
          </OrderCardStatus>
        ) : undefined
      }
      facts={facts}
      paymentControl={paymentControl}
      title={`Pedido #${numero}`}
      protocol={numero}
      heading={
        <OperationalOrderHeading
          name={customer || `Pedido #${numero}`}
          timestamp={dataAbertura}
        />
      }
      totalCents={Math.round(totalBruto * 100)}
      orderItems={
        orderItems ?? (
          <InlineOrderSection
            title="Pedido"
            summary={
              itemCount === undefined ? undefined : formatItemCount(itemCount)
            }
          >
            <p className={catalogReadingTextClassName}>{itemSummary}</p>
          </InlineOrderSection>
        )
      }
      sections={sections}
      footerAction={
        <Button
          type="button"
          className={`h-auto min-h-11 whitespace-normal py-2 font-bold ${catalogReadingTextClassName}`}
          onClick={onClick}
        >
          Fechar venda
        </Button>
      }
      tools={tools}
      contact={contact}
    >
      <span className="block capitalize">
        {modalidade.replace("_", " ")} · {canalOrigem}
      </span>

      <span className="block font-semibold">Aguarda pagamento</span>
      {!urgente && (
        <div
          className={cn(
            "flex items-center gap-1.5 font-medium",
            urgente ? "text-amber-800 dark:text-amber-200" : "text-foreground",
          )}
        >
          <Clock size={18} aria-hidden />
          <span>{formatDecorrido(decorrido)}</span>
          {urgente && <span>· Atenção</span>}
        </div>
      )}
    </OrderSummaryCard>
  );
}
