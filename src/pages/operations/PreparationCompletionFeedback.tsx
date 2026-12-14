/* eslint-disable react-refresh/only-export-components -- Shared queue feedback and its hook use one presentation context. */
import {
  createContext,
  useContext,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import {
  useCatalogOperationFeedback,
  type CatalogOperationFeedbackRequest,
} from "@/components/providers/catalogOperationFeedback";
import type { PreparationCompletion } from "@/convex/operations/preparationCompletion";
import { prepareOrderCompletionTransition } from "./orderCompletionTransition";
import { OrderTransferNoticeBoundary, useOrderTransferNotice } from "./OrderQueueTransition";
const QueueFeedbackContext = createContext<
  | ((credential: string, notice: CatalogOperationFeedbackRequest) => boolean)
  | null
>(null);
export function OrderPreparationFeedbackBoundary({
  children,
  credential,
}: {
  children: ReactNode;
  credential?: string;
}) {
  const parentTransferNotice = useOrderTransferNotice();
  const feedback = useCatalogOperationFeedback(),
    access = useContext(OperatorContext),
    current = useRef(access?.credential ?? credential);
  current.current = access?.credential ?? credential;
  const report = useCallback(
    (credential: string, notice: CatalogOperationFeedbackRequest) =>
      current.current === credential && feedback.show(notice) !== 0,
    [feedback],
  );
  const content = (
    <QueueFeedbackContext.Provider value={report}>
      {children}
      {feedback.node}
    </QueueFeedbackContext.Provider>
  );
  return parentTransferNotice ? content : <OrderTransferNoticeBoundary>{content}</OrderTransferNoticeBoundary>;
}
export function usePreparationCompletionFeedback() {
  const feedback = useCatalogOperationFeedback(),
    shared = useContext(QueueFeedbackContext),
    access = useContext(OperatorContext),
    current = useRef(access?.credential);
  current.current = access?.credential;
  const announceTransfer = useOrderTransferNotice();
  return {
    node: shared ? null : feedback.node,
    begin(credential: string, source?: HTMLElement | null) {
      const origin =
          source?.closest<HTMLElement>(
            "[data-order-queue-layout],[data-production-feedback-scope]",
          ) ?? source,
        transition = prepareOrderCompletionTransition(source);
      const publish = (notice: CatalogOperationFeedbackRequest) => {
        if (current.current && current.current !== credential) return false;
        return shared
          ? shared(credential, { ...notice, source: origin })
          : feedback.show({ ...notice, source: origin }) !== 0;
      };
      return {
        success(
          action: "start" | "complete",
          completion?: PreparationCompletion,
        ) {
          const protocol = completion?.protocol?.replace(/^#+/, ""),
            ready =
              action === "complete" &&
              completion?.ready === true &&
              Boolean(protocol);
          if (ready && announceTransfer && (!current.current || current.current === credential)) {
            announceTransfer({ title: "Pedido pronto", protocol });
            return;
          }
          const published = publish({
            kind: "success",
            message:
              action === "start"
                ? "Preparo iniciado."
                : ready
                  ? `Pedido #${protocol} pronto`
                  : "Seus itens foram concluídos",
            emphasis: ready ? `#${protocol}` : undefined,
          });
          if (published && action === "complete" && completion && !ready)
            transition.finish(completion);
        },
        error(message: string) {
          publish({ kind: "error", message });
        },
      };
    },
  };
}
