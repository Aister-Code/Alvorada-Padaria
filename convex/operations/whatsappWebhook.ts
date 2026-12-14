import { internal } from "../_generated/api";
import { httpAction } from "../_generated/server";
import { whatsappInbound, whatsappUnit } from "./whatsappConfig";

const maxWebhookBytes = 3 * 1024 * 1024;
const encoder = new TextEncoder();
type ObjectValue = Record<string, unknown>;
function object(value: unknown): ObjectValue {
  return typeof value === "object" && value !== null ? value as ObjectValue : {};
}
function list(value: unknown): ObjectValue[] {
  return Array.isArray(value) ? value.map(object) : [];
}

export async function validWhatsAppSignature(
  secret: string,
  body: ArrayBuffer,
  value: string | null,
) {
  const hex = value?.match(/^sha256=([a-f0-9]{64})$/i)?.[1];
  if (!hex) return false;
  const signature = Uint8Array.from(hex.match(/../g)!, (part) => parseInt(part, 16));
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  return crypto.subtle.verify("HMAC", key, signature, body);
}

export function verifyWhatsAppSubscription(url: URL, token: string) {
  if (url.searchParams.get("hub.mode") !== "subscribe") return null;
  const challenge = url.searchParams.get("hub.challenge");
  const supplied = encoder.encode(url.searchParams.get("hub.verify_token") ?? "");
  const expected = encoder.encode(token);
  if (!challenge || supplied.length !== expected.length) return null;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) difference |= supplied[i] ^ expected[i];
  return difference === 0 ? challenge : null;
}

export function whatsAppIncomingMessages(payload: unknown, phoneId: string) {
  const event = object(payload);
  if (event.object !== "whatsapp_business_account") return [];
  return list(event.entry).flatMap((entry) => list(entry.changes).flatMap((change) => {
    const value = object(change.value);
    if (change.field !== "messages" || object(value.metadata).phone_number_id !== phoneId)
      return [];
    const contacts = list(value.contacts);
    return list(value.messages).flatMap((message) => {
      const { id, from, type, timestamp } = message;
      if (typeof id !== "string" || !id || id.length > 256 ||
          typeof from !== "string" || !/^[1-9]\d{9,14}$/.test(from)) return [];
      const incoming = object(message[typeof type === "string" ? type : ""]);
      const media = type === "image" ? "imagem" : type === "audio" ? "audio"
        : type === "document" ? "documento" : null;
      const label = {
        imagem: "Imagem recebida no WhatsApp",
        audio: "Áudio recebido no WhatsApp",
        documento: "Documento recebido no WhatsApp",
      };
      const text = type === "text" ? incoming.body : incoming.caption;
      const name = object(contacts.find((contact) => contact.wa_id === from)?.profile).name;
      if (type === "text" && (typeof text !== "string" || !text.trim())) return [];
      const time = typeof timestamp === "string" && /^\d{10}$/.test(timestamp)
        ? new Date(Number(timestamp) * 1000).toISOString() : undefined;
      return [{
        unit: whatsappUnit,
        whatsappChatId: from,
        clienteTelefoneSnapshot: from,
        clienteNomeSnapshot: typeof name === "string" ? name.slice(0, 160) : undefined,
        whatsappMessageId: id,
        tipo: media ?? "texto" as const,
        texto: typeof text === "string" && text.trim()
          ? text.slice(0, 4096) : media ? label[media] : "Mensagem recebida no WhatsApp",
        timestamp: time,
      }];
    });
  }));
}

export const verify = httpAction(async (_ctx, request) => {
  const configuration = whatsappInbound();
  if (!configuration) return new Response(null, { status: 503 });
  const challenge = verifyWhatsAppSubscription(new URL(request.url), configuration.verifyToken);
  return challenge === null ? new Response(null, { status: 403 })
    : new Response(challenge, { headers: { "Content-Type": "text/plain" } });
});

export const receive = httpAction(async (ctx, request) => {
  const configuration = whatsappInbound();
  if (!configuration) return new Response(null, { status: 503 });
  if (Number(request.headers.get("content-length")) > maxWebhookBytes)
    return new Response(null, { status: 413 });
  const body = await request.arrayBuffer();
  if (body.byteLength > maxWebhookBytes) return new Response(null, { status: 413 });
  if (!(await validWhatsAppSignature(configuration.appSecret, body, request.headers.get("x-hub-signature-256"))))
    return new Response(null, { status: 401 });
  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return new Response(null, { status: 400 });
  }
  for (const message of whatsAppIncomingMessages(payload, configuration.phoneId)) {
    await ctx.runMutation(internal.ojc.whatsapp.receberMensagemWhatsApp, { ...message, fromMeta: true });
  }
  return new Response(null, { status: 200 });
});
