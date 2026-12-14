import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { CatalogOperationFeedbackRequest } from "@/components/providers/catalogOperationFeedback";
import type { FunctionArgs } from "convex/server";
import {
  attendancePrintContextRef,
  enqueueAttendancePrintRef,
} from "./attendancePrintReferences";
import type { useClientRequests } from "../clientes/clientRequests";
import { clientRequestId } from "../clientes/clientRequests";
import {
  printErrorMessage,
  printQueuedMessage,
} from "./attendancePrintPresentation";
import { ConvexError } from "convex/values";

/** Captures the confirmed version range; later receipts cannot replace this operation. */
export function paymentPrintOffer(
  http: ReturnType<typeof useClientRequests>,
  scope: { credential: string; unit: string },
  order: BasketOrder,
  fromVersion: number,
  throughVersion: number,
): NonNullable<CatalogOperationFeedbackRequest["action"]> {
  let request: FunctionArgs<typeof enqueueAttendancePrintRef> | null = null;
  return {
    label: "Imprimir recibo",
    dismissible: true,
    run: async () => {
      try {
        if (!request) {
          const context = await http.query(attendancePrintContextRef, {
            ...scope,
            order,
          });
          request = {
            ...scope,
            order,
            kind: "payment",
            requestId: clientRequestId(),
            expectedFingerprint: context.fingerprint,
            paymentFromVersion: fromVersion,
            paymentThroughVersion: throughVersion,
          };
        }
        const result = await http.mutation(enqueueAttendancePrintRef, request);
        return {
          kind:
            result.station.online && result.station.ready ? "success" : "info",
          message: printQueuedMessage(result.station),
        };
      } catch (error) {
        const retryable = !(error instanceof ConvexError);
        if (!retryable) request = null;
        return { kind: "error", message: printErrorMessage(error), retryable };
      }
    },
  };
}
