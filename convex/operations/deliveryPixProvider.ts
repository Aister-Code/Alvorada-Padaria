"use node";

import { request } from "node:https";
import { makeFunctionReference } from "convex/server";
import { ConvexError, v } from "convex/values";
import { action, internalAction } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { deliveryPixConfigured, pixCents } from "./deliveryPixContracts";

type ChargeId = { id: Id<"deliveryPixCharges"> };
type Observation = ChargeId & {
  kind: "pending" | "paid" | "expired" | "review" | "retry";
  payload?: string; expiresAt?: number; endToEndId?: string; paidAt?: number;
};
type Scope = { credential: string; unit: string; mode: "delivery" | "caixa" | "atendimento"; order: BasketOrder };
const load = makeFunctionReference<"query", ChargeId, Doc<"deliveryPixCharges"> | null>("operations/deliveryPix:load");
const observe = makeFunctionReference<"mutation", Observation>("operations/deliveryPix:observe");
const target = makeFunctionReference<"mutation", Scope, {
  terminalNumber: string; txid: string; payload: string; amountCents: number;
}>("operations/deliveryPix:terminalTarget");

function httpsJson(
  url: URL,
  method: string,
  headers: Record<string, string>,
  body?: string,
  tls?: { cert: Buffer; key: Buffer },
): Promise<{ status: number; json: Record<string, unknown> }> {
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Pix HTTPS required");
  return new Promise((resolve, reject) => {
    const req = request(url, {
      method, ...tls, minVersion: "TLSv1.2",
      headers: { Accept: "application/json", ...headers, ...(body ? { "Content-Length": String(Buffer.byteLength(body)) } : {}) },
    }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 128_000) req.destroy(new Error("Pix response too large"));
        else chunks.push(chunk);
      });
      res.on("error", reject);
      res.on("end", () => {
        const status = res.statusCode ?? 0;
        if (status < 200 || status >= 300) return resolve({ status, json: {} });
        try {
          const json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("Invalid Pix response");
          resolve({ status, json });
        } catch { reject(new Error("Invalid Pix response")); }
      });
    });
    req.setTimeout(8_000, () => req.destroy(new Error("Pix request timed out")));
    req.on("error", reject);
    req.end(body);
  });
}

type BankCharge = Pick<Doc<"deliveryPixCharges">, "unit" | "receiverKey" | "txid" | "state" | "expiresAt" | "amountCents" | "payload">;

async function bankCharge(charge: BankCharge) {
  if (!deliveryPixConfigured(charge.unit) || charge.receiverKey !== process.env.DELIVERY_PIX_RECEIVER_KEY)
    throw new Error("Pix account configuration unavailable");
  const tls = {
    cert: Buffer.from(process.env.DELIVERY_PIX_CERT_B64!, "base64"),
    key: Buffer.from(process.env.DELIVERY_PIX_KEY_B64!, "base64"),
  };
  const client = process.env.DELIVERY_PIX_CLIENT_ID!;
  const tokenUrl = new URL(process.env.DELIVERY_PIX_TOKEN_URL ??
    "https://auth.sicoob.com.br/auth/realms/cooperado/protocol/openid-connect/token");
  const form = new URLSearchParams({
    grant_type: "client_credentials", client_id: client, scope: "cob.write cob.read",
    ...(process.env.DELIVERY_PIX_CLIENT_SECRET ? { client_secret: process.env.DELIVERY_PIX_CLIENT_SECRET } : {}),
  });
  const token = await httpsJson(tokenUrl, "POST", { "Content-Type": "application/x-www-form-urlencoded" }, form.toString(), tls);
  if (token.status !== 200 || typeof token.json.access_token !== "string") throw new Error("Pix authorization unavailable");
  const url = new URL(process.env.DELIVERY_PIX_API_URL!.replace(/\/$/, "") + "/cob/" + charge.txid);
  const headers = { Authorization: "Bearer " + token.json.access_token, client_id: client };
  const existing = await httpsJson(url, "GET", headers, undefined, tls);
  if (existing.status === 200) return existing.json;
  // A retry queries the same txid first. A lost reply never issues a second charge.
  if (existing.status !== 404 || charge.state !== "creating" || charge.expiresAt <= Date.now())
    throw new Error("Pix charge unavailable");
  const amount = (charge.amountCents / 100).toFixed(2);
  const created = await httpsJson(url, "PUT", { ...headers, "Content-Type": "application/json" }, JSON.stringify({
    calendario: { expiracao: Math.max(1, Math.floor((charge.expiresAt - Date.now()) / 1_000)) },
    valor: { original: amount, modalidadeAlteracao: 0 },
    chave: charge.receiverKey,
  }), tls);
  if (created.status < 200 || created.status >= 300) throw new Error("Pix charge unavailable");
  return created.json;
}

