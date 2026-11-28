import { makeFunctionReference } from "convex/server";
import { httpAction } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import type { Value } from "convex/values";
import { chatMediaSignature, validateChatMedia } from "../chat/nativeMedia";
import {
  CHAT_VIDEO_MAX_BYTES,
  normalizedChatMime,
  type ChatMediaKind,
} from "../chat/nativeContracts";

export function privateMediaOriginAllowed(
  origin: string | null,
  requestUrl: string,
  configured = process.env.APP_ORIGINS ?? "",
) {
  if (!origin) return true;
  if (
    configured
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
      .includes(origin)
  )
    return true;
  try {
    const server = new URL(requestUrl),
      source = new URL(origin);
    const privateHost = (host: string) =>
      host === "localhost" ||
      host === "padaria.local" ||
      host === "127.0.0.1" ||
      host === "[::1]" ||
      /^10\.\d+\.\d+\.\d+$/.test(host) ||
      /^192\.168\.\d+\.\d+$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host);
    if (
      server.protocol === "http:" &&
      privateHost(server.hostname) &&
      origin === "https://padaria.local:5173"
    )
      return true;
    return (
      server.protocol === "http:" &&
      privateHost(server.hostname) &&
      source.protocol === "http:" &&
      privateHost(source.hostname)
    );
  } catch {
    return false;
  }
}
function mediaHeaders(origin: string | null) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Origin",
  });
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}
type PrivateMediaAttachment = {
  attachmentId: string;
  kind: ChatMediaKind;
  fileName: string;
  contentType: string;
  size: number;
  durationMs?: number;
};
type PrivateUploadTicket = {
  kind: ChatMediaKind;
  fileName: string;
  contentType: string;
  expectedSize: number;
  size?: number;
  state: string;
  contentHash?: string;
  uploadOperationId?: string;
  durationMs?: number;
};

