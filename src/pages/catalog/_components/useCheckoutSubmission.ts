import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConvexHttpClient } from "convex/browser";
import { resolveConvexClientUrl } from "@/components/providers/convexUrl";
import { api } from "@/convex/_generated/api";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import { customerContextCredentialStorageKey } from "./customerContextCredential";
import {
  CheckoutSubmissionClient,
  checkoutSubmissionStorageKey,
  submissionIssue,
  type SubmissionInput,
} from "./checkoutSubmission";

export function useCheckoutSubmission() {
  const client = useMemo(() => {
    const http = new ConvexHttpClient(
      resolveConvexClientUrl(
        import.meta.env.VITE_CONVEX_URL,
        import.meta.env.DEV,
        window.location.origin,
      ),
      { logger: false },
    );
    return new CheckoutSubmissionClient(
      {
        submit: (args) => http.mutation(api.catalog.requests.submit, args),
        recover: (credential, operationId) =>
          http.query(api.catalog.requests.recover, { credential, operationId }),
        read: (credential, requestId) =>
          http.query(api.catalog.requests.read, { credential, requestId }),
      },
      () => window.localStorage,
      window.crypto,
      () => window.navigator.onLine,
    );
  }, []);
  const [receipt, setReceipt] = useState<CatalogRequestReceipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const [available, setAvailable] = useState(false);
  const generation = useRef(0);
  const running = useRef(false);
  const sync = useCallback(() => {
    try {
      const saved = client.inspect();
      setPending(Boolean(saved?.attempt));
      setAvailable(Boolean(saved?.attempt || saved?.lastRequestId));
    } catch {
      setFailed(true);
    }
  }, [client]);
  const clear = useCallback(() => {
    generation.current++;
    setReceipt(null);
    setFailed(false);
    setPending(false);
    setAvailable(false);
  }, []);
  const run = useCallback(
    async (input?: SubmissionInput, read = false) => {
      if (running.current) return null;
      running.current = true;
      const epoch = generation.current;
      setBusy(true);
      setSending(!read);
      setFailed(false);
      try {
        const result = read ? await client.load() : await client.submit(input);
        if (epoch !== generation.current) return null;
        setReceipt(result);
        return result;
      } catch (error) {
        if (epoch !== generation.current) return null;
        setFailed(submissionIssue(error) === "failed");
        if (submissionIssue(error) === "unavailable") setReceipt(null);
        if (!read) throw error;
        return null;
      } finally {
        running.current = false;
        setBusy(false);
        setSending(false);
        if (epoch === generation.current) sync();
      }
    },
    [client, sync],
  );
  const load = useCallback(() => run(undefined, true), [run]);
  useEffect(() => {
    sync();
    void load();
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === customerContextCredentialStorageKey ||
        event.key === null
      )
        clear();
      if (
        event.key === checkoutSubmissionStorageKey ||
        event.key === customerContextCredentialStorageKey ||
        event.key === null
      ) {
        sync();
        void load();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [clear, load, sync]);
  return {
    receipt,
    busy,
    sending,
    failed,
    pending,
    available,
    clear,
    load,
    submit: run,
  };
}
export type CheckoutSubmissionController = ReturnType<
  typeof useCheckoutSubmission
>;
