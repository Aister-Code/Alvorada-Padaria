import { getRuralCustomerCondition } from "@/convex/catalog/deliveryFeeUtils";
import type { CheckoutAddress } from "./CheckoutCustomerStep";

export const checkoutAddressBookStorageKey = "alvorada_catalog_address_book";

export type CheckoutAddressBook = {
  addresses: CheckoutAddress[];
  selectedAddressId: string | null;
  ruralCustomer: boolean;
  ruralOverride?: boolean;
};

export function emptyCheckoutAddressBook(): CheckoutAddressBook {
  return { addresses: [], selectedAddressId: null, ruralCustomer: false };
}

function readAddress(value: unknown): CheckoutAddress | null {
  if (!value || typeof value !== "object") return null;
  const address = value as Partial<CheckoutAddress>;
  const required = ["id", "logradouro", "numero", "bairro"] as const;
  if (
    required.some(
      (key) => typeof address[key] !== "string" || !address[key]?.trim(),
    ) ||
    typeof address.complemento !== "string" ||
    typeof address.referencia !== "string"
  ) {
    return null;
  }
  return {
    id: address.id!.trim(),
    logradouro: address.logradouro!.trim(),
    numero: address.numero!.trim(),
    bairro: address.bairro!.trim(),
    complemento: address.complemento.trim(),
    referencia: address.referencia.trim(),
  };
}

export function readCheckoutAddressBook(
  storage: Pick<Storage, "getItem">,
): CheckoutAddressBook {
  try {
    const text = storage.getItem(checkoutAddressBookStorageKey);
    const parsed: unknown = text ? JSON.parse(text) : null;
    if (!parsed || typeof parsed !== "object")
      return emptyCheckoutAddressBook();
    const saved = parsed as Partial<CheckoutAddressBook> & {
      version?: unknown;
    };
    if (saved.version !== 1 || !Array.isArray(saved.addresses)) {
      return emptyCheckoutAddressBook();
    }
    const addresses: CheckoutAddress[] = [];
    const ids = new Set<string>();
    for (const value of saved.addresses) {
      const address = readAddress(value);
      if (address && !ids.has(address.id)) {
        addresses.push(address);
        ids.add(address.id);
      }
    }
    return {
      addresses,
      selectedAddressId:
        typeof saved.selectedAddressId === "string" &&
        ids.has(saved.selectedAddressId)
          ? saved.selectedAddressId
          : null,
      ruralCustomer: getRuralCustomerCondition(
        saved.ruralCustomer === true,
        addresses,
        typeof saved.ruralOverride === "boolean"
          ? saved.ruralOverride
          : undefined,
      ),
      ...(typeof saved.ruralOverride === "boolean"
        ? { ruralOverride: saved.ruralOverride }
        : {}),
    };
  } catch {
    return emptyCheckoutAddressBook();
  }
}

export function saveCheckoutAddressBook(
  storage: Pick<Storage, "setItem">,
  book: CheckoutAddressBook,
): boolean {
  try {
    storage.setItem(
      checkoutAddressBookStorageKey,
      JSON.stringify({ version: 1, ...book }),
    );
    return true;
  } catch {
    return false;
  }
}
