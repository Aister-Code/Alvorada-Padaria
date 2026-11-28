import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "convex/react";
import { useOperatorAccess } from "@/auth/sessionCredential";
import {
  hasOperationalRole,
  isManagerRole,
  operationalRoles,
} from "@/convex/auth/rolePermissions";
import {
  refundSnapshotRef,
  refundMineSnapshotRef,
  type RefundSnapshot,
  type RefundMineSnapshot,
} from "@/pages/operations/refundReferences";
import { formatPaymentCents } from "@/convex/operations/financeContracts";
import type { Id } from "@/convex/_generated/dataModel";
import {
  cancellationSnapshotRef,
  type CancellationSnapshot,
  cancellationMineSnapshotRef,
  type CancellationMineSnapshot,
} from "@/pages/operations/cancellationReferences";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import {
  AdministrativeArrivalPanel,
  AdministrativeReadBoundary,
} from "./AdministrativeReadBoundary";
import { OperationalPersistentNotice } from "./OperationalViewport";
import {
  OperationalAttentionSource,
  type OperationalAttentionItem,
} from "./OperationalAttention";

function SnapshotReader({
  credential,
  onSnapshot,
}: {
  credential: string;
  onSnapshot: (snapshot: CancellationSnapshot) => void;
}) {
  const snapshot = useQuery(cancellationSnapshotRef, {
    credential,
    unit: "matriz",
  });
  useEffect(() => {
    if (snapshot !== undefined) onSnapshot(snapshot);
  }, [snapshot, onSnapshot]);
  return null;
}

function SessionNotice({
  credential,
  onOpen,
  children,
  disabled,
  showPending,
  onOpenMine,
  showRefunds,
  onOpenRefunds,
  onOpenRefundResult,
}: {
  credential: string;
  onOpen: (unit: string) => void;
  children?: ReactNode;
  disabled: boolean;
  showPending: boolean;
  onOpenMine?: (changeId: Id<"orderChanges">, unit: string) => void;
  showRefunds: boolean;
  onOpenRefunds?: (
    unit: string,
    recordId?: Id<"orderFinancialRecords">,
  ) => void;
  onOpenRefundResult?: (changeId: Id<"orderChanges">, unit: string) => void;
}) {
  // A read failure or loading snapshot cannot dismiss a known pending decision.
  const [snapshot, setSnapshot] = useState<CancellationSnapshot>();
  const [replies, setReplies] = useState<CancellationMineSnapshot>();
  const [refunds, setRefunds] = useState<RefundSnapshot>();
  const [refundReplies, setRefundReplies] = useState<RefundMineSnapshot>();
  const pending =
    (snapshot?.count ?? 0) > 0 ||
    (replies?.unread ?? 0) > 0 ||
    (refunds?.count ?? 0) > 0 ||
    (refundReplies?.unread ?? 0) > 0;
  const count = snapshot?.count;
  const items = useMemo(() => {
    const items: OperationalAttentionItem[] = [];
    if (count)
      items.push({
        key: "cancellations:matriz",
        unit: "matriz",
        financial: true,
        regionLabel: "Cancelamentos aguardando decisão",
        fingerprint: String(count),
        level: "urgent",
        count,
        title:
          count === 1
            ? "Cancelamento aguarda decisão"
            : "Cancelamentos aguardam decisão",
        actionLabel: "Analisar",
        disabled,
        open: () => {
          if (!disabled) onOpen("matriz");
        },
      });
    if (replies?.unread && replies.first && onOpenMine)
      items.push({
        key: "cancellation-replies:matriz",
        fingerprint: JSON.stringify(replies),
        level: "informative",
        count: replies.unread,
        title:
          replies.unread === 1
            ? "Cancelamento " +
              (replies.first.state === "approved" ? "aprovado" : "recusado") +
              (replies.first.number ? " · Pedido " + replies.first.number : "")
            : "Respostas de cancelamento",
        actionLabel: "Ver resposta",
        disabled,
        open: () => {
          if (!disabled) onOpenMine(replies.first!.id, "matriz");
        },
      });
    if (refunds?.count && onOpenRefunds)
      items.push({
        key: "refunds:matriz",
        unit: "matriz",
        sector: "Caixa",
        regionLabel: "Devoluções aguardando o Caixa",
        fingerprint: JSON.stringify(refunds),
        level: "pending",
        count: refunds.count,
        title: refunds.refundCount
          ? "Devoluções pendentes"
          : "Devoluções · a conferir",
        description:
          refunds.dueCents > 0
            ? "Devolver · " + formatPaymentCents(refunds.dueCents)
            : undefined,
        actionLabel: "Abrir",
        disabled,
        open: () => {
          if (!disabled)
            onOpenRefunds(
              "matriz",
              refunds.count === 1 ? refunds.first?.recordId : undefined,
            );
        },
      });
    if (refundReplies?.unread && refundReplies.first && onOpenRefundResult)
      items.push({
        key: "refund-replies:matriz",
        fingerprint: JSON.stringify(refundReplies),
        level: "informative",
        count: refundReplies.unread,
        title:
          refundReplies.unread === 1
            ? "Devolução conferida" +
              (refundReplies.first.number
                ? " · Pedido " + refundReplies.first.number
                : "")
            : "Devoluções conferidas",
        actionLabel: "Ver resultado",
        disabled,
        open: () => {
          if (!disabled)
            onOpenRefundResult(refundReplies.first!.changeId, "matriz");
        },
      });
    return items;
  }, [
    count,
    disabled,
    onOpen,
    replies,
    onOpenMine,
    refunds,
    refundReplies,
    onOpenRefunds,
    onOpenRefundResult,
  ]);
  const presentation = useMemo(
    () => (
      <OperationalReadingSurface>
        <OperationalAttentionSource items={items} />
      </OperationalReadingSurface>
    ),
    [items],
  );
  const renderRecovery = useCallback(
    (recovery: ReactNode) => (
      <>
        {!pending && children}
        {(pending || recovery) && (
          <OperationalPersistentNotice>
            {presentation}
            {recovery && (
              <AdministrativeArrivalPanel>
                {recovery}
              </AdministrativeArrivalPanel>
            )}
          </OperationalPersistentNotice>
        )}
      </>
    ),
    [pending, children, presentation],
  );
  return (
    <AdministrativeReadBoundary
      scopeKey={JSON.stringify([credential, "matriz", "cancellations"])}
      renderRecovery={renderRecovery}
    >
      {showPending && (
        <SnapshotReader credential={credential} onSnapshot={setSnapshot} />
      )}
      {onOpenMine && (
        <MineSnapshotReader credential={credential} onSnapshot={setReplies} />
      )}
      {showRefunds && onOpenRefunds && (
        <RefundSnapshotReader credential={credential} onSnapshot={setRefunds} />
      )}
      {onOpenRefundResult && (
        <RefundMineSnapshotReader
          credential={credential}
          onSnapshot={setRefundReplies}
        />
      )}
    </AdministrativeReadBoundary>
  );
}

