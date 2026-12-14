import { useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexHttpClient } from "convex/browser";
import { resolveConvexClientUrl } from "@/components/providers/convexUrl";
import { api } from "@/convex/_generated/api";
import type { BagInput, BagQuote } from "@/convex/catalog/bagContracts";
import type { CatalogCustomerSnapshot } from "@/convex/catalog/customerContextContracts";
import type { CustomerContextController } from "./useCustomerContext";
import { readCustomerContextCredential } from "./customerContextCredential";

export function useBagQuote(
  access: CustomerContextController["access"],
  items: BagInput[] | null,
  active: boolean,
) {
  const inputKey = JSON.stringify(items);
  const preview = useQuery(
    api.catalog.bag.preview,
    active && access && items?.length
      ? { credential: access.credential, items }
      : "skip",
  );
  const http = useMemo(
    () =>
      new ConvexHttpClient(
        resolveConvexClientUrl(
          import.meta.env.VITE_CONVEX_URL,
          import.meta.env.DEV,
          window.location.origin,
        ),
        { logger: false },
      ),
    [],
  );
  const [record, setRecord] = useState<{
    quote: BagQuote;
    credential: string;
    inputKey: string;
    needsReview: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false),
    pending = useRef(false);
  const operation = useRef<{ key: string; requestId: string } | null>(null);
  const relevant =
    record &&
    access &&
    record.credential === access.credential &&
    record.inputKey === inputKey &&
    record.quote.contextVersion === access.snapshot.version
      ? record.quote
      : null;
  const current = preview === undefined ? relevant : preview;
  const conflict = Boolean(
    active &&
    access &&
    (preview === null ||
      (preview && preview.contextVersion !== access.snapshot.version)),
  );
  const unavailable = !items || Boolean(current?.issues.length);
  const reviewRequired = Boolean(
    active &&
    record &&
    (!relevant ||
      record.needsReview ||
      (current &&
        (relevant.conditionsHash !== current.conditionsHash ||
          (relevant.confirmedAt === null && current.priceChanged)))),
  );
  const confirmed = Boolean(
    relevant?.confirmedAt != null &&
    current &&
    relevant.conditionsHash === current.conditionsHash &&
    !unavailable &&
    !conflict,
  );
  const create = async (saved: CatalogCustomerSnapshot, confirm: boolean) => {
    if (pending.current || !items?.length) throw new Error("bag_unavailable");
    pending.current = true;
    setBusy(true);
    try {
      if (!window.navigator.onLine) throw new Error("bag_offline");
      const credential = readCustomerContextCredential(window.localStorage);
      if (!credential) throw new Error("customer_context_unavailable");
      // Compare against the receipt already shown, never a newer live query arriving at click time.
      const args = {
        credential,
        expectedContextVersion: saved.version,
        items,
        confirm,
        expectedConditionsHash: confirm
          ? (relevant?.conditionsHash ?? null)
          : null,
      };
      const key = JSON.stringify(args);
      if (operation.current?.key !== key)
        operation.current = {
          key,
          requestId: Array.from(
            window.crypto.getRandomValues(new Uint8Array(32)),
            (b) => b.toString(16).padStart(2, "0"),
          ).join(""),
        };
      const next = await http.mutation(api.catalog.bag.quote, {
        ...args,
        requestId: operation.current.requestId,
      });
      if (readCustomerContextCredential(window.localStorage) !== credential)
        throw new Error("customer_context_unavailable");
      setRecord({
        quote: next,
        credential,
        inputKey,
        needsReview:
          next.confirmedAt === null && (next.priceChanged || confirm),
      });
      operation.current = null;
      return next;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return {
    current,
    quote: relevant,
    busy,
    unavailable,
    reviewRequired,
    confirmed,
    conflict,
    create,
  };
}
