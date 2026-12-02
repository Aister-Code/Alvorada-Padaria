import { useContext, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { terminalSectorLabels, type TerminalSector } from "@/convex/operations/terminalsContracts";
import { Button } from "@/components/ui/button";
import { OperatorDelegationContext } from "@/auth/sessionCredential";
import { toast } from "@/components/providers/operationToast";
import { CatalogChoiceMarker } from "../catalog/_components/CatalogChoicePrimitives";
import { catalogContactFieldClassName as field } from "../catalog/_components/CatalogContactFields";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalMenuGroup } from "../dashboard/_components/OperationalMenuSection";

type Scope = { credential: string; unit: string };
type Data = FunctionReturnType<typeof api.operations.terminals.list>;
type Row = Data["rows"][number];
type CustodyTarget = Pick<Row, "id" | "name" | "version">;
type Action = Pick<FunctionArgs<typeof api.operations.terminals.changeCustody>, "action" | "destination" | "received">;

const sectors = Object.entries(terminalSectorLabels) as [TerminalSector, string][];
const errors: Record<string, string> = {
  terminal_conflict: "A ficha mudou. Confira a situação e tente novamente.",
  terminal_invalid_state: "Confira o destino e a situação atual da maquineta.",
  terminal_needed_on_route: "A maquineta ainda é necessária para um pedido em rota.",
  terminal_physical_confirmation_required: "Confirme o recebimento físico da maquineta no Caixa.",
  client_forbidden: "Seu acesso não autoriza essa movimentação.",
};

function useCustodyAction(scope: Scope, row: CustodyTarget) {
  const http = useClientRequests();
  const request = useRef<{ key: string; id: string } | null>(null);
  const flight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(input: Action, message: string) {
    if (flight.current) return false;
    flight.current = true;
    setBusy(true);
    setError("");
    const key = JSON.stringify([row.id, row.version, input]);
    if (request.current?.key !== key) request.current = { key, id: clientRequestId() };
    try {
      await http.mutation(api.operations.terminals.changeCustody, {
        ...scope, ...input, terminalId: row.id, expectedVersion: row.version, operationId: request.current.id,
      });
      request.current = null;
      toast.success(message);
      return true;
    } catch (cause) {
      setError(cause instanceof ConvexError && typeof cause.data === "string"
        ? errors[cause.data] ?? "Não foi possível movimentar a maquineta."
        : "Não foi possível movimentar a maquineta. Tente novamente.");
      return false;
    } finally {
      setBusy(false);
      flight.current = false;
    }
  }
  return { submit, busy, error };
}

function destinationLabel(handoff: NonNullable<Row["handoff"]>) {
  return [handoff.destinationName, terminalSectorLabels[handoff.destination.sector]].filter(Boolean).join(" · ");
}

function PhysicalConfirmation({ received, onChange, disabled }: {
  received: boolean; onChange: (value: boolean) => void; disabled: boolean;
}) {
  return <Button type="button" role="checkbox" aria-checked={received} variant="ghost"
    className="h-auto min-h-11 justify-start whitespace-normal text-left" disabled={disabled}
    onClick={() => onChange(!received)}>
    <CatalogChoiceMarker active={received} />Recebi a maquineta fisicamente no Caixa
  </Button>;
}

