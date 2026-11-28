import { isCustomerCredential } from "@/convex/catalog/customerContextContracts";

export const customerContextCredentialStorageKey =
  "alvorada_catalog_customer_context";

export function readCustomerContextCredential(
  storage: Pick<Storage, "getItem">,
): string | null {
  const text = storage.getItem(customerContextCredentialStorageKey);
  if (text === null) return null;
  let saved: unknown;
  try {
    saved = JSON.parse(text);
  } catch {
    throw new Error("invalid_customer_context_credential");
  }
  if (!saved || typeof saved !== "object") {
    throw new Error("invalid_customer_context_credential");
  }
  const value = saved as { version?: unknown; credential?: unknown };
  if (
    value.version !== 1 ||
    typeof value.credential !== "string" ||
    !isCustomerCredential(value.credential)
  ) {
    throw new Error("invalid_customer_context_credential");
  }
  return value.credential;
}

export function getOrCreateCustomerContextCredential(
  storage: Pick<Storage, "getItem" | "setItem">,
  random: Pick<Crypto, "getRandomValues">,
): string {
  const existing = readCustomerContextCredential(storage);
  if (existing) return existing;
  const bytes = random.getRandomValues(new Uint8Array(32));
  const credential = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  // Persist before making a server call: a created context must be recoverable.
  storage.setItem(
    customerContextCredentialStorageKey,
    JSON.stringify({ version: 1, credential }),
  );
  return credential;
}
