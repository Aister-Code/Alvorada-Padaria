import { EditIconButton } from "@/components/ui/EditIconButton";
import { useId, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { CreditCard, AlertCircle } from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { TerminalAction } from "@/convex/operations/terminalsContracts";
import { Button } from "@/components/ui/button";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { OperationalActionReadBoundary } from "../dashboard/_components/OperationalActionReadBoundary";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalMenuGroup, operationalMenuRowClassName } from "../dashboard/_components/OperationalMenuSection";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { useCourierMinute } from "./courierPeriodApi";

type Scope = { credential: string; unit: string };
type Data = FunctionReturnType<typeof api.operations.terminals.list>;
type Row = Data["rows"][number];
const names: Record<TerminalAction, string> = {
  save: "Salvar",
  issue: "Registrar retirada",
  transfer: "Registrar transferência",
  accept: "Recebi a maquineta",
  request_return: "Devolver maquineta",
  keep_for_outing: "Manter maquineta",
  undo_return_request: "Desfazer solicitação",
  return: "Confirmar recebimento",
  correct_return: "Corrigir devolução",
  report_issue: "Registrar problema",
  resolve_issue: "Resolver problema",
};
const events: Record<TerminalAction, string> = {
  save: "Cadastro atualizado",
  issue: "Maquineta retirada",
  transfer: "Maquineta transferida",
  accept: "Retirada aceita pelo entregador",
  request_return: "Devolução solicitada pelo entregador",
  keep_for_outing: "Mantida para as próximas saídas",
  undo_return_request: "Solicitação de devolução desfeita",
  return: "Devolução recebida",
  correct_return: "Devolução corrigida",
  report_issue: "Problema registrado",
  resolve_issue: "Problema resolvido",
};
const panel =
  "space-y-3 rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card";
const field = `mt-2 min-h-11 w-full rounded-[10px] border border-[#ded9cf] bg-background px-3 py-2 ${catalogReadingTextClassName}`;
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Manaus",
  dateStyle: "short",
  timeStyle: "short",
});
const when = (at: number) => dateTime.format(at);
type Shift = NonNullable<Row["holderShift"]>;
const shiftRange = ({ startAt, endAt }: Shift) => `${when(startAt)} → ${when(endAt)}`;

function CustodyShift({ shift, cancelled }: { shift: Shift; cancelled: boolean }) {
  useCourierMinute();
  const status = cancelled
    ? "Turno cancelado"
    : shift.endAt <= Date.now()
      ? "Turno encerrado"
      : "Turno vinculado";
  return (
    <p className={catalogReadingTextClassName}>
      <strong>{status}</strong> · {shiftRange(shift)}
    </p>
  );
}

export function DepartureTerminalControl({
  scope,
  courierId,
  data,
  allowReplacement = false,
}: { scope: Scope; courierId: Id<"operators">; data?: Data; allowReplacement?: boolean }) {
  const [issuing, setIssuing] = useState(false);
  if (!data) return <p role="status">Carregando maquinetas...</p>;
  const usable = data.rows.filter((row) => row.active && !row.issue);
  const assigned = (allowReplacement ? data.rows : usable).filter((row) => row.holderId === courierId);
  const available = usable.filter((row) => !row.holderId);
  const recipient = data.people.find((person) => person.id === courierId);
  const canIssue = data.cashier && (allowReplacement || !assigned.length);
  return (
    <div className="space-y-2">
      {allowReplacement && assigned.length > 0 && (
        <p>Registre a retirada da nova maquineta. A devolução da anterior é acompanhada em Maquinetas.</p>
      )}
      {assigned.map((row) => (
        <div key={row.id} className="space-y-1">
          <p className={row.issue ? "font-semibold text-muted-foreground" : "font-semibold text-emerald-800 dark:text-emerald-200"}>
            {row.name} · {row.issue ? "Problema registrado"
              : row.custody?.returnRequested ? "Devolução pendente"
              : row.custody && !row.custody.accepted ? "Aguardando aceite do entregador"
              : "Registrada pelo Caixa"}
          </p>
          {row.holderShift && <CustodyShift shift={row.holderShift} cancelled={row.shiftCancelled} />}
        </div>
      ))}
      {!assigned.length && <p className="text-muted-foreground">Retirada pendente</p>}
      {(canIssue || !assigned.length) && (!recipient || !available.length) && (
        <p className="text-muted-foreground">
          {recipient ? "Nenhuma maquineta disponível no Caixa." : "Confira o cadastro do entregador."}
        </p>
      )}
      {canIssue && recipient && available.length > 0 && (
        <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setIssuing(true)}>
          {allowReplacement && assigned.length > 0 ? "Registrar retirada de outra maquineta" : "Registrar retirada"}
        </Button>
      )}
      {issuing && canIssue && recipient && (
        <TerminalChange
          scope={scope}
          selection={{ action: "issue" }}
          people={data.people}
          recipient={recipient}
          available={available}
          onClose={() => setIssuing(false)}
        />
      )}
    </div>
  );
}

