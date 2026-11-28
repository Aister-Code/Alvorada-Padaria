import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent,
  type RefObject,
} from "react";

/** Reveal the next control only when doing so also keeps the active field visible. */
export function getCheckoutFieldScrollTop({
  scrollTop,
  bodyTop,
  bodyBottom,
  fieldTop,
  fieldBottom,
  nextBottom,
}: {
  scrollTop: number;
  bodyTop: number;
  bodyBottom: number;
  fieldTop: number;
  fieldBottom: number;
  nextBottom?: number;
}): number | null {
  const margin = 12;
  const top = bodyTop + margin;
  const bottom = bodyBottom - margin;
  const available = bottom - top;
  if (available <= 0) return null;
  const targetBottom =
    nextBottom !== undefined && nextBottom - fieldTop <= available
      ? Math.max(fieldBottom, nextBottom)
      : fieldBottom;
  const delta =
    fieldTop < top || fieldBottom - fieldTop > available
      ? fieldTop - top
      : targetBottom > bottom
        ? targetBottom - bottom
        : 0;
  const target = Math.max(0, scrollTop + delta);
  return Math.abs(target - scrollTop) > 1 ? target : null;
}

export function useCheckoutFieldScroll({
  bodyRef,
  active,
  viewportHeight,
  keyboardInset,
}: {
  bodyRef: RefObject<HTMLDivElement | null>;
  active: boolean;
  viewportHeight: number;
  keyboardInset: number;
}) {
  const frameRef = useRef<number | null>(null);
  const revealField = useCallback(() => {
    if (!active) return;
    if (frameRef.current !== null)
      window.cancelAnimationFrame(frameRef.current);
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null;
      const body = bodyRef.current;
      const field = document.activeElement;
      if (
        !body ||
        !(field instanceof HTMLInputElement) ||
        !body.contains(field)
      )
        return;
      const controls = Array.from(
        body.querySelectorAll<HTMLElement>(
          "input:not(:disabled), button:not(:disabled)",
        ),
      );
      const bodyRect = body.getBoundingClientRect();
      const fieldRect = field.getBoundingClientRect();
      const next = controls
        .slice(controls.indexOf(field) + 1)
        .find(
          (control) => control.getBoundingClientRect().top >= fieldRect.bottom,
        );
      const target = getCheckoutFieldScrollTop({
        scrollTop: body.scrollTop,
        bodyTop: bodyRect.top,
        bodyBottom: bodyRect.bottom,
        fieldTop: fieldRect.top,
        fieldBottom: fieldRect.bottom,
        nextBottom: next?.getBoundingClientRect().bottom,
      });
      if (target !== null) body.scrollTo({ top: target, behavior: "auto" });
    });
  }, [active, bodyRef]);

  useEffect(() => {
    revealField();
    return () => {
      if (frameRef.current !== null)
        window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [revealField, viewportHeight, keyboardInset]);

  const advanceAddressField = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!active || event.key !== "Enter" || event.nativeEvent.isComposing)
      return;
    const field = event.target;
    if (
      !(field instanceof HTMLInputElement) ||
      field.form?.id !== "checkout-address-form"
    )
      return;
    const fields = Array.from(
      field.form.querySelectorAll<HTMLInputElement>("input:not(:disabled)"),
    );
    const next = fields[fields.indexOf(field) + 1];
    if (!next) return;
    event.preventDefault();
    next.focus({ preventScroll: true });
    revealField();
  };

  return {
    onFocusCapture: revealField,
    onChangeCapture: revealField,
    onKeyDownCapture: advanceAddressField,
  };
}
