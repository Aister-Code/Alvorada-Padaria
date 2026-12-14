import { describe, expect, it } from "vitest";
import { getCustomerPanelLayout } from "./customerPanelLayout";

describe("customer panel visible viewport", () => {
  it("keeps the approved icon anchor when the full form fits", () => {
    const layout = getCustomerPanelLayout({
      anchorTop: 260,
      contentHeight: 320,
      viewportTop: 0,
      viewportHeight: 844,
    });
    expect(layout.topOffset).toBe(0);
    expect(layout.maxHeight).toBe(572);
  });

  it("lifts the whole form instead of clipping Save when the keyboard opens", () => {
    const layout = getCustomerPanelLayout({
      anchorTop: 260,
      contentHeight: 320,
      viewportTop: 0,
      viewportHeight: 410,
    });
    const top = 260 + layout.topOffset;
    expect(top).toBe(78);
    expect(top + 320).toBeLessThanOrEqual(410 - 12);
  });

  it("limits tall content to the visible area so fields can scroll above fixed actions", () => {
    const layout = getCustomerPanelLayout({
      anchorTop: 260,
      contentHeight: 520,
      viewportTop: 40,
      viewportHeight: 300,
    });
    expect(260 + layout.topOffset).toBe(52);
    expect(layout.maxHeight).toBe(276);
  });

  it("uses the visual viewport offset when the browser pans a focused field", () => {
    const layout = getCustomerPanelLayout({
      anchorTop: 100,
      contentHeight: 240,
      viewportTop: 150,
      viewportHeight: 350,
    });
    expect(100 + layout.topOffset).toBe(162);
    expect(layout.maxHeight).toBe(326);
  });

  it("returns to the icon anchor after the keyboard closes without retaining the lift", () => {
    const input = { anchorTop: 260, contentHeight: 360, viewportTop: 0 };
    expect(
      getCustomerPanelLayout({ ...input, viewportHeight: 390 }).topOffset,
    ).toBeLessThan(0);
    expect(
      getCustomerPanelLayout({ ...input, viewportHeight: 844 }).topOffset,
    ).toBe(0);
  });
});
