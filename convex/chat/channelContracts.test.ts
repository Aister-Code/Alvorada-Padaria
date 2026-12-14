import { expect, it } from "vitest";
import { futureWhatsAppTransport } from "./channelContracts";
it("DEC-338 caminho futuro de WhatsApp não habilita envio externo", () => {
  expect(futureWhatsAppTransport).toEqual({
    channel: "whatsapp_api",
    configured: false,
    enabled: false,
  });
});
