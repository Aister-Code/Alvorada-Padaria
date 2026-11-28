import { describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference } from "convex/server";
import schema from "./schema";
import { sessionDigest } from "./auth/sessionUtils";
import { chatMediaOriginAllowed } from "./http";
import type {
  ChatAttachment,
  ChatMediaKind,
  SharedChatScope,
} from "./chat/nativeContracts";
import type { Id } from "./_generated/dataModel";
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./_generated/server.js": () => import("./_generated/server.js"),
  "./http.ts": () => import("./http"),
  "./chat/native.ts": () => import("./chat/native"),
  "./chat/nativeMedia.ts": () => import("./chat/nativeMedia"),
};
const prepare = makeFunctionReference<
  "mutation",
  {
    scope: SharedChatScope;
    target: { kind: "help" };
    kind: ChatMediaKind;
    contentType: string;
    size: number;
    fileName: string;
  },
  { attachmentId: Id<"erpChatAttachments">; expiresAt: number; path: string }
>("chat/nativeMedia:prepareUpload");
const complete = makeFunctionReference<
  "mutation",
  { scope: SharedChatScope; attachmentId: Id<"erpChatAttachments"> },
  ChatAttachment
>("chat/nativeMedia:completeUpload");
const cancel = makeFunctionReference<
  "mutation",
  { scope: SharedChatScope; attachmentId: Id<"erpChatAttachments"> },
  null
>("chat/nativeMedia:cancelUpload");
const expire = makeFunctionReference<
  "mutation",
  { attachmentId: Id<"erpChatAttachments"> },
  null
>("chat/nativeMedia:expireUpload");
const send = makeFunctionReference<
  "mutation",
  {
    scope: SharedChatScope;
    target: { kind: "help" };
    text?: string;
    attachmentId?: Id<"erpChatAttachments">;
    operationId: string;
  },
  {
    threadId: Id<"erpChatThreads">;
    messageId: Id<"erpChatMessages">;
    seq: number;
    version: number;
  }
