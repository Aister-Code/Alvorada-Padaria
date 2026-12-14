/** Future transport boundary. Native ERP chat does not call an external WhatsApp API. */
export type ChatChannel = "erp" | "whatsapp_api";
export type FutureWhatsAppTransport = {
  channel: "whatsapp_api";
  configured: false;
  enabled: false;
};
export const futureWhatsAppTransport: FutureWhatsAppTransport = {
  channel: "whatsapp_api",
  configured: false,
  enabled: false,
};
