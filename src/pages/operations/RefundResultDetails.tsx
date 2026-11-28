import type { refundResult } from "@/convex/operations/refundModel";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";

type Result = NonNullable<Awaited<ReturnType<typeof refundResult>>>;
const methods = {
  cash: "Dinheiro",
  credit: "Crédito",
  debit: "Débito",
  pix: "Pix",
};
export function RefundResultDetails({ result }: { result: Result }) {
  return (
    <div className={`space-y-2 ${catalogReadingTextClassName}`}>
      <p className="font-bold text-green-800 dark:text-green-200">
        Devolvido · {formatPaymentCents(result.amountCents)}
      </p>
      {result.refunds.map((refund, index) => (
        <div key={index}>
          <p>
            {methods[refund.method]} · {formatPaymentCents(refund.amountCents)}{" "}
            · {refund.reference}
          </p>
          <p>
            {refund.fact.actor.name} ·{" "}
            {new Date(refund.fact.at).toLocaleString("pt-BR")}
          </p>
        </div>
      ))}
      <p>
        Conferência · {result.checked.actor.name} ·{" "}
        {new Date(result.checked.at).toLocaleString("pt-BR")}
      </p>
    </div>
  );
}
