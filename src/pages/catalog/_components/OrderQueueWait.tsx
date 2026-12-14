import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Clock3 } from "lucide-react";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";

const QueueClock = createContext<number | null>(null);
const MobileReceivedSummary = createContext(false);
export const useMobileReceivedSummary = () => useContext(MobileReceivedSummary);

export function ReceivedQueueClock({
  children,
  active,
  mobileSummary = false,
}: { children: ReactNode; active: boolean; mobileSummary?: boolean }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const refresh = () => setNow(Date.now());
    refresh();
    const interval = window.setInterval(refresh, 15_000);
    return () => window.clearInterval(interval);
  }, [active]);
  return (
    <MobileReceivedSummary.Provider value={active && mobileSummary}>
      <QueueClock.Provider value={active ? now : null}>{children}</QueueClock.Provider>
    </MobileReceivedSummary.Provider>
  );
}

export function OrderQueueWait({ since, compact = false, durationOnly = false }: { since?: number; compact?: boolean; durationOnly?: boolean }) {
  const now = useContext(QueueClock);
  if (now === null || since === undefined || !Number.isFinite(since)) return null;
  const elapsedMinutes = Math.max(0, Math.floor((now - since) / 60_000));
  const hours = Math.floor(elapsedMinutes / 60);
  const minutes = elapsedMinutes % 60;
  const duration = hours > 0 ? (minutes ? `${hours} h ${minutes} min` : `${hours} h`) : `${minutes} min`;
  return (
    <span aria-label={durationOnly ? duration + " na fila" : undefined} className={`inline-flex items-center gap-1.5 font-medium tabular-nums ${compact ? "rounded-md bg-muted px-1.5 py-0.5 text-foreground" : `text-muted-foreground ${catalogReadingTextClassName}`}`}>
      <Clock3 className="size-4 shrink-0" aria-hidden="true" />
      {durationOnly ? duration : elapsedMinutes === 0 ? "Menos de 1 min na fila" : `${duration} na fila`}
    </span>
  );
}
