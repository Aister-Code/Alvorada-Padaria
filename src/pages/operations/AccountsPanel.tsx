import { EditIconButton } from "@/components/ui/EditIconButton";
import { useId, useRef, useState } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import type { FunctionReturnType } from "convex/server";
import { BookOpen, ChevronDown } from "lucide-react";
import { toast } from "@/components/providers/operationToast";
import { api } from "@/convex/_generated/api";
import { cashPlanGroupKeys, cashPlanGroups, defaultAccounts, isFinancialAccount, missingCashAccountSuggestions,
  planGroupFor, type CashPlanGroup } from "@/convex/operations/accountingContracts";
import { CATALOG_STORE_TIME_ZONE } from "@/convex/catalog/merchandisingUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalActionsMenu } from "../dashboard/_components/OperationalActionsMenu";
import {
  CatalogChoiceMarker,
  catalogReadingTextClassName as reading,
  catalogSectionTitleClassName as title,
} from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";

type Scope = { credential: string; unit: string };
type Row = FunctionReturnType<
  typeof api.operations.accounting.accounts
>["rows"][number];
type Kind = Row["kind"];
const kinds: Record<Kind, string> = {
  revenue: "Receita",
  deduction: "Dedução",
  expense: "Despesa",
  movement: "Movimentação",
};
const panel =
  "space-y-3 rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card";
const field = `mt-2 min-h-11 w-full ${reading}`;
type CashView = "plan" | "financial";
type Selection = { action: "initialize" | "initialize_cash_plan" | "save"; row?: Row; activeOverride?: boolean;
  preset?: { code: string; name: string; kind: Kind } };

