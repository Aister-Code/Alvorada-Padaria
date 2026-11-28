import { EditIconButton } from "@/components/ui/EditIconButton";
import { useRef, useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatClientCode } from "@/convex/clients/contracts";
import {
  clientErrorMessage,
  clientRequestId,
  useClientRequests,
  useClientCapacityNotice,
} from "./clientRequests";
export default function ClientIssues({
  unit,
  onEdit,
}: {
  unit: string;
  onEdit: (id: Id<"clientRegistrations">) => void;
}) {
  const { credential } = useOperatorAccess();
  const http = useClientRequests();
  const issues = usePaginatedQuery(
    api.clients.manage.issues,
    credential ? { credential, unit } : "skip",
    { initialNumItems: 10 },
  );
  const registry = useQuery(
    api.clients.manage.registryState,
    credential ? { credential, unit } : "skip",
  );
  const capacity = useClientCapacityNotice(unit);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resolution, setResolution] = useState<{
    id: Id<"clientIssues">;
    version: number;
  } | null>(null);
  const retry = useRef<{ payload: string; id: string } | null>(null);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!credential || !reason.trim() || loading || !registry) return;
    const data = resolution
      ? {
          unit,
          issueId: resolution.id,
          expectedVersion: resolution.version,
          reason: reason.trim(),
        }
      : { unit, expectedLimit: registry.limit, reason: reason.trim() };
    const payload = JSON.stringify(data);
    if (retry.current?.payload !== payload)
      retry.current = { payload, id: clientRequestId() };
    setLoading(true);
    setError("");
    try {
      if (resolution)
        await http.mutation(api.clients.manage.resolveIssue, {
          ...(data as {
            unit: string;
            issueId: Id<"clientIssues">;
            expectedVersion: number;
            reason: string;
          }),
          credential,
          requestId: retry.current.id,
        });
      else
        await http.mutation(api.clients.manage.extendCapacity, {
          ...(data as { unit: string; expectedLimit: number; reason: string }),
          credential,
          requestId: retry.current.id,
        });
      toast.success(
        resolution
          ? "Observação resolvida."
          : "Mais 10.000 cadastros autorizados.",
      );
      setResolution(null);
      setReason("");
      retry.current = null;
    } catch (failure) {
      setError(clientErrorMessage(failure));
    } finally {
      setLoading(false);
    }
  };
  return (
    <section className="space-y-4 border-t border-border pt-5">
      <h2 className="text-base font-semibold">Centro de Atenção · Clientes</h2>
      {registry && (
        <p className="text-sm text-muted-foreground">
          Próximo código: {formatClientCode(registry.nextCode)} · Limite:{" "}
          {formatClientCode(registry.limit)}
        </p>
      )}
      {capacity && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-400">
          Restam {capacity.remaining} vagas. Cada novo cadastro gera um alerta.
        </p>
      )}
      {issues.results.map((issue) => (
        <article
          key={issue._id}
          className="space-y-2 border border-border bg-card rounded-xl p-4"
        >
          <h3 className="text-sm font-semibold">
            {issue.kind === "same_address"
              ? "Cadastros incompletos no mesmo endereço"
              : "Autorização sem CPF solicitada"}
          </h3>
          <p className="text-sm text-muted-foreground">
            {issue.kind === "same_address"
              ? "Confira os dados. Os cadastros permanecem separados."
              : "Complete o CPF ou registre a autorização do gerente."}
          </p>
          {issue.clients.map((client) => (
            <div
              key={client._id}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span>
                {formatClientCode(client.code)} · {client.name}
              </span>
              <EditIconButton
                label={`Editar cliente ${client.name}`}
                onClick={() => onEdit(client._id)}
              />
            </div>
          ))}
          <Button
            variant="outline"
            onClick={() => {
              setResolution({ id: issue._id, version: issue.version });
              setReason("");
              setError("");
            }}
          >
            Resolver observação
          </Button>
        </article>
      ))}
      {issues.status === "CanLoadMore" && (
        <Button variant="ghost" onClick={() => issues.loadMore(10)}>
          Ver mais observações
        </Button>
      )}
      {issues.status === "Exhausted" && !issues.results.length && (
        <p className="text-sm text-muted-foreground">
          Sem observações pendentes.
        </p>
      )}
      {registry && (
        <form
          onSubmit={save}
          className="space-y-3 rounded-xl border border-border p-4"
        >
          <p className="text-sm font-medium">
            {resolution ? "Resolver observação" : "Ampliar limite de cadastros"}
          </p>
          <label className="block text-sm space-y-1.5">
            Motivo *
            <Input
              aria-label="Motivo da autorização"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            {resolution && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setResolution(null);
                  setReason("");
                }}
              >
                Cancelar
              </Button>
            )}
            <Button type="submit" disabled={!reason.trim() || loading}>
              {loading
                ? "Salvando..."
                : resolution
                  ? "Resolver"
                  : "Autorizar mais 10.000 cadastros"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
