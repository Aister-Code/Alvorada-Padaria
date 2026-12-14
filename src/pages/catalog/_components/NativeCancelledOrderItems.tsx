import { useContext } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { OperatorContext } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { InlineOrderSection } from "./InlineOrderSection";
import { OperationalSaleReceipt } from "./OperationalSaleReceipt";
import { presencialSaleLine } from "./presencialSaleLine";

/** Historical native lines retain the existing presencial read permission. */
export function NativeCancelledOrderItems({
  scope,
  order,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
}) {
  const access = useContext(OperatorContext);
  const operator = access?.operator;
  const allowed =
    access?.ready === true &&
    scope.unit !== "*" &&
    access.credential === scope.credential &&
    operator &&
    (operator.units.includes(scope.unit) || operator.units.includes("*")) &&
    hasOperationalRole(operator, ["gerente", "atendente", "caixa"], scope.unit);
  const data = useQuery(
    api.venda.presencial.detail,
    allowed && order.kind === "presencial"
      ? {
          credential: scope.credential,
          unit: scope.unit,
          pedidoId: order.pedidoId,
        }
      : "skip",
  );
  const previous =
    data?.itens.filter((item) => item.status === "cancelado") ?? [];
  if (!previous.length) return null;
  return (
    <InlineOrderSection title="Itens cancelados" chevronOnly>
      <OperationalSaleReceipt
        compact
        showEmptyMessage={false}
        lines={previous.map((item) =>
          presencialSaleLine(item, { readOnly: true }),
        )}
      />
    </InlineOrderSection>
  );
}
