import { useQuery } from "convex/react";
import { useLocation } from "react-router-dom";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { api } from "@/convex/_generated/api";
import {
  hasOperationalRole,
  operationalRoles,
} from "@/convex/auth/rolePermissions";
import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import { AdministrativeReadBoundary } from "./AdministrativeReadBoundary";
export function AdministrativeNotice({
  onOpen,
  hidden = false,
}: {
  onOpen: () => void;
  hidden?: boolean;
}) {
  const { operator, credential } = useOperatorAccess();
  const location = useLocation();
  const unit = operator?.units.find((u) => u !== "*") ?? "matriz";
  const enabled =
    credential &&
    hasOperationalRole(operator?.role, operationalRoles) &&
    location.pathname === "/";
  if (!enabled || hidden) return null;
  return (
    <AdministrativeReadBoundary scopeKey={JSON.stringify([credential, unit])}>
      <NoticeContents credential={credential} unit={unit} onOpen={onOpen} />
    </AdministrativeReadBoundary>
  );
}
function NoticeContents({
  credential,
  unit,
  onOpen,
}: {
  credential: string;
  unit: string;
  onOpen: () => void;
}) {
  const summary = useQuery(api.administration.central.summary, {
    credential,
    unit,
  });
  if (!summary?.count) return null;
  return (
    <OperationalReadingSurface>
      <aside
        aria-label="Aviso da Central Administrativa"
        className="flex items-center gap-2 border-b border-border bg-background px-3 py-2 text-foreground"
      >
        <Bell
          aria-hidden
          className="size-4 shrink-0 text-[#685c20] dark:text-[#e5d797]"
        />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">
            {summary.count === 1
              ? "1 assunto aguarda sua atenção"
              : `${summary.count} assuntos aguardam sua atenção`}
          </p>
          <p className="truncate text-muted-foreground">
            {summary.first?.title}
          </p>
        </div>
        <Button
          variant="outline"
          className="min-h-11 shrink-0"
          onClick={onOpen}
        >
          Abrir
        </Button>
      </aside>
    </OperationalReadingSurface>
  );
}
