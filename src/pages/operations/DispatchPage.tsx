import { useId } from "react";
import { OperationalSectionNavigation } from "@/pages/dashboard/_components/OperationalSectionNavigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { OrderTransferNoticeBoundary } from "./OrderQueueTransition";
import { OrderQueueOrdering, OrderQueueOrderingScope, type OrderQueueOrder } from "./OrderQueueOrdering";
import {
  OperationalOrderSearchDisplay,
  OperationalOrderSearchToggle,
} from "@/pages/catalog/_components/OperationalOrderSearch";
import { useOrderQueueLayout } from "@/pages/catalog/_components/OrderQueueLayout";
import { CourierPeriodsControl } from "./CourierPeriodsControl";
import { OrderQueueViewControl } from "../catalog/_components/OrderQueueLayout";
import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import {
  hasOperationalRole,
  isManagerRole,
} from "@/convex/auth/rolePermissions";
import { OperationalMenuGroup } from "../dashboard/_components/OperationalMenuSection";
import { DeliveryEstimateSettings } from "./DeliveryEstimateSettings";
import { DeliveryPaymentSettings } from "./DeliveryPaymentSettings";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { useCallback, useState } from "react";
import { CatalogReadingSurface } from "../catalog/page";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { OperationalPageHeader } from "../dashboard/_components/OperationalPageHeader";
import { OperationalStageFooter } from "../dashboard/_components/OperationalStageFooter";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import type { StageConversationSelection } from "../catalog/_components/useStageConversations";
import {
  DispatchPanel,
  type DispatchQueueOption,
  type DispatchQueueValue,
  type DispatchConversationScope,
} from "./DispatchPanel";
import { TerminalWorkspaceControl } from "./TerminalPanel";
import { OrderSearchBoundary } from "./OrderSearchBoundary";
import { useOrderSearchVisit } from "./OrderSearchContext";
import { OperationalQueuePicker } from "../dashboard/_components/OperationalQueuePicker";
import { CalendarDays, ClipboardList, MapPinned } from "lucide-react";
import AlvoradaLogo from "@/components/branding/AlvoradaLogo";
import { Button } from "@/components/ui/button";
import { useOperatorAppearance } from "@/components/providers/operatorAppearance";
import OperationalDock from "../dashboard/_components/OperationalDock";
import { OperationalRequestTabs } from "../dashboard/_components/OperationalRequestNavigation";
import { DelegationBanner } from "../dashboard/_components/OperatorDelegation";
import { operationalUnitLabel } from "../dashboard/_lib/unitLabel";

export function DispatchPage({
  onBack,
  mode,
  initialQueue,
  courierHome = false,
  onOpenAgenda,
}: {
  onBack: () => void;
  mode?: "delivery" | "atendimento";
  initialQueue?: DispatchQueueValue;
  courierHome?: boolean;
  onOpenAgenda?: () => void;
}) {
  const access = useOperatorAccess();
  if (!access.ready) return <p role="status">Carregando...</p>;
  if (
    !access.credential ||
    !access.operator ||
    !hasOperationalRole(
      access.operator,
      ["delivery", "gerente", "atendente"],
      access.operator?.units.find((u) => u !== "*") ?? "matriz",
    )
  )
    return <p role="alert">Acesso não autorizado. Faça login novamente.</p>;
  const unit = access.operator.units.find((unit) => unit !== "*") ?? "matriz";
  const dispatchMode =
    mode ??
    (hasOperationalRole(access.operator, ["delivery"], unit) &&
    !hasOperationalRole(access.operator, ["gerente", "atendente"], unit)
      ? "delivery"
      : "atendimento");
  const title = dispatchMode === "delivery" ? "Entregas" : "Delivery";
  return (
    <OrderSearchBoundary
      scope={{
        credential: access.credential,
        unit,
        mode: dispatchMode,
        context: "dispatch",
      }}
      title={title}
      openFromShortcut={dispatchMode === "atendimento"}
    >
      <CatalogReadingSurface>
        <DispatchSurface
          key={`${access.credential}:${unit}:${dispatchMode}`}
          credential={access.credential}
          unit={unit}
          mode={dispatchMode}
          title={title}
          initialQueue={initialQueue}
          courierHome={courierHome && dispatchMode === "delivery"}
          operatorName={access.operator.name}
          onOpenAgenda={onOpenAgenda}
          onBack={onBack}
          showTerminal={
            unit === "matriz" &&
            hasOperationalRole(access.operator, ["delivery", "gerente", "caixa"], unit)
          }
          canConfigureDelivery={isManagerRole(access.operator.role)}
        />
      </CatalogReadingSurface>
    </OrderSearchBoundary>
  );
}

