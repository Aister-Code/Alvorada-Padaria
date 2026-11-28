import { describe, expect, it, vi } from "vitest";
import { filteredQueuePage } from "./filteredQueuePage";

describe("DEC-335: busca antes da paginação final", () => {
  it("atravessa páginas sem resultado e mantém o cursor nativo sem duplicar", async () => {
    const fetch = vi.fn(async ({ cursor }: { cursor: string | null }) => ({
      page: cursor === "three" ? ["Maria"] : cursor === "four" ? ["João"] : [],
      isDone: cursor === "four",
      continueCursor:
        cursor === null
          ? "one"
          : cursor === "one"
            ? "two"
            : cursor === "two"
              ? "three"
              : "four",
    }));
    const first = await filteredQueuePage({ numItems: 1, cursor: null }, fetch);
    expect(first).toEqual({
      page: ["Maria"],
      isDone: false,
      continueCursor: "four",
    });
    expect(fetch).toHaveBeenCalledTimes(4);
    const next = await filteredQueuePage(
      { numItems: 1, cursor: first.continueCursor },
      fetch,
    );
    expect(next).toEqual({
      page: ["João"],
      isDone: true,
      continueCursor: "four",
    });
  });
  it("solicita apenas o restante da página e aceita fim sem correspondências", async () => {
    const remaining: number[] = [];
    const result = await filteredQueuePage(
      { numItems: 3, cursor: null },
      async (opts) => {
        remaining.push(opts.numItems);
        return opts.cursor === null
          ? { page: [1], isDone: false, continueCursor: "next" }
          : { page: [2], isDone: true, continueCursor: "end" };
      },
    );
    expect(remaining).toEqual([3, 2]);
    expect(result.page).toEqual([1, 2]);
    expect(result.isDone).toBe(true);
    expect(
      (
        await filteredQueuePage({ numItems: 2, cursor: null }, async () => ({
          page: [],
          isDone: true,
          continueCursor: "",
        }))
      ).page,
    ).toEqual([]);
  });
  it("rejeita cursor repetido e tamanho inválido sem loop", async () => {
    await expect(
      filteredQueuePage({ numItems: 1, cursor: "same" }, async () => ({
        page: [],
        isDone: false,
        continueCursor: "same",
      })),
    ).rejects.toThrow("tracking_invalid_pagination");
    const fetch = vi.fn();
    await expect(
      filteredQueuePage({ numItems: 0, cursor: null }, fetch),
    ).rejects.toThrow("tracking_invalid_pagination");
    expect(fetch).not.toHaveBeenCalled();
  });
});