>("chat/native:send");
async function fixture() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    for (let i = 1; i <= 2; i++)
      await ctx.db.insert("catalogCustomerContexts", {
        credentialHash: await sessionDigest(nonce(i)),
        unit: "matriz",
        version: 1,
        contact: { name: `Cliente ${i}`, phone: "69999999999" },
        addresses: [],
        selectedAddressId: null,
        ruralCustomer: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
  });
  const scope: SharedChatScope = { audience: "customer", credential: nonce(1) },
    other: SharedChatScope = { audience: "customer", credential: nonce(2) };
  const reserve = (file: Blob, kind: ChatMediaKind = "image") =>
    t.mutation(prepare, {
      scope,
      target: { kind: "help" },
      kind,
      contentType: file.type,
      size: file.size,
      fileName: "../produto.png",
    });
  const upload = (
    file: Blob,
    attachmentId: Id<"erpChatAttachments">,
    credentialScope = scope,
    operationId = nonce(20),
    durationMs?: number,
  ) => {
    const metadata = new TextEncoder().encode(
      JSON.stringify({
        scope: credentialScope,
        attachmentId,
        operationId,
        contentType: file.type,
        ...(durationMs === undefined ? {} : { durationMs }),
      }),
    );
    const prefix = new Uint8Array(4);
    new DataView(prefix.buffer).setUint32(0, metadata.byteLength);
    return t.fetch("/chat/media", {
      method: "POST",
      headers: { "Content-Type": "application/x-alvorada-chat-upload" },
      body: new Blob([prefix, metadata, file]),
    });
  };
  const read = (
    attachmentId: Id<"erpChatAttachments">,
    credentialScope = scope,
  ) =>
    t.fetch("/chat/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: credentialScope, attachmentId }),
    });
  return { t, scope, other, reserve, upload, read };
}
const png = new Blob(
  [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 3])],
  { type: "image/png" },
);
describe("DEC-338 HTTP de mídia privada", { timeout: 30000 }, () => {
  it("reserva, vincula bytes e entrega anexo somente ao contexto autorizado depois do envio", async () => {
    const f = await fixture(),
      ticket = await f.reserve(png);
    expect((await f.read(ticket.attachmentId)).status).toBe(403);
    expect((await f.upload(png, ticket.attachmentId, f.other)).status).toBe(
      403,
    );
    const response = await f.upload(png, ticket.attachmentId);
    expect(response.status).toBe(200);
    const metadata = await response.json();
    expect(metadata).toMatchObject({
      attachmentId: ticket.attachmentId,
      fileName: "produto.png",
      size: png.size,
      contentType: "image/png",
    });
    expect(JSON.stringify(metadata)).not.toMatch(/storageId|https:|credential/);
    expect(
      await f.t.mutation(complete, {
        scope: f.scope,
        attachmentId: ticket.attachmentId,
      }),
    ).toEqual(metadata);
    expect(await (await f.upload(png, ticket.attachmentId)).json()).toEqual(
      metadata,
    );
    expect(
      (await f.t.run((ctx) => ctx.db.system.query("_storage").collect()))
        .length,
    ).toBe(1);
    await f.t.mutation(send, {
      scope: f.scope,
      target: { kind: "help" },
      attachmentId: ticket.attachmentId,
      operationId: nonce(25),
    });
    const read = await f.read(ticket.attachmentId);
    expect(read.status).toBe(200);
    expect(read.headers.get("Cache-Control")).toBe("private, no-store");
    expect(read.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(read.headers.get("Content-Type")).toBe("image/png");
    expect(new Uint8Array(await read.arrayBuffer())).toEqual(
      new Uint8Array(await png.arrayBuffer()),
    );
    expect((await f.read(ticket.attachmentId, f.other)).status).toBe(403);
    await expect(
      f.t.mutation(cancel, {
        scope: f.scope,
        attachmentId: ticket.attachmentId,
      }),
    ).rejects.toThrow(/chat_attachment_in_use/);
  });
  it("recusa HTML disfarçado, tamanho/MIME incompatíveis e repetição com bytes ou operação diferentes", async () => {
    const f = await fixture(),
      html = new Blob(["<html>malicioso</html>"], { type: "image/png" }),
      bad = await f.reserve(html);
    expect((await f.upload(html, bad.attachmentId)).status).toBe(403);
    const ticket = await f.reserve(png);
    expect(
      (
        await f.upload(
          new Blob(["x"], { type: "image/png" }),
          ticket.attachmentId,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await f.upload(
          new Blob([png], { type: "application/pdf" }),
          ticket.attachmentId,
        )
      ).status,
    ).toBe(403);
    expect((await f.upload(png, ticket.attachmentId)).status).toBe(200);
    expect(
      (await f.upload(png, ticket.attachmentId, f.scope, nonce(21))).status,
    ).toBe(403);
    const changed = new Uint8Array(await png.arrayBuffer());
    changed[11] = 4;
    expect(
      (
        await f.upload(
          new Blob([changed], { type: "image/png" }),
          ticket.attachmentId,
        )
      ).status,
    ).toBe(403);
  });
  it("cancelamento e expiração impedem upload e apagam armazenamento ainda não enviado", async () => {
    const f = await fixture(),
      first = await f.reserve(png);
    await f.t.mutation(cancel, {
      scope: f.scope,
      attachmentId: first.attachmentId,
    });
    expect((await f.upload(png, first.attachmentId)).status).toBe(403);
    const second = await f.reserve(png);
    expect((await f.upload(png, second.attachmentId)).status).toBe(200);
    await f.t.run((ctx) =>
      ctx.db.patch(second.attachmentId, { expiresAt: Date.now() - 1 }),
    );
    expect((await f.upload(png, second.attachmentId)).status).toBe(403);
    await f.t.mutation(expire, { attachmentId: second.attachmentId });
    expect(
      await f.t.run((ctx) => ctx.db.system.query("_storage").collect()),
    ).toHaveLength(0);
    await expect(
      f.t.mutation(complete, {
        scope: f.scope,
        attachmentId: second.attachmentId,
      }),
    ).rejects.toThrow();
  });
  it("valida duração declarada do áudio e aceita vídeo bruto acima de 20 MiB dentro do limite de 25 MiB", async () => {
    const f = await fixture(),
      audio = new Blob([Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 0])], {
        type: "audio/webm",
      }),
      ticket = await f.reserve(audio, "audio");
    expect(
      (await f.upload(audio, ticket.attachmentId, f.scope, nonce(20), 120001))
        .status,
    ).toBe(403);
    expect(
      (await f.upload(audio, ticket.attachmentId, f.scope, nonce(20), 120000))
        .status,
    ).toBe(200);
    const bytes = new Uint8Array(21 * 1024 * 1024);
    bytes.set([0x1a, 0x45, 0xdf, 0xa3]);
    const video = new Blob([bytes], { type: "video/webm" }),
      videoTicket = await f.reserve(video, "video");
    expect(
      (await f.upload(video, videoTicket.attachmentId, f.scope, nonce(30)))
        .status,
    ).toBe(200);
  });
  it("CORS aceita origem cadastrada e preview privado, recusando origem externa", () => {
    expect(
      chatMediaOriginAllowed(
        "https://erp.exemplo.com",
        "https://app.convex.site/chat/media",
        "https://erp.exemplo.com",
      ),
    ).toBe(true);
    expect(
      chatMediaOriginAllowed(
        "https://externo.com",
        "https://app.convex.site/chat/media",
        "https://erp.exemplo.com",
      ),
    ).toBe(false);
    expect(
      chatMediaOriginAllowed(
        "http://192.168.1.86:5173",
        "http://127.0.0.1:3211/chat/media",
        "",
      ),
    ).toBe(true);
    expect(
      chatMediaOriginAllowed(null, "https://app.convex.site/chat/media", ""),
    ).toBe(true);
  });
  it("DEC404: aceita somente a origem HTTPS local exata sem ampliar produção ou outros hosts", () => {
    expect(
      chatMediaOriginAllowed(
        "https://padaria.local:5173",
        "http://127.0.0.1:3211/chat/media",
        "",
      ),
    ).toBe(true);
    for (const origin of [
      "https://padaria.local:5174",
      "https://padaria.local",
      "https://padaria.local.externo.com:5173",
      "https://192.168.1.136:5173",
      "https://externo.com",
    ])
      expect(
        chatMediaOriginAllowed(origin, "http://127.0.0.1:3211/chat/media", ""),
      ).toBe(false);
    expect(
      chatMediaOriginAllowed(
        "https://padaria.local:5173",
        "https://app.convex.site/chat/media",
        "",
      ),
    ).toBe(false);
  });
});

