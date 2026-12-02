import { useState } from "react";
import { useQuery } from "convex/react";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import { CreditCard, Printer, Wallet, ChevronRight } from "lucide-react";
import type * as EquipmentApi from "@/convex/operations/equipmentWorkspace";
import { Button } from "@/components/ui/button";
import { formatCheckoutMoney } from "../catalog/_components/checkoutPayment";
import { OperationalActionReadBoundary } from "../dashboard/_components/OperationalActionReadBoundary";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalMenuGroup } from "../dashboard/_components/OperationalMenuSection";
import { OperationalPageGuide } from "../dashboard/_components/OperationalPageGuide";
import { CashShiftPanel, useCashShiftWorkspace } from "../caixa/_components/CashShiftPanel";
import { CashPrintStationPanel } from "./CashPrintStationPanel";
import { TerminalPanel, TerminalRegistrationControl } from "./TerminalPanel";
import { useCourierMinute } from "./courierPeriodApi";

type Api = ApiFromModules<{ equipment: typeof EquipmentApi }>["equipment"];
const summaryRef = makeFunctionReference<"query", Api["summary"]["_args"], Api["summary"]["_returnType"]>(
  "operations/equipmentWorkspace:summary",
);
type Scope = { credential: string; unit: string };
const tabs = [["terminals", "Maquinetas", CreditCard], ["print", "Impressão", Printer], ["cash", "Fundo de troco", Wallet]] as const;
type Tab = typeof tabs[number][0];
const readingError = <p role="alert">Não foi possível consultar esta seção de Equipamentos do turno.</p>;

