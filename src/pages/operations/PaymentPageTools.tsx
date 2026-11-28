import {
  lazy,
  Suspense,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "convex/react";
import { Banknote } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { Button } from "@/components/ui/button";
import { OperationalPageOverlay } from "../dashboard/_components/OperationalDialog";
import {
  orderCardIconControlClassName,
  orderCardIconStrokeWidth,
} from "../catalog/_components/orderCardIconControl";
import { halfGuidancePulseCss } from "../catalog/_components/halfGuidance";
import { useOrderSearchArrival } from "../catalog/_components/useOrderSearchArrival";
import {
  CashWorkspaceContext,
  paymentCashVisit,
  type PaymentCashVisit,
} from "./paymentCashVisit";

const CaixaPage = lazy(() => import("../caixa/page"));

export function PaymentCustomerHeading({ children }: { children: ReactNode }) {
  return (
    <p className="break-words text-[length:calc(var(--catalog-choice-label,14px)*1.14)] font-semibold leading-snug">
      {children}
    </p>
  );
}

/** A contextual visit leaves the payment form, scroll and unsent values mounted. */
export function PaymentCashLink({
  scope,
  order,
  busy = false,
  available = true,
  onBusyChange,
}: {
  scope: { credential: string; unit: string };
  order: BasketOrder;
  busy?: boolean;
  available?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const access = useOperatorAccess();
  const trigger = useRef<HTMLButtonElement>(null);
  const inCash = useContext(CashWorkspaceContext);
  const [selected, setSelected] = useState<{
    owner: string;
    visit: PaymentCashVisit;
  } | null>(null);
  const [cashBusy, setCashBusy] = useState(false);
  const authorized = Boolean(
    !inCash &&
    available &&
    access.ready &&
    access.credential === scope.credential &&
    access.operator &&
    scope.unit !== "*" &&
    (access.operator.units.includes(scope.unit) ||
      access.operator.units.includes("*")) &&
    hasOperationalRole(access.operator, ["gerente", "caixa"], scope.unit),
  );
  const data = useQuery(
    api.operations.finance.detail,
    authorized ? { ...scope, mode: "caixa", order } : "skip",
  );
  const visit = data ? paymentCashVisit(scope.unit, order, data) : null;
  const owner = JSON.stringify([scope.credential, scope.unit, order]);
  useEffect(() => {
    if (!authorized || selected?.owner !== owner) return;
    const opener = trigger.current;
    const parents: { node: HTMLElement; inert: boolean }[] = [];
    for (
      let node = trigger.current?.parentElement;
      node;
      node = node.parentElement
    ) {
      if (node.getAttribute("role") !== "dialog") continue;
      parents.push({ node, inert: node.inert });
      node.inert = true;
    }
    return () => {
      for (const { node, inert } of parents) node.inert = inert;
      const restore = () => opener?.focus({ preventScroll: true });
      if (typeof requestAnimationFrame === "function")
        requestAnimationFrame(restore);
      else restore();
    };
  }, [authorized, selected?.owner, owner]);
  const close = () => {
    if (!cashBusy) setSelected(null);
  };
  if (!authorized || !access.operator || !visit) return null;
  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant="ghost"
        size="icon"
        className={orderCardIconControlClassName}
        aria-label="Ver lançamento no Caixa"
        disabled={busy || cashBusy}
        onClick={() => setSelected({ owner, visit })}
      >
        <Banknote
          aria-hidden="true"
          className="size-5"
          strokeWidth={orderCardIconStrokeWidth}
        />
      </Button>
      {selected?.owner === owner && (
        <OperationalPageOverlay title="Caixa" onClose={close}>
          <Suspense fallback={<p role="status">Carregando Caixa...</p>}>
            <fieldset
              disabled={cashBusy}
              className="h-full min-w-0 border-0 p-0"
            >
              <CaixaPage
                operator={access.operator}
                initialPaymentVisit={selected.visit}
                onBack={close}
                onBusyChange={(next) => {
                  setCashBusy(next);
                  onBusyChange?.(next);
                }}
              />
            </fieldset>
          </Suspense>
        </OperationalPageOverlay>
      )}
    </>
  );
}

/** The canonical history may render this inside a closed details element. */
export function CashPaymentHistoryArrival({
  active,
  identity,
  children,
}: {
  active: boolean;
  identity: string;
  children: ReactNode;
}) {
  const marker = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!active || !marker.current) return;
    const details = marker.current.closest("details");
    if (details) details.open = true;
    target.current =
      marker.current.closest<HTMLElement>("[data-history-record]") ??
      marker.current;
  }, [active, identity]);
  const guidance = useOrderSearchArrival(target, active, identity);
  useEffect(() => {
    const node = target.current;
    if (!node || !guidance) return;
    node.setAttribute("data-order-search-arrival", "true");
    node.querySelector("summary")?.focus({ preventScroll: true });
    return () => node.removeAttribute("data-order-search-arrival");
  }, [guidance]);
  return (
    <div ref={marker}>
      {active && <style>{halfGuidancePulseCss}</style>}
      {children}
    </div>
  );
}
