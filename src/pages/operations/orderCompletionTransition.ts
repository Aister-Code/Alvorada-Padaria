import type { PreparationCompletion } from "@/convex/operations/preparationCompletion";
import "./orderCompletionTransition.css";
const cardSelector = "[data-order-feedback-card]",
  scopeSelector = "[data-order-queue-layout],[data-production-feedback-scope]";
const cards = (scope: HTMLElement) =>
  Array.from(scope.querySelectorAll<HTMLElement>(cardSelector)).filter(
    (c) => c.closest(scopeSelector) === scope,
  );
/** Captures presentation only; no queue reordering, focus changes or business writes. */
export function prepareOrderCompletionTransition(source?: HTMLElement | null) {
  const original = source?.closest<HTMLElement>(cardSelector),
    scope = original?.closest<HTMLElement>(scopeSelector);
  if (!original || !scope) return { finish: () => {} };
  const identity = original.dataset.orderFeedbackCard!,
    before = cards(scope).map((c) => c.dataset.orderFeedbackCard!),
    index = before.indexOf(identity),
    layout = scope.getAttribute("data-order-queue-layout"),
    context = scope.getAttribute("data-order-feedback-context"),
    rect = original.getBoundingClientRect(),
    clone = original.cloneNode(true) as HTMLElement,
    dark = Boolean(original.closest(".dark"));
  clone.style.setProperty(
    "--catalog-text-scale",
    getComputedStyle(original).getPropertyValue("--catalog-text-scale") || "1",
  );
  let finished = false;
  return {
    finish(completion: PreparationCompletion) {
      if (
        finished ||
        !scope.isConnected ||
        completion.orderKey !== original.dataset.orderFeedbackOrderKey
      )
        return;
      finished = true;
      const production = original.dataset.productionFeedbackCard !== undefined;
      if (!completion.ready && !production) return;
      const wasInert = original.inert;
      if (original.isConnected) original.inert = true;
      const ghost = document.createElement("div");
      ghost.className = "order-completion-ghost" + (dark ? " dark" : "");
      ghost.setAttribute("aria-hidden", "true");
      ghost.inert = true;
      for (const node of [
        clone,
        ...clone.querySelectorAll<HTMLElement>("[id]"),
      ])
        node.removeAttribute("id");
      Object.assign(ghost.style, {
        left: rect.left + "px",
        top: rect.top + "px",
        width: rect.width + "px",
        height: rect.height + "px",
      });
      clone.style.margin = "0";
      clone.style.width = "100%";
      clone.style.height = "100%";
      ghost.appendChild(clone);
      if (rect.width > 0 && rect.height > 0) document.body.appendChild(ghost);
      let done = false,
        released = false;
      const stop = () => {
        done = true;
        observer.disconnect();
        clearTimeout(expire);
      };
      const pulse = () => {
        if (done || !released || !scope.isConnected) return;
        if (
          scope.getAttribute("data-order-queue-layout") !== layout ||
          scope.getAttribute("data-order-feedback-context") !== context
        ) {
          stop();
          return;
        }
        const current = cards(scope),
          keys = current.map((c) => c.dataset.orderFeedbackCard!);
        if (keys.includes(identity)) return;
        const remaining = before.filter((k) => k !== identity),
          retained = keys.filter((k) => remaining.includes(k));
        if (retained.join("\0") !== remaining.join("\0")) return;
        const replacement = current[index];
        if (!replacement) return;
        if (replacement.dataset.orderFeedbackOrderKey === completion.orderKey) {
          stop();
          return;
        }
        const number = replacement.querySelector<HTMLElement>(
          "[data-order-feedback-number]",
        );
        if (!number) return;
        stop();
        number.classList.add("order-number-double-pulse");
        number.dataset.orderFeedbackPulse = "double";
        setTimeout(() => {
          number.classList.remove("order-number-double-pulse");
          delete number.dataset.orderFeedbackPulse;
        }, 1400);
      };
      const observer = new MutationObserver(pulse);
      observer.observe(scope, { childList: true, subtree: true });
      const expire = setTimeout(stop, 2500);
      setTimeout(() => {
        ghost.remove();
        if (original.isConnected) original.inert = wasInert;
        released = true;
        pulse();
      }, 360);
    },
  };
}
