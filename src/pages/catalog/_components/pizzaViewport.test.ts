// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  afterPizzaScrollSettles,
  pizzaVisibleBounds,
  revealPizzaTarget,
} from "./pizzaViewport";
const rect = (top: number, bottom: number) => ({
  top,
  bottom,
  height: bottom - top,
  left: 0,
  right: 390,
  width: 390,
  x: 0,
  y: top,
  toJSON() {},
});
function surface(top = 100, bottom = 700) {
  const container = document.createElement("div");
  container.getBoundingClientRect = () => rect(top, bottom);
  Object.defineProperties(container, {
    scrollHeight: { value: 1600 },
    clientHeight: { value: bottom - top },
  });
  container.scrollTop = 500;
  container.scrollTo = vi.fn();
  return container;
}
afterEach(() => vi.unstubAllGlobals());
describe("DEC463: visible pizza actions", () => {
  it("reveals the whole confirmation above a tall dock with a top notice", () => {
    const container = surface(160, 740),
      target = document.createElement("button"),
      dock = document.createElement("footer");
    target.getBoundingClientRect = () => rect(680, 736);
    dock.getBoundingClientRect = () => rect(636, 740);
    revealPizzaTarget(container, target, dock, "auto");
    expect(container.scrollTo).toHaveBeenCalledWith({
      top: 616,
      behavior: "auto",
    });
  });
  it("uses the visual viewport when the keyboard reduces available space", () => {
    vi.stubGlobal("visualViewport", { offsetTop: 40, height: 420 });
    expect(pizzaVisibleBounds(surface())).toEqual({ top: 112, bottom: 444 });
  });
  it("does not move an already visible confirmation and clamps near the end", () => {
    const container = surface(),
      target = document.createElement("button");
    target.getBoundingClientRect = () => rect(400, 444);
    revealPizzaTarget(container, target, null, "auto");
    expect(container.scrollTo).toHaveBeenLastCalledWith({
      top: 500,
      behavior: "auto",
    });
    target.getBoundingClientRect = () => rect(1400, 1444);
    revealPizzaTarget(container, target, null, "auto");
    expect(container.scrollTo).toHaveBeenLastCalledWith({
      top: 1000,
      behavior: "auto",
    });
  });
  it("DEC140 aligns the observation field 12 px above the rendered footer", () => {
    const container = surface();
    const field = document.createElement("textarea");
    const footer = document.createElement("footer");
    field.getBoundingClientRect = () => rect(420, 520);
    footer.getBoundingClientRect = () => rect(620, 700);
    revealPizzaTarget(container, field, footer, "auto", "end", 12);
    expect(container.scrollTo).toHaveBeenCalledWith({ top: 412, behavior: "auto" });
  });

  it("waits for a visible stable field before starting guidance", () => {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    const container = surface(),
      target = document.createElement("section"),
      visible = vi.fn();
    let top = 800;
    target.getBoundingClientRect = () => rect(top, top + 100);
    afterPizzaScrollSettles(container, target, null, visible);
    for (let i = 0; i < 6; i++) frames.shift()?.(0);
    expect(visible).not.toHaveBeenCalled();
    top = 300;
    for (let i = 0; i < 5; i++) frames.shift()?.(0);
    expect(visible).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });
  it("cancels pending guidance when leaving the screen", () => {
    vi.spyOn(window, "requestAnimationFrame").mockReturnValue(42);
    const cancel = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => {});
    afterPizzaScrollSettles(
      surface(),
      document.createElement("section"),
      null,
      vi.fn(),
    )();
    expect(cancel).toHaveBeenCalledWith(42);
    vi.restoreAllMocks();
  });
});
