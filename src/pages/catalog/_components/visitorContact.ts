type SavedVisitorContact = { name: string; phone: string };

export function readVisitorContact(
  storage: Pick<Storage, "getItem">,
  key: string,
): SavedVisitorContact {
  try {
    const stored = storage.getItem(key);
    const parsed: unknown = stored ? JSON.parse(stored) : null;
    if (!parsed || typeof parsed !== "object") return { name: "", phone: "" };
    const contact = parsed as Partial<SavedVisitorContact>;
    return {
      name: typeof contact.name === "string" ? contact.name : "",
      phone: typeof contact.phone === "string" ? contact.phone : "",
    };
  } catch {
    return { name: "", phone: "" };
  }
}

export function saveVisitorContact(
  storage: Pick<Storage, "setItem">,
  key: string,
  contact: SavedVisitorContact,
): boolean {
  try {
    storage.setItem(key, JSON.stringify(contact));
    return true;
  } catch {
    return false;
  }
}

export function getCustomerName(search: string, contact: SavedVisitorContact) {
  const fromUrl = new URLSearchParams(search).get("cliente");
  if (fromUrl === "novo") return "";
  return fromUrl?.trim() || contact.name.trim();
}