export function ReturnTerminalPanel({ scope }: { scope: Scope }) {
  const data = useQuery(api.operations.terminals.list, scope);
  const [selection, setSelection] = useState<Row | null>(null);
  const held = data?.cashier ? data.rows.filter((row) => row.custody?.returnRequested) : [];
  if (!held.length || !data) return null;
  return (
    <section className="mx-auto w-full max-w-2xl space-y-2 px-3 pb-3" aria-labelledby="cash-terminal-returns">
      <h2 id="cash-terminal-returns" className={catalogSectionTitleClassName}>Devoluções de maquinetas</h2>
      {held.map((row) => (
        <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
          <div>
            <p className="font-bold">{row.name}</p>
            <p className="text-muted-foreground">Com {row.holderName}</p>
            {row.holderShift && <CustodyShift shift={row.holderShift} cancelled={row.shiftCancelled} />}
          </div>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setSelection(row)}>
            Confirmar recebimento
          </Button>
        </div>
      ))}
      {selection && (
        <TerminalChange
          scope={scope}
          selection={{ action: "return", row: selection }}
          people={data.people}
          onClose={() => setSelection(null)}
        />
      )}
    </section>
  );
}

export function TerminalPanel({ scope, onOpenReturn }: { scope: Scope; onOpenReturn?: () => void }) {
  const data = useQuery(api.operations.terminals.list, scope);
  if (!data) return <p role="status">Carregando maquinetas...</p>;
  return (
    <TerminalList
      key={`${scope.credential}:${scope.unit}`}
      scope={scope}
      data={data}
      onOpenReturn={onOpenReturn}
    />
  );
}
export function TerminalWorkspaceControl(props:
  | { presentation: "menu"; scope?: Scope; onOpen: () => void }
  | { presentation: "dialog"; scope: Scope; onClose: () => void; onOpenReturn?: () => void }
) {
  if (props.presentation === "menu") {
    return (
      <Button type="button" variant="ghost" className={operationalMenuRowClassName} onClick={props.onOpen}>
        <CreditCard aria-hidden="true" /> Maquinetas
        {props.scope && (
          <OperationalActionReadBoundary key={props.scope.unit} fallback={null}>
            <TerminalUsageBadge scope={props.scope} />
          </OperationalActionReadBoundary>
        )}
      </Button>
    );
  }
  return (
    <OperationalDialog open title="Maquinetas" onClose={props.onClose}>
      <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível consultar as maquinetas. Feche e abra o painel para tentar novamente.</p>}>
        <TerminalPanel scope={props.scope} onOpenReturn={props.onOpenReturn} />
      </OperationalActionReadBoundary>
    </OperationalDialog>
  );
}

function TerminalUsageBadge({ scope }: { scope: Scope }) {
  const data = useQuery(api.operations.terminals.list, scope);
  const inUse = data?.rows.filter((row) => row.holderId).length ?? 0;
  return inUse > 0 ? (
    <span className="ml-auto whitespace-nowrap text-sm font-semibold">· {inUse} em uso</span>
  ) : null;
}

