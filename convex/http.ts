import { httpRouter } from "convex/server";
import { createPrivateMediaHandlers } from "./media/privateHttp";
import { whatsappWebhookPath } from "./operations/whatsappConfig";
import { receive, verify } from "./operations/whatsappWebhook";
export { privateMediaOriginAllowed as chatMediaOriginAllowed } from "./media/privateHttp";
const chat = createPrivateMediaHandlers(
  "chat/nativeMedia",
  "chat_media_unavailable",
);
export const chatMedia = chat.media;
export const chatMediaOptions = chat.options;
const reason = createPrivateMediaHandlers(
  "operations/reasonMedia",
  "reason_media_unavailable",
);
export const reasonMedia = reason.media;
const router = httpRouter();
router.route({ path: whatsappWebhookPath, method: "GET", handler: verify });
router.route({ path: whatsappWebhookPath, method: "POST", handler: receive });
router.route({ path: "/chat/media", method: "POST", handler: chatMedia });
router.route({
  path: "/chat/media",
  method: "OPTIONS",
  handler: chatMediaOptions,
});
router.route({
  path: "/operations/reason-media",
  method: "POST",
  handler: reasonMedia,
});
router.route({
  path: "/operations/reason-media",
  method: "OPTIONS",
  handler: reason.options,
});
export default router;
