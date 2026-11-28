import { useEffect, useMemo, useRef, useState } from "react";
import type { CentralNotification } from "@/convex/administration/contracts";
import { OperationalReadingSurface } from "./OperationalReadingSurface";
import { OperationalPersistentNotice } from "./OperationalViewport";
import {
  authorizationQueue,
  groupCorrectionPresentation,
} from "./administrativeAttention";
import { createAuthorizationFeedback } from "./authorizationFeedback";
import {
  useAdministrativeAttention,
  useAuthorizationArrivalHost,
} from "./AdministrativeArrivalPlacement";
import {
  attentionLevel,
  OperationalAttentionSource,
} from "./OperationalAttention";

/** Only a new factual request pulses. Rendering/opening never acknowledges it. */
export function AuthorizationNotice({
  entries,
  onOpen,
  disabled = false,
}: {
  entries: CentralNotification[] | undefined;
  onOpen: (entry: CentralNotification) => void;
  disabled?: boolean;
}) {
  const host = useAuthorizationArrivalHost();
  const unit = useAdministrativeAttention()?.unit;
  const latest = useRef({ entries, onOpen });
  latest.current = { entries, onOpen };
  const feedback = useRef<ReturnType<
    typeof createAuthorizationFeedback
  > | null>(null);
  const observed = useRef<Set<string> | null>(null);
  const informationSeen = useRef<Set<string> | null>(null);
  const [arrivingInformation, setArrivingInformation] = useState<Set<string>>(
    () => new Set(),
  );
  useEffect(() => {
    if (!entries) return;
    const ids = entries
      .filter((entry) => attentionLevel(entry) === "informative")
      .map((entry) => JSON.stringify([entry.key, entry.fingerprint]));
    if (!informationSeen.current) {
      informationSeen.current = new Set(ids);
      return;
    }
    const fresh = ids.filter((id) => !informationSeen.current!.has(id));
    for (const id of ids) informationSeen.current.add(id);
    if (fresh.length)
      setArrivingInformation((previous) => new Set([...previous, ...fresh]));
  }, [entries]);
  useEffect(() => {
    const current = createAuthorizationFeedback((key) => {
      const entry = latest.current.entries?.find(
        (e) => e.key === key && e.requiresAuthorization,
      );
      if (entry) latest.current.onOpen(entry);
    });
    feedback.current = current;
    const activate = () => current.activate();
    document.addEventListener("pointerdown", activate, { passive: true });
    document.addEventListener("keydown", activate);
    return () => {
      document.removeEventListener("pointerdown", activate);
      document.removeEventListener("keydown", activate);
      current.dispose();
      feedback.current = null;
    };
  }, []);
  useEffect(() => {
    if (!entries) return;
    const urgent = authorizationQueue(entries).filter(
        (entry) => attentionLevel(entry) === "urgent",
      ),
      keys = urgent.map((e) => e.key);
    feedback.current?.reconcile(keys);
    if (observed.current) {
      const fresh = keys.filter((key) => !observed.current!.has(key));
      // One pulse for a burst; the visual queue retains every pending request.
      if (fresh.length) void feedback.current?.notify(fresh[0]);
    }
    observed.current = new Set(keys);
  }, [entries]);
  // Specialized cancellations/refunds retain their existing authorized handlers.
  const items = useMemo(
    () =>
      groupCorrectionPresentation(entries ?? [])
        .map((row) => row.entry)
        .filter(
          (entry) =>
            !["cancellation", "refund"].includes(entry.source ?? "") &&
            entry.source !== "correction" &&
            !(entry.order && entry.conferenceDifference) &&
            !(
              entry.source === "fulfillment" &&
              entry.status === "correction_pending"
            ) &&
            (!entry.acknowledged ||
              entry.kind === "task" ||
              entry.requiresAuthorization),
        )
        .map((entry) => ({
          key: entry.key,
          fingerprint: entry.fingerprint,
          level: attentionLevel(entry),
          unit,
          sector: entry.orderSectorLabel,
          financial: entry.financialAuthorization,
          requestQueue: Boolean(
            entry.changeId || entry.source === "authorization",
          ),
          title: entry.title,
          regionLabel: entry.requiresAuthorization
            ? "Autorizações aguardando decisão"
            : undefined,
          foreground: Boolean(
            entry.requiresAuthorization ||
            arrivingInformation.has(
              JSON.stringify([entry.key, entry.fingerprint]),
            ),
          ),
          description: [
            entry.customerName,
            entry.orderNumber,
            entry.source === "authorization" && entry.requiresAuthorization
              ? "Aguardando decisão da gerência"
              : undefined,
          ]
            .filter(Boolean)
            .join(" · "),
          disabled,
          open: () => {
            if (!disabled) onOpen(entry);
          },
        })),
    [entries, disabled, onOpen, arrivingInformation, unit],
  );
  if (!items.length) return null;
  return (
    <OperationalPersistentNotice container={host}>
      <OperationalReadingSurface>
        <OperationalAttentionSource items={items} />
      </OperationalReadingSurface>
    </OperationalPersistentNotice>
  );
}