export function AccountsPanel({ scope, cashView }: { scope: Scope; cashView?: CashView }) {
  const data = useQuery(api.operations.accounting.accounts, scope);
  const [edit, setEdit] = useState<Selection | null>(null);
  const [history, setHistory] = useState<Row | null>(null);
  if (!data)
    return (
      <p role="status" className="p-3">
        Carregando contas...
      </p>
    );
  const heading = cashView === "plan" ? "Plano de contas" : cashView === "financial" ? "Contas financeiras" : "Contas";
  const visibleRows = cashView ? data.rows.filter(row => isFinancialAccount(row) === (cashView === "financial")) : data.rows;
  const suggested = cashView === "plan" && data.canEdit ? missingCashAccountSuggestions(data.rows) : [];
  const compactRows = (rows: Row[]) => rows.map(row => <div key={row._id} className={cashView === "financial"
      ? "grid min-w-0 grid-cols-[minmax(0,1fr)_4rem_auto] items-center gap-2 px-2.5 py-0.5"
      : "flex min-w-0 items-center justify-between gap-2 px-2.5 py-0.5"}>
    <span className="min-w-0 break-words text-sm"><span className="me-2 tabular-nums text-muted-foreground">{row.code}</span>{row.name}</span>
    {cashView === "financial" && <span className="text-xs text-muted-foreground">
      {row.defaultKey === "cash" || row.financialRole === "safe" ? "Dinheiro" : ["sipag", "cielo"].includes(row.defaultKey ?? "") ? "Cartões" :
        row.defaultKey === "sicoob" || /banco|conta pix/i.test(row.name) ? "Banco" : "Financeira"}
    </span>}
    <OperationalActionsMenu title={row.name} label={`Ações de ${row.name}`} orientation="vertical" closeOnAction>
      {data.canEdit && <Button variant="ghost" className="min-h-11 w-full justify-start" onClick={() => setEdit({ action: "save", row })}>Editar conta</Button>}
      {data.canEdit && <Button variant="ghost" className="min-h-11 w-full justify-start"
        onClick={() => setEdit({ action: "save", row, activeOverride: !row.active })}>{row.active ? "Retirar de uso" : "Reativar conta"}</Button>}
      <Button variant="ghost" className="min-h-11 w-full justify-start" onClick={() => setHistory(row)}>Histórico</Button>
    </OperationalActionsMenu>
  </div>);
  const archived = visibleRows.filter(row => !row.active);
  return (
    <section className="space-y-3 p-3" aria-label={heading}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={`flex items-center gap-2 ${title}`}>
          <BookOpen className="h-5 w-5 text-[#596442]" />
          {heading}
        </h2>
        {data.canEdit && (
          <Button
            className="min-h-11"
            onClick={() => setEdit({ action: "save" })}
          >
            Nova conta
          </Button>
        )}
      </div>
      {cashView !== "plan" && data.canEdit && !data.rows.some(row => row.name === "Banco do Brasil — Conta Pix") && (
        <Button variant="outline" className="min-h-11" onClick={() => {
          let code = 9;
          while (data.rows.some(row => row.reservedCodes.includes(String(code).padStart(3, "0")))) code++;
          setEdit({ action: "save", preset: { code: String(code).padStart(3, "0"), name: "Banco do Brasil — Conta Pix", kind: "movement" } });
        }}>
          Cadastrar Banco do Brasil — Conta Pix
        </Button>
      )}
      {data.initialAvailable && cashView !== "financial" && (
        <article className={panel}>
          <h3 className={title}>Plano inicial</h3>
          <ul className={`space-y-2 ${reading}`}>
            {defaultAccounts.map((a) => (
              <li key={a.key}>
                {a.code} · {a.name}
              </li>
            ))}
          </ul>
          {data.canEdit && (
            <Button
              className="min-h-11"
              onClick={() => setEdit({ action: "initialize" })}
            >
              Criar plano inicial
            </Button>
          )}
        </article>
      )}
      {suggested.length > 0 && <Button variant="outline" className="min-h-11" onClick={() => setEdit({ action: "initialize_cash_plan" })}>Adicionar contas sugeridas</Button>}
      {cashView === "plan" && <div className="overflow-hidden rounded-xl border bg-card divide-y">
        {cashPlanGroupKeys.map(group => {
          const rows = visibleRows.filter(row => row.active && planGroupFor(row) === group);
          return <details key={group} className="group">
            <summary className="grid min-h-11 cursor-pointer list-none grid-cols-[minmax(0,1fr)_minmax(5rem,6.5rem)_1rem] items-center gap-2 px-2.5 py-1.5 font-semibold [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 break-words">{cashPlanGroups[group].label}</span>
              <span className="min-w-0 text-xs font-medium text-muted-foreground">{cashPlanGroups[group].nature}</span>
              <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
            </summary>
            <div className="divide-y border-t">{rows.length ? compactRows(rows) : <p className="p-2.5 text-sm text-muted-foreground">Sem contas ativas neste grupo.</p>}</div>
          </details>;
        })}
      </div>}
      {cashView === "financial" && <div className="divide-y rounded-xl border bg-card">{compactRows(visibleRows.filter(row => row.active))}</div>}
      {cashView && archived.length > 0 && <details className="rounded-xl border bg-card">
        <summary className="cursor-pointer p-3 text-sm font-semibold">Contas inativas</summary>
        <div className="divide-y border-t">{compactRows(archived)}</div>
      </details>}
      {!cashView && data.rows.map((row) => (
        <article
          className={panel}
          key={row._id}
          aria-label={`${row.code} · ${row.name}`}
        >
          <h3 className={`break-words ${title}`}>
            {row.code} · {row.name}
          </h3>
          <p className={reading}>
            {kinds[row.kind]} · {row.active ? "Ativa" : "Inativa"} · Versão{" "}
            {row.version}
          </p>
          <div className="flex flex-wrap gap-2">
            {data.canEdit && (
              <EditIconButton
                label={`Editar conta ${row.name}`}
                onClick={() => setEdit({ action: "save", row })}
              />
            )}
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => setHistory(row)}
            >
              Histórico
            </Button>
          </div>
        </article>
      ))}
      {edit && (
        <AccountEditor
          key={edit.row?._id ?? edit.action}
          scope={scope}
          selection={edit}
          cashView={cashView}
          suggested={suggested}
          onClose={() => setEdit(null)}
        />
      )}
      {history && (
        <OperationalDialog
          open
          title={`Histórico · ${history.code}`}
          onClose={() => setHistory(null)}
        >
          <AccountHistory scope={scope} row={history} />
        </OperationalDialog>
      )}
    </section>
  );
}
function AccountEditor({
  scope,
  selection,
  cashView,
  suggested,
  onClose,
}: {
  scope: Scope;
  selection: Selection;
  cashView?: CashView;
  suggested: { code: string; name: string }[];
  onClose: () => void;
}) {
  const row = selection.row,
    form = useId(),
    http = useClientRequests();
  const [code, setCode] = useState(row?.code ?? selection.preset?.code ?? ""),
    [name, setName] = useState(row?.name ?? selection.preset?.name ?? ""),
    [kind, setKind] = useState<Kind>(row?.kind ?? selection.preset?.kind ?? (cashView === "financial" ? "movement" : "revenue")),
    [active, setActive] = useState(selection.activeOverride ?? row?.active ?? true),
    [reason, setReason] = useState(selection.preset ? "Conta Pix autorizada na DEC-CATALOGO-628" : "");
  const [group, setGroup] = useState<CashPlanGroup>(row ? planGroupFor(row) ?? "operating" : "operating");
  const activeOnly = selection.activeOverride !== undefined;
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [denied, setDenied] = useState(false);
  const pending = useRef<{ signature: string; id: string } | null>(null),
    flight = useRef(false);
  async function submit() {
    if (flight.current || denied) return;
    const payload = {
      ...scope,
      action: selection.action,
      ...(selection.action === "save"
        ? {
            code: code.trim(),
            name: name.trim(),
            kind: cashView === "plan" ? cashPlanGroups[group].kind : kind,
            ...(cashView === "plan" ? { planGroup: group } : {}),
            active,
            reason: reason.trim(),
            ...(row ? { id: row._id, expectedVersion: row.version } : {}),
          }
        : {}),
    };
    if (
      selection.action === "save" &&
      (!code.trim() || name.trim().length < 2 || reason.trim().length < 3)
    ) {
      setError("Confira os campos obrigatórios.");
      return;
    }
    const signature = JSON.stringify(payload);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(api.operations.accounting.saveAccount, {
        ...payload,
        operationId: pending.current.id,
      });
      pending.current = null;
      toast.success("Salvo.");
      onClose();
    } catch (e) {
      const code = e instanceof ConvexError ? String(e.data) : "";
      if (["client_unauthenticated", "client_forbidden"].includes(code)) {
        setDenied(true);
        setError("Acesso não autorizado. Faça login novamente.");
      } else if (code === "account_conflict") {
        setDenied(true);
        setError("Conta atualizada. Feche e revise antes de salvar.");
      } else
        setError(
          code === "account_code_used"
            ? "Este código já está reservado a outra conta."
            : code === "account_invalid"
              ? "Confira os campos obrigatórios."
              : "Não foi possível salvar. Tente novamente.",
        );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <OperationalDialog
      open
      title={
        selection.action === "initialize_cash_plan" ? "Adicionar contas sugeridas" : selection.action === "initialize"
          ? "Criar plano inicial"
          : activeOnly ? active ? "Reativar conta" : "Retirar conta de uso"
          : row
            ? "Editar conta"
            : "Nova conta"
      }
      onClose={onClose}
      busy={busy}
      footer={
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="min-h-11"
            onClick={onClose}
            disabled={busy}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form={form}
            className="min-h-11 flex-1"
            disabled={busy || denied}
          >
            {busy ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      }
    >
      <form
        id={form}
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {selection.action !== "save" ? (
          <ul className={`space-y-2 ${reading}`}>
            {(selection.action === "initialize_cash_plan" ? suggested : defaultAccounts).map((a) => (
              <li key={a.code}>
                {a.code} · {a.name}
              </li>
            ))}
          </ul>
        ) : (
          <>
            {activeOnly ? <p className={reading}>{row?.code} · {row?.name}</p> : <>
            <label className={`block ${reading}`}>
              Código *
              <Input
                className={field}
                maxLength={24}
                required
                value={code}
                disabled={busy || denied}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <label className={`block ${reading}`}>
              Nome *
              <Input
                className={field}
                maxLength={100}
                required
                value={name}
                disabled={busy || denied}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {cashView === "plan" ? <label className={`block ${reading}`}>
              Grupo do plano
              <select className={`${field} rounded-[10px] border bg-background px-3 py-2`} value={group} disabled={busy || denied}
                onChange={event => setGroup(event.target.value as CashPlanGroup)}>
                {cashPlanGroupKeys.filter(key => !row || cashPlanGroups[key].kind === row.kind).map(key =>
                  <option key={key} value={key}>{cashPlanGroups[key].label} · {cashPlanGroups[key].nature}</option>)}
              </select>
            </label> : cashView !== "financial" && <label className={`block ${reading}`}>
              Natureza *
              <select
                className={`${field} rounded-[10px] border border-[#ded9cf] bg-background px-3 py-2`}
                value={kind}
                disabled={!!row || busy || denied}
                onChange={(e) => setKind(e.target.value as Kind)}
              >
                {Object.entries(kinds).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>}
            <Button
              type="button"
              variant="outline"
              role="checkbox"
              aria-checked={active}
              disabled={busy || denied}
              className={`min-h-11 w-full justify-start gap-3 ${reading}`}
              onClick={() => setActive(!active)}
            >
              <CatalogChoiceMarker active={active} />
              Ativa
            </Button>
            </>}
            <label className={`block ${reading}`}>
              Motivo *
              <Input
                className={field}
                required
                minLength={3}
                maxLength={500}
                value={reason}
                disabled={busy || denied}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          </>
        )}
        {error && (
          <p
            role="alert"
            className={`text-red-700 dark:text-red-300 ${reading}`}
          >
            {error}
          </p>
        )}
      </form>
    </OperationalDialog>
  );
}
function AccountHistory({ scope, row }: { scope: Scope; row: Row }) {
  const { results, status, loadMore } = usePaginatedQuery(
    api.operations.accounting.accountHistory,
    { ...scope, id: row._id },
    { initialNumItems: 20 },
  );
  return (
    <div className="space-y-3">
      {results.map((event) => (
        <article className={panel} key={event._id}>
          <p className={title}>
            Versão {event.version} · {event.fact.actor.name}
          </p>
          <p className={reading}>
            {new Date(event.fact.at).toLocaleString("pt-BR", {
              timeZone: CATALOG_STORE_TIME_ZONE,
            })}{" "}
            · {event.reason}
          </p>
          <details className={reading}>
            <summary>Alterações</summary>
            <p className="break-words">
              Antes: {accountDescription(event.before)}
            </p>
            <p className="break-words">
              Depois: {accountDescription(event.after)}
            </p>
          </details>
        </article>
      ))}
      {status === "CanLoadMore" && (
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => loadMore(20)}
        >
          Carregar mais
        </Button>
      )}
      {["LoadingFirstPage", "LoadingMore"].includes(status) && (
        <p role="status">Carregando...</p>
      )}
    </div>
  );
}
function accountDescription(value: string) {
  const row = JSON.parse(value) as {
    code: string;
    name: string;
    kind: Kind;
    active: boolean;
  } | null;
  return row
    ? `${row.code} · ${row.name} · ${kinds[row.kind]} · ${row.active ? "Ativa" : "Inativa"}`
    : "Conta criada";
}
