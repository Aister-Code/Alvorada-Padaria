import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { revealPaymentField } from "../catalog/_components/useOrderActionReveal";

/** The same submit control stays mounted; only its position changes for the keyboard. */
export function PaymentSubmitDock({
  form,
  children,
}: {
  form: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const control = useRef<HTMLDivElement>(null);
  const largest = useRef(
    Math.max(window.innerHeight, window.visualViewport?.height ?? 0),
  );
  const [dock, setDock] = useState<{
    left: number;
    width: number;
    bottom: number;
  } | null>(null);
  const [space, setSpace] = useState(61);
  const docked = Boolean(dock);
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    const visual = window.visualViewport;
    let frame = 0;
    const update = () => {
      const height = Math.min(
        window.innerHeight,
        visual?.height ?? window.innerHeight,
      );
      largest.current = Math.max(
        largest.current,
        window.innerHeight,
        visual?.height ?? 0,
      );
      const focused = document.activeElement;
      const editing =
        focused instanceof HTMLElement &&
        root.contains(focused) &&
        focused.matches(
          "input:not(:disabled):not([readonly]), textarea:not(:disabled):not([readonly]), select:not(:disabled)",
        );
      const rect = root.getBoundingClientRect();
      const next =
        editing &&
        largest.current - height > 100 &&
        rect.width > 0 &&
        !root.closest("[inert], [hidden]")
          ? {
              left: rect.left,
              width: rect.width,
              bottom: Math.max(
                0,
                window.innerHeight -
                  Math.min(
                    window.innerHeight,
                    (visual?.offsetTop ?? 0) + height,
                  ),
              ),
            }
          : null;
      setDock((previous) =>
        previous?.left === next?.left &&
        previous?.width === next?.width &&
        previous?.bottom === next?.bottom
          ? previous
          : next,
      );
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    root.addEventListener("focusin", schedule);
    root.addEventListener("focusout", schedule);
    window.addEventListener("resize", schedule);
    visual?.addEventListener("resize", schedule);
    visual?.addEventListener("scroll", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("focusin", schedule);
      root.removeEventListener("focusout", schedule);
      window.removeEventListener("resize", schedule);
      visual?.removeEventListener("resize", schedule);
      visual?.removeEventListener("scroll", schedule);
    };
  }, [form]);
  useLayoutEffect(() => {
    if (!docked || !control.current) return;
    const measure = () => {
      const height = control.current?.getBoundingClientRect().height;
      if (height) setSpace(height);
    };
    measure();
    const focused = document.activeElement;
    if (
      focused instanceof HTMLInputElement &&
      ["numeric", "decimal"].includes(focused.inputMode) &&
      form.current?.contains(focused)
    )
      revealPaymentField(focused);
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(control.current);
    return () => observer?.disconnect();
  }, [docked, space, form]);
  return (
    <>
      {dock && (
        <div
          aria-hidden="true"
          data-payment-submit-space
          style={{ height: space }}
        />
      )}
      <div
        ref={control}
        data-payment-submit-dock={dock ? "true" : undefined}
        className={
          dock
            ? "z-[5] min-w-0 border-t border-[#e6dfd5] bg-background py-2 dark:border-border/50"
            : "min-w-0"
        }
        style={
          dock
            ? {
                position: "fixed",
                left: dock.left,
                width: dock.width,
                bottom: dock.bottom,
              }
            : undefined
        }
      >
        {children}
      </div>
    </>
  );
}