function DispatchSurface({
  credential,
  unit,
  mode,
  title,
  onBack,
  showTerminal,
  canConfigureDelivery,
  initialQueue,
  courierHome,
  operatorName,
  onOpenAgenda,
}: {
  credential: string;
  unit: string;
  mode: "delivery" | "atendimento";
  title: string;
  onBack: () => void;
  showTerminal: boolean;
  canConfigureDelivery: boolean;
  initialQueue?: DispatchQueueValue;
  courierHome: boolean;
  operatorName: string;
  onOpenAgenda?: () => void;
}) {
  const visit = useOrderSearchVisit();
  const appearance = useOperatorAppearance();
  const [routeOpen, setRouteOpen] = useState(false);
  const [terminalsOpen, setTerminalsOpen] = useState(false);
  const [headerSearchOpen, setHeaderSearchOpen] = useState(false);
  const headerSearchId = useId();
  const queueLayout = useOrderQueueLayout();
  const [queueSelection, setQueue] = useState<DispatchQueueValue | null>(
    !courierHome && initialQueue === "delivered" ? "settlement" :
      initialQueue ?? (courierHome ? null : "assigned"),
  );
  const queue = queueSelection ?? "assigned";
  const [, setPhone] = useState<string | undefined>();
  const [options, setOptions] = useState<readonly DispatchQueueOption[]>([]);
  const [conversationScope, setConversationScope] =
    useState<DispatchConversationScope | null>(null);
  const updateConversationScope = useCallback(
    (next: DispatchConversationScope) => {
      setConversationScope((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );
    },
    [],
  );
  const updateOptions = useCallback((next: readonly DispatchQueueOption[]) => {
    setOptions((previous) =>
      previous.length === next.length &&
      previous.every((option, index) => {
        const update = next[index];
        return (
          option.value === update.value &&
          option.label === update.label &&
          option.count === update.count &&
          option.unread === update.unread
        );
      })
        ? previous
        : next,
    );
    if (courierHome) {
      const enRoute = next.find((option) => option.value === "en_route")?.count;
      if (typeof enRoute === "number")
        setQueue((previous) => previous ?? (enRoute > 0 ? "en_route" : "assigned"));
    }
  }, [courierHome]);
  const [sorts, setSorts] = useState<Partial<Record<DispatchQueueValue, OrderQueueOrder>>>({});
  const sortEnabled = queue === "en_route" || queue === "assigned";
  const sortOptions = useQuery(api.operations.dispatch.queueOrderOptions, sortEnabled ? { credential, unit, mode } : "skip");
  const orderBy = sorts[queue] === "distance" && !sortOptions?.distance ? "arrival" : sorts[queue] ?? "arrival";
  const selectQueue = (value: string) => {
    const option = options.find((candidate) => candidate.value === value);
    if (option) {
      setRouteOpen(false);
      setQueue(option.value as DispatchQueueValue);
    }
  };
  const conversationFor = (value: string) => {
    const option = options.find((item) => item.value === value);
    if (!conversationScope) return null;
    const selection: StageConversationSelection =
      value === "settlement" || value === "finalized"
        ? {
            kind: "finance",
            view: value,
            mode: conversationScope.financialMode,
            filters: conversationScope.filters,
          }
        : {
            kind: "dispatch",
            view: value as "ready" | "assigned" | "en_route" | "delivered",
            mode: conversationScope.mode,
            filters: conversationScope.filters,
          };
    return (
      <OperationalStageConversations
        credential={credential}
        unit={unit}
        selection={selection}
        label={option?.label ?? "Entregas"}
        disabled={option?.count === 0}
        className="text-current"
      />
    );
  };
  return (
    <OrderTransferNoticeBoundary key={`${credential}:${unit}:${mode}`}>
    <OperationalOrderSearchDisplay
      open={headerSearchOpen}
      id={headerSearchId}
      onClose={() => setHeaderSearchOpen(false)}
    >
      <main
        className={`flex ${operationalViewportClassName} flex-col overflow-hidden bg-[#fbfaf7] text-[#171717] dark:bg-background dark:text-foreground`}
      >
        <OperationalPageHeader
          requestTabs={!courierHome}
          home={!visit && !courierHome}
          title={courierHome ? operatorName : title}
          guideId={mode === "delivery" ? "entregas" : "delivery"}
          unit={unit}
          onBack={courierHome ? undefined : onBack}
          backLabel={visit ? "Voltar à pesquisa" : undefined}
          identityLeading={courierHome ? <AlvoradaLogo variant="icon" size="md" surface="olive" /> : undefined}
          subtitle={courierHome ? <span className="block text-sm font-medium">Entregas · {operationalUnitLabel(unit)}</span> : undefined}
          headerFooter={courierHome ? <DelegationBanner compact /> : undefined}
          navigationActions={
            <OperationalSectionNavigation
              unit={unit}
              menuTitle={title}
              menuContext={
                options.find((option) => option.value === queue)?.label
              }
              conversations={courierHome ? undefined : conversationFor(queue)}
              actions={
                !courierHome && <OperationalOrderSearchToggle
                  open={headerSearchOpen}
                  controls={headerSearchId}
                  onToggle={() => setHeaderSearchOpen((current) => !current)}
                />
              }
              menuContent={(close) => (
                <>
                  {showTerminal && !courierHome && (
                    <TerminalWorkspaceControl presentation="menu" onOpen={() => {
                      close();
                      setTerminalsOpen(true);
                    }} />
                  )}
                  {courierHome && (
                    <OperationalMenuGroup title="Entregas">
                      <div className="flex flex-wrap items-center gap-1">
                        {conversationFor(queue)}
                        <OperationalOrderSearchToggle open={headerSearchOpen}
                          controls={headerSearchId} onToggle={() => {
                            close();
                            setHeaderSearchOpen((open) => !open);
                          }} />
                        <Button type="button" variant="ghost" onClick={() => {
                          setQueue("en_route");
                          setRouteOpen(true);
                          close();
                        }}><MapPinned aria-hidden="true" /> Rota da saída</Button>
                        <Button type="button" variant="ghost" onClick={() => {
                          selectQueue("finalized");
                          close();
                        }}>Concluídos</Button>
                        {showTerminal && <TerminalWorkspaceControl presentation="menu" onOpen={() => {
                          close();
                          setTerminalsOpen(true);
                        }} />}
                      </div>
                    </OperationalMenuGroup>
                  )}
                  {canConfigureDelivery && (
                    <OperationalMenuGroup title="Configurações">
                      <div className="flex flex-wrap gap-2">
                        <DeliveryEstimateSettings
                          scope={{ credential, unit }}
                        />
                        <DeliveryPaymentSettings scope={{ credential, unit }} />
                      </div>
                    </OperationalMenuGroup>
                  )}
                  <CourierPeriodsControl
                    scope={{ credential, unit }}
                    presentation="menu"
                  />
                  <OrderQueueViewControl
                    presentation="menu"
                    view={queueLayout.view}
                    onViewChange={(value) => {
                      queueLayout.chooseView(value);
                      close();
                    }}
                  />
                  {sortEnabled && <OrderQueueOrdering order={orderBy} distance={Boolean(sortOptions?.distance)}
                    choose={(value) => {
                      setSorts(current => ({ ...current, [queue]: value }));
                      close();
                    }} />}
                </>
              )}
            />
          }
          queueControl={!courierHome ? (
            <OperationalQueuePicker
              title={title}
              presentation="inline"
              highlightActive
              value={queue}
              onChange={selectQueue}
              groups={[{ label: "Etapas da entrega", options }]}
              renderOptionAction={conversationFor}
            />
          ) : undefined}
        />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {courierHome && (
            <section aria-label="Etapas de minhas entregas" className="mx-auto max-w-2xl space-y-3 px-3 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[length:var(--catalog-text-title,20px)] font-extrabold">Minhas entregas</h2>
                  <p className="text-sm text-muted-foreground first-letter:uppercase">
                    {new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "short" }).format(new Date())}
                  </p>
                </div>
                <OperationalRequestTabs only="urgent" />
              </div>
              <nav aria-label="Etapas da entrega" className="grid grid-cols-4 gap-1.5">
                {options.filter((option) => option.value !== "finalized").map((option) => (
                  <Button key={option.value} type="button" variant="outline"
                    className="h-auto min-h-14 min-w-0 flex-col gap-0.5 whitespace-normal px-1 py-1 text-center text-xs leading-tight aria-pressed:border-[#68744f] aria-pressed:bg-[#e8ecd9] aria-pressed:text-[#303720] dark:aria-pressed:border-[#9ca981] dark:aria-pressed:bg-[#3c492f] dark:aria-pressed:text-[#f1eedf]"
                    aria-pressed={queue === option.value}
                    onClick={() => selectQueue(option.value)}>
                    <span>{option.label}</span>
                    <strong className="text-sm tabular-nums">{option.count ?? "—"}</strong>
                  </Button>
                ))}
              </nav>
              <h3 className="font-semibold">{options.find((option) => option.value === queue)?.label}</h3>
              {routeOpen && (
                <Button type="button" variant="outline" onClick={() => setRouteOpen(false)}>Fechar rota</Button>
              )}
            </section>
          )}
          <TrackingBoundary key={`${credential}:${unit}`} audience="operator">
            {showTerminal && terminalsOpen && (
              <TerminalWorkspaceControl presentation="dialog" scope={{ credential, unit }}
                onClose={() => setTerminalsOpen(false)} />
            )}
            <OrderQueueOrderingScope.Provider value={sortEnabled ? orderBy : undefined}>
            <DispatchPanel
              key={`${queue}:${sortEnabled ? orderBy : ""}`}
              credential={credential}
              unit={unit}
              mode={mode}
              queue={queue}
              onQueueChange={setQueue}
              onQueueOptionsChange={updateOptions}
              onPhoneChange={setPhone}
              showQueuePicker={false}
              showStageFooter={false}
              onConversationScopeChange={updateConversationScope}
              courierHome={courierHome}
              showCourierRoute={!courierHome || routeOpen}
            />
            </OrderQueueOrderingScope.Provider>
          </TrackingBoundary>
          {courierHome && <div className="mx-auto max-w-2xl px-3 pb-3"><OperationalRequestTabs only="all" /></div>}
        </div>
        {courierHome ? (
          <OperationalDock scale={appearance?.scale} compact="fixed" primaryActions={[
            { label: "Pedidos", icon: ClipboardList, active: true, onClick: () => {
              const enRoute = options.find((option) => option.value === "en_route")?.count;
              selectQueue(enRoute ? "en_route" : "assigned");
            } },
            { label: "Agenda", icon: CalendarDays, onClick: onOpenAgenda },
          ]} />
        ) : <OperationalStageFooter
          value={queue}
          options={options}
          onChange={selectQueue}
        />}
      </main>
    </OperationalOrderSearchDisplay>
    </OrderTransferNoticeBoundary>
  );
}
