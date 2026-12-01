import { ConvexError } from "convex/values";
import type { FunctionArgs } from "convex/server";
import type { api } from "@/convex/_generated/api";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import { readCustomerContextCredential } from "./customerContextCredential";

export const checkoutSubmissionStorageKey = "alvorada_catalog_submission";
export type SubmissionInput = Omit<
  FunctionArgs<typeof api.catalog.requests.submit>,
  "credential" | "operationId"
>;
type Attempt = SubmissionInput & { operationId: string };
type SavedSubmission = {
  version: 1;
  owner: string;
  attempt: Attempt | null;
  lastRequestId: CatalogRequestReceipt["requestId"] | null;
};
type Transport = {
  submit: (
    args: FunctionArgs<typeof api.catalog.requests.submit>,
  ) => Promise<CatalogRequestReceipt>;
  recover: (
    credential: string,
    operationId: string,
  ) => Promise<CatalogRequestReceipt | null>;
  read: (
    credential: string,
    requestId: CatalogRequestReceipt["requestId"],
  ) => Promise<CatalogRequestReceipt | null>;
};

export function submissionIssue(error: unknown) {
  const code = error instanceof ConvexError ? error.data : null;
  if (code === "customer_context_conflict") return "customer";
  if (code === "customer_context_unavailable") return "unavailable";
  if (code === "delivery_review_required") return "delivery";
  if (code === "bag_review_required" || code === "request_review_required")
    return "bag";
  if (code === "request_payment_invalid") return "payment";
  return "failed";
}
const rejected = new Set([
  "customer_context_conflict",
  "customer_context_unavailable",
  "invalid_customer_data",
  "request_invalid_registration",
  "bag_review_required",
  "delivery_review_required",
  "request_review_required",
  "request_payment_invalid",
  "request_invalid_operation",
  "request_operation_conflict",
  "request_protocol_unavailable",
  "catalog_checkout_closed",
  "catalog_checkout_online_required",
  "catalog_pix_online_required",
  "catalog_payment_in_progress",
]);

export class CheckoutSubmissionClient {
  private running = false;
  constructor(
    private readonly transport: Transport,
    private readonly storage: () => Pick<Storage, "getItem" | "setItem">,
    private readonly random: Pick<Crypto, "getRandomValues">,
    private readonly online: () => boolean,
  ) {}

  inspect(): SavedSubmission | null {
    const storage = this.storage();
    const owner = readCustomerContextCredential(storage);
    const text = storage.getItem(checkoutSubmissionStorageKey);
    if (!owner || !text) return null;
    const value: SavedSubmission = JSON.parse(text);
    if (value.version !== 1 || value.owner !== owner) return null;
    if (value.lastRequestId !== null && typeof value.lastRequestId !== "string")
      throw new Error("invalid_submission_cache");
    const a = value.attempt;
    if (
      a !== null &&
      (!a ||
        !/^[a-f0-9]{64}$/.test(a.operationId) ||
        !Number.isSafeInteger(a.expectedContextVersion) ||
        a.expectedContextVersion < 1 ||
        typeof a.bagQuoteId !== "string" ||
        typeof a.deliveryQuoteId !== "string" ||
        !Number.isSafeInteger(a.expectedTotalCents) ||
        a.expectedTotalCents < 0 ||
        !a.payment ||
        !["credit", "debit", "pix", "cash"].includes(a.payment.method) ||
        ![null, "exact", "change"].includes(a.payment.cashChange) ||
        (a.payment.cashTenderCents !== null &&
          !Number.isSafeInteger(a.payment.cashTenderCents)))
    )
      throw new Error("invalid_submission_cache");
    return value;
  }
  private assertOwner(owner: string) {
    if (readCustomerContextCredential(this.storage()) !== owner)
      throw new ConvexError("customer_context_unavailable");
  }
  private write(value: SavedSubmission) {
    this.assertOwner(value.owner);
    this.storage().setItem(checkoutSubmissionStorageKey, JSON.stringify(value));
  }
  private complete(
    owner: string,
    attempt: Attempt | null,
    receipt: CatalogRequestReceipt,
  ) {
    this.assertOwner(owner);
    const current = this.inspect();
    if (
      attempt &&
      current?.attempt?.operationId !== attempt.operationId &&
      current?.lastRequestId !== receipt.requestId
    )
      throw new Error("submission_cache_conflict");
    // Persist only the receipt identity; display always comes from the private server response.
    this.write({
      version: 1,
      owner,
      attempt: null,
      lastRequestId: receipt.requestId,
    });
    return receipt;
  }
  private async exclusive<T>(operation: () => Promise<T>) {
    if (this.running) throw new Error("submission_busy");
    this.running = true;
    try {
      if (!this.online()) throw new Error("submission_offline");
      return await operation();
    } finally {
      this.running = false;
    }
  }
  async load() {
    if (!this.inspect()) return null;
    return this.exclusive(async () => {
      const saved = this.inspect();
      if (!saved) return null;
      const receipt = saved.attempt
        ? await this.transport.recover(saved.owner, saved.attempt.operationId)
        : saved.lastRequestId
          ? await this.transport.read(saved.owner, saved.lastRequestId)
          : null;
      this.assertOwner(saved.owner);
      return receipt
        ? this.complete(saved.owner, saved.attempt, receipt)
        : null;
    });
  }
  async submit(input?: SubmissionInput) {
    return this.exclusive(async () => {
      const owner = readCustomerContextCredential(this.storage());
      if (!owner) throw new ConvexError("customer_context_unavailable");
      const old = this.inspect();
      let attempt = old?.attempt;
      if (!attempt) {
        if (!input) throw new Error("submission_review_required");
        attempt = {
          ...input,
          operationId: Array.from(
            this.random.getRandomValues(new Uint8Array(32)),
            (byte) => byte.toString(16).padStart(2, "0"),
          ).join(""),
        };
        // A failed local save prevents transmission: never send an unrecoverable attempt.
        this.write({
          version: 1,
          owner,
          attempt,
          lastRequestId: old?.lastRequestId ?? null,
        });
      } else {
        const recovered = await this.transport.recover(
          owner,
          attempt.operationId,
        );
        this.assertOwner(owner);
        if (recovered) return this.complete(owner, attempt, recovered);
      }
      try {
        const receipt = await this.transport.submit({
          ...attempt,
          credential: owner,
        });
        return this.complete(owner, attempt, receipt);
      } catch (error) {
        this.assertOwner(owner);
        if (
          error instanceof ConvexError &&
          typeof error.data === "string" &&
          rejected.has(error.data)
        ) {
          const current = this.inspect();
          if (current?.attempt?.operationId === attempt.operationId)
            this.write({ ...current, attempt: null });
        }
        // Network/unknown errors keep the exact attempt. No automatic offline replay.
        throw error;
      }
    });
  }
}
