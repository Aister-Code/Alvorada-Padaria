import {
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  OrderSearchEntry,
  OrderSearchScope,
} from "@/convex/operations/orderSearchContracts";
import {
  OrderSearchContext,
  OrderSearchVisibilityContext,
  useOrderSearchVisit,
} from "./OrderSearchContext";
import { OrderSearchResults } from "./OrderSearchResults";
import { OrderSearchDestination } from "./OrderSearchDestination";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";

/** Keep the original subtree mounted: filters, native cursors and scroll stay intact. */
export function OrderSearchBoundary({
  scope,
  title,
  children,
  openFromShortcut = false,
}: {
  scope: OrderSearchScope;
  title: string;
  children: ReactNode;
  openFromShortcut?: boolean;
}) {
  const parent = useContext(OrderSearchContext),
    visit = useOrderSearchVisit();
  return parent || visit ? (
    children
  ) : (
    <SearchSession
      key={JSON.stringify(scope)}
      scope={scope}
      title={title}
      openFromShortcut={openFromShortcut}
    >
      {children}
    </SearchSession>
  );
}
function SearchSession({
  scope,
  title,
  children,
  openFromShortcut,
}: {
  scope: OrderSearchScope;
  title: string;
  children: ReactNode;
  openFromShortcut: boolean;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<{ entry: OrderSearchEntry; originQueue?: string } | null>(null);
  const [workspaceInputId, setWorkspaceInputId] = useState<string>();
  const opener = useRef<HTMLButtonElement | null>(null);
  const origin = useRef<{
    input: HTMLInputElement | null;
    close?: () => void;
  } | null>(null);
  const results = useRef<HTMLDivElement>(null);
  const wasVisible = useRef(false),
    wasSelected = useRef(false);
  const inline = scope.context === "deliveryQueue";
  const visible = !inline && (workspaceInputId !== undefined || Boolean(search));
  const hideOrigin = visible || Boolean(selected);
  useLayoutEffect(() => {
    const returningToOrigin = wasVisible.current && !visible;
    const target = returningToOrigin
      ? (opener.current ?? origin.current?.input)
      : wasSelected.current && !selected
        ? (inline ? origin.current?.input : results.current?.querySelector("input"))
        : null;
    target?.focus({ preventScroll: true });
    if (returningToOrigin) opener.current = null;
    wasVisible.current = visible;
    wasSelected.current = Boolean(selected);
    if (!target || typeof requestAnimationFrame !== "function") return;
    const frame = requestAnimationFrame(() => {
      if (target.isConnected) target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [inline, visible, selected]);
  const change = (
    value: string,
    input: HTMLInputElement | null,
    onClose?: () => void,
  ) => {
    if (input) origin.current = { input, close: onClose };
    setSearch(value);
    setSelected(null);
  };
  const close = () => {
    setSearch("");
    setSelected(null);
    if (workspaceInputId !== undefined) setWorkspaceInputId(undefined);
    else origin.current?.close?.();
  };
  const openWorkspace = (inputId: string, trigger: HTMLButtonElement) => {
    opener.current = trigger;
    setWorkspaceInputId(inputId);
  };
  return (
    <OrderSearchContext.Provider
      value={{
        search,
        change,
        close,
        openWorkspace: openFromShortcut && !inline ? openWorkspace : undefined,
        openInlineResult: inline ? (entry, originQueue) => setSelected({ entry, originQueue }) : undefined,
      }}
    >
      <div className="relative min-h-0 w-full">
        <OrderSearchVisibilityContext.Provider value={!hideOrigin}>
          <div
            aria-hidden={hideOrigin || undefined}
            inert={hideOrigin || undefined}
            style={
              hideOrigin
                ? { visibility: "hidden", position: "absolute", inset: 0 }
                : undefined
            }
          >
            {children}
          </div>
        </OrderSearchVisibilityContext.Provider>
        {(visible || selected) && (
          <OrderSearchContext.Provider value={null}>
            {visible && (
              <div
                ref={results}
                aria-hidden={Boolean(selected) || undefined}
                inert={Boolean(selected) || undefined}
                style={
                  selected
                    ? { visibility: "hidden", position: "absolute", inset: 0 }
                    : undefined
                }
              >
                <OrderSearchResults
                  key={JSON.stringify(scope)}
                  scope={scope}
                  title={title}
                  inputId={workspaceInputId}
                  search={search}
                  onChange={(value) => change(value, null)}
                  onClose={close}
                  onOpen={(entry) => setSelected({ entry })}
                />
              </div>
            )}
            {selected && (
              <TrackingBoundary audience="operator">
                <OrderSearchDestination
                  scope={scope}
                  entry={selected.entry}
                  originQueue={selected.originQueue}
                  onBack={() => setSelected(null)}
                />
              </TrackingBoundary>
            )}
          </OrderSearchContext.Provider>
        )}
      </div>
    </OrderSearchContext.Provider>
  );
}
