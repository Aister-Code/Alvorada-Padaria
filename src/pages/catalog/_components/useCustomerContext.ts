import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConvexHttpClient } from "convex/browser";
import { resolveConvexClientUrl } from "@/components/providers/convexUrl";
import { api } from "@/convex/_generated/api";
import type {
  CatalogCustomerData,
  CatalogCustomerSnapshot,
} from "@/convex/catalog/customerContextContracts";
import { CustomerContextClient } from "./customerContextClient";
import {
  customerContextCredentialStorageKey,
  readCustomerContextCredential,
} from "./customerContextCredential";
import { checkoutAddressBookStorageKey } from "./checkoutAddressBook";
import { checkoutSubmissionStorageKey } from "./checkoutSubmission";

export function useCustomerContext() {
  const [access, setAccess] = useState<{
    credential: string;
    snapshot: CatalogCustomerSnapshot;
  } | null>(null);
  const client = useMemo(() => {
    const http = new ConvexHttpClient(
      resolveConvexClientUrl(
        import.meta.env.VITE_CONVEX_URL,
        import.meta.env.DEV,
        window.location.origin,
      ),
      {
        logger: false,
      },
    );
    return new CustomerContextClient(
      {
        read: (credential) =>
          http.query(api.catalog.customerContexts.read, { credential }),
        open: (credential, initialData, legacyRuralCustomer) =>
          http.mutation(api.catalog.customerContexts.open, {
            credential,
            initialData,
            legacyRuralCustomer,
          }),
        save: (credential, expectedVersion, data) =>
          http.mutation(api.catalog.customerContexts.save, {
            credential,
            expectedVersion,
            data,
          }),
        revoke: (credential) =>
          http.mutation(api.catalog.customerContexts.revoke, { credential }),
      },
      () => window.localStorage,
      window.crypto,
    );
  }, []);
  const [busy, setBusy] = useState(false);
  const [hasContext, setHasContext] = useState(() => {
    try {
      return (
        window.localStorage.getItem(customerContextCredentialStorageKey) !==
        null
      );
    } catch {
      return false;
    }
  });
  const pending = useRef(false);
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === customerContextCredentialStorageKey) {
        setAccess(null);
        setHasContext(event.newValue !== null);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);
  const run = useCallback(
    async <T>(operation: () => Promise<T>): Promise<T> => {
      if (pending.current) throw new Error("customer_context_busy");
      pending.current = true;
      setBusy(true);
      try {
        if (!window.navigator.onLine)
          throw new Error("customer_context_offline");
        return await operation();
      } finally {
        pending.current = false;
        setBusy(false);
        try {
          setHasContext(
            window.localStorage.getItem(customerContextCredentialStorageKey) !==
              null,
          );
        } catch {
          setHasContext(false);
        }
      }
    },
    [],
  );
  const publish = useCallback((snapshot: CatalogCustomerSnapshot | null) => {
    const credential = readCustomerContextCredential(window.localStorage);
    setAccess(snapshot && credential ? { credential, snapshot } : null);
    return snapshot;
  }, []);
  const load = useCallback(
    () => run(async () => publish(await client.load())),
    [client, run, publish],
  );
  const save = useCallback(
    (data: CatalogCustomerData, ruralCustomer: boolean) =>
      run(async () => {
        const saved = await client.save(data, ruralCustomer);
        publish(saved);
        return saved;
      }),
    [client, run, publish],
  );
  const exit = useCallback(
    async (onRevoked: () => void) => {
      await run(async () => {
        await client.revoke();
        // Clear private memory even if the browser refuses to remove its cache.
        try {
          for (const key of [
            checkoutAddressBookStorageKey,
            checkoutSubmissionStorageKey,
            "alvorada_catalog_visitor_contact",
            customerContextCredentialStorageKey,
          ])
            window.localStorage.removeItem(key);
        } finally {
          setAccess(null);
          onRevoked();
        }
      });
    },
    [client, run],
  );
  return { busy, hasContext, access, load, save, exit };
}

export type CustomerContextController = ReturnType<typeof useCustomerContext>;
