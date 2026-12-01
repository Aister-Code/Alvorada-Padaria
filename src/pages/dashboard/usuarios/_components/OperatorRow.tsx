import { EditIconButton } from "@/components/ui/EditIconButton";
import { Button } from "@/components/ui/button";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import { CalendarDays, ShieldPlus } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { isManagerRole, isOwnerRole } from "@/convex/auth/rolePermissions";
import { roleLabel } from "./roleOptions.ts";
import { cn } from "@/lib/utils.ts";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { OperationalDialog } from "../../_components/OperationalDialog";

type Operator = Omit<Doc<"operators">, "pinHash" | "authVersion">;

type Props = {
  operator: Operator;
  sessionOperatorId: string;
  unit: string;
  onEdit: (op: Operator) => void;
  onViewSchedule?: (op: Operator) => void;
  onViewPermissions?: (op: Operator) => void;
};

export default function OperatorRow({
  operator,
  sessionOperatorId,
  unit,
  onEdit,
  onViewSchedule,
  onViewPermissions,
}: Props) {
  const { credential, operator: actor } = useOperatorAccess();
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [loading, setLoading] = useState(false);

  const setActive = useMutation(api.operators.manage.setOperatorActive);

  const isSelf = operator.operatorId === sessionOperatorId;
  const canManage = Boolean(credential && isManagerRole(actor?.role) &&
    (!isOwnerRole(operator.role) || isOwnerRole(actor?.role)));
  const canChangeStatus = canManage && !isSelf;
  const iconClass = "h-11 w-10 rounded-xl p-0 text-muted-foreground sm:w-11";
  const setOperatorActive = async (active: boolean) => {
    if (!credential || !canChangeStatus || loading) return;
    setLoading(true);
    try {
      await setActive({
        credential,
        unit,
        operatorId: operator.operatorId,
        active,
      });
      toast.success(
        active ? `${operator.name} ativado.` : `${operator.name} desativado.`,
      );
      setConfirmDeactivate(false);
    } catch (err) {
      if (err instanceof ConvexError) {
        const d = err.data as { message: string };
        toast.error(d.message);
      } else {
        toast.error("Erro ao alterar status.");
      }
    } finally {
      setLoading(false);
    }
  };
  const requestStatusChange = (active: boolean) => {
    if (active) void setOperatorActive(true);
    else setConfirmDeactivate(true);
  };

  return (
    <div
      className={cn(
        "flex items-center gap-1 rounded-xl border py-3 pl-3 pr-2 transition-colors sm:gap-3 sm:px-4",
        operator.active
          ? "bg-card border-border"
          : "bg-muted/40 border-border/50 opacity-60",
      )}
    >
      {/* ID + Nome */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {operator.operatorId}
          </span>
          <span className="text-sm font-medium text-foreground truncate" title={operator.name}>
            {operator.name}
          </span>
          {isSelf && (
            <span className="shrink-0 text-[9px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded uppercase tracking-wider">
              Você
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="truncate text-[10px] text-muted-foreground capitalize">
            {roleLabel(operator.role)}
          </span>
          {!operator.active && (
            <span className="shrink-0 text-[9px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded uppercase tracking-wider">
              Inativo
            </span>
          )}
        </div>
      </div>

      {/* Ações */}
      <div className="flex shrink-0 items-center">
        {onViewSchedule && <Button type="button" variant="ghost" size="icon" className={iconClass}
          aria-label={`Ver escala de ${operator.name}`} title="Ver escala" onClick={() => onViewSchedule(operator)}>
          <CalendarDays aria-hidden="true" />
        </Button>}
        {onViewPermissions && (
          <Button type="button" variant="ghost" size="icon" className={iconClass}
            aria-label={`Permissões de ${operator.name}`} title="Permissões" onClick={() => onViewPermissions(operator)}>
            <ShieldPlus aria-hidden="true" />
          </Button>
        )}
        <EditIconButton
          label={`Editar usuário ${operator.name}`}
          onClick={() => onEdit(operator)}
          disabled={!canManage}
        />
        <Switch checked={operator.active} onCheckedChange={requestStatusChange}
          aria-label={`Conta ativa de ${operator.name}`} disabled={!canChangeStatus || loading}
          title={isSelf ? "Seu próprio acesso" : operator.active ? "Desativar conta" : "Ativar conta"} />
      </div>
      {confirmDeactivate && <OperationalDialog open compact busy={loading} title={`Desativar ${operator.name}?`}
        onClose={() => setConfirmDeactivate(false)} footer={<div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={loading} onClick={() => setConfirmDeactivate(false)}>Cancelar</Button>
          <Button type="button" variant="destructive" disabled={loading} onClick={() => void setOperatorActive(false)}>Confirmar</Button>
        </div>}>
        {null}
      </OperationalDialog>}
    </div>
  );
}
