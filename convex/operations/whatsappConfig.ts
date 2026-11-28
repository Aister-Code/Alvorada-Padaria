import { v, type Infer } from "convex/values";

export const whatsappFlow = v.union(v.literal("odoo"), v.literal("delivery"));
export type WhatsAppFlow = Infer<typeof whatsappFlow>;
export type WhatsAppMilestone = "received" | "preparing" | "ready" | "departed";

export const whatsappMilestones = {
  odoo: ["received", "ready"],
  delivery: ["preparing", "departed"],
} as const satisfies Record<WhatsAppFlow, readonly WhatsAppMilestone[]>;

export const whatsappWebhookPath = "/integrations/whatsapp";
export const whatsappUnit = "matriz";

export function whatsappTemplate(stage: WhatsAppMilestone) {
  return {
    received: process.env.META_WHATSAPP_RECEIVED_TEMPLATE,
    preparing: process.env.META_WHATSAPP_PREPARING_TEMPLATE,
    ready: process.env.META_WHATSAPP_READY_TEMPLATE,
    departed: process.env.META_WHATSAPP_DEPARTED_TEMPLATE,
  }[stage]?.trim();
}

export function whatsappAccount() {
  const phoneId = process.env.META_WHATSAPP_PHONE_NUMBER_ID?.trim();
  return process.env.ALVORADA_WHATSAPP_ENABLED === "true" &&
    phoneId && /^\d+$/.test(phoneId) ? phoneId : null;
}

export function whatsappInbound() {
  const phoneId = whatsappAccount();
  const appSecret = process.env.META_WHATSAPP_APP_SECRET;
  const verifyToken = process.env.META_WHATSAPP_VERIFY_TOKEN;
  return phoneId && appSecret && verifyToken ? { phoneId, appSecret, verifyToken } : null;
}

export function whatsappOutbound() {
  const phoneId = whatsappAccount();
  const token = process.env.META_WHATSAPP_ACCESS_TOKEN;
  const version = process.env.META_GRAPH_VERSION;
  return phoneId && token && version && /^v\d+\.\d+$/.test(version)
    ? { phoneId, token, version }
    : null;
}

export function whatsappProviderReady(unit: string, flow: WhatsAppFlow) {
  return unit === whatsappUnit && Boolean(whatsappInbound() && whatsappOutbound()) &&
    whatsappMilestones[flow].every((stage) => Boolean(whatsappTemplate(stage)));
}

export function whatsappCallbackUrl() {
  const base = process.env.CONVEX_SITE_URL;
  return base?.startsWith("https://") ? new URL(whatsappWebhookPath, base).href : null;
}
