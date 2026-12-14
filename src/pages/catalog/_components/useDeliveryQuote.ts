import { useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexHttpClient } from "convex/browser";
import { resolveConvexClientUrl } from "@/components/providers/convexUrl";
import { api } from "@/convex/_generated/api";
import type { CatalogCustomerSnapshot } from "@/convex/catalog/customerContextContracts";
import {
  initialDeliveryRates,
  matchesDeliveryQuote,
  type DeliveryQuote,
} from "@/convex/catalog/deliveryContracts";
import { readCustomerContextCredential } from "./customerContextCredential";
import type { CustomerContextController } from "./useCustomerContext";

export function useDeliveryQuote(
  access: CustomerContextController["access"],
  fulfillment: "delivery" | "pickup" | null,
  addressId: string | null,
  active: boolean,
) {
  const configured =
    useQuery(api.catalog.delivery.getRates, {}) ?? initialDeliveryRates;
  const preview = useQuery(
    api.catalog.delivery.preview,
    active && access && fulfillment
      ? {
          credential: access.credential,
          fulfillment,
          addressId: fulfillment === "delivery" ? addressId : null,
        }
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
    quote: DeliveryQuote;
    credential: string;
  } | null>(null);
  const quote = record?.quote ?? null;
  const [busy, setBusy] = useState(false);
  const operation = useRef<{ key: string; requestId: string } | null>(null);
  const pending = useRef(false);
  const relevant =
    quote &&
    access &&
    record?.credential === access.credential &&
    quote.contextVersion === access.snapshot.version &&
    quote.fulfillment === fulfillment &&
    (fulfillment === "pickup" || quote.destination?.id === addressId)
      ? quote
      : null;
  const current = preview === undefined ? relevant : preview;
  const confirmed = Boolean(
    relevant?.confirmedAt !== null &&
    relevant &&
    current &&
    matchesDeliveryQuote(relevant, current),
  );
  const conflict =
    active &&
    access &&
    (preview === null ||
      (preview && preview.contextVersion !== access.snapshot.version));
  const reviewRequired = Boolean(
    active &&
    relevant &&
    (!current || !matchesDeliveryQuote(relevant, current)),
  );
  const create = async (
    saved: CatalogCustomerSnapshot,
    mode: "delivery" | "pickup",
    selected: string | null,
    confirm: boolean,
  ) => {
    if (pending.current) throw new Error("delivery_busy");
    pending.current = true;
    setBusy(true);
    try {
      if (!window.navigator.onLine) throw new Error("delivery_offline");
      const credential = readCustomerContextCredential(window.localStorage);
      if (!credential) throw new Error("customer_context_unavailable");
      const shown =
        current &&
        current.contextVersion === saved.version &&
        current.fulfillment === mode &&
        (mode === "pickup" || current.destination?.id === selected)
          ? current
          : null;
      const args = {
        credential,
        expectedContextVersion: saved.version,
        fulfillment: mode,
        addressId: mode === "delivery" ? selected : null,
        confirm,
        expectedRatesVersion: shown?.ratesVersion ?? configured.version,
        expectedAmountCents: shown?.amountCents ?? -1,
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
      const next = await http.mutation(api.catalog.delivery.quote, {
        ...args,
        requestId: operation.current.requestId,
      });
      if (readCustomerContextCredential(window.localStorage) !== credential)
        throw new Error("customer_context_unavailable");
      setRecord({ quote: next, credential });
      operation.current = null;
      return next;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return {
    configured,
    current,
    quote: relevant,
    busy,
    confirmed,
    conflict,
    reviewRequired,
    create,
  };
}