/** Pending business decisions remain visible throughout the authenticated ERP. */
export function OrderCancellationNotice({
  onOpen,
  children,
  disabled = false,
  onOpenMine,
  onOpenRefunds,
  onOpenRefundResult,
}: {
  onOpen: (unit: string) => void;
  children?: ReactNode;
  disabled?: boolean;
  onOpenMine?: (changeId: Id<"orderChanges">, unit: string) => void;
  onOpenRefunds?: (
    unit: string,
    recordId?: Id<"orderFinancialRecords">,
  ) => void;
  onOpenRefundResult?: (changeId: Id<"orderChanges">, unit: string) => void;
}) {
  const { ready, credential, operator } = useOperatorAccess();
  const location = useLocation();
  const allowed =
    ready &&
    credential &&
    (isManagerRole(operator?.role) ||
      (onOpenRefunds &&
        operator &&
        hasOperationalRole(operator, ["caixa", "gerente"], "matriz")) ||
      (onOpenRefundResult &&
        (operationalRoles as readonly string[]).includes(
          operator?.role ?? "",
        )) ||
      (onOpenMine &&
        (operationalRoles as readonly string[]).includes(
          operator?.role ?? "",
        ))) &&
    location.pathname === "/" &&
    (operator?.units.includes("matriz") || operator?.units.includes("*"));
  return allowed ? (
    <SessionNotice
      key={JSON.stringify([
        credential,
        "matriz",
        isManagerRole(operator?.role),
        operator &&
          hasOperationalRole(operator, ["caixa", "gerente"], "matriz"),
      ])}
      credential={credential}
      onOpen={onOpen}
      disabled={disabled}
      showPending={isManagerRole(operator?.role)}
      onOpenMine={onOpenMine}
      showRefunds={Boolean(
        operator &&
        hasOperationalRole(operator, ["caixa", "gerente"], "matriz"),
      )}
      onOpenRefunds={onOpenRefunds}
      onOpenRefundResult={onOpenRefundResult}
    >
      {children}
    </SessionNotice>
  ) : (
    children
  );
}

function MineSnapshotReader({
  credential,
  onSnapshot,
}: {
  credential: string;
  onSnapshot: (value: CancellationMineSnapshot) => void;
}) {
  const data = useQuery(cancellationMineSnapshotRef, {
    credential,
    unit: "matriz",
  });
  useEffect(() => {
    if (data !== undefined) onSnapshot(data);
  }, [data, onSnapshot]);
  return null;
}

function RefundSnapshotReader({
  credential,
  onSnapshot,
}: {
  credential: string;
  onSnapshot: (value: RefundSnapshot) => void;
}) {
  const data = useQuery(refundSnapshotRef, { credential, unit: "matriz" });
  useEffect(() => {
    if (data !== undefined) onSnapshot(data);
  }, [data, onSnapshot]);
  return null;
}
function RefundMineSnapshotReader({
  credential,
  onSnapshot,
}: {
  credential: string;
  onSnapshot: (value: RefundMineSnapshot) => void;
}) {
  const data = useQuery(refundMineSnapshotRef, { credential, unit: "matriz" });
  useEffect(() => {
    if (data !== undefined) onSnapshot(data);
  }, [data, onSnapshot]);
  return null;
}
