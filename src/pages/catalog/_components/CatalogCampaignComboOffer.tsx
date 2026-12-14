import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import type { CatalogCampaignCombo } from "./catalogCampaignApi";
import { formatCheckoutMoney } from "./checkoutPayment";

export function CatalogCampaignComboOffer({
  title,
  combo,
  onClose,
  onAdd,
}: {
  title: string;
  combo: CatalogCampaignCombo;
  onClose: () => void;
  onAdd: () => void;
}) {
  return (
    <OperationalDialog open title={title} onClose={onClose} compact>
      <ul className="divide-y">
        {combo.items.map((item, index) => (
          <li key={index} className="py-2.5">
            <span className="font-semibold">
              {item.quantity} × {item.name}
            </span>
            {!!item.details.length && (
              <p className="mt-0.5 text-sm text-muted-foreground">
                {item.details.join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2 border-t pt-2 font-bold">
        <span>Total</span>
        <span>{formatCheckoutMoney(combo.totalCents)}</span>
      </div>
      <Button
        type="button"
        variant="orderPrimary"
        className="w-full"
        onClick={onAdd}
      >
        <ShoppingBag aria-hidden /> Adicionar combo à sacola
      </Button>
    </OperationalDialog>
  );
}
