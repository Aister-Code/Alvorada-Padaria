import { describe, expect, it } from "vitest";
import {
  getCustomerName,
  readVisitorContact,
  saveVisitorContact,
} from "./visitorContact";

const key = "test-visitor-contact";
const contact = { name: "Cliente Teste", phone: "69999990000" };
const empty = { name: "", phone: "" };

describe("local visitor identification", () => {
  it("recognizes the saved name after reopening through a new storage reader", () => {
    const entries = new Map<string, string>();
    expect(
      saveVisitorContact(
        { setItem: (k, value) => entries.set(k, value) },
        key,
        contact,
      ),
    ).toBe(true);
    const reopened = readVisitorContact(
      { getItem: (k) => entries.get(k) ?? null },
      key,
    );
    expect(reopened).toEqual(contact);
    expect(getCustomerName("", reopened)).toBe("Cliente Teste");
  });

  it("reports unsuccessful persistence without overwriting the previous saved contact", () => {
    const previous = JSON.stringify(contact);
    const storage = {
      getItem: () => previous,
      setItem: () => {
        throw new Error("Storage unavailable");
      },
    };
    expect(
      saveVisitorContact(storage, key, { name: "Novo", phone: "69999991111" }),
    ).toBe(false);
    expect(readVisitorContact(storage, key)).toEqual(contact);
  });

  it.each([
    null,
    "invalid JSON",
    "null",
    '"text"',
    '{"name":123,"phone":false}',
  ])("opens anonymously with missing or invalid saved data: %s", (stored) => {
    expect(readVisitorContact({ getItem: () => stored }, key)).toEqual(empty);
  });

  it("opens anonymously when access to storage throws", () => {
    expect(
      readVisitorContact(
        {
          getItem: () => {
            throw new Error("Blocked");
          },
        },
        key,
      ),
    ).toEqual(empty);
  });

  it("preserves explicit names and the anonymous preview without changing saved data", () => {
    expect(getCustomerName("?cliente=novo", contact)).toBe("");
    expect(getCustomerName("?cliente=Outro%20Nome", contact)).toBe(
      "Outro Nome",
    );
    expect(getCustomerName("?cliente=%20", contact)).toBe("Cliente Teste");
    expect(contact.name).toBe("Cliente Teste");
  });
});
