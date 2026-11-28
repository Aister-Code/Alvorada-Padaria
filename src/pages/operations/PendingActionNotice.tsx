import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import "../catalog/_components/orderCardSurfaces.css";

type Target = () => HTMLElement | null;
type PendingNotice = { message: string; target?: Target; responsible?: string };

const available = (node: HTMLElement) =>
  node.isConnected && !node.matches(":disabled, [aria-disabled='true']") &&
  !node.closest("[hidden], .hidden, [inert]");

export function pendingControl(scope: ParentNode | null, selector: string) {
  const interactive = "button, input, select, textarea, summary, a[href], [tabindex]";
  for (const match of Array.from(scope?.querySelectorAll<HTMLElement>(selector) ?? [])) {
    if (!available(match)) continue;
    if (match.matches(interactive)) return match;
    const child = Array.from(match.querySelectorAll<HTMLElement>(interactive)).find(available);
    if (child) return child;
  }
  return null;
}

export function pendingOrderControl(anchor: HTMLElement, selector: string) {
  const order = anchor.closest("[data-operational-order-card]") ?? anchor.closest("[role='dialog'], [data-pending-target-scope]");
  return pendingControl(order, selector);
}

export const pendingCheckbox = "[role='checkbox'][aria-checked='false'], input[type='checkbox']:not(:checked)";

function focusControl(target: HTMLElement | null) {
  if (!target || !available(target)) return;
  target.scrollIntoView?.({ block: "center" });
  target.focus({ preventScroll: true });
}

function afterRender(action: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(action));
}

function expandOrder(anchor: HTMLElement) {
  const expander = pendingOrderControl(anchor, "[data-order-card-expansion-control][aria-expanded='false']");
  expander?.click();
  return Boolean(expander);
}

export function revealOrderPendingControl(anchor: HTMLElement, selector: string) {
  const control = pendingOrderControl(anchor, selector);
  if (control) return control;
  if (expandOrder(anchor)) afterRender(() => focusControl(pendingOrderControl(anchor, selector)));
  return null;
}

function focusPendingDialog(dialog: Element) {
  const find = () => pendingControl(dialog, pendingCheckbox) ?? pendingControl(dialog, "[data-pending-adjust]");
  const control = find();
  if (control) return focusControl(control);

  const initialFocus = document.activeElement;
  const observer = new MutationObserver(() => {
    const target = find();
    if (target && dialog.isConnected && initialFocus === document.activeElement) focusControl(target);
    if (target || !dialog.isConnected || initialFocus !== document.activeElement) observer.disconnect();
  });
  observer.observe(dialog, { childList: true, subtree: true, attributes: true });
  window.setTimeout(() => observer.disconnect(), 3000);
}

export function openOrderPendingCorrection(anchor: HTMLElement, selector = "[data-pending-correction-action], [data-delivery-correction-action]") {
  const open = () => {
    const control = pendingOrderControl(anchor, selector);
    if (!control) return false;
    control.click();
    afterRender(() => {
      const dialog = document.activeElement?.closest("[role='dialog']");
      if (dialog) focusPendingDialog(dialog);
    });
    return true;
  };
  if (!open() && expandOrder(anchor)) afterRender(open);
  return null;
}

export function CenteredNoticeMessage({ message, transfer = false, onKeyboardRead }: {
  message: string;
  transfer?: boolean;
  onKeyboardRead?: () => void;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current?.closest<HTMLElement>('[role="dialog"]');
    const viewport = window.visualViewport;
    if (!dialog) return;
    const position = () => {
      if (viewport) dialog.style.setProperty("--pending-viewport-center", `${viewport.offsetTop + viewport.height / 2}px`);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Tab") onKeyboardRead?.();
    };
    position();
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    dialog.addEventListener("keydown", keyboard);
    return () => {
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      dialog.removeEventListener("keydown", keyboard);
      dialog.style.removeProperty("--pending-viewport-center");
    };
  }, [onKeyboardRead]);
  return <p ref={ref} role={transfer ? undefined : "alert"} data-operational-centered-notice
    data-order-transfer-notice={transfer || undefined} data-pending-action-notice={!transfer || undefined}>{message}</p>;
}

export function usePendingActionNotice() {
  const [notice, setNotice] = useState<PendingNotice>();
  const show = useCallback((message: string, target?: Target, responsible?: string) =>
    setNotice((current) => current ?? { message, target, responsible }), []);
  const close = () => {
    const target = notice?.target;
    setNotice(undefined);
    if (target) afterRender(() => focusControl(target()));
  };
  return {
    show,
    node: notice && (
      <OperationalDialog open compact abovePage title="Pendência" onClose={close}
        footer={<div className="flex justify-end"><Button type="button" data-pending-notice-confirm className="min-h-11" onClick={close}>OK</Button></div>}>
        <CenteredNoticeMessage message={notice.message} />
        {notice.responsible && <p className="text-sm font-semibold">Responsável · {notice.responsible}</p>}
      </OperationalDialog>
    ),
  };
}
