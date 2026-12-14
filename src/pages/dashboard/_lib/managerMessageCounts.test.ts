import { expect, it } from "vitest";
import {
  managerDeliveryQueue,
  managerMessageCount,
} from "./managerMessageCounts";
it("distingue indisponível de vazio e conta cada conversa autorizada uma vez", () => {
  expect(managerMessageCount(undefined, () => true)).toBeUndefined();
  expect(managerMessageCount({ orders: [] }, () => true)).toBe(0);
  expect(
    managerMessageCount(
      {
        orders: [
          { threadId: "a", stage: "ready" },
          { threadId: "a", stage: "ready" },
          { threadId: "b", stage: "open" },
        ],
      },
      (row) => row.stage === "ready",
    ),
  ).toBe(1);
});
it("inclui Delivery do PDV antes de Prontos sem misturar Balcão ou Mesas", () => {
  expect(managerDeliveryQueue({ presencialQueue: "open" })).toBe("received");
  expect(managerDeliveryQueue({ presencialQueue: "preparing" })).toBe(
    "preparing",
  );
  expect(
    managerDeliveryQueue({
      presencialQueue: "open",
      presencialSection: "mesa",
    }),
  ).toBeUndefined();
  expect(
    managerDeliveryQueue({
      deliveryQueue: "ready",
      presencialQueue: "preparing",
    }),
  ).toBe("ready");
});