export function EquipmentWorkspace({ scope, onOpenReturn, onOpenCashShift, showTitle = true }: {
  scope: Scope; onOpenReturn?: () => void; onOpenCashShift?: () => void; showTitle?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("terminals");
  const [shiftOpen, setShiftOpen] = useState(false);
  return <section className="mx-auto w-full max-w-2xl min-w-0 space-y-3" aria-label="Equipamentos do turno">
    {(showTitle || tab === "terminals") && <header className="flex flex-wrap items-center justify-between gap-x-2">
      {showTitle && <div className="flex min-w-0 items-center gap-x-1">
        <h2 className="font-bold leading-tight">Equipamentos do turno</h2>
        <OperationalPageGuide title="Equipamentos do turno" guideId="equipment" unit={scope.unit} />
      </div>}
      {tab === "terminals" && <OperationalActionReadBoundary fallback={null}>
        <TerminalRegistrationControl scope={scope} />
      </OperationalActionReadBoundary>}
    </header>}
    <nav className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" aria-label="Equipamentos e numerário">
      {tabs.map(([id, label, Icon]) => <Button key={id} type="button" variant={tab === id ? "contextualSelected" : "ghost"}
        aria-pressed={tab === id} className="h-auto min-h-11 min-w-0 gap-1 whitespace-normal px-1 text-xs leading-tight"
        onClick={() => setTab(id)}><Icon aria-hidden="true" />{label}</Button>)}
    </nav>
    {tab === "terminals" ? <>
      <OperationalActionReadBoundary fallback={readingError}><TerminalPanel scope={scope} registrationInHeader /></OperationalActionReadBoundary>
      <OperationalActionReadBoundary fallback={null}>
        <EquipmentReturnNotice scope={scope} onOpenSettlement={onOpenReturn} />
      </OperationalActionReadBoundary>
    </> : <OperationalActionReadBoundary key={tab} fallback={readingError}>
      {tab === "print" ? <EquipmentPrint scope={scope} /> :
        <EquipmentCash scope={scope} onOpen={onOpenCashShift ?? (() => setShiftOpen(true))} />}
    </OperationalActionReadBoundary>}
    {shiftOpen && <OperationalDialog open title="Turno do caixa" onClose={() => setShiftOpen(false)}>
      <ShiftDetail scope={scope} />
    </OperationalDialog>}
  </section>;
}

function ShiftDetail({ scope }: { scope: Scope }) {
  const workspace = useCashShiftWorkspace(scope);
  return <CashShiftPanel scope={scope} workspace={workspace} period="shift" />;
}

const routeTime = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Manaus", timeStyle: "short" });

function EquipmentReturnNotice({ scope, onOpenSettlement }: { scope: Scope; onOpenSettlement?: () => void }) {
  const result = useQuery(summaryRef, { ...scope, section: "return" });
  const [open, setOpen] = useState(false);
  if (result?.section !== "return" || !result.couriers.length) return null;
  const [courier, ...others] = result.couriers;
  return <aside className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t bg-card px-2 py-2" aria-label="Retorno à loja">
    <div>
      <p className="font-semibold">Retorno à loja</p>
      <p className="text-sm text-muted-foreground">Pendente · {courier}{others.length > 0 && " +" + others.length}</p>
    </div>
    <Button type="button" variant="orderOutline" className="min-h-11" onClick={() => setOpen(true)}>Ver saída <ChevronRight aria-hidden="true" /></Button>
    {open && <OperationalDialog open title="Retorno à loja" onClose={() => setOpen(false)}
      footer={onOpenSettlement && <Button type="button" variant="outline" onClick={onOpenSettlement}>Abrir Acerto</Button>}>
      <ul className="divide-y" aria-label="Saídas com retorno pendente">
        {result.orders.map(order => <li className="py-2" key={order.id}>
          <p className="font-semibold">{order.courier}{order.departedAt !== undefined && " · Saída às " + routeTime.format(order.departedAt)}</p>
          <p className="text-sm text-muted-foreground">Pedido {order.number} · Entregue</p>
        </li>)}
      </ul>
    </OperationalDialog>}
  </aside>;
}

function EquipmentPrint({ scope }: { scope: Scope }) {
  const refreshMinute = useCourierMinute();
  const result = useQuery(summaryRef, { ...scope, section: "print", refreshMinute });
  if (result?.section !== "print") return <p role="status">Carregando estação de impressão…</p>;
  const { station, pendingJobs, atLeast } = result;
  const connectivity = !station.id ? "Aguardando configuração" :
    !station.enabled ? "Estação desativada" : station.online ? "Online" : "Offline";
  return <article className="space-y-3 rounded-xl border bg-card p-3" aria-label="Estação de impressão">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div><h3 className="font-bold">{station.printerName || "Elgin i9"}</h3>
        <p className="text-sm text-muted-foreground">Estação do Caixa</p></div>
      <strong className="rounded-full bg-muted px-2 py-1 text-xs">{connectivity}</strong>
    </header>
    <dl className="grid grid-cols-2 gap-2 border-t pt-2">
      <div><dt className="text-xs text-muted-foreground">Impressora</dt>
        <dd className="font-semibold">{station.online ? station.ready ? "Pronta" : "Indisponível" : "Sem conexão"}</dd></div>
      <div><dt className="text-xs text-muted-foreground">Fila pendente</dt>
        <dd className="font-semibold tabular-nums">{atLeast ? "Ao menos " : ""}{pendingJobs} {pendingJobs === 1 ? "trabalho" : "trabalhos"}</dd></div>
    </dl>
    <OperationalMenuGroup title="Estação de impressão e fila">
      <OperationalActionReadBoundary fallback={readingError}><CashPrintStationPanel scope={scope} /></OperationalActionReadBoundary>
    </OperationalMenuGroup>
  </article>;
}

function EquipmentCash({ scope, onOpen }: { scope: Scope; onOpen: () => void }) {
  const result = useQuery(summaryRef, { ...scope, section: "cash" });
  if (result?.section !== "cash") return <p role="status">Carregando numerário do turno…</p>;
  const { cash } = result;
  return <article className="space-y-3 rounded-xl border bg-card p-3" aria-label="Numerário do turno">
    <h3 className="font-bold">Numerário do turno</h3>
    {(cash.state === "open" || cash.state === "closing") && <>
      <dl className="grid grid-cols-2 gap-2 border-t pt-2">
        <div><dt className="text-xs text-muted-foreground">Saldo esperado na gaveta</dt>
          <dd className="font-semibold tabular-nums">{formatCheckoutMoney(cash.drawerCents)}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Troco em circulação</dt>
          <dd className="font-semibold tabular-nums">{formatCheckoutMoney(cash.circulatingCents)}</dd></div>
      </dl>
      <OperationalMenuGroup title="Troco com entregadores" summary={cash.couriers.length || undefined} defaultOpen>
        {!cash.couriers.length ? <p className="text-sm text-muted-foreground">Nenhum fundo de troco em circulação.</p> :
          <ul className="divide-y">
            {cash.couriers.map(courier => <li key={courier.id} className="space-y-1 py-2 text-sm">
              <p className="font-semibold">{courier.name}</p>
              {courier.receivedCents > 0 && <p>Recebeu o troco · {formatCheckoutMoney(courier.receivedCents)}</p>}
              {courier.pendingCents > 0 && <p>Aguarda aceite · {formatCheckoutMoney(courier.pendingCents)}</p>}
            </li>)}
          </ul>}
      </OperationalMenuGroup>
      <p className="text-xs text-muted-foreground">Fundo de abertura · {formatCheckoutMoney(cash.openingCents)}</p>
    </>}
    {cash.state === "closed" && <p>Nenhum turno aberto.</p>}
    {cash.state === "restricted" && <p>O saldo está disponível ao titular do turno ou à gestão.</p>}
    <Button type="button" variant="orderOutline" className="min-h-11" onClick={onOpen}>Conferir turno do caixa</Button>
  </article>;
}
