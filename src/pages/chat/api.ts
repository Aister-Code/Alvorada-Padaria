import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as NativeApi from "@/convex/chat/native";
import type * as MediaApi from "@/convex/chat/nativeMedia";
import type { Id } from "@/convex/_generated/dataModel";
import {
  CHAT_MEDIA_MAX_BYTES,
  CHAT_VIDEO_MAX_BYTES,
  CHAT_MIME_TYPES,
  normalizedChatMime,
  type SharedChatScope,
} from "@/convex/chat/nativeContracts";
import { localConvexProxyTarget } from "@/components/providers/convexUrl";

export type {
  SharedChatScope,
  ChatTarget,
  ChatConversation,
  ChatMessage,
} from "@/convex/chat/nativeContracts";
type Native = ApiFromModules<{ native: typeof NativeApi }>["native"];
type Media = ApiFromModules<{ media: typeof MediaApi }>["media"];
export const chatConversation = makeFunctionReference<
  "query",
  FunctionArgs<Native["conversation"]>,
  FunctionReturnType<Native["conversation"]>
>("chat/native:conversation");
export const chatMessages = makeFunctionReference<
  "query",
  FunctionArgs<Native["messages"]>,
  FunctionReturnType<Native["messages"]>
>("chat/native:messages");
export const chatSend = makeFunctionReference<
  "mutation",
  FunctionArgs<Native["send"]>,
  FunctionReturnType<Native["send"]>
>("chat/native:send");
export const chatMarkRead = makeFunctionReference<
  "mutation",
  FunctionArgs<Native["markRead"]>,
  FunctionReturnType<Native["markRead"]>
>("chat/native:markRead");
export const chatSetStatus = makeFunctionReference<
  "mutation",
  FunctionArgs<Native["setStatus"]>,
  FunctionReturnType<Native["setStatus"]>
>("chat/native:setStatus");
export const chatInbox = makeFunctionReference<
  "query",
  FunctionArgs<Native["inbox"]>,
  FunctionReturnType<Native["inbox"]>
>("chat/native:inbox");
export const chatContext = makeFunctionReference<
  "query",
  FunctionArgs<Native["context"]>,
  FunctionReturnType<Native["context"]>
>("chat/native:context");
export const chatPrepareUpload = makeFunctionReference<
  "mutation",
  FunctionArgs<Media["prepareUpload"]>,
  FunctionReturnType<Media["prepareUpload"]>
>("chat/nativeMedia:prepareUpload");
export const chatCompleteUpload = makeFunctionReference<
  "mutation",
  FunctionArgs<Media["completeUpload"]>,
  FunctionReturnType<Media["completeUpload"]>
>("chat/nativeMedia:completeUpload");
export const chatCancelUpload = makeFunctionReference<
  "mutation",
  FunctionArgs<Media["cancelUpload"]>,
  FunctionReturnType<Media["cancelUpload"]>
>("chat/nativeMedia:cancelUpload");

export type ChatAttachment = NonNullable<
  FunctionReturnType<Native["messages"]>["page"][number]["attachment"]
>;
export type AttachmentKind = "image" | "audio" | "video" | "document";
export const nativeChatFileAccept = Object.values(CHAT_MIME_TYPES)
  .flat()
  .join(",");
const fileKinds = Object.fromEntries(
  Object.entries(CHAT_MIME_TYPES).flatMap(([kind, types]) =>
    types.map((type) => [type, kind]),
  ),
) as Record<string, AttachmentKind>;
export const chatContentType = normalizedChatMime;
export function chatFileKind(
  file: Pick<File, "type" | "size">,
): AttachmentKind {
  const kind = fileKinds[chatContentType(file.type)];
  if (!kind)
    throw new Error("Formato não aceito. Use imagem, áudio, vídeo ou PDF.");
  const max = kind === "video" ? CHAT_VIDEO_MAX_BYTES : CHAT_MEDIA_MAX_BYTES;
  if (!file.size || file.size > max)
    throw new Error(`O arquivo deve ter até ${kind === "video" ? 25 : 10} MB.`);
  return kind;
}
export const chatOperationId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/** The credential is sent only in the request body, never in a URL or public storage link. */
export function chatMediaEndpoint(
  configuredUrl: string | undefined = import.meta.env.VITE_CONVEX_URL,
  development = import.meta.env.DEV,
  pageOrigin = window.location.origin,
) {
  if (development && localConvexProxyTarget(configuredUrl))
    return `${pageOrigin}/__chat_media`;
  try {
    const url = new URL(configuredUrl ?? "");
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error("configuration");
    if (url.hostname.endsWith(".convex.cloud"))
      url.hostname = url.hostname.replace(/\.convex\.cloud$/, ".convex.site");
    else if (!url.hostname.endsWith(".convex.site"))
      throw new Error("configuration");
    url.pathname = "/chat/media";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    throw new Error("A conexão de mídia ainda não está configurada.");
  }
}
export async function fetchChatMedia(
  scope: SharedChatScope,
  attachmentId: Id<"erpChatAttachments">,
  signal?: AbortSignal,
) {
  const response = await fetch(chatMediaEndpoint(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scope, attachmentId }),
    signal,
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(
      "Não foi possível abrir este arquivo. Confira seu acesso e tente novamente.",
    );
  const blob = await response.blob();
  if (!blob.size) throw new Error("O arquivo não está disponível.");
  return blob;
}
export async function uploadChatMedia(
  scope: SharedChatScope,
  attachmentId: Id<"erpChatAttachments">,
  file: File,
  operationId: string,
  durationMs?: number,
  signal?: AbortSignal,
) {
  // The binary HTTP body supports the approved 25 MiB videos without the
  // provider's smaller multipart limit. Authorization stays in the body.
  const metadata = new TextEncoder().encode(
    JSON.stringify({
      scope,
      attachmentId,
      operationId,
      contentType: chatContentType(file.type),
      ...(durationMs === undefined ? {} : { durationMs }),
    }),
  );
  const length = new ArrayBuffer(4);
  new DataView(length).setUint32(0, metadata.byteLength, false);
  const body = new Blob([length, metadata, file], {
    type: "application/x-alvorada-chat-upload",
  });
  const response = await fetch(chatMediaEndpoint(), {
    method: "POST",
    headers: { "Content-Type": "application/x-alvorada-chat-upload" },
    body,
    signal,
    credentials: "omit",
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error("Não foi possível anexar o arquivo. Tente novamente.");
  return response.json() as Promise<ChatAttachment>;
}
