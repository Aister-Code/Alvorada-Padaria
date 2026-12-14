import type { BasketOrder } from "@/convex/operations/basketContracts";
import { PaperPreparationChecklist } from "./PaperPreparationChecklist";
export { OrderPreparationFeedbackBoundary } from "./PreparationCompletionFeedback";
/** Preparers receive paper slips; the attendant records the physical checks. */
export function OrderPreparationControl(props: {
  credential: string;
  unit: string;
  order: BasketOrder;
}) {
  return (
    <PaperPreparationChecklist
      {...props}
      presentation="action"
      phase="preparing"
    />
  );
}