/** Same private binary protocol for chat and operational evidence; adapters retain authorization. */
export function createPrivateMediaHandlers(
  modulePath: string,
  errorCode: string,
) {
  const readRef = makeFunctionReference<
    "query",
    { scope: Value; attachmentId: string },
    { storageId: Id<"_storage">; metadata: PrivateMediaAttachment }
  >(`${modulePath}:readAttachment`);
  const uploadRef = makeFunctionReference<
    "query",
    { scope: Value; attachmentId: string },
    PrivateUploadTicket
  >(`${modulePath}:uploadTicket`);
  const commitRef = makeFunctionReference<
    "mutation",
    {
      scope: Value;
      attachmentId: string;
      storageId: Id<"_storage">;
      contentHash: string;
      operationId: string;
      size: number;
      contentType: string;
      durationMs?: number;
    },
    PrivateMediaAttachment
  >(`${modulePath}:commitUpload`);
  const media = httpAction(async (ctx, request) => {
    const origin = request.headers.get("Origin");
    if (!privateMediaOriginAllowed(origin, request.url))
      return new Response("", { status: 403 });
    const headers = mediaHeaders(origin);
    try {
      const requestType = request.headers.get("content-type") ?? "";
      if (
        requestType.startsWith("multipart/form-data") ||
        requestType === "application/x-alvorada-chat-upload"
      ) {
        let scope: Value,
          attachmentId: string,
          operationId: string,
          file: Blob,
          durationMs: number | undefined;
        if (requestType.startsWith("multipart/form-data")) {
          const form = await request.formData();
          scope = JSON.parse(String(form.get("scope"))) as Value;
          attachmentId = String(form.get("attachmentId")) as string;
          operationId = String(form.get("operationId"));
          const value = form.get("file");
          if (!(value instanceof Blob)) throw new Error("invalid");
          file = value;
          durationMs = form.has("durationMs")
            ? Number(form.get("durationMs"))
            : undefined;
        } else {
          // Convex multipart bodies have a 20 MiB limit. A length-prefixed metadata
          // envelope keeps the approved 25 MiB video limit and credentials in the body.
          const body = await request.blob();
          if (body.size < 5 || body.size > CHAT_VIDEO_MAX_BYTES + 8196)
            throw new Error("invalid");
          // Convex request Blobs can be one-shot streams. Read once, then slice bytes.
          const buffer = await body.arrayBuffer();
          const length = new DataView(buffer).getUint32(0);
          if (!length || length > 8192 || body.size <= length + 4)
            throw new Error("invalid");
          const metadata = JSON.parse(
            new TextDecoder().decode(new Uint8Array(buffer, 4, length)),
          ) as {
            scope: Value;
            attachmentId: string;
            operationId: string;
            contentType: string;
            durationMs?: number;
          };
          scope = metadata.scope;
          attachmentId = metadata.attachmentId;
          operationId = metadata.operationId;
          durationMs = metadata.durationMs;
          file = new Blob([new Uint8Array(buffer, length + 4)], {
            type: metadata.contentType,
          });
        }
        if (!/^[a-f0-9]{64}$/.test(operationId)) throw new Error("invalid");
        const ticket = await ctx.runQuery(uploadRef, { scope, attachmentId });
        const contentType = validateChatMedia(
          ticket.kind,
          file.type,
          file.size,
          durationMs,
        );
        if (
          contentType !== ticket.contentType ||
          file.size !== ticket.expectedSize
        )
          throw new Error("invalid");
        const bytes = await file.arrayBuffer();
        if (
          !chatMediaSignature(
            new Uint8Array(bytes).subarray(0, 32),
            contentType,
          )
        )
          throw new Error("invalid");
        const hash = await crypto.subtle.digest("SHA-256", bytes);
        const contentHash = Array.from(new Uint8Array(hash), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");
        if (ticket.state === "ready" || ticket.state === "attached") {
          if (
            ticket.uploadOperationId !== operationId ||
            ticket.contentHash !== contentHash
          )
            throw new Error("conflict");
          headers.set("Content-Type", "application/json");
          return new Response(
            JSON.stringify({
              attachmentId,
              kind: ticket.kind,
              fileName: ticket.fileName,
              contentType: ticket.contentType,
              size: ticket.size,
              ...(ticket.durationMs === undefined
                ? {}
                : { durationMs: ticket.durationMs }),
            }),
            { headers },
          );
        }
        const storageId = await ctx.storage.store(
          new Blob([bytes], { type: ticket.contentType }),
        );
        try {
          const metadata = await ctx.runMutation(commitRef, {
            scope,
            attachmentId,
            storageId,
            contentHash,
            operationId,
            size: file.size,
            contentType,
            ...(durationMs === undefined ? {} : { durationMs }),
          });
          headers.set("Content-Type", "application/json");
          return new Response(JSON.stringify(metadata), { headers });
        } catch (error) {
          await ctx.storage.delete(storageId);
          throw error;
        }
      }
      if (!request.headers.get("content-type")?.startsWith("application/json"))
        throw new Error("invalid");
      const input = (await request.json()) as {
        scope: Value;
        attachmentId: string;
      };
      const result = await ctx.runQuery(readRef, input);
      const blob = await ctx.storage.get(result.storageId);
      if (
        !blob ||
        blob.size !== result.metadata.size ||
        normalizedChatMime(blob.type) !== result.metadata.contentType
      )
        throw new Error("missing");
      headers.set("Content-Type", result.metadata.contentType);
      headers.set(
        "Content-Disposition",
        `${result.metadata.kind === "document" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(result.metadata.fileName)}`,
      );
      return new Response(blob, { headers });
    } catch {
      headers.set("Content-Type", "application/json");
      return new Response(JSON.stringify({ code: errorCode }), {
        status: 403,
        headers,
      });
    }
  });
  const options = httpAction(async (_ctx, request) => {
    const origin = request.headers.get("Origin");
    if (!privateMediaOriginAllowed(origin, request.url))
      return new Response("", { status: 403 });
    const headers = mediaHeaders(origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    return new Response(null, { status: 204, headers });
  });
  return { media, options };
}
