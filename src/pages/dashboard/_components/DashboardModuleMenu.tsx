import { useState } from "react";
import { Package, Settings2, UsersRound } from "lucide-react";
import { OperationalMenuGroup, operationalMenuRowClassName } from "./OperationalMenuSection";
import { Button } from "@/components/ui/button";

const groupIcons = { Gestão: Settings2, Clientes: UsersRound, Estoque: Package };

export type DashboardMenuGroup = {
  label: "Gestão" | "Clientes" | "Estoque";
  actions: { label: string; onClick: () => void }[];
};

export function DashboardModuleMenu({
  groups,
  onClose,
  initialGroup,
}: {
  groups: DashboardMenuGroup[];
  onClose: () => void;
  initialGroup?: DashboardMenuGroup["label"];
}) {
  const [expanded, setExpanded] = useState<string | null>(initialGroup ?? null);
  return (
    <div aria-label="Acessos do gerente" className="divide-y divide-border/60">
      {groups
        .filter((group) => group.actions.length > 0)
        .map((group) => (
          <OperationalMenuGroup
            key={group.label}
            title={group.label}
            icon={groupIcons[group.label]}
            open={expanded === group.label}
            onOpenChange={(open) => setExpanded(open ? group.label : null)}
          >
            {group.actions.map((action) => (
              <Button
                key={action.label}
                type="button"
                variant="ghost"
                className={operationalMenuRowClassName}
                onClick={() => {
                  onClose();
                  action.onClick();
                }}
              >
                {action.label}
              </Button>
            ))}
          </OperationalMenuGroup>
        ))}
    </div>
  );
}
