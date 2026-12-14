import type { FunctionArgs } from "convex/server";
import type { dineInRefs } from "../../operations/dineInReferences";
import { dineInKey } from "../../operations/dineInPresentation";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type GuestSubmission = FunctionArgs<typeof dineInRefs.guestSubmit>;
const memory = new Map<string, string>();
export function guestCredential(token: string, store: Store = localStorage) {
  const key = `alvorada:consumo:v1:${token}`;
  let saved: string | null = null;
  try {
    saved = store.getItem(key);
  } catch {
    saved = memory.get(key) ?? null;
  }
  if (saved && /^[a-f0-9]{64}$/.test(saved)) {
    memory.set(key, saved);
    return saved;
  }
  const credential = dineInKey();
  memory.set(key, credential);
  try {
    store.setItem(key, credential);
  } catch {
    /* No identity or phone is required. */
  }
  return credential;
}
const requestKey = (token: string, credential: string) =>
  `alvorada:consumo:envio:v1:${token}:${credential}`;
export function pendingGuestSubmission(
  token: string,
  credential: string,
  store: Store = localStorage,
): GuestSubmission | null {
  try {
    const saved = JSON.parse(
      store.getItem(requestKey(token, credential)) ?? "null",
    );
    return saved?.token === token &&
      saved?.credential === credential &&
      /^[a-f0-9]{64}$/.test(saved.operationId) &&
      Array.isArray(saved.items)
      ? saved
      : null;
  } catch {
    return null;
  }
}
export function saveGuestSubmission(
  args: GuestSubmission,
  store: Store = localStorage,
) {
  store.setItem(requestKey(args.token, args.credential), JSON.stringify(args));
}
export function clearGuestSubmission(
  token: string,
  credential: string,
  store: Store = localStorage,
) {
  store.removeItem(requestKey(token, credential));
}
