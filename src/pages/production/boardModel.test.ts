import { describe, it, expect } from "vitest";
import { anchoredPage, horizontalSwipe } from "./boardModel";
import type { BoardItem } from "@/convex/production/board";
describe("navegação manual e posição estável", () => {
  const items = ["a", "b", "c", "d", "e"].map((id) => ({ id }) as BoardItem);
  it("novas entradas antes do card não deslocam o que está sendo lido", () => {
    expect(anchoredPage(items, "c", 2).items.map((i) => i.id)).toEqual([
      "c",
      "d",
    ]);
    expect(
      anchoredPage([{ id: "new" } as BoardItem, ...items], "c", 2).items.map(
        (i) => i.id,
      ),
    ).toEqual(["c", "d"]);
    expect(anchoredPage(items, "c", 4).items.map((i) => i.id)).toEqual([
      "c",
      "d",
      "e",
    ]);
  });
  it("gesto precisa ser horizontal e intencional; rolagem vertical não troca cards", () => {
    expect(horizontalSwipe({ x: 100, y: 100 }, { x: 20, y: 105 })).toBe("next");
    expect(horizontalSwipe({ x: 10, y: 100 }, { x: 100, y: 110 })).toBe(
      "previous",
    );
    expect(horizontalSwipe({ x: 100, y: 100 }, { x: 80, y: 210 })).toBeNull();
    expect(horizontalSwipe({ x: 100, y: 100 }, { x: 50, y: 100 })).toBeNull();
  });
});
