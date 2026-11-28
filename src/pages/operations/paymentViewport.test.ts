// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { revealPaymentStart } from "./paymentViewport";
afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("alinha apenas a superfície de pagamento e acompanha a saída do teclado", () => {
  vi.useFakeTimers();
  const visual = new EventTarget();
  vi.stubGlobal("visualViewport", visual);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    window.setTimeout(() => callback(0), 1),
  );
  vi.stubGlobal("cancelAnimationFrame", window.clearTimeout.bind(window));
  const source = document.createElement("div");
  source.style.overflowY = "auto";
  source.scrollTop = 300;
  const page = document.createElement("div");
  page.dataset.paymentPage = "";
  const scroller = document.createElement("div");
  scroller.style.overflowY = "auto";
  scroller.scrollTop = 240;
  const node = document.createElement("div"),
    input = document.createElement("input");
  node.append(input);
  scroller.append(node);
  page.append(scroller);
  source.append(page);
  document.body.append(source);
  input.focus();
  const stop = revealPaymentStart(node);
  vi.advanceTimersByTime(20);
  expect(scroller.scrollTop).toBe(0);
  expect(source.scrollTop).toBe(300);
  expect(document.activeElement).not.toBe(input);
  scroller.scrollTop = 90;
  visual.dispatchEvent(new Event("resize"));
  vi.advanceTimersByTime(20);
  expect(scroller.scrollTop).toBe(0);
  stop();
  scroller.scrollTop = 80;
  visual.dispatchEvent(new Event("resize"));
  vi.advanceTimersByTime(20);
  expect(scroller.scrollTop).toBe(80);
});
