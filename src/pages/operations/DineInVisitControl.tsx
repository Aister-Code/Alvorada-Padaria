import { useState } from "react";
import { QrCode } from "lucide-react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { Button } from "@/components/ui/button";
import { useClientRequests } from "../clientes/clientRequests";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { DineInQr } from "./DineInAdministration";
import { dineInRefs } from "./dineInReferences";
import { dineInError, dineInKey } from "./dineInPresentation";
export function DineInVisitControl({
  credential,
  unit,
  order,
  onEnter,
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  onEnter?: () => void;
}) {
  const http = useClientRequests(),
    [qr, setQr] = useState<{ token: string; label: string } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (unit !== "matriz" || order.kind !== "presencial") return null;
  return (
    <>
      <Button
        variant="ghost"
        className="h-auto min-h-11 w-full justify-start gap-3 py-3 text-left"
        disabled={busy}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            const value = await http.mutation(dineInRefs.visitForOrder, {
              token: dineInKey(),
              credential,
              unit,
              pedidoId: order.pedidoId,
            });
            onEnter?.();
            setQr(value);
          } catch (e) {
            setError(dineInError(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <QrCode className="size-5" aria-hidden="true" />
        QR do atendimento
      </Button>
      {error && <p role="alert">{error}</p>}
      <OperationalDialog
        open={Boolean(qr)}
        title="QR do atendimento"
        onClose={() => setQr(null)}
      >
        {qr && <DineInQr {...qr} />}
      </OperationalDialog>
    </>
  );
}
