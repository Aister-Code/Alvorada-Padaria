/** Count pending conversations, once per thread, within the authorized context. */
export function managerDeliveryQueue(entry: {
  deliveryQueue?: string;
  presencialQueue?: string;
  presencialSection?: string;
}) {
  if (entry.deliveryQueue === "returning") return "settlement";
  if (entry.deliveryQueue) return entry.deliveryQueue;
  // orderCardHelpers emits a journey without a presencial section only for PDV Delivery.
  if (!entry.presencialSection && entry.presencialQueue === "open")
    return "received";
  if (!entry.presencialSection && entry.presencialQueue === "preparing")
    return "preparing";
  return undefined;
}

export function managerMessageCount<T extends { threadId: string }>(
  contacts: { orders: T[] } | undefined,
  includes: (entry: T) => boolean,
): number | undefined {
  if (!contacts) return undefined;
  return new Set(
    contacts.orders.filter(includes).map((entry) => entry.threadId),
  ).size;
}
