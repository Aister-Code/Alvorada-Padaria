import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { AttentionIssue } from "@/convex/catalog/managerIssues";
import {
  attentionPriorityLabels,
  attentionStatusLabels,
  attentionAreaLabels,
  attentionError as issueError,
} from "@/convex/catalog/managerIssueContracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { OperationalDialog } from "./OperationalDialog";
import { ProductReviewWorkspace } from "./ProductReviewWorkspace";
import { withApprovedCatalogImages } from "@/pages/catalog/_components/catalogProductImages";
import { ProductRowEditor } from "@/pages/price-list/ProductRowEditor";
import type { PriceProduct } from "@/pages/price-list/selection";
import type { Id } from "@/convex/_generated/dataModel";
import type { InterfaceScale } from "./InterfaceScalePopover";

export function ManagerIssueDetail({
  issue,
  credential,
  unit,
  product,
  categories,
  onClose,
  onBusyChange,
  scale,
  inline = false,
  initiallyEditing = false,
  reviewTypes = [],
  recommendedImageUrl,
}: {
  inline?: boolean;
  initiallyEditing?: boolean;
  reviewTypes?: string[];
  recommendedImageUrl?: string;
  issue: AttentionIssue;
  credential: string;
  unit: string;
  product?: PriceProduct;
  categories: { _id: Id<"categories">; name: string }[];
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  scale?: InterfaceScale;
}) {
  const change = useMutation(api.catalog.managerIssues.change);
  const approve = useMutation(api.auth.pinReset.approveReset);
  const reject = useMutation(api.auth.pinReset.rejectReset);
  const events = useQuery(api.catalog.managerIssues.events, {
    credential,
    unit,
    key: issue.key,
  });
  const [editing, setEditing] = useState(
    initiallyEditing && issue.source === "catalog" && !!product,
  );
  const [title, setTitle] = useState(issue.title);
  const [note, setNote] = useState(issue.note);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const version = useRef(issue.version);
  const history = !["open", "analysis"].includes(issue.status);
  const setSaving = (value: boolean) => {
    setBusy(value);
    onBusyChange(value);
  };
  async function act(status: AttentionIssue["status"]) {
    if (busy) return;
    setSaving(true);
    setError("");
    try {
      await change({
        credential,
        unit,
        key: issue.key,
        expectedVersion: version.current,
        status,
        reason,
        ...(editing && issue.source === "manual" ? { title, note } : {}),
      });
      toast.success(
        status === "analysis"
          ? "Pendência em análise."
          : status === "open"
            ? "Pendência reaberta."
            : "Registro atualizado.",
      );
      onClose();
    } catch (err) {
      setError(issueError(err));
    } finally {
      setSaving(false);
    }
  }
  async function decidePin(accepted: boolean) {
    if (!issue.resetId || busy) return;
    setSaving(true);
    setError("");
    try {
      const success = await (accepted ? approve : reject)({
        credential,
        unit,
        resetId: issue.resetId,
        ...(!accepted ? { reason } : {}),
      });
      if (!success.success)
        throw new ConvexError(
          "A solicitação já foi encerrada. Atualize a lista.",
        );
      toast.success(accepted ? "PIN aprovado." : "Solicitação recusada.");
      onClose();
    } catch (err) {
      setError(issueError(err));
    } finally {
      setSaving(false);
    }
  }
  const footer =
    editing && issue.source === "catalog" ? undefined : (
      <div className="space-y-2">
        {history ? (
          issue.source !== "pin" && (
            <Button
              disabled={busy}
              className="min-h-11 w-full"
              onClick={() => void act("open")}
            >
              Reabrir pendência
            </Button>
          )
        ) : issue.source === "pin" ? (
          <div className="flex gap-2">
            <Button
              disabled={busy}
              className="min-h-11 flex-1"
              onClick={() => void decidePin(true)}
            >
              Aprovar
            </Button>
            <Button
              disabled={busy || !reason.trim()}
              variant="outline"
              className="min-h-11 flex-1"
              onClick={() => void decidePin(false)}
            >
              Recusar
            </Button>
          </div>
        ) : (
          <>
            {issue.source === "catalog" && product ? (
              <Button
                disabled={busy}
                className="min-h-11 w-full"
                onClick={() => setEditing(true)}
              >
                Editar e resolver
              </Button>
            ) : (
              <Button
                disabled={busy || !reason.trim()}
                className="min-h-11 w-full"
                onClick={() => void act("resolved")}
              >
                {editing ? "Salvar e resolver" : "Resolver pendência"}
              </Button>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy}
                variant="outline"
                className="min-h-11 flex-1"
                onClick={() => void act("analysis")}
              >
                {editing ? "Salvar em análise" : "Iniciar análise"}
              </Button>
              {issue.source === "manual" && (
                <Button
                  disabled={busy}
                  variant="ghost"
                  className="min-h-11 flex-1"
                  onClick={() => {
                    if (editing) {
                      setTitle(issue.title);
                      setNote(issue.note);
                    }
                    setEditing(!editing);
                  }}
                >
                  {editing ? "Cancelar edição" : "Editar apontamento"}
                </Button>
              )}
            </div>
            {issue.source === "manual" && (
              <details className="text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
                  Mais ações
                </summary>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    disabled={busy || !reason.trim()}
                    className="min-h-11 flex-1"
                    onClick={() => void act("cancelled")}
                  >
                    Cancelar solicitação
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy || !reason.trim()}
                    className="min-h-11 flex-1"
                    onClick={() => void act("archived")}
                  >
                    Apagar da lista
                  </Button>
                </div>
                <p className="py-2 text-muted-foreground">
                  O registro permanece no histórico. Produtos e pedidos são
                  preservados.
                </p>
              </details>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  if (editing && !history && unit === "matriz" && issue.source === "catalog" && issue.productId &&
      ["disponibilidade", "fotos", "precos"].includes(issue.type))
    return <ProductReviewWorkspace inline={inline} scope={{ credential, unit }}
      initialProductId={issue.productId} onClose={onClose} onBusyChange={onBusyChange} />;
  return (
    <OperationalDialog
      inline={inline}
      open
      title={inline ? "Revisão do cadastro" : issue.title}
      onClose={() => {
        if (!busy) onClose();
      }}
      busy={busy}
      footer={footer}
      scale={scale}
    >
      {!inline && (
        <div className="space-y-2 text-sm">
          <p className="font-semibold">
            {attentionAreaLabels[issue.area]} ·{" "}
            {attentionStatusLabels[issue.status]}
          </p>
          <p className="text-muted-foreground">
            {attentionPriorityLabels[issue.priority]} ·{" "}
            {issue.source === "manual"
              ? "Apontamento manual"
              : issue.source === "document"
                ? "Conferência documental"
                : issue.source === "pin"
                  ? "Solicitação de acesso"
                  : "Verificação do catálogo"}
          </p>
          <p className="break-words">{issue.note}</p>
          <p className="text-muted-foreground">
            {issue.date.split("-").reverse().join("/")} · {issue.collaborator}
          </p>
        </div>
      )}
      {editing && issue.source === "catalog" && product ? (
        <ProductRowEditor
          product={product}
          approvedImageUrl={
            recommendedImageUrl ??
            withApprovedCatalogImages([
              { ...product, imageUrl: undefined },
            ])?.[0]?.imageUrl
          }
          categories={categories}
          credential={credential}
          initiallyEditing
          reviewAvailability={
            issue.type === "disponibilidade" ||
            reviewTypes.includes("disponibilidade")
          }
          reviewPhoto={issue.type === "fotos" || reviewTypes.includes("fotos")}
          compactReview={
            reviewTypes.length > 0 &&
            reviewTypes.every((type) =>
              ["disponibilidade", "fotos"].includes(type),
            )
          }
          saveLabel="Salvar e resolver"
          onBusyChange={setSaving}
          onCancel={() => {
            setEditing(false);
          }}
          beforeSave={async () => {
            await change({
              credential,
              unit,
              key: issue.key,
              expectedVersion: version.current,
              status: "analysis",
              reason: "",
            });
            version.current++;
          }}
          onSaved={async () => {
            await change({
              credential,
              unit,
              key: issue.key,
              expectedVersion: version.current,
              status: "resolved",
              reason: "Correção salva e condição conferida no catálogo.",
            });
            toast.success("Correção salva e pendência resolvida.");
            onClose();
          }}
        />
      ) : (
        <>
          {editing && issue.source === "manual" && (
            <>
              <label className="block space-y-1 text-sm font-semibold">
                Título
                <Input
                  disabled={busy}
                  value={title}
                  maxLength={200}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="block space-y-1 text-sm font-semibold">
                Problema
                <Textarea
                  disabled={busy}
                  value={note}
                  maxLength={2000}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
            </>
          )}
          {!history && issue.source !== "catalog" && (
            <label className="block space-y-1 text-sm font-semibold">
              {issue.source === "document"
                ? "Decisão do gerente"
                : issue.source === "pin"
                  ? "Motivo da recusa"
                  : "Motivo ou solução"}
              <Textarea
                disabled={busy}
                value={reason}
                maxLength={2000}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  issue.source === "document"
                    ? "Registre o que foi definido."
                    : "Descreva a solução ou o motivo do encerramento."
                }
              />
            </label>
          )}
          {!history && issue.source === "catalog" && (
            <p className="text-sm text-muted-foreground">
              A correção será conferida no catálogo antes de resolver.
            </p>
          )}
          {history && (
            <p className="text-sm">
              {issue.reason}
              <br />
              {issue.updatedAt
                ? new Date(issue.updatedAt).toLocaleString("pt-BR")
                : "Data de conclusão não registrada"}
              {issue.updatedByName && " · " + issue.updatedByName}
            </p>
          )}
        </>
      )}
      {events && events.length > 0 && (
        <details className="text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
            Histórico deste problema
          </summary>
          <ol className="space-y-3 border-l border-border pl-3">
            {events.map((event) => (
              <li key={event._id}>
                <p className="font-semibold">
                  {attentionStatusLabels[
                    event.action as AttentionIssue["status"]
                  ] ?? "Criada"}
                </p>
                <p className="text-muted-foreground">
                  {new Date(event.date).toLocaleString("pt-BR")} ·{" "}
                  {event.actorName}
                </p>
                {event.reason && <p className="break-words">{event.reason}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </OperationalDialog>
  );
}
