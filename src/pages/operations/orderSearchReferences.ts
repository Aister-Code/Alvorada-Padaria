import { makeFunctionReference, type PaginationOptions } from "convex/server";
import type {
  OrderSearchScope,
  OrderSearchSource,
  OrderSearchEntry,
} from "@/convex/operations/orderSearchContracts";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { NameSearchPhase } from "@/convex/textSearch";
export const orderSearch = makeFunctionReference<
  "query",
  OrderSearchScope & {
    source: OrderSearchSource;
    search: string;
    match?: NameSearchPhase;
    paginationOpts: PaginationOptions;
  },
  { page: OrderSearchEntry[]; isDone: boolean; continueCursor: string }
>("operations/orderSearch:search");
export const resolveOrderSearch = makeFunctionReference<
  "query",
  OrderSearchScope & { order: BasketOrder },
  OrderSearchEntry | null
>("operations/orderSearch:resolve");
