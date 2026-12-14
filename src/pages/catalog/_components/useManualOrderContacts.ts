import { useQuery } from "convex/react";
import { chatContext } from "@/pages/chat/api";

/** Compatibility name; queue indicators now follow actual native conversations. */
export function useManualOrderContacts(
  scope: { credential: string; unit: string } | null,
) {
  const data = useQuery(
    chatContext,
    scope
      ? {
          scope: { audience: "operator" as const, ...scope },
        }
      : "skip",
  );
  if (!data?.available) return undefined;
  return {
    orders: data.orders.filter(
      (entry) => entry.status === "pending" || entry.status === "active",
    ),
  };
}
