import { useState } from "react";
import { makeFunctionReference } from "convex/server";
import { useQuery } from "convex/react";
import { CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";

type Scope = { credential: string; unit: string };
const read = makeFunctionReference<"query", Scope, {
  requireTerminal: boolean; version: number; available: boolean; pixAccount: string | null;
}>("operations/deliveryPaymentSettings:read");

export function DeliveryPaymentSettings({ scope }: { scope: Scope }) {
  const [open, setOpen] = useState(false);
  const data = useQuery(read, open ? scope : "skip");
  if (scope.unit !== "matriz") return null;
  return (
    <>
      <Button type="button" variant="outline" className="min-h-11 gap-2 whitespace-normal" onClick={() => setOpen(true)}>
        <CreditCard aria-hidden="true" className="size-4" /> Pagamentos na entrega
      </Button>
      <OperationalDialog open={open} title="Pagamentos na entrega" onClose={() => setOpen(false)}>
        {!data ? <p role="status">Carregando regras de entrega…</p> : (
          <div className={`space-y-4 ${catalogReadingTextClassName}`}>
            <p><strong>Maquineta na saída</strong><span className="block text-muted-foreground">Obrigatória quando algum pedido da saída tiver saldo. O Caixa registra a retirada antes da saída.</span></p>
            <p><strong>Conta de recebimento Pix</strong><span className="block text-muted-foreground">{data.pixAccount ?? "Integração bancária ainda não configurada"}</span></p>
          </div>
        )}
      </OperationalDialog>
    </>
  );
}