function observation<T>(charge: BankCharge & { _id: T; requested: { at: number } }, bank: Record<string, unknown>): Omit<Observation, "id"> & { id: T } {
  const id = charge._id;
  const amount = bank.valor as { original?: unknown } | undefined;
  if (bank.txid !== charge.txid || bank.chave !== charge.receiverKey || pixCents(amount?.original) !== charge.amountCents)
    return { id, kind: "review" };
  const received = Array.isArray(bank.pix) ? bank.pix : [];
  if (received.length) {
    const [pix] = received;
    const paidAt = typeof pix?.horario === "string" ? Date.parse(pix.horario) : NaN;
    if (received.length !== 1 || pix?.txid !== charge.txid ||
        pixCents(pix.valor) !== charge.amountCents ||
        typeof pix.endToEndId !== "string" || !/^E[A-Za-z0-9]{31}$/.test(pix.endToEndId) ||
        !Number.isFinite(paidAt) || paidAt < charge.requested.at - 60_000)
      return { id, kind: "review" };
    return { id, kind: "paid", endToEndId: pix.endToEndId, paidAt };
  }
  if (bank.status === "REMOVIDA_PELO_USUARIO_RECEBEDOR" || bank.status === "REMOVIDA_PELO_PSP")
    return { id, kind: "expired" };
  if (bank.status !== "ATIVA") return { id, kind: "retry" };
  const calendar = bank.calendario as { criacao?: string; expiracao?: number } | undefined;
  const expiresAt = Date.parse(calendar?.criacao ?? "") + (calendar?.expiracao ?? NaN) * 1_000;
  if (!Number.isFinite(expiresAt)) return { id, kind: "review" };
  if (Date.now() > expiresAt + 120_000) return { id, kind: "expired" };
  const payload = bank.pixCopiaECola ?? charge.payload;
  if (typeof payload !== "string" || !/^000201[^\s]{20,800}$/.test(payload))
    return { id, kind: "review" };
  return { id, kind: "pending", payload, expiresAt };
}

export const sync = internalAction({
  args: { id: v.id("deliveryPixCharges") },
  handler: async (ctx, { id }) => {
    const charge = await ctx.runQuery(load, { id });
    if (!charge || !["creating", "pending"].includes(charge.state)) return;
    let result: Observation;
    try {
      result = observation(charge, await bankCharge(charge));
    } catch {
      result = { id, kind: "retry" };
    }
    if (result.kind === "retry" && Date.now() > charge.expiresAt + 24 * 60 * 60_000)
      result = { id, kind: "review" };
    try {
      await ctx.runMutation(observe, result);
    } catch (error) {
      // The finance transaction rolls back completely. Keep the bank receipt for review.
      if (result.kind !== "paid") throw error;
      await ctx.runMutation(observe, { ...result, kind: "review" });
    }
  },
});

type CatalogChargeId = { id: Id<"catalogCheckoutPayments"> };
const catalogLoad = makeFunctionReference<"query", CatalogChargeId, Doc<"catalogCheckoutPayments"> | null>("catalog/checkoutOnline:load");
const catalogObserve = makeFunctionReference<"mutation", Omit<Observation, "id"> & CatalogChargeId>("catalog/checkoutOnline:observe");

export const syncCatalogCheckout = internalAction({
  args: { id: v.id("catalogCheckoutPayments") },
  handler: async (ctx, { id }) => {
    const row = await ctx.runQuery(catalogLoad, { id });
    if (!row || (row.state !== "creating" && row.state !== "pending")) return;
    const charge = { ...row, unit: row.snapshot.unit, requested: { at: row.snapshot.submittedAt } };
    let result: Omit<Observation, "id"> & CatalogChargeId;
    try {
      result = observation(charge, await bankCharge(charge));
    } catch {
      result = { id, kind: Date.now() > charge.expiresAt + 24 * 60 * 60_000 ? "review" : "retry" };
    }
    try {
      await ctx.runMutation(catalogObserve, result);
    } catch (error) {
      if (result.kind !== "paid") throw error;
      await ctx.runMutation(catalogObserve, { ...result, kind: "review" });
    }
  },
});

export const showOnTerminal = action({
  args: {
    credential: v.string(), unit: v.string(), order: basketOrder,
    mode: v.union(v.literal("delivery"), v.literal("caixa"), v.literal("atendimento")),
  },
  handler: async (ctx, args) => {
    const charge = await ctx.runMutation(target, args);
    try {
      const result = await httpsJson(new URL(process.env.DELIVERY_PIX_TERMINAL_URL!), "POST", {
        Authorization: "Bearer " + process.env.DELIVERY_PIX_TERMINAL_TOKEN,
        "Content-Type": "application/json", "Idempotency-Key": charge.txid,
      }, JSON.stringify(charge));
      if (result.status < 200 || result.status >= 300 ||
          result.json.txid !== charge.txid || result.json.displayed !== true)
        throw new Error("Terminal did not confirm display");
    } catch { throw new ConvexError("delivery_pix_terminal_unavailable"); }
    return { displayed: true };
  },
});
