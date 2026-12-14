import { Button } from "@/components/ui/button";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import { CalendarDays, Pencil, ShieldPlus } from "lucide-react";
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
  const [confirmActive, setConfirmActive] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  const setActive = useMutation(api.operators.manage.setOperatorActive);

  const isSelf = operator.operatorId === sessionOperatorId;
  const canManage = Boolean(credential && isManagerRole(actor?.role) &&
    (!isOwnerRole(operator.role) || isOwnerRole(actor?.role)));
  const canChangeStatus = canManage && !isSelf;
  const actionClass = "h-auto min-h-11 min-w-0 gap-1 whitespace-normal px-1 text-xs has-[>svg]:px-1";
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
      setConfirmActive(null);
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
  return (
    <article aria-label={operator.name}
      className={cn(
        "space-y-2 rounded-xl border border-border px-3 py-2",
        operator.active ? "bg-card" : "bg-muted/40",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-bold">{operator.name}</h3>
          <p className="break-words text-xs text-muted-foreground">
            <span className="tabular-nums">{operator.operatorId}</span> · {roleLabel(operator.role)}
            {isSelf && <span> · Você</span>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="text-xs font-semibold">{operator.active ? "Ativo" : "Inativo"}</span>
          <Switch checked={operator.active} onCheckedChange={setConfirmActive}
            aria-label={`Conta ativa de ${operator.name}`} disabled={!canChangeStatus || loading} />
        </div>
      </div>
      <div className={cn("grid gap-1", onViewPermissions ? "grid-cols-[1fr_1.2fr_1fr]" : "grid-cols-2")}>
        <Button type="button" variant="outline" className={actionClass}
          aria-label={`Editar usuário ${operator.name}`} onClick={() => onEdit(operator)} disabled={!canManage}>
          <Pencil aria-hidden="true" /> Editar
        </Button>
        {onViewPermissions && (
          <Button type="button" variant="outline" className={actionClass}
            aria-label={`Permissões de ${operator.name}`} onClick={() => onViewPermissions(operator)}>
            <ShieldPlus aria-hidden="true" /> Permissões
          </Button>
        )}
        {onViewSchedule && <Button type="button" variant="outline" className={actionClass}
          aria-label={`Ver escala de ${operator.name}`} onClick={() => onViewSchedule(operator)}>
          <CalendarDays aria-hidden="true" /> Escala
        </Button>}
      </div>
      {confirmActive !== null && <OperationalDialog open compact busy={loading}
        title={`${confirmActive ? "Ativar" : "Desativar"} ${operator.name}?`}
        onClose={() => setConfirmActive(null)} footer={<div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={loading} onClick={() => setConfirmActive(null)}>Cancelar</Button>
          <Button type="button" variant={confirmActive ? "default" : "destructive"} disabled={loading}
            onClick={() => void setOperatorActive(confirmActive)}>Confirmar</Button>
        </div>}>
        {null}
      </OperationalDialog>}
    </article>
  );
}