export function EquipmentCustodyControl({ scope, row, data }: { scope: Scope; row: Row; data: Data }) {
  const { submit, busy, error } = useCustodyAction(scope, row);
  const [open, setOpen] = useState(false);
  const [collecting, setCollecting] = useState(Boolean(row.issue));
  const [sector, setSector] = useState<TerminalSector>("balcao");
  const [operatorId, setOperatorId] = useState("");
  const [received, setReceived] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const currentSector = row.sector ?? (row.holderId ? "delivery" : "caixa");
  const people = (data.custodyPeople ?? []).filter(person =>
    (sector !== "delivery" || person.delivery) && (sector !== currentSector || person.id !== row.holderId));
  const recipient = people.find(person => person.id === operatorId);
  const handoff = row.handoff;
  const holder = row.holderId === data.actorId;
  if (data.custodyRestricted) return null;
  if (handoff) {
    const canCancel = data.manager || holder || handoff.requested.actor.operatorId === data.actorId;
    return <section aria-label="Troca pendente" className="space-y-2 rounded-lg bg-muted p-2">
      <p className="font-semibold">{handoff.approved ? "Troca autorizada · aguardando recebimento físico" : "Troca pendente"}</p>
      <p className="text-sm">Destino · {destinationLabel(handoff)}</p>
      {!handoff.approved && (data.manager || holder) && <Button type="button" className="min-h-11"
        disabled={busy} onClick={() => void submit({ action: "approve" }, "Autorização de custódia registrada.")}>
        {data.manager ? "Autorizar troca" : "Aceitar troca"}
      </Button>}
      {handoff.approved && data.cashier && <Button type="button" className="min-h-11"
        disabled={busy} onClick={() => { setReceived(false); setConfirmOpen(true); }}>
        Confirmar recebimento físico no Caixa
      </Button>}
      {canCancel && <Button type="button" variant="ghost" className="min-h-11" disabled={busy}
        onClick={() => void submit({ action: "cancel" }, "Solicitação cancelada.")}>Cancelar solicitação</Button>}
      {error && !confirmOpen && <p role="alert">{error}</p>}
      {confirmOpen && <OperationalDialog open title="Confirmar recebimento físico no Caixa"
        subtitle={row.name} busy={busy} onClose={() => setConfirmOpen(false)}
        footer={<Button type="button" disabled={!received || busy} className="min-h-11"
          onClick={async () => {
            if (await submit({ action: "collect", received: true }, "Recolhimento registrado no Caixa.")) setConfirmOpen(false);
          }}>Confirmar recolhimento</Button>}>
        <PhysicalConfirmation received={received} onChange={setReceived} disabled={busy} />
        {error && <p role="alert">{error}</p>}
      </OperationalDialog>}
    </section>;
  }
  if (!data.cashier || !row.active) return null;
  const hasStoreCustody = Boolean(row.holderId) || currentSector !== "caixa";
  const validDestination = collecting ? hasStoreCustody && (!data.manager || received)
    : (sector !== currentSector || Boolean(recipient)) && (sector !== "caixa" || Boolean(recipient)) &&
      (sector !== "delivery" || Boolean(recipient));
  function choose(value: boolean) {
    setCollecting(value);
    setReceived(false);
  }
  return <OperationalMenuGroup title="Trocar responsável" open={open} onOpenChange={setOpen}>
    <form className="space-y-2" onSubmit={async event => {
      event.preventDefault();
      if (!validDestination) return;
      const moved = await submit({
        action: "request",
        destination: collecting ? { sector: "caixa" } : { sector, operatorId: recipient?.id },
        ...(collecting && data.manager ? { received } : {}),
      }, data.manager ? (collecting ? "Recolhimento registrado no Caixa." : "Transferência concluída.")
        : "Solicitação de troca enviada.");
      if (moved) setOpen(false);
    }}>
      <fieldset className="grid gap-1">
        <legend className="text-sm font-semibold">Destino da maquineta</legend>
        <label className="flex min-h-11 items-center gap-2 rounded-md focus-within:ring-2 focus-within:ring-ring">
          <input type="radio" className="sr-only" name="movement" checked={!collecting}
            disabled={busy || Boolean(row.issue)} onChange={() => choose(false)} />
          <CatalogChoiceMarker active={!collecting} />Transferir para outro colaborador ou setor
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-md focus-within:ring-2 focus-within:ring-ring">
          <input type="radio" className="sr-only" name="movement" checked={collecting}
            disabled={busy || !hasStoreCustody} onChange={() => choose(true)} />
          <CatalogChoiceMarker active={collecting} />Recolher para o Caixa
        </label>
      </fieldset>
      {!collecting && <div className="grid gap-2">
        <label className="text-sm font-semibold">Setor
          <select className={field} value={sector} disabled={busy} onChange={event => {
            setSector(event.target.value as TerminalSector); setOperatorId("");
          }}>
            {sectors.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">Colaborador
          <select className={field} value={operatorId} disabled={busy} onChange={event => setOperatorId(event.target.value)}>
            <option value="">{sector === "caixa" || sector === "delivery" ? "Selecione" : "Somente o setor"}</option>
            {people.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>
      </div>}
      {collecting && data.manager && <PhysicalConfirmation received={received} onChange={setReceived} disabled={busy} />}
      <p className="text-xs text-muted-foreground">
        {data.manager ? "O portador atual recebe um aviso da mudança." :
          "A custódia atual permanece até o aceite do portador ou a autorização gerencial."}
      </p>
      <Button type="submit" variant="contextualSelected" className="min-h-11 w-full" disabled={!validDestination || busy}>
        {data.manager ? (collecting ? "Confirmar recolhimento" : "Confirmar transferência") : "Solicitar troca"}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
  </OperationalMenuGroup>;
}

export function EquipmentHolderRequests({ scope }: { scope: Scope }) {
  const delegation = useContext(OperatorDelegationContext);
  const rows = useQuery(api.operations.terminals.custodyRequests, delegation?.active ? "skip" : scope);
  if (!rows?.length) return null;
  return <section className="space-y-2 rounded-xl border border-border bg-card p-3" aria-label="Solicitações de maquineta">
    <h2 className="font-semibold">Solicitações de maquineta</h2>
    {rows.map(row => <HolderRequest key={row.id} row={row} scope={scope} />)}
  </section>;
}

function HolderRequest({ scope, row }: {
  scope: Scope; row: FunctionReturnType<typeof api.operations.terminals.custodyRequests>[number];
}) {
  const { submit, busy, error } = useCustodyAction(scope, row);
  return <div className="space-y-1 border-t border-border pt-2">
    <p className="font-semibold">{row.name} · {destinationLabel(row.handoff)}</p>
    <p className="text-sm">Solicitado por {row.handoff.requested.actor.name}</p>
    <Button type="button" variant="contextualSelected" className="min-h-11" disabled={busy}
      onClick={() => void submit({ action: "approve" }, "Aceite registrado.")}>Aceitar troca</Button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
