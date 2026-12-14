/* eslint-disable react-refresh/only-export-components -- The notice and the search slot share their placement without navigation or data writes. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { CentralNotification } from "@/convex/administration/contracts";
import { centralStatusLabels } from "@/convex/administration/contracts";
import { Button } from "@/components/ui/button";
import { OperationalActionsMenu } from "./OperationalActionsMenu";
import { notificationOrderKey, summarizeAttention } from "./administrativeAttention";
import { OperationalAttentionProvider } from "./OperationalAttention";
import { DineInInboxProvider } from "../../operations/DineInInbox";

type Attention = {
  credential: string;
  unit: string;
  entries: CentralNotification[];
  open: (entry: CentralNotification) => void;
  history?: (entry: CentralNotification) => void;
};
type Placement = {
  hosts: {
    node: HTMLElement;
    label?: string;
    sector?: string;
    presentation?: "header";
  }[];
  authorizationHosts: HTMLElement[];
  registerAuthorization: (node: HTMLElement) => () => void;
  register: (
    node: HTMLElement,
    label?: string,
    sector?: string,
    presentation?: "header",
  ) => () => void;
  attention: Attention | null;
  publish: (attention: Attention) => () => void;
};
const PlacementContext = createContext<Placement | null>(null);

export function AdministrativeArrivalProvider({
  children,
  urgentInFooter,
}: {
  children: ReactNode;
  urgentInFooter?: boolean;
}) {
  const [hosts, setHosts] = useState<Placement["hosts"]>([]);
  const [attention, setAttention] = useState<Attention | null>(null);
  const [authorizationHosts, setAuthorizationHosts] = useState<HTMLElement[]>(
    [],
  );
  const registerAuthorization = useCallback((node: HTMLElement) => {
    setAuthorizationHosts((previous) => [
      ...previous.filter((item) => item !== node),
      node,
    ]);
    return () =>
      setAuthorizationHosts((previous) =>
        previous.filter((item) => item !== node),
      );
  }, []);
  const publish = useCallback((next: Attention) => {
    setAttention(next);
    return () =>
      setAttention((previous) =>
        previous?.open === next.open ? null : previous,
      );
  }, []);
  const register = useCallback(
    (
      node: HTMLElement,
      label?: string,
      sector?: string,
      presentation?: "header",
    ) => {
      setHosts((previous) => [
        ...previous.filter((item) => item.node !== node),
        { node, label, sector, presentation },
      ]);
      return () =>
        setHosts((previous) => previous.filter((item) => item.node !== node));
    },
    [],
  );
  return (
    <OperationalAttentionProvider urgentInFooter={urgentInFooter}>
      <PlacementContext.Provider
        value={{
          hosts,
          register,
          attention,
          publish,
          authorizationHosts,
          registerAuthorization,
        }}
      >
        <DineInInboxProvider>{children}</DineInInboxProvider>
      </PlacementContext.Provider>
    </OperationalAttentionProvider>
  );
}

export const usePublishAdministrativeAttention = () =>
  useContext(PlacementContext)?.publish;

export const useAdministrativeAttention = () =>
  useContext(PlacementContext)?.attention;

export function useAdministrativeOrderCorrection(identity?: string) {
  const attention = useAdministrativeAttention();
  if (!identity || !attention) return undefined;
  const entry = attention.entries.find((candidate) =>
    candidate.source === "correction" && candidate.canCorrect === true &&
    !candidate.requiresAuthorization && notificationOrderKey(candidate) === identity,
  );
  return entry ? () => attention.open(entry) : undefined;
}

/** Uses only the already-authorized snapshot; never opens an additional read. */
export function AdministrativeOrderAttention({
  identity,
  hideCorrections = false,
}: {
  identity?: string;
  hideCorrections?: boolean;
}) {
  const attention = useContext(PlacementContext)?.attention;
  const entries = summarizeAttention(attention?.entries ?? []).filter(
    (entry) => {
      if (
        !entry.order ||
        entry.acknowledged ||
        !(entry.source === "correction" ? !hideCorrections : entry.conferenceDifference)
      )
        return false;
      return notificationOrderKey(entry) === identity;
    },
  );
  if (!entries.length) return null;
  return (
    <div className="mt-2 space-y-2" role="status">
      {entries.map((entry) =>
        entry.source === "correction" ? (
          <div
            key={entry.key}
            data-order-card-correction
            role="group"
            aria-label="Correção pendente"
            className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-y border-[var(--order-card-divider,var(--border))] py-3"
          >
            <p className="min-w-0 font-semibold text-amber-800 dark:text-amber-200">
              A corrigir
            </p>
            <Button
              type="button"
              variant="contextual"
              className="min-h-11"
              onClick={() => attention?.open(entry)}
            >
              Abrir correção
            </Button>
          </div>
        ) : (
          <div key={entry.key} className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 break-words font-semibold text-amber-800 dark:text-amber-200">
                {entry.status
                  ? (centralStatusLabels[entry.status] ?? entry.title)
                  : entry.title}
              </p>
              {attention?.history && entry.order && (
                <OperationalActionsMenu
                  title="Opções da pendência"
                  label="Opções da pendência"
                  closeOnAction
                >
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11 w-full justify-start"
                    onClick={() => attention.history?.(entry)}
                  >
                    Histórico
                  </Button>
                </OperationalActionsMenu>
              )}
            </div>
            {(entry.orderSectorLabel || entry.responsibleSectorLabel) && (
              <p className="text-sm text-muted-foreground">
                {[entry.orderSectorLabel, entry.responsibleSectorLabel]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {entry.note && (
              <p className="break-words text-[length:var(--catalog-text-sm,15px)]">
                {entry.note}
              </p>
            )}
            <Button
              type="button"
              variant="contextual"
              className="min-h-11"
              onClick={() => attention?.open(entry)}
            >
              Abrir pedido
            </Button>
          </div>
        ),
      )}
    </div>
  );
}

export function useAdministrativeArrivalHost() {
  const placement = useContext(PlacementContext);
  return placement?.hosts[placement.hosts.length - 1] ?? null;
}

export function AdministrativeArrivalSlot({
  label,
  sector,
  presentation,
}: { label?: string; sector?: string; presentation?: "header" } = {}) {
  const register = useContext(PlacementContext)?.register;
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  useEffect(
    () =>
      node && register
        ? register(node, label, sector, presentation)
        : undefined,
    [node, register, label, sector, presentation],
  );
  return (
    <div
      ref={setNode}
      data-administrative-arrival-slot
      className="min-w-0 empty:hidden"
    />
  );
}

export function useAuthorizationArrivalHost() {
  return useContext(PlacementContext)?.authorizationHosts.at(-1) ?? null;
}
export function AuthorizationArrivalSlot() {
  const register = useContext(PlacementContext)?.registerAuthorization;
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  useEffect(
    () => (node && register ? register(node) : undefined),
    [node, register],
  );
  return (
    <div
      ref={setNode}
      data-authorization-arrival-slot
      className="min-w-0 empty:hidden"
    />
  );
}
