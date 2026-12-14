import { useEffect, useRef } from "react";
import { useQuery } from "convex/react";
import type { SharedChatScope } from "@/convex/chat/nativeContracts";
import type { FunctionReturnType } from "convex/server";
import { chatContext } from "./api";

export type NativeChatArrival = FunctionReturnType<
  typeof chatContext
>["arrivals"][number];

/** Existing pending messages remain visible; only a newer peer sequence is an arrival. */
export function useChatAlerts(
  scope: SharedChatScope | null,
  onArrival?: (arrivals: NativeChatArrival[]) => void,
) {
  const data = useQuery(chatContext, scope ? { scope } : "skip");
  const scopeKey = scope ? JSON.stringify(scope) : "";
  const observed = useRef({
    scopeKey: "",
    initialized: false,
    sequences: new Map<string, number>(),
  });
  useEffect(() => {
    if (observed.current.scopeKey !== scopeKey) {
      observed.current = { scopeKey, initialized: false, sequences: new Map() };
    }
    if (!scopeKey || data?.available === false) {
      observed.current.initialized = false;
      observed.current.sequences.clear();
      return;
    }
    if (!data?.available) return;
    const current = observed.current;
    const fresh: NativeChatArrival[] = [];
    for (const entry of data.arrivals) {
      const previous = current.sequences.get(entry.threadId) ?? 0;
      if (current.initialized && entry.lastIncomingSeq > previous)
        fresh.push(entry);
      current.sequences.set(
        entry.threadId,
        Math.max(previous, entry.lastIncomingSeq),
      );
    }
    current.initialized = true;
    if (fresh.length) onArrival?.(fresh);
  }, [data, scopeKey, onArrival]);
  return data;
}

/** Feedback is opt-in through an actual page interaction and feature detection. */
export function createNativeChatFeedback() {
  let context: AudioContext | null = null;
  let armed = false;
  let disposed = false;
  let lastPulse = -Infinity;
  const activate = () => {
    if (disposed) return;
    armed = true;
    try {
      const Constructor =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!context && Constructor) context = new Constructor();
      if (context?.state === "suspended") void context.resume().catch(() => {});
    } catch {
      // Unsupported or denied sound leaves the real visual notice available.
    }
  };
  return {
    activate,
    notify() {
      if (!armed || disposed || document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastPulse < 700) return;
      lastPulse = now;
      try {
        if (typeof navigator.vibrate === "function")
          navigator.vibrate([70, 40, 70]);
      } catch {
        // Vibration is optional, never a delivery/read confirmation.
      }
      try {
        if (!context || context.state !== "running") return;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = context.currentTime;
        oscillator.frequency.setValueAtTime(660, start);
        gain.gain.setValueAtTime(0.035, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
        };
        oscillator.start(start);
        oscillator.stop(start + 0.2);
      } catch {
        // Browser restrictions keep the persistent indicator as the fallback.
      }
    },
    dispose() {
      disposed = true;
      armed = false;
      if (context && context.state !== "closed")
        void context.close().catch(() => {});
      context = null;
    },
  };
}
