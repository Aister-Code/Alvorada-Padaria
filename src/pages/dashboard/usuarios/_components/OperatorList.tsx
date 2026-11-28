import { useOperatorAccess } from "@/auth/sessionCredential";
import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { UserPlus, Users } from "lucide-react";
import { motion } from "motion/react";
import OperatorRow from "./OperatorRow.tsx";
import OperatorFormModal from "./OperatorFormModal.tsx";
import PinResetModal from "./PinResetModal.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";
import { isManagerRole, isOwnerRole } from "@/convex/auth/rolePermissions";
import { DelegationSettings } from "../../_components/OperatorDelegation";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../../_components/OperationalDialog";
import { useClientRequests } from "../../../clientes/clientRequests";
import { contextualActionLabels, listContextualExtras, setContextualExtra } from "../../../operations/ContextualResolution";

type Operator = Omit<Doc<"operators">, "pinHash" | "authVersion">;

type Props = {
  sessionOperatorId: string;
  unit: string;
};

type Filter = "all" | "active" | "inactive";

function OperatorExtraAccess({
  credential,
  unit,
  target,
  onClose,
}: {
  credential: string;
  unit: string;
  target: Operator;
  onClose: () => void;
}) {
  const args = { credential, unit, operatorId: target._id };
  const access = useQuery(api.operations.terminals.extraAccess, unit === "matriz" ? args : "skip");
  const extras = useQuery(listContextualExtras, args);
  const http = useClientRequests();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <OperationalDialog open title="Autorizações extras" subtitle={target.name} onClose={onClose} busy={busy}>
      <section className="space-y-2">
        <h3 className="font-semibold">Acesso básico</h3>
        <p>Herdado dos setores atribuídos ao colaborador nesta unidade.</p>
      </section>
      <section className="space-y-2">
        <h3 className="font-semibold">Extras · {unit === "matriz" ? "Matriz" : unit}</h3>
        {access ? (
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={access.enabled} disabled={busy}
              onChange={async event => {
                setBusy(true);
                setError(false);
                try {
                  await http.mutation(api.operations.terminals.setExtraAccess, {
                    ...args, enabled: event.target.checked,
                  });
                } catch {
                  setError(true);
                } finally {
                  setBusy(false);
                }
              }} />
            Vincular maquineta ao entregador do pedido
          </label>
        ) : unit === "matriz" && <p role="status">Carregando acesso de maquineta…</p>}
        {Array.isArray(extras) && extras.map(({ action, enabled }) => (
          <label key={action} className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={enabled} disabled={busy}
              onChange={async event => {
                setBusy(true);
                setError(false);
                try {
                  await http.mutation(setContextualExtra, { ...args, action, enabled: event.target.checked });
                } catch {
                  setError(true);
                } finally {
                  setBusy(false);
                }
              }} />
            {contextualActionLabels[action]}
          </label>
        ))}
        {error && <p role="alert">Não foi possível atualizar a autorização.</p>}
      </section>
    </OperationalDialog>
  );
}

export default function OperatorList({ sessionOperatorId, unit }: Props) {
  const { credential, operator } = useOperatorAccess();
  const operators = useQuery(
    api.operators.manage.listOperatorsByUnit,
    credential ? { unit, credential } : "skip",
  );

  const [filter, setFilter] = useState<Filter>("active");
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<Operator | null>(null);
  const [pinTarget, setPinTarget] = useState<Operator | null>(null);
  const [extraTarget, setExtraTarget] = useState<Operator | null>(null);
  const [delegationTarget, setDelegationTarget] = useState<Operator | null>(null);

  const filtered = (operators ?? []).filter((op) => {
    if (filter === "active") return op.active;
    if (filter === "inactive") return !op.active;
    return true;
  });

  const filterBtn = (f: Filter, label: string) => (
    <button
      onClick={() => setFilter(f)}
      className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
        filter === f
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:text-foreground hover:bg-accent"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-4">
      {/* Cabeçalho da lista */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1 bg-secondary rounded-xl p-1">
          {filterBtn("active", "Ativos")}
          {filterBtn("inactive", "Inativos")}
          {filterBtn("all", "Todos")}
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="cursor-pointer flex items-center gap-1.5 h-9 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-medium tracking-wide hover:opacity-90 active:scale-[0.98] transition-all"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Novo Operador
        </button>
      </div>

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
            {filter === "inactive"
              ? "Nenhum operador inativo"
              : "Nenhum operador cadastrado"}
          </p>
          <p className="text-xs text-muted-foreground">
            {filter === "active" || filter === "all"
              ? 'Clique em "Novo Operador" para adicionar.'
              : "Operadores desativados aparecerão aqui."}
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
                onResetPin={setPinTarget}
              />
              {credential && isOwnerRole(operator?.role) && op.active && op.role === "gerente" && (
                <Button type="button" variant="outline" className="mt-2 min-h-11"
                  aria-label={`Atuar em nome de colaboradores · ${op.name}`}
                  onClick={() => setDelegationTarget(op)}>
                  Atuar em nome de colaboradores
                </Button>
              )}
              {credential && isManagerRole(operator?.role) &&
                op.active && op.operatorId !== sessionOperatorId && !isManagerRole(op.role) && (
                  <Button type="button" variant="outline" className="mt-2 min-h-11"
                    aria-label={`Autorizações extras de ${op.name}`}
                    onClick={() => setExtraTarget(op)}>
                    Autorizações extras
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
      {extraTarget && credential && (
        <OperatorExtraAccess
          key={`${unit}:${extraTarget._id}`}
          credential={credential}
          unit={unit}
          target={extraTarget}
          onClose={() => setExtraTarget(null)}
        />
      )}
      <OperatorFormModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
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

      {pinTarget && (
        <PinResetModal
          open={!!pinTarget}
          onClose={() => setPinTarget(null)}
          operatorId={pinTarget.operatorId}
          operatorName={pinTarget.name}
          sessionOperatorId={sessionOperatorId}
          unit={unit}
        />
      )}
    </div>
  );
}
