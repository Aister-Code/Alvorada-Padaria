// @vitest-environment jsdom
import { useRef } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCatalogOpeningScroll } from "./useCatalogOpeningScroll";

const frames = new Map<number, FrameRequestCallback>();
let frameId = 0;
function CatalogScroll() {
  const ref = useRef<HTMLDivElement | null>(null);
  useCatalogOpeningScroll(ref);
  return (
    <div
      data-testid="catalog-scroll"
      ref={(element) => {
        ref.current = element;
        if (element) element.scrollTop = 180;
      }}
    />
  );
}

beforeEach(() => {
  frames.clear();
  frameId = 0;
  window.history.scrollRestoration = "auto";
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    frames.set(++frameId, callback);
    return frameId;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    frames.delete(id);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function flushFrames() {
  act(() => {
    for (const [id, callback] of [...frames]) {
      frames.delete(id);
      callback(0);
    }
  });
}

describe("catalog opening position", () => {
  it("starts at the top and prevents native restoration while mounted", () => {
    const view = render(<CatalogScroll />);
    expect(view.getByTestId("catalog-scroll").scrollTop).toBe(0);
    expect(window.history.scrollRestoration).toBe("manual");
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: "auto",
    });
  });

  it("clears a position restored during the opening frame", () => {
    const view = render(<CatalogScroll />);
    const scroll = view.getByTestId("catalog-scroll");
    scroll.scrollTop = 120;
    flushFrames();
    expect(scroll.scrollTop).toBe(0);
  });

  it("opens at the top when returned from the browser page cache", () => {
    const view = render(<CatalogScroll />);
    const scroll = view.getByTestId("catalog-scroll");
    flushFrames();
    scroll.scrollTop = 240;
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
    expect(scroll.scrollTop).toBe(0);
    scroll.scrollTop = 120;
    flushFrames();
    expect(scroll.scrollTop).toBe(0);
  });

  it.each(["pointerdown", "touchstart", "wheel", "keydown"])(
    "does not override the customer's %s interaction with a late reset",
    (event) => {
      const view = render(<CatalogScroll />);
      const scroll = view.getByTestId("catalog-scroll");
      fireEvent(window, new Event(event));
      scroll.scrollTop = 160;
      flushFrames();
      expect(scroll.scrollTop).toBe(160);
    },
  );

  it("removes page handlers and restores the previous browser policy on exit", () => {
    const view = render(<CatalogScroll />);
    const scroll = view.getByTestId("catalog-scroll");
    view.unmount();
    scroll.scrollTop = 200;
    fireEvent(window, new Event("pageshow"));
    flushFrames();
    expect(scroll.scrollTop).toBe(200);
    expect(window.history.scrollRestoration).toBe("auto");
    expect(frames.size).toBe(0);
  });
});
