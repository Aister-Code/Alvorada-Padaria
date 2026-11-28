import { ConvexError } from "convex/values";
import type {
  CatalogCustomerData,
  CatalogCustomerSnapshot,
} from "@/convex/catalog/customerContextContracts";
import {
  getOrCreateCustomerContextCredential,
  readCustomerContextCredential,
} from "./customerContextCredential";

export type CustomerContextTransport = {
  read: (credential: string) => Promise<CatalogCustomerSnapshot | null>;
  open: (
    credential: string,
    data: CatalogCustomerData,
    legacyRuralCustomer: boolean,
  ) => Promise<CatalogCustomerSnapshot>;
  save: (
    credential: string,
    expectedVersion: number,
    data: CatalogCustomerData,
  ) => Promise<CatalogCustomerSnapshot>;
  revoke: (credential: string) => Promise<null>;
};

export function customerContextIssue(error: unknown) {
  if (error instanceof ConvexError) {
    if (error.data === "customer_context_conflict") return "conflict";
    if (error.data === "customer_context_unavailable") return "unavailable";
  }
  return "failed";
}

function normalizedData(data: CatalogCustomerData): CatalogCustomerData {
  return {
    contact: {
      name: data.contact.name.trim(),
      phone: data.contact.phone.trim(),
    },
    addresses: data.addresses.map((address) => ({
      id: address.id.trim(),
      logradouro: address.logradouro.trim(),
      numero: address.numero.trim(),
      bairro: address.bairro.trim(),
      complemento: address.complemento.trim(),
      referencia: address.referencia.trim(),
    })),
    selectedAddressId: data.selectedAddressId?.trim() ?? null,
  };
}

export class CustomerContextClient {
  private credential: string | null = null;
  private snapshot: CatalogCustomerSnapshot | null = null;
  private loaded = false;
  private running = false;
  private reviewRequired = false;

  constructor(
    private readonly transport: CustomerContextTransport,
    private readonly storage: () => Pick<Storage, "getItem" | "setItem">,
    private readonly random: Pick<Crypto, "getRandomValues">,
  ) {}

  private assertCredential() {
    if (readCustomerContextCredential(this.storage()) !== this.credential) {
      throw new ConvexError("customer_context_unavailable");
    }
  }

  private async exclusive<T>(operation: () => Promise<T>): Promise<T> {
    if (this.running) throw new Error("customer_context_busy");
    this.running = true;
    try {
      return await operation();
    } finally {
      this.running = false;
    }
  }

  async load(): Promise<CatalogCustomerSnapshot | null> {
    return this.exclusive(async () => {
      const credential = readCustomerContextCredential(this.storage());
      this.credential = credential;
      this.loaded = false;
      if (!credential) {
        this.snapshot = null;
        this.loaded = true;
        this.reviewRequired = false;
        return null;
      }
      const snapshot = await this.transport.read(credential);
      this.assertCredential();
      this.snapshot = snapshot;
      this.loaded = true;
      this.reviewRequired = false;
      return snapshot;
    });
  }

  async save(
    data: CatalogCustomerData,
    legacyRuralCustomer: boolean,
  ): Promise<CatalogCustomerSnapshot> {
    return this.exclusive(async () => {
      if (this.reviewRequired)
        throw new ConvexError("customer_context_conflict");
      const normalized = normalizedData(data);
      if (this.credential) this.assertCredential();
      const credential =
        this.credential ??
        getOrCreateCustomerContextCredential(this.storage(), this.random);
      if (this.credential !== credential) {
        this.credential = credential;
        this.loaded = false;
      }
      try {
        if (!this.loaded) {
          this.snapshot = await this.transport.read(credential);
          this.assertCredential();
          this.loaded = true;
          if (this.snapshot) {
            // Another tab may have created this context before this first save.
            this.reviewRequired = true;
            throw new ConvexError("customer_context_conflict");
          }
        }
        const snapshot = this.snapshot
          ? await this.transport.save(
              credential,
              this.snapshot.version,
              normalized,
            )
          : await this.transport.open(
              credential,
              normalized,
              legacyRuralCustomer,
            );
        this.assertCredential();
        if (
          JSON.stringify(normalizedData(snapshot)) !==
          JSON.stringify(normalized)
        ) {
          this.reviewRequired = true;
          throw new ConvexError("customer_context_conflict");
        }
        this.snapshot = snapshot;
        return snapshot;
      } catch (error) {
        if (customerContextIssue(error) === "conflict")
          this.reviewRequired = true;
        throw error;
      }
    });
  }

  async revoke(): Promise<void> {
    return this.exclusive(async () => {
      const credential =
        this.credential ?? readCustomerContextCredential(this.storage());
      if (!credential) return;
      this.credential = credential;
      this.assertCredential();
      await this.transport.revoke(credential);
      this.assertCredential();
      this.snapshot = null;
      this.loaded = false;
      this.reviewRequired = false;
    });
  }
}
