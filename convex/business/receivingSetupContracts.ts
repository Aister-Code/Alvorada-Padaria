import { v, type Infer } from "convex/values";
import { basketFact } from "../operations/basketContracts";

export const receivingChannels = ["delivery", "counter", "table", "encomendas"] as const;
export const receivingMethods = ["cash", "pix", "credit", "debit"] as const;
export const receivingServices = ["cash", "pix", "terminal", "whatsapp", "fiscal"] as const;
export const receivingChannel = v.union(...receivingChannels.map((value) => v.literal(value)));
export const receivingMethod = v.union(...receivingMethods.map((value) => v.literal(value)));
export const receivingService = v.union(...receivingServices.map((value) => v.literal(value)));
export const channelPolicy = v.object({
  channel: receivingChannel,
  methods: v.array(receivingMethod),
  split: v.boolean(),
});
export const channelSettings = v.object({ ...channelPolicy.fields, appliedAt: v.optional(v.number()) });
export const bankDestination = v.object({
  bank: v.string(),
  holder: v.string(),
  document: v.string(),
  agency: v.string(),
  account: v.string(),
  pixKey: v.string(),
  sipag: v.string(),
  cielo: v.string(),
});
export const serviceSetup = v.object({
  service: receivingService,
  state: v.union(v.literal("tested"), v.literal("active"), v.literal("paused")),
  evidence: v.string(),
  fact: basketFact,
});
export type ChannelPolicy = Infer<typeof channelPolicy>;
export type ReceivingMethod = Infer<typeof receivingMethod>;
export type ReceivingService = Infer<typeof receivingService>;
export type BankDestination = Infer<typeof bankDestination>;
