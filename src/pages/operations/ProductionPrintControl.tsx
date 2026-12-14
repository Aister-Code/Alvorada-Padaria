import { useContext, useEffect, useRef, useState } from "react";
import { Printer } from "lucide-react";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import type * as OrderPrintApi from "@/convex/operations/orderPrints";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { ProductionPrintDocument } from "@/convex/operations/fulfillmentContracts";
import { OperatorContext } from "@/auth/sessionCredential";
import { canReadAttendancePrints } from "@/convex/operations/attendancePrintContracts";
import { AttendancePrintControl } from "./AttendancePrintControl";
import { Button } from "@/components/ui/button";
import {
  clientRequestId,
  useClientRequests,
} from "@/pages/clientes/clientRequests";
import {
  openProductionPrintWindow,
  showProductionPrintWindow,
} from "./productionPrinting";
type Prints = ApiFromModules<{ prints: typeof OrderPrintApi }>["prints"];
const preliminaryContext = makeFunctionReference<
  "query",
  Prints["context"]["_args"],
  Prints["context"]["_returnType"]
>("operations/orderPrints:context");
const preliminaryEmission = makeFunctionReference<
  "mutation",
  Prints["emit"]["_args"],
  Prints["emit"]["_returnType"]
>("operations/orderPrints:emit");

export function ProductionPrintControl(props: {
  credential: string;
  unit: string;
  order: BasketOrder;
  preliminary?: boolean;
  presentation?: "icon" | "menu";
  attendance?: boolean;
}) {
  const access = useContext(OperatorContext);
  if (props.attendance && canReadAttendancePrints(access?.operator, props.unit))
    return (
      <AttendancePrintControl
        {...props}
        presentation={props.presentation ?? "icon"}
      />
    );
  return (
    <PrintControl
      key={JSON.stringify([props.credential, props.unit, props.order])}
      {...props}
    />
  );
}

function PrintControl({
  credential,
  unit,
  order,
  preliminary = false,
  presentation = "icon",
}: {
  credential: string;
  unit: string;
  order: BasketOrder;
  preliminary?: boolean;
  presentation?: "icon" | "menu";
}) {
  const http = useClientRequests();
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true),
    inFlight = useRef(false),
    activeWindow = useRef<Window | null>(null);
  const intent = useRef<{
    printFingerprint: string;
    expectedVersion: number;
    operationId: string;
    preliminary: boolean;
  } | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      intent.current = null;
      activeWindow.current?.close();
      activeWindow.current = null;
    };
  }, []);
  async function print() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    let popup: Window | null = null;
    try {
      popup = openProductionPrintWindow();
      if (!popup) {
        toast.error("Permita a janela de impressão neste navegador.");
        return;
      }
      activeWindow.current = popup;
      let result: { version: number; printDocument?: ProductionPrintDocument };
      if (intent.current?.preliminary) {
        // Recover this exact immutable receipt before a newer stage hides its
        // context. The server rechecks auth/cancellation before every replay.
        const { printFingerprint, expectedVersion, operationId } =
          intent.current;
        result = await http.mutation(preliminaryEmission, {
          credential,
          unit,
          order,
          printFingerprint,
          expectedVersion,
          operationId,
        });
      } else {
        // On-demand only. Rendering a collapsed card never reads or emits.
        const context = await http.query(
          preliminary
            ? preliminaryContext
            : api.operations.fulfillment.productionPrintContext,
          { credential, unit, order },
        );
        if (!mounted.current || popup.closed) {
          popup.close();
          return;
        }
        if (!context) throw new ConvexError("conference_unavailable");
        if (
          intent.current?.printFingerprint !== context.printFingerprint ||
          intent.current?.preliminary !== preliminary
        )
          intent.current = {
            printFingerprint: context.printFingerprint,
            expectedVersion: context.version,
            operationId: clientRequestId(),
            preliminary,
          };
        const { printFingerprint, expectedVersion, operationId } =
          intent.current!;
        const payload = {
          credential,
          unit,
          order,
          printFingerprint,
          expectedVersion,
          operationId,
        };
        result = preliminary
          ? await http.mutation(preliminaryEmission, payload)
          : await http.mutation(api.operations.fulfillment.change, {
              ...payload,
              action: "print",
            });
      }
      if (!mounted.current || popup.closed) {
        popup.close();
        return;
      }
      if (!("printDocument" in result) || !result.printDocument)
        throw new Error("print_document_unavailable");
      showProductionPrintWindow(popup, result.printDocument);
      intent.current = null;
      activeWindow.current = null;
    } catch (error) {
      popup?.close();
      const code = error instanceof ConvexError ? String(error.data) : "";
      if (
        [
          "conference_conflict",
          "conference_review_required",
          "order_print_conflict",
          "order_print_unavailable",
        ].includes(code)
      )
        intent.current = null;
      if (mounted.current)
        toast.error(
          ["client_unauthenticated", "client_forbidden"].includes(code)
            ? "Acesso não autorizado. Faça login novamente."
            : [
                  "conference_conflict",
                  "conference_review_required",
                  "order_print_conflict",
                  "order_print_unavailable",
                ].includes(code)
              ? "O pedido foi atualizado ou assumido por outra pessoa. Revise os dados atuais."
              : "Não foi possível registrar. Revise os dados e tente novamente.",
        );
    } finally {
      activeWindow.current = null;
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <Button
      type="button"
      size={presentation === "menu" ? "default" : "icon"}
      variant="ghost"
      className={
        presentation === "menu"
          ? "min-h-11 w-full justify-start gap-3 whitespace-normal py-3 text-left"
          : "relative h-11 w-11 shrink-0 rounded-full text-[#596442] dark:text-[#d6dfbd]"
      }
      aria-label={preliminary ? "Imprimir pedido" : "Imprimir ficha da cozinha"}
      title={preliminary ? "Imprimir pedido" : "Imprimir ficha da cozinha"}
      aria-busy={busy}
      disabled={busy}
      onClick={() => void print()}
    >
      <Printer className="h-5 w-5" aria-hidden="true" />
      {presentation === "menu" &&
        (preliminary ? "Imprimir pedido" : "Imprimir ficha da cozinha")}
    </Button>
  );
}