it("DEC411: upload privado consome o Blob de streaming uma única vez", async () => {
  const usage = { reads: 0 };
  class StreamingBlob extends Blob {
    constructor(
      parts: BlobPart[],
      options: BlobPropertyBag = {},
      private readonly reads = usage,
    ) {
      super(parts, options);
    }
    override slice(start?: number, end?: number, type?: string) {
      return new StreamingBlob(
        [super.slice(start, end, type)],
        { type: type ?? "" },
        this.reads,
      );
    }
    override async arrayBuffer() {
      if (++this.reads.reads > 1)
        throw new TypeError("Can't re-read streaming Blob");
      return super.arrayBuffer();
    }
    override async text() {
      return new TextDecoder().decode(await this.arrayBuffer());
    }
  }
  const original = Request.prototype.blob;
  const read = vi
    .spyOn(Request.prototype, "blob")
    .mockImplementation(async function (this: Request) {
      const body = await original.call(this);
      return this.headers.get("content-type") ===
        "application/x-alvorada-chat-upload"
        ? new StreamingBlob([body], { type: body.type })
        : body;
    });
  try {
    const f = await fixture();
    const ticket = await f.reserve(png);
    const response = await f.upload(png, ticket.attachmentId);
    expect(response.status).toBe(200);
    expect(usage.reads).toBe(1);
    expect(await response.json()).toMatchObject({
      attachmentId: ticket.attachmentId,
      size: png.size,
      contentType: "image/png",
    });
  } finally {
    read.mockRestore();
  }
});
