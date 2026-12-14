import { describe, expect, it, vi } from "vitest";
import {
  checkoutAddressBookStorageKey,
  emptyCheckoutAddressBook,
  readCheckoutAddressBook,
  saveCheckoutAddressBook,
} from "./checkoutAddressBook";

const urban = {
  id: "urban",
  logradouro: "Rua Um",
  numero: "10",
  bairro: "Centro",
  complemento: "",
  referencia: "",
};
const rural = {
  ...urban,
  id: "rural",
  logradouro: "Linha 12",
  numero: "Sem número",
};

describe("this browser checkout address book", () => {
  it("retains an explicit urban manager override despite rural text", () => {
    const book = {
      addresses: [rural],
      selectedAddressId: rural.id,
      ruralCustomer: false,
      ruralOverride: false,
    };
    const setItem = vi.fn();
    saveCheckoutAddressBook({ setItem }, book);
    expect(
      readCheckoutAddressBook({ getItem: () => setItem.mock.calls[0][1] }),
    ).toEqual(book);
  });
  it("saves only address book data and retains selection and customer condition", () => {
    const setItem = vi.fn();
    const book = {
      addresses: [urban, rural],
      selectedAddressId: urban.id,
      ruralCustomer: true,
    };
    expect(saveCheckoutAddressBook({ setItem }, book)).toBe(true);
    expect(setItem.mock.calls[0][0]).toBe(checkoutAddressBookStorageKey);
    const value = setItem.mock.calls[0][1];
    expect(JSON.parse(value)).toEqual({ version: 1, ...book });
    expect(readCheckoutAddressBook({ getItem: () => value })).toEqual(book);
  });

  it("retains rural status after the saved address text changes", () => {
    expect(
      readCheckoutAddressBook({
        getItem: () =>
          JSON.stringify({
            version: 1,
            addresses: [urban],
            selectedAddressId: urban.id,
            ruralCustomer: true,
          }),
      }).ruralCustomer,
    ).toBe(true);
  });

  it("validates local structure and does not trust a stale selection or flag", () => {
    const book = readCheckoutAddressBook({
      getItem: () =>
        JSON.stringify({
          version: 1,
          addresses: [rural, rural, null, { ...urban, bairro: 3 }],
          selectedAddressId: "unknown",
          ruralCustomer: false,
        }),
    });
    expect(book).toEqual({
      addresses: [rural],
      selectedAddressId: null,
      ruralCustomer: true,
    });
    expect(
      readCheckoutAddressBook({
        getItem: () =>
          JSON.stringify({ version: 1, addresses: [], ruralCustomer: "true" }),
      }),
    ).toEqual(emptyCheckoutAddressBook());
  });

  it.each([null, "invalid JSON", "null", "{}", '{"version":2,"addresses":[]}'])(
    "starts a new local address book when storage is unavailable or invalid: %s",
    (value) => {
      expect(readCheckoutAddressBook({ getItem: () => value })).toEqual(
        emptyCheckoutAddressBook(),
      );
    },
  );

  it("reports a write failure and recovers from blocked reads", () => {
    const blocked = () => {
      throw new Error("Storage blocked");
    };
    expect(readCheckoutAddressBook({ getItem: blocked })).toEqual(
      emptyCheckoutAddressBook(),
    );
    expect(
      saveCheckoutAddressBook({ setItem: blocked }, emptyCheckoutAddressBook()),
    ).toBe(false);
  });
});
