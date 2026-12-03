import { EditIconButton } from "@/components/ui/EditIconButton";
import { useId, useRef, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { ConvexError, type Infer } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { CreditCard, AlertCircle, ChevronRight, PackageCheck } from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { terminalSectorLabels, type TerminalSector, type TerminalAction, type terminalEventAction } from "@/convex/operations/terminalsContracts";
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
import { EquipmentCustodyControl } from "./EquipmentCustodyControl";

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
const events: Record<Infer<typeof terminalEventAction>, string> = {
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
  custody_requested: "Troca solicitada",
  custody_approved: "Troca autorizada",
  custody_transferred: "Custódia transferida",
  custody_collected: "Recolhimento confirmado no Caixa",
  custody_cancelled: "Solicitação de troca cancelada",
};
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
  const available = usable.filter((row) => !row.holderId && !row.handoff);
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
  const held = data?.cashier ? data.rows.filter((row) => row.custody?.returnRequested && !row.handoff) : [];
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
          <TerminalChange inline scope={scope} selection={{ action: "return", row }} people={data.people} onClose={() => {}} />
        </div>
      ))}
    </section>
  );
}

export function TerminalRegistrationControl({ scope }: { scope: Scope }) {
  const data = useQuery(api.operations.terminals.list, scope);
  const [open, setOpen] = useState(false);
  if (!data?.manager) return null;
  return <>
    <Button type="button" variant="outline" className="min-h-11 max-w-full whitespace-normal"
      onClick={() => setOpen(true)}>Nova maquineta</Button>
    {open && <TerminalChange scope={scope} selection={{ action: "save" }} people={data.people} onClose={() => setOpen(false)} />}
  </>;
}

export function TerminalPanel({ scope, registrationInHeader = false }: { scope: Scope; registrationInHeader?: boolean }) {
  const data = useQuery(api.operations.terminals.list, scope);
  if (!data) return <p role="status">Carregando maquinetas...</p>;
  return (
    <TerminalList
      key={`${scope.credential}:${scope.unit}`}
      scope={scope}
      data={data}
      registrationInHeader={registrationInHeader}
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
  const { scope, onClose, onOpenReturn } = props;
  return onOpenReturn ? (
    <OperationalActionReadBoundary fallback={<TerminalDialog scope={scope} onClose={onClose} />}>
      <TerminalDialogWithReturn scope={scope} onClose={onClose} onOpenReturn={onOpenReturn} />
    </OperationalActionReadBoundary>
  ) : <TerminalDialog scope={scope} onClose={onClose} />;
}

function TerminalDialog({ scope, onClose, footer }: { scope: Scope; onClose: () => void; footer?: ReactNode }) {
  return (
    <OperationalDialog open compact title="Maquinetas" subtitle={scope.unit === "matriz" ? "Matriz" : undefined} onClose={onClose} footer={footer}
      headerActions={<OperationalActionReadBoundary fallback={null}><TerminalRegistrationControl scope={scope} /></OperationalActionReadBoundary>}>
      <OperationalActionReadBoundary fallback={<p role="alert">Não foi possível consultar as maquinetas. Feche e abra o painel para tentar novamente.</p>}>
        <TerminalPanel scope={scope} registrationInHeader />
      </OperationalActionReadBoundary>
    </OperationalDialog>
  );
}

function TerminalDialogWithReturn({ scope, onClose, onOpenReturn }: {
  scope: Scope;
  onClose: () => void;
  onOpenReturn: () => void;
}) {
  const returns = useQuery(api.operations.dispatch.list, {
    ...scope, mode: "atendimento", state: "delivered",
    paginationOpts: { numItems: 20, cursor: null },
  });
  const couriers = [...new Set(returns?.page.map(({ dispatch }) => dispatch.assignedName).filter(Boolean))];
  return <TerminalDialog scope={scope} onClose={onClose} footer={returns?.page.length ? (
    <aside aria-label="Retorno à loja" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
      <div className="min-w-0">
        <p className="font-semibold">Retorno à loja</p>
        <p className="break-words text-xs text-muted-foreground">
          Pendente{couriers[0] && ` · ${couriers[0]}`}{couriers.length > 1 && ` +${couriers.length - 1}`}
        </p>
      </div>
      <Button type="button" variant="orderOutline" className="min-h-11 shrink-0" onClick={onOpenReturn}>Ver saída <ChevronRight aria-hidden="true" /></Button>
    </aside>
  ) : undefined} />;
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
    <div className="space-y-1.5">
      <p className={catalogReadingTextClassName}>
        {action === "accept"
          ? "Confirme quando estiver com a maquineta em mãos."
          : "Toque ao entregar a maquineta no Caixa."}
      </p>
      <Button type="button" variant="contextualSelected" className="h-auto min-h-11 w-full whitespace-normal"
        disabled={busy} onClick={() => void submit()}>{names[action]}</Button>
    </div>
  );
}
function TerminalStatus({ row }: { row: Row }) {
  const status = row.handoff ? "Troca pendente" : row.custody?.returnRequested ? "Devolução pendente"
    : row.holderId ? "Em uso" : row.active ? "Disponível" : "Inativa";
  const tone = row.handoff || row.custody?.returnRequested ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    : row.holderId ? "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100"
    : row.active ? "bg-[#e9efdd] text-[#405130] dark:bg-[#34412a] dark:text-[#e1efcb]"
    : "bg-muted text-muted-foreground";
  return <span className={`self-start rounded-full px-2 py-1 text-center text-xs font-bold leading-tight ${tone}`}>{status}</span>;
}

