import { useEffect, useRef, useState, type RefObject } from "react";
import { scheduleOrderActionReveal } from "./useOrderActionReveal";
import { orderSearchArrivalGuidanceMs } from "./halfGuidance";

/** An arrival is consumed once; normal updates and manual collapse never re-run it. */
export function useOrderSearchArrival(
  root: RefObject<HTMLElement | null>,
  active: boolean,
  identity?: string,
) {
  const consumed = useRef<string | null>(null);
  const [guidance, setGuidance] = useState(false);
  useEffect(() => {
    if (!active) {
      setGuidance(false);
      return;
    }
    if (
      !identity ||
      consumed.current === identity ||
      typeof requestAnimationFrame !== "function"
    )
      return;
    setGuidance(false);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let cancel: (() => void) | undefined;
    const frame = requestAnimationFrame(() => {
      consumed.current = identity;
      cancel = scheduleOrderActionReveal(
        () => root.current,
        window.innerHeight,
        {
          target: "card",
          onAligned: () => {
            setGuidance(true);
            timeout = setTimeout(
              () => setGuidance(false),
              orderSearchArrivalGuidanceMs,
            );
          },
        },
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      cancel?.();
      clearTimeout(timeout);
    };
  }, [active, identity, root]);
  return guidance;
}
