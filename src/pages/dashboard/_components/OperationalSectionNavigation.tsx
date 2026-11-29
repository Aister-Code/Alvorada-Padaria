import { useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/providers/operationToast";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { useOperatorAppearance } from "@/components/providers/operatorAppearance";
import DashboardMenu, { type DeliveryMenuPendencies } from "./DashboardMenu";
import DashboardHelpPanel from "./DashboardHelpPanel";
import { OperationalHelpSearch } from "./OperationalHelpSearch";
import { OperationalMenuSection, operationalMenuRowClassName } from "./OperationalMenuSection";
import { HomeMenuTargetContext, HomeSectionMenuContext } from "./OperationalHome";
import { StaffActions } from "./StaffActions";
import {
  buildOperationalHealthInventory,
  getVisibleHealthItems,
} from "../_lib/operationalHealth";

/** Shared global navigation for a sector, without a second meaning for the menu icon. */
export function OperationalSectionNavigation({
  unit,
  actions,
  conversations,
  menuContent,
  relatedMenuContent,
  menuTitle,
  menuContext,
  deliveryPendencies,
  helpSearchInMenu = false,
}: {
  unit: string;
  actions?: ReactNode;
  conversations?: ReactNode;
  menuContent?: (close: () => void) => ReactNode;
  relatedMenuContent?: (close: () => void) => ReactNode;
  menuTitle?: string;
  menuContext?: string;
  deliveryPendencies?: DeliveryMenuPendencies;
  helpSearchInMenu?: boolean;
}) {
  const { operator, logout } = useOperatorAccess();
  const appearance = useOperatorAppearance();
  const navigation = useContext(OperationalNavigationContext);
  const [help, setHelp] = useState(false);
  const [helpSearchOpen, setHelpSearchOpen] = useState(false);
  const embedded = useContext(HomeSectionMenuContext);
  const target = useContext(HomeMenuTargetContext);
  if (!operator) return null;
  if (embedded) {
    return target ? createPortal(
      <OperationalMenuSection title={menuTitle ?? "Nesta rotina"}>
        {(conversations || actions) && <div className="flex flex-wrap items-center gap-1">{conversations}{actions}</div>}
        {menuContent?.(target.close)}
        {relatedMenuContent?.(target.close)}
        {deliveryPendencies?.presentation === "menu" && deliveryPendencies.content(target.close)}
      </OperationalMenuSection>, target.node,
    ) : null;
  }
  const showHelpSearchInMenu = helpSearchInMenu && Boolean(navigation);
  return (
    <>
      {conversations}
      <StaffActions unit={unit} catalogOnly />
      {actions}
      <DashboardMenu
        variant="system"
        contextualContent={menuContent}
        relatedContent={relatedMenuContent}
        supportContent={showHelpSearchInMenu ? (close) => (
          <Button
            type="button"
            variant="ghost"
            className={operationalMenuRowClassName}
            aria-haspopup="dialog"
            onClick={() => {
              close();
              setHelpSearchOpen(true);
            }}
          >
            <CircleHelp aria-hidden="true" /> Busca geral
          </Button>
        ) : undefined}
        menuTitle={menuTitle}
        menuContext={menuContext}
        guideUnit={unit}
        deliveryPendencies={deliveryPendencies}
        healthItems={getVisibleHealthItems(
          buildOperationalHealthInventory({ role: operator.role }),
          operator.role,
        )}
        interfaceScale={appearance?.scale}
        onInterfaceScaleChange={appearance?.setScale}
        onOpenHistory={navigation?.openHistory}
        onHelp={() => setHelp(true)}
        onLogout={() =>
          void logout().catch(() =>
            toast.error("Erro ao conectar. Tente novamente."),
          )
        }
        onFutureAction={(label) => toast.info(`${label} - em breve`)}
      />
      <DashboardHelpPanel
        open={help}
        role={operator.role}
        interfaceScale={appearance?.scale}
        onClose={() => setHelp(false)}
      />
      {showHelpSearchInMenu && (
        <OperationalHelpSearch unit={unit} fromMenu={{ open: helpSearchOpen, onClose: () => setHelpSearchOpen(false) }} />
      )}
    </>
  );
}