function TerminalHolderAction({ scope, row }: { scope: Scope; row: Row }) {
  const http = useClientRequests();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef<{ version: number; operationId: string } | null>(null);
  if (row.custody?.returnRequested) return null;
  const action = row.custody && !row.custody.accepted ? "accept" : "request_return";
  async function submit() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    if (attempt.current?.version !== row.version)
      attempt.current = { version: row.version, operationId: clientRequestId() };
    try {
      await http.mutation(api.operations.terminals.change, {
        ...scope,
        terminalId: row.id,
        expectedVersion: row.version,
        operationId: attempt.current.operationId,
        action,
      });
      toast.success(action === "accept" ? "Maquineta recebida." : "Devolução aguardando confirmação do Caixa.");
    } catch (error) {
      toast.error(error instanceof ConvexError && error.data === "terminal_needed_on_route"
        ? "A maquineta ainda é necessária para uma entrega em andamento."
        : "Não foi possível atualizar a maquineta. Confira a situação e tente novamente.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="col-span-2 space-y-1">
      <p className={catalogReadingTextClassName}>
        {action === "accept"
          ? "Confirme quando estiver com a maquineta em mãos."
          : "Toque ao entregar a maquineta no Caixa."}
      </p>
      <Button type="button" disabled={busy} onClick={() => void submit()}>{names[action]}</Button>
    </div>
  );
}
function TerminalList({ scope, data, onOpenReturn }: { scope: Scope; data: Data; onOpenReturn?: () => void }) {
  const [edit, setEdit] = useState<{
    action: TerminalAction;
    row?: Row;
  } | null>(null);
  const [history, setHistory] = useState<Id<"paymentTerminals"> | null>(null);
  const [report, setReport] = useState(false);
  return (
    <section className="space-y-3 p-3" aria-label="Maquinetas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          className={`flex items-center gap-2 ${catalogSectionTitleClassName}`}
        >
          <CreditCard className="h-5 w-5 text-[#596442] dark:text-[#d6dfbd]" />
          Maquinetas
        </h2>
        {data.manager && (
          <Button
            type="button"
            className="min-h-11"
            onClick={() => setEdit({ action: "save" })}
          >
            Nova maquineta
          </Button>
        )}
      </div>
      {data.rows.length === 0 && (
        <p className={catalogReadingTextClassName}>
          {data.cashier
            ? "Nenhuma maquineta cadastrada."
            : "Nenhuma maquineta sob sua responsabilidade."}
        </p>
      )}
      {data.rows.map((row) => (
        <article key={row.id} className={panel} aria-label={row.name}>
          <div className="flex items-start justify-between gap-3">
            <h3 className={catalogSectionTitleClassName}>{row.name}</h3>
            {data.manager && (
              <EditIconButton
                label={`Editar maquineta ${row.name}`}
                onClick={() => setEdit({ action: "save", row })}
              />
            )}
          </div>
          <p className={catalogReadingTextClassName}>
            {row.brand} · Terminal {row.terminalNumber}
          </p>
          <p
            className={`font-semibold ${catalogReadingTextClassName} ${row.holderId ? "text-[#80600d] dark:text-[#e2c875]" : "text-[#596442] dark:text-[#d6dfbd]"}`}
          >
            {row.holderId
              ? row.custody?.returnRequested ? "Aguardando devolução"
                : row.deliveries?.some((delivery) => !delivery.returnedToStore) ? "Em rota"
                : "Em uso"
              : row.active
                ? "Na loja"
                : "Inativa"}
          </p>
          {row.holderId && <p className={catalogReadingTextClassName}>Responsável · {row.holderName}</p>}
          {Boolean(row.deliveries?.length || row.lastOutingOrders?.length) && (
            <div>
              <p className="font-semibold">{row.holderId ? "Pedidos vinculados" : "Pedidos da última saída"}</p>
              {row.deliveries?.map((delivery, index) => (
                <p key={`${delivery.number}:${index}`} className={catalogReadingTextClassName}>
                  Pedido {delivery.number} · {delivery.returnedToStore ? "Volta registrada" : delivery.state === "delivered" ? "Entregue" : "Em rota"}
                  {delivery.cardCents !== null && ` · Cartão ${formatCheckoutMoney(delivery.cardCents)}`}
                </p>
              ))}
              {row.lastOutingOrders?.map((number) => <p key={number} className={catalogReadingTextClassName}>Pedido #{number}</p>)}
            </div>
          )}
          {onOpenReturn && row.deliveries?.some((delivery) => delivery.state === "delivered" && !delivery.returnedToStore) && (
            <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" onClick={onOpenReturn}>
              Ciente de retorno à loja · Abrir Acerto
            </Button>
          )}
          {row.holderShift && <CustodyShift shift={row.holderShift} cancelled={row.shiftCancelled} />}
          {row.custody?.returnRequested ? (
            <p className="font-semibold">Aguardando confirmação do Caixa</p>
          ) : row.custody && !row.custody.accepted ? (
            <p className="font-semibold">Aguardando aceite do entregador</p>
          ) : row.custody?.accepted && (
            <p className={catalogReadingTextClassName}>Aceite registrado · {when(row.custody.accepted.at)}</p>
          )}
          {row.issued && row.holderId && (
            <p className={catalogReadingTextClassName}>
              Retirada registrada por {row.issued.actor.name} ·{" "}
              {when(row.issued.at)}
            </p>
          )}
          {row.returned && !row.holderId && (
            <p className={catalogReadingTextClassName}>
              Devolução recebida por {row.returned.actor.name} ·{" "}
              {when(row.returned.at)}
            </p>
          )}
          {row.issue && (
            <p
              role="alert"
              className={`flex items-start gap-2 font-semibold text-red-700 motion-safe:animate-pulse dark:text-red-300 ${catalogReadingTextClassName}`}
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              {row.issue}
            </p>
          )}
          {data.cashier && row.holderId && (
            <OperationalMenuGroup title="Trocar responsável">
              <p className={`px-3 pb-2 ${catalogReadingTextClassName}`}>
                {row.custody?.returnRequested
                  ? "Confirme o recebimento físico no Caixa. Depois, registre a nova retirada para o próximo entregador."
                  : "Peça ao responsável para solicitar a devolução. Depois que o Caixa receber a maquineta, registre uma nova retirada."}
              </p>
            </OperationalMenuGroup>
          )}
          <div className="grid grid-cols-2 gap-2">
            {data.cashier && row.active && !row.issue && !row.holderId && data.people.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 whitespace-normal"
                onClick={() =>
                  setEdit({ action: "issue", row })
                }
              >
                {row.returned ? "Registrar nova retirada" : "Retirar"}
              </Button>
            )}
            {data.cashier && row.custody?.returnRequested && (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 whitespace-normal"
                onClick={() => setEdit({ action: "return", row })}
              >
                Confirmar recebimento físico no Caixa
              </Button>
            )}
            {row.holderId && (!data.cashier || row.holderId === data.actorId) && (
              <TerminalHolderAction scope={scope} row={row} />
            )}
            {!row.issue && (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 whitespace-normal"
                onClick={() => setEdit({ action: "report_issue", row })}
              >
                Informar problema
              </Button>
            )}
            {data.cashier && row.issue && (
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 whitespace-normal"
                onClick={() => setEdit({ action: "resolve_issue", row })}
              >
                Resolver problema
              </Button>
            )}
            {data.cashier && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                aria-expanded={history === row.id}
                onClick={() => setHistory(history === row.id ? null : row.id)}
              >
                Histórico
              </Button>
            )}
          </div>
          {history === row.id && (
            <TerminalHistory scope={scope} terminalId={row.id} />
          )}
        </article>
      ))}
      {edit && (
        <TerminalChange
          scope={scope}
          selection={edit}
          people={data.people}
          onClose={() => setEdit(null)}
        />
      )}
      {data.cashier && data.rows.length > 0 && (
        <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setReport(true)}>
          Relatório de maquinetas
        </Button>
      )}
      {report && <TerminalReport scope={scope} rows={data.rows} onClose={() => setReport(false)} />}
    </section>
  );
}
function TerminalChange({
  scope,
  selection,
  people,
  recipient,
  available,
  onClose,
}: {
  scope: Scope;
  selection: { action: TerminalAction; row?: Row };
  people: Data["people"];
  recipient?: Data["people"][number];
  available?: Row[];
  onClose: () => void;
}) {
  const [terminal, setTerminal] = useState("");
  const { action } = selection;
  const row = selection.row ?? available?.find((item) => item.id === terminal);
  const formId = useId();
  const [name, setName] = useState(row?.name ?? ""),
    [brand, setBrand] = useState<"Sipag" | "Cielo">(row?.brand ?? "Sipag"),
    [number, setNumber] = useState(row?.terminalNumber ?? ""),
    [active, setActive] = useState(row?.active ?? true),
    [courier, setCourier] = useState<string>(recipient?.id ?? ""),
    [note, setNote] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [denied, setDenied] = useState(false);
  const movesCustody = action === "issue" || action === "transfer";
  const [shiftId, setShiftId] = useState("");
  const refreshMinute = useCourierMinute();
  const shifts = useQuery(
    api.operations.terminals.activeShifts,
    movesCustody && courier ? { ...scope, courierId: courier as Id<"operators">, refreshMinute } : "skip",
  );
  const selectedShift = shifts?.find((shift) => shift.periodId === shiftId);
  const http = useClientRequests(),
    pending = useRef<{ signature: string; id: string } | null>(null),
    inFlight = useRef(false);
  const noteRequired =
    action === "transfer" ||
    action === "report_issue" ||
    action === "resolve_issue" ||
    (action === "save" && Boolean(row));
  async function submit() {
    if (inFlight.current || denied || (available && !row)) return;
    if (shiftId && !selectedShift) {
      setError("O turno selecionado está indisponível. Confira o turno antes de salvar.");
      return;
    }
    const payload = {
      ...scope,
      action,
      expectedVersion: row?.version ?? 0,
      ...(row ? { terminalId: row.id } : {}),
      ...(action === "save"
        ? {
            identity: {
              name: name.trim(),
              brand,
              terminalNumber: number.trim(),
              active,
            },
          }
        : {}),
      ...(movesCustody
        ? { courierId: courier as Id<"operators"> }
        : {}),
      ...(selectedShift ? { shiftId: selectedShift.periodId } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    if (
      (action === "save" && (!name.trim() || !number.trim())) ||
      (movesCustody && !courier) ||
      (noteRequired && note.trim().length < 3)
    ) {
      setError("Confira os campos obrigatórios.");
      return;
    }
    const signature = JSON.stringify(payload);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(api.operations.terminals.change, {
        ...payload,
        operationId: pending.current.id,
      });
      pending.current = null;
      toast.success("Salvo.");
      onClose();
    } catch (reason) {
      const code = reason instanceof ConvexError ? String(reason.data) : "";
      if (["client_unauthenticated", "client_forbidden"].includes(code)) {
        setDenied(true);
        setError("Acesso não autorizado. Faça login novamente.");
      } else if (code === "terminal_needed_on_route") {
        setError("Esta maquineta ainda é necessária para uma entrega em andamento. Registre outra compatível antes de receber a devolução.");
      } else
        setError(
          code === "terminal_conflict" || code === "terminal_operation_conflict"
            ? "Maquineta atualizada. Feche e revise antes de salvar."
            : code === "terminal_duplicate"
              ? "Este terminal já está cadastrado."
              : code === "terminal_shift_unavailable"
                ? "O turno selecionado está indisponível. Confira o turno antes de salvar."
              : code === "terminal_invalid_state"
                ? "Confira a situação da maquineta antes de salvar."
                : "Não foi possível salvar. Tente novamente.",
        );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title={
        action === "save"
          ? row
            ? "Editar maquineta"
            : "Nova maquineta"
          : names[action]
      }
      onClose={onClose}
      busy={busy}
      footer={
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            className="min-h-11 flex-1 whitespace-normal"
            disabled={busy || denied || Boolean(available && !row)}
          >
            {busy ? "Salvando..." : names[action]}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {available && (
          <label className={`block ${catalogReadingTextClassName}`}>
            Maquineta disponível *
            <select className={field} value={terminal} required disabled={busy} onChange={(event) => setTerminal(event.target.value)}>
              <option value="">Selecionar</option>
              {available.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.brand}</option>
              ))}
            </select>
          </label>
        )}
        {row && !available && (
          <p className={catalogReadingTextClassName}>
            {row.name} · {row.brand}
            {row.holderName ? ` · Com ${row.holderName}` : ""}
          </p>
        )}
        {action === "save" && (
          <>
            <label className={`block ${catalogReadingTextClassName}`}>
              Nome *
              <input
                className={field}
                required
                maxLength={60}
                value={name}
                disabled={busy}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className={`block ${catalogReadingTextClassName}`}>
              Marca *
              <select
                className={field}
                value={brand}
                disabled={busy}
                onChange={(e) => setBrand(e.target.value as "Sipag" | "Cielo")}
              >
                <option>Sipag</option>
                <option>Cielo</option>
              </select>
            </label>
            <label className={`block ${catalogReadingTextClassName}`}>
              Número do terminal *
              <input
                className={field}
                required
                maxLength={80}
                value={number}
                disabled={busy}
                onChange={(e) => setNumber(e.target.value)}
              />
            </label>
            <Button
              type="button"
              role="checkbox"
              aria-checked={active}
              variant="outline"
              className="min-h-11 gap-2"
              disabled={busy}
              onClick={() => setActive(!active)}
            >
              <CatalogChoiceMarker active={active} />
              Ativa
            </Button>
          </>
        )}
        {recipient ? (
          <p className={catalogReadingTextClassName}>Retirada em nome de {recipient.name}</p>
        ) : movesCustody && (
          <label className={`block ${catalogReadingTextClassName}`}>
            Entregador *
            <select
              className={field}
              required
              value={courier}
              disabled={busy}
              onChange={(e) => {
                setCourier(e.target.value);
                setShiftId("");
              }}
            >
              <option value="">Selecionar</option>
              {people
                .filter((p) => p.id !== row?.holderId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.code}
                  </option>
                ))}
            </select>
          </label>
        )}
        {movesCustody && courier && (
          shifts?.length || shiftId ? (
            <label className={`block ${catalogReadingTextClassName}`}>
              Turno (opcional)
              <select className={field} value={shiftId} disabled={busy} onChange={(event) => setShiftId(event.target.value)}>
                <option value="">Sem turno vinculado</option>
                {shiftId && !selectedShift && <option value={shiftId} disabled>Turno indisponível</option>}
                {shifts?.map((shift) => (
                  <option key={shift.periodId} value={shift.periodId}>{shiftRange(shift)}</option>
                ))}
              </select>
            </label>
          ) : (
            <p className={catalogReadingTextClassName}>
              {shifts ? "Sem turno vigente para este entregador." : "Consultando os turnos..."}
            </p>
          )
        )}
        {action === "return" && (
          <p className={catalogReadingTextClassName}>
            Confirme após receber a maquineta no Caixa.
          </p>
        )}
        {action === "transfer" && (
          <p className={catalogReadingTextClassName}>
            Confirme após passar a maquineta para o novo entregador.
          </p>
        )}
        <label className={`block ${catalogReadingTextClassName}`}>
          {noteRequired
            ? action === "resolve_issue"
              ? "Solução *"
              : "Motivo *"
            : "Observação (opcional)"}
          <textarea
            className={field}
            required={noteRequired}
            minLength={noteRequired ? 3 : undefined}
            maxLength={500}
            rows={3}
            value={note}
            disabled={busy}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className={catalogReadingTextClassName}>
            {error}
          </p>
        )}
      </form>
    </OperationalDialog>
  );
}
function TerminalReport({
  scope,
  rows,
  onClose,
}: {
  scope: Scope;
  rows: Row[];
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<Row["id"] | undefined>(rows[0]?.id);
  const row = rows.find((item) => item.id === selected) ?? rows[0];
  return (
    <OperationalDialog open title="Relatório de maquinetas" onClose={onClose}>
      {row ? (
        <div className="space-y-4">
          <label className={`block ${catalogReadingTextClassName}`}>
            Maquineta
            <select className={field} value={row.id} onChange={(event) => {
              setSelected(rows.find((item) => item.id === event.target.value)?.id);
            }}>
              {rows.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.brand} · {item.terminalNumber}</option>
              ))}
            </select>
          </label>
          <section className="space-y-1 rounded-lg bg-muted p-3" aria-label="Custódia atual">
            <h3 className={catalogSectionTitleClassName}>Custódia atual</h3>
            <p className={catalogReadingTextClassName}>{row.holderName ? `Com ${row.holderName}` : "No Caixa"}</p>
            {row.holderId && row.issued && <p className={catalogReadingTextClassName}>Desde {when(row.issued.at)} · Registrado por {row.issued.actor.name}</p>}
            {row.holderShift && <CustodyShift shift={row.holderShift} cancelled={row.shiftCancelled} />}
            {row.holderId && !row.holderShift && (
              <p className={catalogReadingTextClassName}>Sem turno vinculado</p>
            )}
          </section>
          <section aria-label="Histórico de custódia">
            <h3 className={catalogSectionTitleClassName}>Histórico de custódia</h3>
            <TerminalHistory key={row.id} scope={scope} terminalId={row.id} custodyOnly />
          </section>
        </div>
      ) : <p>Nenhuma maquineta cadastrada.</p>}
    </OperationalDialog>
  );
}