function TerminalOrders({ row }: { row: Row }) {
  const count = row.holderId ? row.deliveries?.length ?? 0 : row.lastOutingOrders?.length ?? 0;
  if (!count) return null;
  return (
    <div className="border-t border-border">
      <OperationalMenuGroup title={row.holderId ? "Pedidos vinculados" : "Pedidos da última saída"} summary={count}
        defaultOpen={Boolean(row.custody?.returnRequested)}>
        <ul className="divide-y divide-border border-t border-border">
          {row.holderId ? row.deliveries?.map((order, index) => (
            <li key={`${order.number}:${index}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <span className="font-semibold">{order.number}</span>
                <p className="text-sm text-muted-foreground">
                  {order.state === "delivered" ? "Entregue" : "Em rota"}
                  {order.cardCents !== null && " · Cartão"}
                  {order.returnedToStore && " · Volta registrada"}
                </p>
              </div>
              {order.cardCents !== null && <strong className="whitespace-nowrap tabular-nums">{formatCheckoutMoney(order.cardCents)}</strong>}
            </li>
          )) : row.lastOutingOrders?.map((number) => <li key={number} className="py-2 font-semibold">#{number}</li>)}
        </ul>
      </OperationalMenuGroup>
    </div>
  );
}

function TerminalList({ scope, data, registrationInHeader }: { scope: Scope; data: Data; registrationInHeader: boolean }) {
  const [edit, setEdit] = useState<{
    action: TerminalAction;
    row?: Row;
  } | null>(null);
  const [history, setHistory] = useState<Id<"paymentTerminals"> | null>(null);
  const [report, setReport] = useState<Id<"paymentTerminals"> | null>(null);
  return (
    <section className="space-y-2" aria-label="Maquinetas">
      {!registrationInHeader && data.manager && <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={catalogSectionTitleClassName}>Maquinetas</h2>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => setEdit({ action: "save" })}>Nova maquineta</Button>
      </header>}
      {data.rows.length === 0 && (
        <p className={`px-3 ${catalogReadingTextClassName}`}>
          {data.cashier
            ? "Nenhuma maquineta cadastrada."
            : "Nenhuma maquineta sob sua responsabilidade."}
        </p>
      )}
      {data.rows.length > 0 && <ul aria-label="Equipamentos" className="space-y-2.5">
      {data.rows.map((row) => (
        <li key={row.id} className="min-w-0">
        <article className="min-w-0 space-y-2.5 rounded-xl border-2 border-muted-foreground/60 bg-card p-2.5" aria-label={row.name}>
          <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                <CreditCard className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h3 className="text-sm font-bold leading-tight">{row.name}</h3>
                <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                  Terminal {row.terminalNumber}{row.sector ? " · " + terminalSectorLabels[row.sector] : ""}
                </p>
              </div>
            </div>
            <TerminalStatus row={row} />
          </header>
          {row.holderId ? <dl className="grid grid-cols-2 gap-2 border-t border-border pt-2 text-sm">
            <div className="min-w-0 break-words">
              <dt className="text-xs text-muted-foreground">Responsável</dt>
              <dd className="font-semibold">{row.holderName}</dd>
            </div>
            {row.issued && <div className="min-w-0 break-words">
              <dt className="text-xs text-muted-foreground">Retirada registrada</dt>
              <dd>
                <span className="font-semibold">{row.issued.actor.name}</span>{" · "}
                <time className="inline-block whitespace-nowrap text-xs tabular-nums text-muted-foreground" dateTime={new Date(row.issued.at).toISOString()}>{when(row.issued.at)}</time>
              </dd>
            </div>}
          </dl> : (
            <p className="text-xs text-muted-foreground">Responsável · {terminalSectorLabels[row.sector ?? "caixa"]}</p>
          )}
          <TerminalOrders row={row} />
          {data.cashier && row.custody?.returnRequested && !row.handoff && (
            <TerminalChange inline scope={scope} selection={{ action: "return", row }} people={data.people} onClose={() => {}} />
          )}
          {data.cashier && row.active && !row.issue && !row.holderId && !row.handoff && data.people.length > 0 && (
            <TerminalChange inline scope={scope} selection={{ action: "issue", row }} people={data.people} onClose={() => {}} />
          )}
          {row.holderId && !row.handoff && (!data.cashier || row.holderId === data.actorId) && (
            <TerminalHolderAction scope={scope} row={row} />
          )}
          {row.holderShift && <CustodyShift shift={row.holderShift} cancelled={row.shiftCancelled} />}
          {row.custody?.returnRequested ? (
            !data.cashier && <p className="font-semibold">Aguardando confirmação do Caixa</p>
          ) : row.custody && !row.custody.accepted ? (
            <p className="font-semibold">Aguardando aceite do entregador</p>
          ) : row.custody?.accepted && (
            <p className="text-xs text-muted-foreground">Aceite registrado · {when(row.custody.accepted.at)}</p>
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
          <EquipmentCustodyControl scope={scope} row={row} data={data} />
          <div className="flex flex-wrap items-center gap-x-1 border-t border-border pt-1">
            {data.manager && !row.handoff && <EditIconButton
              label={`Editar maquineta ${row.name}`}
              appearance="plain"
              onClick={() => setEdit({ action: "save", row })}
            />}
            {!row.issue && (
              <Button
                type="button"
                variant="ghost"
                className="h-auto min-h-11 whitespace-normal px-2 text-xs text-muted-foreground"
                onClick={() => setEdit({ action: "report_issue", row })}
              >
                Informar problema
              </Button>
            )}
            {data.cashier && row.issue && (
              <Button
                type="button"
                variant="ghost"
                className="h-auto min-h-11 whitespace-normal px-2 text-xs text-muted-foreground"
                onClick={() => setEdit({ action: "resolve_issue", row })}
              >
                Resolver problema
              </Button>
            )}
            {data.cashier && (
              <Button type="button" variant="ghost" className="min-h-11 px-2 text-xs text-muted-foreground"
                onClick={() => setReport(row.id)}>Relatório</Button>
            )}
            {data.cashier && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 px-2 text-xs text-muted-foreground"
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
        </li>
      ))}
      </ul>}
      {edit && (
        <TerminalChange
          scope={scope}
          selection={edit}
          people={data.people}
          onClose={() => setEdit(null)}
        />
      )}
      {report && <TerminalReport scope={scope} rows={data.rows} initial={report} onClose={() => setReport(null)} />}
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
  inline = false,
}: {
  scope: Scope;
  selection: { action: TerminalAction; row?: Row };
  people: Data["people"];
  recipient?: Data["people"][number];
  available?: Row[];
  onClose: () => void;
  inline?: boolean;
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
  const [sector, setSector] = useState<TerminalSector>("caixa");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [denied, setDenied] = useState(false);
  const [savedVersion, setSavedVersion] = useState<number>();
  const saved = inline && savedVersion !== undefined && row?.version === savedVersion;
  const movesCustody = action === "issue" || action === "transfer";
  const [shiftId, setShiftId] = useState("");
  const refreshMinute = useCourierMinute();
  const shifts = useQuery(
    api.operations.terminals.activeShifts,
    movesCustody && courier && !inline ? { ...scope, courierId: courier as Id<"operators">, refreshMinute } : "skip",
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
    if (inFlight.current || denied || saved || (available && !row)) return;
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
      ...(action === "save" && !row && sector !== "caixa" ? { sector } : {}),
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
      if (inline) setSavedVersion(row?.version);
      toast.success(inline ? action === "return" ? "Recebimento confirmado." : "Entrega registrada. Aguarde o aceite do entregador." : "Salvo.");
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
  const submitLabel = inline ? action === "return" ? "Confirmar recebimento físico" : "Confirmar entrega da maquineta" : names[action];
  const submitButton = <Button type="submit" form={formId} variant={inline ? "contextualSelected" : "default"}
    className="min-h-11 flex-1 whitespace-normal" disabled={busy || saved || denied || Boolean(available && !row) || (inline && movesCustody && !courier)}>
    {inline && action === "return" && <PackageCheck aria-hidden="true" />}
    {busy ? "Salvando..." : saved ? "Registrado" : submitLabel}
  </Button>;
  const form = (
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
        {row && !available && !inline && (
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
            {!row && <label className={`block ${catalogReadingTextClassName}`}>
              Setor inicial
              <select className={field} value={sector} disabled={busy}
                onChange={event => setSector(event.target.value as TerminalSector)}>
                {Object.entries(terminalSectorLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>}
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
        {movesCustody && courier && !inline && (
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
        {!inline && <label className={`block ${catalogReadingTextClassName}`}>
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
        </label>}
        {error && (
          <p role="alert" className={catalogReadingTextClassName}>
            {error}
          </p>
        )}
        {inline && <div className="flex">{submitButton}</div>}
      </form>
  );
  if (inline) return form;
  return (
    <OperationalDialog open title={action === "save" ? row ? "Editar maquineta" : "Nova maquineta" : names[action]}
      onClose={onClose} busy={busy} footer={<div className="flex gap-2">
        <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={onClose}>Cancelar</Button>
        {submitButton}
      </div>}>
      {form}
    </OperationalDialog>
  );
}
function TerminalReport({
  scope,
  rows,
  initial,
  onClose,
}: {
  scope: Scope;
  rows: Row[];
  initial: Row["id"];
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<Row["id"] | undefined>(initial);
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
            <p className={catalogReadingTextClassName}>
              {row.holderName ? "Com " + row.holderName : terminalSectorLabels[row.sector ?? "caixa"]}
            </p>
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
        type Custody = { holderName?: string; holderShift?: Shift; sector?: TerminalSector };
        const before = JSON.parse(event.before) as Custody | null;
        const after = JSON.parse(event.after) as Custody;
        return (
          <div key={event._id} className={catalogReadingTextClassName}>
            <strong>{events[event.action]}</strong>
            <p>
              {event.actor.name} · {when(event.at)}
            </p>
            {["issue", "transfer", "return", "custody_transferred", "custody_collected"].includes(event.action) && (
              <>
                <p>{before?.holderName ?? terminalSectorLabels[before?.sector ?? "caixa"]} → {after.holderName ?? terminalSectorLabels[after.sector ?? "caixa"]}</p>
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
