import { requireManagerSession } from "../auth/sessionUtils";
import { verifyPin } from "../auth/pins";
import { mutation, query } from "../_generated/server";
import { ConvexError, v } from "convex/values";
import {
  getMerchandisingProductKey,
  initialMerchandising,
  isValidMerchandising,
  merchandisingValidator,
} from "./merchandisingUtils";

export const initialAttendance = {
  contacts: [{ name: "Atendimento principal", phone: "5569992720689" }],
  activeIndex: 0,
};

// Public merchandising settings only, independent from contact configuration.
export const getMerchandising = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db
      .query("catalogAttendance")
      .withIndex("by_key", (q) => q.eq("key", "catalog"))
      .unique();
    return settings?.merchandising ?? initialMerchandising;
  },
});

export const saveMerchandising = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    operatorId: v.string(),
    pinHash: v.string(),
    merchandising: merchandisingValidator,
  },
  handler: async (ctx, args) => {
    const operator = await requireManagerSession(
      ctx,
      args.credential,
      args.unit,
    );
    if (
      args.unit !== "matriz" ||
      operator.operatorId !== args.operatorId ||
      !(await verifyPin(args.pinHash, operator.pinHash))
    ) {
      throw new ConvexError("Confirme o PIN de um gerente ativo para salvar.");
    }
    if (!isValidMerchandising(args.merchandising)) {
      throw new ConvexError(
        "Informe horários diferentes e até oito produtos sem repetição por período.",
      );
    }
    const products = await ctx.db
      .query("products")
      .withIndex("by_active", (q) => q.eq("active", true))
      .collect();
    const categories = await ctx.db
      .query("categories")
      .withIndex("by_active_order", (q) => q.eq("active", true))
      .collect();
    const categoryIds = new Set(categories.map((category) => category._id));
    const productKeys = new Set(
      products
        .filter((product) => categoryIds.has(product.categoryId))
        .map(getMerchandisingProductKey),
    );
    if (
      [
        ...args.merchandising.dayPriorityKeys,
        ...args.merchandising.nightPriorityKeys,
      ].some((key) => !productKeys.has(key))
    ) {
      throw new ConvexError("Selecione apenas produtos ativos do cardápio.");
    }
    const settings = await ctx.db
      .query("catalogAttendance")
      .withIndex("by_key", (q) => q.eq("key", "catalog"))
      .unique();
    const value = {
      merchandising: args.merchandising,
      updatedBy: operator.operatorId,
      updatedAt: new Date().toISOString(),
    };
    if (settings) await ctx.db.patch(settings._id, value);
    else
      await ctx.db.insert("catalogAttendance", {
        key: "catalog",
        ...initialAttendance,
        ...value,
      });
    return args.merchandising;
  },
});

// Public business contacts only; no operator or customer data is returned.
export const get = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db
      .query("catalogAttendance")
      .withIndex("by_key", (q) => q.eq("key", "catalog"))
      .unique();
    return settings
      ? { contacts: settings.contacts, activeIndex: settings.activeIndex }
      : initialAttendance;
  },
});

/** Only the saved, active contact of the public catalog is used for order support. */
export const supportPhone = query({
  args: {},
  handler: async (ctx) => {
    const settings = await ctx.db.query("catalogAttendance")
      .withIndex("by_key", q => q.eq("key", "catalog")).unique();
    const phone = settings?.contacts[settings.activeIndex]?.phone;
    return phone && /^[1-9]\d{7,14}$/.test(phone) ? phone : null;
  },
});

export const save = mutation({
  args: {
    credential: v.string(),
    unit: v.string(),
    operatorId: v.string(),
    pinHash: v.string(),
    contacts: v.array(v.object({ name: v.string(), phone: v.string() })),
    activeIndex: v.number(),
  },
  handler: async (ctx, args) => {
    const operator = await requireManagerSession(
      ctx,
      args.credential,
      args.unit,
    );
    if (
      args.unit !== "matriz" ||
      operator.operatorId !== args.operatorId ||
      !(await verifyPin(args.pinHash, operator.pinHash))
    ) {
      throw new ConvexError("Confirme o PIN de um gerente ativo para salvar.");
    }
    const contacts = args.contacts.map((contact) => ({
      name: contact.name.trim(),
      phone: contact.phone.replace(/[\s()+.-]/g, ""),
    }));
    if (
      contacts.length < 1 ||
      contacts.length > 3 ||
      !Number.isInteger(args.activeIndex) ||
      args.activeIndex < 0 ||
      args.activeIndex >= contacts.length
    ) {
      throw new ConvexError(
        "Cadastre de um a três contatos e selecione um contato ativo.",
      );
    }
    if (
      contacts.some(
        (contact) =>
          !contact.name ||
          contact.name.length > 60 ||
          !/^[1-9]\d{7,14}$/.test(contact.phone),
      )
    ) {
      throw new ConvexError(
        "Informe o nome e um número válido com país e DDD.",
      );
    }
    if (
      new Set(contacts.map((contact) => contact.phone)).size !== contacts.length
    ) {
      throw new ConvexError("Use um número diferente para cada contato.");
    }
    const settings = await ctx.db
      .query("catalogAttendance")
      .withIndex("by_key", (q) => q.eq("key", "catalog"))
      .unique();
    const value = {
      key: "catalog" as const,
      contacts,
      activeIndex: args.activeIndex,
      updatedBy: operator.operatorId,
      updatedAt: new Date().toISOString(),
    };
    if (settings) await ctx.db.patch(settings._id, value);
    else await ctx.db.insert("catalogAttendance", value);
    return { contacts, activeIndex: args.activeIndex };
  },
});