function TerminalHistory({
  scope,
  terminalId,
  cursor = null,
  custodyOnly = false,
}: {
  scope: Scope;
  terminalId: Id<"paymentTerminals">;
  cursor?: string | null;
  custodyOnly?: boolean;
}) {
  const data = useQuery(api.operations.terminals.history, {
      ...scope,
      terminalId,
      paginationOpts: { numItems: 10, cursor },
      ...(custodyOnly ? { custodyOnly: true } : {}),
    }),
    [more, setMore] = useState(false);
  if (!data) return <p role="status">Carregando histórico...</p>;
  return (
    <div className="space-y-3 border-t border-[#e6dfd5] pt-3 dark:border-border/50">
      {data.isDone && !cursor && !data.page.length && <p>Nenhuma movimentação registrada.</p>}
      {data.page.map((event) => {
        type Custody = { holderName?: string; holderShift?: Shift };
        const before = JSON.parse(event.before) as Custody | null;
        const after = JSON.parse(event.after) as Custody;
        return (
          <div key={event._id} className={catalogReadingTextClassName}>
            <strong>{events[event.action]}</strong>
            <p>
              {event.actor.name} · {when(event.at)}
            </p>
            {["issue", "transfer", "return"].includes(event.action) && (
              <>
                <p>{before?.holderName ?? "Caixa"} → {after.holderName ?? "Caixa"}</p>
                {before?.holderShift && <p>Turno de origem · {shiftRange(before.holderShift)}</p>}
                {after.holderShift && <p>Turno de destino · {shiftRange(after.holderShift)}</p>}
              </>
            )}
            {event.note && <p>{event.note}</p>}
          </div>
        );
      })}
      {!data.isDone &&
        (more ? (
          <TerminalHistory
            scope={scope}
            terminalId={terminalId}
            cursor={data.continueCursor}
            custodyOnly={custodyOnly}
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            onClick={() => setMore(true)}
          >
            Carregar mais
          </Button>
        ))}
    </div>
  );
}
