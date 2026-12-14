import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import {
  ManagerFilterSelect,
  SelectItem,
} from "../dashboard/_components/ManagerIssuePrimitives";
import { catalogReadingTextClassName } from "../catalog/_components/CatalogChoicePrimitives";
import { operationalSaveErrorMessage } from "../catalog/_components/operationalFeedback";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import {
  cancellationOptionsRef,
  cancellationSettingsSaveRef,
} from "./cancellationReferences";
type Draft = {
  primaryRole: "gerente" | "proprietario";
  primaryId: string;
  substituteId: string;
  version: number;
};
export function CancellationSettings({
  credential,
  onClose,
}: {
  credential: string;
  onClose: () => void;
}) {
  const data = useQuery(cancellationOptionsRef, { credential, unit: "matriz" });
  const [draft, setDraft] = useState<Draft | null>(null),
    [busy, setBusy] = useState(false);
  const flight = useRef(false),
    pending = useRef<{ signature: string; id: string } | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback();
  const values =
    draft ??
    (data
      ? {
          primaryRole: data.primaryRole,
          primaryId: data.primaryId ?? "auto",
          substituteId: data.substituteId ?? "none",
          version: data.version,
        }
      : null);
  const stale = Boolean(draft && data && draft.version !== data.version);
  async function save() {
    if (flight.current || !values || !data?.canConfigure) return;
    const payload = {
      credential,
      unit: "matriz" as const,
      primaryRole: values.primaryRole,
      ...(values.primaryId !== "auto"
        ? { primaryId: values.primaryId as Id<"operators"> }
        : {}),
      ...(values.substituteId !== "none"
        ? { substituteId: values.substituteId as Id<"operators"> }
        : {}),
      expectedVersion: values.version,
    };
    const signature = JSON.stringify(payload);
    if (stale && pending.current?.signature !== signature) {
      feedback.show({
        kind: "error",
        message: "Configuração atualizada. Revise antes de salvar.",
      });
      return;
    }
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    try {
      const saved = await http.mutation(cancellationSettingsSaveRef, {
        ...payload,
        operationId: pending.current.id,
      });
      if (!mounted.current) return;
      pending.current = null;
      setDraft({ ...values, version: saved.version });
      feedback.show({
        kind: "success",
        message: "Responsável pelo cancelamento salvo.",
      });
      onClose();
    } catch (error) {
      if (mounted.current)
        feedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(error),
        });
    } finally {
      flight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title="Configuração de cancelamentos"
      busy={busy}
      onClose={onClose}
      footer={
        <Button
          type="button"
          className={`min-h-11 w-full ${catalogReadingTextClassName}`}
          disabled={busy || !values || !data?.canConfigure}
          onClick={() => void save()}
        >
          Salvar configuração
        </Button>
      }
    >
      {!values || !data ? (
        <p role="status">Carregando responsáveis...</p>
      ) : !data.canConfigure ? (
        <p role="alert">Acesso gerencial necessário.</p>
      ) : (
        <>
          <fieldset disabled={busy} className="space-y-4">
            <ManagerFilterSelect
              label="Perfil padrão"
              value={values.primaryRole}
              onChange={(role) =>
                setDraft({
                  ...values,
                  primaryRole: role as Draft["primaryRole"],
                  primaryId: "auto",
                })
              }
            >
              <SelectItem value="gerente">Gerente</SelectItem>
              <SelectItem value="proprietario">Proprietário(a)</SelectItem>
            </ManagerFilterSelect>
            <ManagerFilterSelect
              label="Responsável padrão"
              value={values.primaryId}
              onChange={(id) => setDraft({ ...values, primaryId: id })}
            >
              <SelectItem value="auto">Padrão do perfil</SelectItem>
              {values.primaryId !== "auto" &&
                !data.people.some(
                  (p) =>
                    p.id === values.primaryId &&
                    (values.primaryRole === "gerente"
                      ? p.role === "gerente"
                      : p.role !== "gerente"),
                ) && (
                  <SelectItem value={values.primaryId} disabled>
                    Revise o responsável
                  </SelectItem>
                )}
              {data.people
                .filter((p) =>
                  values.primaryRole === "gerente"
                    ? p.role === "gerente"
                    : p.role !== "gerente",
                )
                .map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
            </ManagerFilterSelect>
            <ManagerFilterSelect
              label="Substituto autorizado"
              value={values.substituteId}
              onChange={(id) => setDraft({ ...values, substituteId: id })}
            >
              <SelectItem value="none">Sem substituto definido</SelectItem>
              {values.substituteId !== "none" &&
                !data.people.some((p) => p.id === values.substituteId) && (
                  <SelectItem value={values.substituteId} disabled>
                    Substituto indisponível
                  </SelectItem>
                )}
              {data.people
                .filter((p) => p.id !== values.primaryId)
                .map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
            </ManagerFilterSelect>
          </fieldset>
          {stale && (
            <div role="alert">
              <p>Configuração atualizada. Revise antes de salvar.</p>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setDraft(null);
                  pending.current = null;
                }}
              >
                Revisar configuração
              </Button>
            </div>
          )}
        </>
      )}
    </OperationalDialog>
  );
}
