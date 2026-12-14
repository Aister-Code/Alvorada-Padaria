import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  attentionAreaLabels,
  attentionError,
  type AttentionArea,
} from "@/convex/catalog/managerIssueContracts";
import { OperationalDialog } from "./OperationalDialog";
import { ManagerFilterSelect, SelectItem } from "./ManagerIssuePrimitives";
import type { InterfaceScale } from "./InterfaceScalePopover";
import { isManagerRole } from "@/convex/auth/rolePermissions";
export function AdministrativeCompose({
  credential,
  unit,
  manager,
  onClose,
  onBusyChange,
  scale,
}: {
  credential: string;
  unit: string;
  manager: boolean;
  onClose: () => void;
  onBusyChange: (v: boolean) => void;
  scale?: InterfaceScale;
}) {
  const people = useQuery(api.administration.central.recipients, {
    credential,
    unit,
  });
  const send = useMutation(api.administration.central.send);
  const [kind, setKind] = useState<"notice" | "request">("notice"),
    [target, setTarget] = useState<"person" | "role" | "unit">("person"),
    [recipient, setRecipient] = useState(""),
    [role, setRole] = useState(""),
    [area, setArea] = useState<AttentionArea>("pedidos"),
    [title, setTitle] = useState(""),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [operationId] = useState(() => crypto.randomUUID());
  async function save() {
    if (busy) return;
    setBusy(true);
    onBusyChange(true);
    setError("");
    try {
      await send({
        credential,
        unit,
        kind,
        target,
        title,
        note,
        area,
        operationId,
        ...(target === "person"
          ? { recipientId: recipient as Id<"operators"> }
          : target === "role"
            ? { role }
            : {}),
      });
      toast.success("Mensagem enviada.");
      onClose();
    } catch (e) {
      setError(attentionError(e));
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }
  return (
    <OperationalDialog
      open
      title="Nova mensagem"
      onClose={onClose}
      scale={scale}
      busy={busy}
      footer={
        <Button
          className="min-h-11 w-full"
          disabled={
            busy ||
            !title.trim() ||
            !note.trim() ||
            (target === "person" && !recipient) ||
            (target === "role" && !role)
          }
          onClick={() => void save()}
        >
          Enviar
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ManagerFilterSelect
          label="Tipo"
          value={kind}
          onChange={(v) => {
            setKind(v as typeof kind);
            setRecipient("");
            setRole("");
            setTarget("person");
          }}
        >
          <SelectItem value="notice">Comunicado</SelectItem>
          <SelectItem value="request">Solicitação à gerência</SelectItem>
        </ManagerFilterSelect>
        <ManagerFilterSelect
          label="Área"
          value={area}
          onChange={(v) => setArea(v as AttentionArea)}
        >
          {Object.entries(attentionAreaLabels).map(([v, label]) => (
            <SelectItem key={v} value={v}>
              {label}
            </SelectItem>
          ))}
        </ManagerFilterSelect>
        {manager && (
          <ManagerFilterSelect
            label="Enviar para"
            value={target}
            onChange={(v) => setTarget(v as typeof target)}
          >
            <SelectItem value="person">Pessoa</SelectItem>
            <SelectItem value="role">Perfil</SelectItem>
            {kind === "notice" && <SelectItem value="unit">Unidade</SelectItem>}
          </ManagerFilterSelect>
        )}
        {target === "person" && (
          <ManagerFilterSelect
            label="Destinatário"
            value={recipient}
            onChange={setRecipient}
          >
            {people
              ?.filter((p) => kind !== "request" || isManagerRole(p.role))
              .map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
          </ManagerFilterSelect>
        )}
        {target === "role" && (
          <ManagerFilterSelect label="Perfil" value={role} onChange={setRole}>
            {[
              ...new Set(
                people
                  ?.filter((p) => kind !== "request" || isManagerRole(p.role))
                  .map((p) => p.role),
              ),
            ].map((r) => (
              <SelectItem key={r} value={r}>
                {(
                  {
                    gerente: "Gerente",
                    proprietaria: "Proprietária",
                    proprietario: "Proprietário",
                    producao: "Produção",
                    atendente: "Atendimento",
                    caixa: "Caixa",
                    estoque: "Estoque",
                    financeiro: "Financeiro",
                    delivery: "Delivery",
                  } as Record<string, string>
                )[r] ?? r}
              </SelectItem>
            ))}
          </ManagerFilterSelect>
        )}
      </div>
      <label className="block space-y-1 text-sm font-semibold">
        Assunto
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          className="min-h-11"
        />
      </label>
      <label className="block space-y-1 text-sm font-semibold">
        Mensagem
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={3000}
          className="min-h-28"
        />
      </label>
      {target === "unit" && (
        <p className="text-sm text-muted-foreground">
          Todos os colaboradores ativos desta unidade receberão o comunicado.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </OperationalDialog>
  );
}
