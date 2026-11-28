import { ConvexError } from "convex/values";
import {
  makeFunctionReference,
  type GenericTableInfo,
  type OrderedQuery,
  type PaginationOptions,
  type RegisteredQuery,
  type DefaultFunctionArgs,
} from "convex/server";
import { v, type ObjectType, type PropertyValidators } from "convex/values";
import { query } from "../_generated/server";

export type FilteredPage<T> = {
  page: T[];
  isDone: boolean;
  continueCursor: string;
};

/** Notice snapshots reuse the list filters without starting a native cursor. */
export async function readQueuePage<Table extends GenericTableInfo>(
  source: OrderedQuery<Table>,
  args: { paginationOpts: PaginationOptions; readAllForNotices?: boolean },
) {
  if (!args.readAllForNotices) return source.paginate(args.paginationOpts);
  const page: Table["document"][] = [];
  for await (const row of source) page.push(row);
  return { page, isDone: true, continueCursor: "" };
}

function validateFilteredPageSize(options: PaginationOptions) {
  if (
    !Number.isSafeInteger(options.numItems) ||
    options.numItems < 1 ||
    options.numItems > 100
  )
    throw new ConvexError("tracking_invalid_pagination");
}

/** Each fetch uses the source's native cursor. */
export async function filteredQueuePage<T>(
  options: PaginationOptions,
  fetch: (options: PaginationOptions) => Promise<FilteredPage<T>>,
): Promise<FilteredPage<T>> {
  validateFilteredPageSize(options);
  const page: T[] = [];
  let cursor = options.cursor;
  const visited = new Set<string>();
  for (;;) {
    const result = await fetch({
      ...options,
      numItems: options.numItems - page.length,
      cursor,
    });
    page.push(...result.page);
    if (result.isDone || page.length === options.numItems)
      return { ...result, page };
    if (
      !result.continueCursor ||
      result.continueCursor === cursor ||
      visited.has(result.continueCursor)
    )
      throw new ConvexError("tracking_invalid_pagination");
    visited.add(result.continueCursor);
    cursor = result.continueCursor;
  }
}

/** A typed public wrapper around the same authorized internal source page. */
export function searchableQueue<
  Args extends PropertyValidators,
  SourceArgs extends DefaultFunctionArgs,
  Result extends FilteredPage<unknown>,
>(
  validators: Args,
  source: RegisteredQuery<"internal", SourceArgs, Promise<Result>>,
  path: string,
  readSinglePage?: (input: ObjectType<Args>) => boolean,
) {
  void source;
  const reference = makeFunctionReference<"query", DefaultFunctionArgs, Result>(
    path,
  );
  return query({
    args: v.object(validators),
    handler: async (
      ctx,
      input,
    ): Promise<FilteredPage<Result["page"][number]>> => {
      const args = input as DefaultFunctionArgs & {
        search?: string;
        paginationOpts: PaginationOptions;
      };
      if ((args.search?.trim().length ?? 0) > 100)
        throw new ConvexError("tracking_invalid_search");
      if (!args.search?.trim()) return ctx.runQuery(reference, args);
      if (readSinglePage?.(input)) {
        validateFilteredPageSize(args.paginationOpts);
        return ctx.runQuery(reference, args);
      }
      return filteredQueuePage(args.paginationOpts, (paginationOpts) =>
        ctx.runQuery(reference, { ...args, paginationOpts }),
      );
    },
  });
}
