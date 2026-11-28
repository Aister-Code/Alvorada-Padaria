import { describe, expect, it } from "vitest";
import { getCheckoutFieldScrollTop } from "./useCheckoutFieldScroll";

describe("checkout field visibility above the fixed dock", () => {
  const bounds = { scrollTop: 0, bodyTop: 100, bodyBottom: 280 };

  it("reveals the following control while preserving the complete active field", () => {
    const field = { fieldTop: 240, fieldBottom: 276, nextBottom: 324 };
    const target = getCheckoutFieldScrollTop({ ...bounds, ...field })!;
    expect(target).toBeGreaterThan(0);
    expect(field.fieldTop - target).toBeGreaterThanOrEqual(bounds.bodyTop + 12);
    expect(field.fieldBottom - target).toBeLessThanOrEqual(
      bounds.bodyBottom - 12,
    );
    expect(field.nextBottom - target).toBeLessThanOrEqual(
      bounds.bodyBottom - 12,
    );
  });

  it("does not jump when both fields are already fully visible", () => {
    expect(
      getCheckoutFieldScrollTop({
        ...bounds,
        fieldTop: 130,
        fieldBottom: 166,
        nextBottom: 214,
      }),
    ).toBeNull();
  });

  it("prioritizes the active field when the next control cannot fit with it", () => {
    const target = getCheckoutFieldScrollTop({
      ...bounds,
      fieldTop: 250,
      fieldBottom: 286,
      nextBottom: 500,
    })!;
    expect(250 - target).toBeGreaterThanOrEqual(bounds.bodyTop + 12);
    expect(286 - target).toBeLessThanOrEqual(bounds.bodyBottom - 12);
  });

  it("also brings a previous field back into view without negative scroll positions", () => {
    const input = {
      ...bounds,
      scrollTop: 150,
      fieldTop: 60,
      fieldBottom: 96,
      nextBottom: 144,
    };
    const target = getCheckoutFieldScrollTop(input)!;
    expect(target).toBeLessThan(input.scrollTop);
    expect(input.fieldTop + input.scrollTop - target).toBe(input.bodyTop + 12);
    expect(getCheckoutFieldScrollTop({ ...input, scrollTop: 0 })).toBeNull();
  });

  it("ignores a hidden or not yet measured body", () => {
    expect(
      getCheckoutFieldScrollTop({
        scrollTop: 0,
        bodyTop: 0,
        bodyBottom: 0,
        fieldTop: 0,
        fieldBottom: 0,
      }),
    ).toBeNull();
  });
});
