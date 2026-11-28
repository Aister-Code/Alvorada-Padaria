import { useContext, useEffect, useMemo } from "react";
import { OrderSearchVisibilityContext } from "@/pages/operations/OrderSearchContext";
import { useConvex, useQuery } from "convex/react";
import { ConvexHttpClient } from "convex/browser";
import {
  makeFunctionReference,
  type FunctionArgs,
  type FunctionReturnType,
  type ApiFromModules,
} from "convex/server";
export type { QueueNoticeScope } from "@/convex/operations/queueNotices";
export type { QueueNoticeToken } from "@/convex/operations/queueNoticeModel";
import type { QueueNoticeScope } from "@/convex/operations/queueNotices";
import type { QueueNoticeToken } from "@/convex/operations/queueNoticeModel";

type NoticeApi = ApiFromModules<{
  notices: typeof import("@/convex/operations/queueNotices");
}>["notices"];
type SnapshotRef = NoticeApi["snapshot"];
type ViewedRef = NoticeApi["markViewed"];
export const queueNoticeSnapshot = makeFunctionReference<
  "query",
  FunctionArgs<SnapshotRef>,
  FunctionReturnType<SnapshotRef>
>("operations/queueNotices:snapshot");
export const markQueueViewed = makeFunctionReference<
  "mutation",
  FunctionArgs<ViewedRef>,
  FunctionReturnType<ViewedRef>
>("operations/queueNotices:markViewed");

export function useOperationalQueueNotices(scope: QueueNoticeScope | null) {
  const data = useQuery(queueNoticeSnapshot, scope ?? "skip");
  return { data };
}

// Use list tokens only: a newer selector snapshot must not acknowledge data
// that the visible, paginated list has not yet rendered.
export function useQueueRowsViewed(
  scope: QueueNoticeScope | null,
  queue: string,
  tokens: Array<QueueNoticeToken | undefined> | undefined,
  enabled = true,
) {
  const visible = useContext(OrderSearchVisibilityContext);
  const convex = useConvex();
  const http = useMemo(
    () => new ConvexHttpClient(convex.url, { logger: false }),
    [convex.url],
  );
  const encoded = JSON.stringify({
    scope,
    queue,
    tokens: tokens?.filter((token): token is QueueNoticeToken =>
      Boolean(token),
    ),
    enabled: enabled && visible,
  });
  useEffect(() => {
    const data = JSON.parse(encoded) as {
      scope: QueueNoticeScope | null;
      queue: string;
      tokens?: QueueNoticeToken[];
      enabled: boolean;
    };
    if (
      !data.scope ||
      !data.enabled ||
      !data.tokens?.length ||
      ["all", "history", "finalized"].includes(data.queue)
    )
      return;
    let disposed = false;
    let inFlight = false;
    let complete = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const observe = () => {
      if (
        disposed ||
        inFlight ||
        complete ||
        document.visibilityState === "hidden" ||
        !navigator.onLine
      )
        return;
      inFlight = true;
      void http
        .mutation(markQueueViewed, {
          ...data.scope!,
          queue: data.queue,
          observed: data.tokens!,
        })
        .then(() => {
          complete = true;
        })
        .catch(() => {
          if (!disposed) retry = setTimeout(observe, 5000);
        })
        .finally(() => {
          inFlight = false;
        });
    };
    // The effect runs after the corresponding list has committed to the DOM.
    observe();
    document.addEventListener("visibilitychange", observe);
    window.addEventListener("online", observe);
    return () => {
      disposed = true;
      if (retry) clearTimeout(retry);
      document.removeEventListener("visibilitychange", observe);
      window.removeEventListener("online", observe);
    };
  }, [encoded, http]);
}
