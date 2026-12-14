import { useOperatorAccess } from "@/auth/sessionCredential";
import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { Users } from "lucide-react";
import { motion } from "motion/react";
import OperatorRow from "./OperatorRow.tsx";
import OperatorFormModal from "./OperatorFormModal.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { isManagerRole, isOwnerRole } from "@/convex/auth/rolePermissions";
import { DelegationSettings } from "../../_components/OperatorDelegation";
import { Button } from "@/components/ui/button";

type Operator = Omit<Doc<"operators">, "pinHash" | "authVersion">;

type Props = {
  sessionOperatorId: string;
  unit: string;
  filter: OperatorFilter;
  showCreate: boolean;
  onCloseCreate: () => void;
  matches?: (operator: Operator) => boolean;
  onViewSchedule?: (operator: Operator) => void;
  onViewPermissions?: (operator: Operator) => void;
};

export type OperatorFilter = "all" | "active" | "inactive";

export default function OperatorList({ sessionOperatorId, unit, filter, showCreate, onCloseCreate, matches, onViewSchedule, onViewPermissions }: Props) {
  const { credential, operator } = useOperatorAccess();
  const operators = useQuery(
    api.operators.manage.listOperatorsByUnit,
    credential ? { unit, credential } : "skip",
  );

  const [editTarget, setEditTarget] = useState<Operator | null>(null);
  const [delegationTarget, setDelegationTarget] = useState<Operator | null>(null);

  const filtered = (operators ?? []).filter((op) => {
    if (matches && !matches(op)) return false;
    if (filter === "active") return op.active;
    if (filter === "inactive") return !op.active;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Lista */}
      {operators === undefined ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[64px] w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <Users className="w-6 h-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground mb-1">
            {matches ? "Nenhum colaborador corresponde aos filtros." : filter === "inactive"
              ? "Nenhum operador inativo"
              : "Nenhum operador cadastrado"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((op, i) => (
            <motion.div
              key={op._id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.18,
                delay: i * 0.04,
                ease: "easeOut" as const,
              }}
            >
              <OperatorRow
                operator={op}
                sessionOperatorId={sessionOperatorId}
                unit={unit}
                onEdit={setEditTarget}
                onViewSchedule={onViewSchedule}
                onViewPermissions={credential && isManagerRole(operator?.role) &&
                  op.active && op.operatorId !== sessionOperatorId && !isManagerRole(op.role) ? onViewPermissions : undefined}
              />
              {credential && isOwnerRole(operator?.role) && op.active && op.role === "gerente" && (
                <Button type="button" variant="outline" className="mt-2 min-h-11"
                  aria-label={`Atuar em nome de colaboradores · ${op.name}`}
                  onClick={() => setDelegationTarget(op)}>
                  Atuar em nome de colaboradores
                </Button>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Modais */}
      {delegationTarget && credential && (
        <DelegationSettings key={`${unit}:${delegationTarget._id}`}
          scope={{ credential, unit }} manager={delegationTarget._id}
          managerUnits={delegationTarget.units}
          name={delegationTarget.name} onClose={() => setDelegationTarget(null)} />
      )}
      <OperatorFormModal
        open={showCreate}
        onClose={onCloseCreate}
        mode="create"
        sessionOperatorId={sessionOperatorId}
        unit={unit}
      />

      {editTarget && (
        <OperatorFormModal
          open={!!editTarget}
          onClose={() => setEditTarget(null)}
          mode="edit"
          initial={{
            operatorId: editTarget.operatorId,
            name: editTarget.name,
            role: editTarget.role,
            phone: editTarget.phone,
            active: editTarget.active,
          }}
          sessionOperatorId={sessionOperatorId}
          unit={unit}
        />
      )}

    </div>
  );
}
