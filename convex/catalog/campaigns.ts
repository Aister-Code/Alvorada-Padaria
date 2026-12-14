import { ConvexError, v } from "convex/values";
import { makeFunctionReference, paginationOptsValidator } from "convex/server";
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  requireManagerSession,
  resolveOperatorSession,
} from "../auth/sessionUtils";
import { isManagerRole } from "../auth/rolePermissions";
import { chatMediaSignature } from "../chat/nativeMedia";
import { allocateCents } from "../operations/accountingContracts";
import {
  campaignComboComponent,
  campaignDateStart,
  campaignDay,
  campaignDraft,
  campaignMediaLimit,
  campaignMime,
  campaignRunsOn,
  type CampaignMime,
} from "./campaignContracts";
import { resolveCampaignCombo, resolveCampaignComponent } from "./bagResolver";
import { currentReceipt } from "./requests";

const matriz = "matriz";
const units = [matriz, "filial-1"] as const;
const credential = { credential: v.string() };
const invalid = (message: string): never => {
  throw new ConvexError(message);
};
type LiveCombo = {
  version: number;
  totalCents: number;
  items: {
    productId: Id<"products">;
    name: string;
    quantity: number;
    details: string[];
  }[];
};
type LiveSlot = Doc<"catalogCampaigns">["slots"][number] & {
  campaignId: Id<"catalogCampaigns">;
  title: string;
  productId?: Id<"products">;
  combo?: LiveCombo;
};

async function managedUnits(ctx: QueryCtx, token: string) {
  const session = await resolveOperatorSession(ctx, token);
  if (!session || !isManagerRole(session.operator.role))
    return invalid("client_forbidden");
  return units.filter(
    (unit) => session.units.includes("*") || session.units.includes(unit),
  );
}

function readBoard(ctx: QueryCtx | MutationCtx) {
  return ctx.db
    .query("catalogCampaignBoards")
    .withIndex("by_unit", (q) => q.eq("unit", matriz))
    .unique();
}

function campaignsFor(ctx: QueryCtx | MutationCtx, unit: string) {
  return ctx.db
    .query("catalogCampaigns")
    .withIndex("by_unit", (q) => q.eq("unit", unit));
}

async function audit(
  ctx: MutationCtx,
  actor: Doc<"operators">,
  action: string,
  snapshot: unknown,
  campaignId?: Id<"catalogCampaigns">,
) {
  await ctx.db.insert("catalogCampaignEvents", {
    unit: matriz,
    actorId: actor._id,
    actorName: actor.name,
    at: Date.now(),
    action,
    snapshot: JSON.stringify(snapshot),
    ...(campaignId ? { campaignId } : {}),
  });
}

async function liveSlots(ctx: QueryCtx | MutationCtx) {
  const board = await readBoard(ctx);
  if (!board?.enabled) return { includeCover: false, slots: [] };
  const candidates = await ctx.db
    .query("catalogCampaigns")
    .withIndex("by_unit", (q) => q.eq("unit", matriz).eq("enabled", true))
    .collect();
  const slots = (
    await Promise.all(
      candidates
        .filter((row) => campaignRunsOn(row, campaignDay()))
        .map(async (row) => {
          if (!row.slots.some((slot) => slot.enabled)) return [];
          let combo: LiveCombo | undefined;
          if (row.combo) {
            try {
              const quote = await resolveCampaignCombo(ctx, row.combo);
              combo = {
                version: row.version,
                totalCents: quote.totalCents,
                items: quote.items.map((item) => ({
                  productId: item.productId,
                  name: item.name,
                  quantity: item.quantity,
                  details: [
                    item.option?.label,
                    item.legacySizeLabel,
                    item.upgrade?.name,
                    item.pizza?.border?.name,
                    ...item.complements.map((part) =>
                      part.operation === "removal"
                        ? `Sem ${part.name}`
                        : `${part.quantity} × ${part.name}`,
                    ),
                    ...(item.pizza?.flavors.flatMap((flavor) =>
                      flavor.removals.map(
                        (removal) => `${flavor.name} sem ${removal.name}`,
                      ),
                    ) ?? []),
                    item.note,
                  ].filter((detail): detail is string => Boolean(detail)),
                })),
              };
            } catch {
              return [];
            }
          } else {
            const product = row.productId
              ? await ctx.db.get(row.productId)
              : null;
            if (
              !product?.active ||
              !(await ctx.db.get(product.categoryId))?.active
            )
              return [];
          }
          return row.slots
            .filter((slot) => slot.enabled)
            .map<LiveSlot>((slot) => ({
              ...slot,
              campaignId: row._id,
              title: row.title,
              ...(combo ? { combo } : { productId: row.productId }),
            }));
        }),
    )
  )
    .flat()
    .sort((a, b) => a.position - b.position);
  return {
    includeCover: board.includeCover,
    slots: slots.slice(0, board.includeCover ? 2 : 3),
  };
}

export const storefront = query({
  args: { refresh: v.optional(v.number()) },
  handler: async (ctx) => {
    const { slots, includeCover } = await liveSlots(ctx);
    const frames = await Promise.all(
      slots.map(async (slot) => {
        const media = await ctx.db.get(slot.assetId);
        const url = media ? await ctx.storage.getUrl(media.storageId) : null;
        return media && media.unit === matriz && url
          ? { ...slot, url, video: media.mime.startsWith("video/") }
          : null;
      }),
    );
    return { includeCover, frames: frames.filter((frame) => frame !== null) };
  },
});

export const open = mutation({
  args: {
    campaignId: v.id("catalogCampaigns"),
    assetId: v.id("catalogCampaignAssets"),
    comboVersion: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { slots } = await liveSlots(ctx);
    const slot = slots.find(
      (item) =>
        item.campaignId === args.campaignId &&
        item.assetId === args.assetId &&
        item.combo?.version === args.comboVersion,
    );
    if (!slot) return null;
    return ctx.db.insert("catalogCampaignClicks", {
      unit: matriz,
      campaignId: slot.campaignId,
      assetId: slot.assetId,
      ...(slot.combo
        ? { comboVersion: slot.combo.version }
        : { productId: slot.productId }),
      at: Date.now(),
    });
  },
});

export const previewCombo = query({
  args: { ...credential, items: v.array(campaignComboComponent) },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, matriz);
    if (args.items.length > 40)
      return invalid("Limite de itens do combo atingido.");
    return Promise.all(
      args.items.map(async (item) => {
        try {
          const resolved = await resolveCampaignComponent(ctx, item);
          return {
            name: resolved.name,
            totalCents: resolved.totalCents,
            option: resolved.option?.label ?? resolved.legacySizeLabel,
          };
        } catch {
          return null;
        }
      }),
    );
  },
});

export const management = query({
  args: credential,
  handler: async (ctx, args) => {
    const available = await managedUnits(ctx, args.credential);
    const canManage = available.includes(matriz);
    const campaigns = (
      await Promise.all(
        available.map((unit) => campaignsFor(ctx, unit).collect()),
      )
    ).flat();
    const [board, assets, accounts] = canManage
      ? await Promise.all([
          readBoard(ctx),
          ctx.db
            .query("catalogCampaignAssets")
            .withIndex("by_unit", (q) => q.eq("unit", matriz))
            .order("desc")
            .collect(),
          ctx.db.query("financialAccounts").collect(),
        ])
      : ([null, [], []] as const);
    return {
      units: available,
      campaigns,
      canManage,
      board: board
        ? {
            enabled: board.enabled,
            includeCover: board.includeCover,
            version: board.version,
          }
        : { enabled: false, includeCover: false, version: 0 },
      assets: await Promise.all(
        assets.map(async (asset) => ({
          id: asset._id,
          name: asset.name,
          mime: asset.mime,
          url: await ctx.storage.getUrl(asset.storageId),
        })),
      ),
      accounts: accounts
        .filter((account) => account.kind === "expense")
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((account) => ({
          id: account._id,
          code: account.code,
          name: account.name,
          active: account.active,
        })),
    };
  },
});

export const setBoard = mutation({
  args: {
    ...credential,
    enabled: v.boolean(),
    includeCover: v.boolean(),
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, matriz);
    const previous = await readBoard(ctx);
    if ((previous?.version ?? 0) !== args.expectedVersion)
      return invalid("A vitrine mudou. Confira os dados e tente novamente.");
    const value = {
      unit: matriz,
      enabled: args.enabled,
      includeCover: args.includeCover,
      version: args.expectedVersion + 1,
    };
    if (previous) await ctx.db.patch(previous._id, value);
    else await ctx.db.insert("catalogCampaignBoards", value);
    await audit(ctx, actor, "Vitrine atualizada", value);
  },
});

export const save = mutation({
  args: {
    ...credential,
    id: v.optional(v.id("catalogCampaigns")),
    expectedVersion: v.number(),
    draft: v.object(campaignDraft),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, matriz);
    const current = args.id ? await ctx.db.get(args.id) : null;
    if ((args.id && !current) || (current && current.unit !== matriz))
      return invalid("client_forbidden");
    if ((current?.version ?? 0) !== args.expectedVersion)
      return invalid("A campanha mudou. Reabra para editar.");
    const draft = { ...args.draft, title: args.draft.title.trim() };
    if (!draft.title || draft.title.length > 80)
      return invalid("Informe um título de até 80 caracteres.");
    if (
      [draft.from, draft.to].some(
        (day) => day !== undefined && !Number.isFinite(campaignDateStart(day)),
      ) ||
      (draft.from && draft.to && draft.from > draft.to)
    )
      return invalid("Informe um período válido.");
    if (
      draft.slots.length > 3 ||
      new Set(draft.slots.map((slot) => slot.position)).size !==
        draft.slots.length ||
      draft.slots.some(
        (slot) =>
          ![1, 2, 3].includes(slot.position) ||
          !Number.isInteger(slot.seconds) ||
          slot.seconds < 4 ||
          slot.seconds > 15,
      )
    )
      return invalid("Use posições de 1 a 3 e tempos de 4 a 15 segundos.");
    if (draft.combo) {
      if (draft.productId) return invalid("Escolha Produto único ou Combo.");
      try {
        await resolveCampaignCombo(ctx, draft.combo);
      } catch {
        return invalid(
          "Confira a quantidade, as opções e o preço dos itens do combo.",
        );
      }
    } else {
      const product = draft.productId
        ? await ctx.db.get(draft.productId)
        : null;
      if (
        !product ||
        (draft.enabled &&
          (!product.active || !(await ctx.db.get(product.categoryId))?.active))
      )
        return invalid("Escolha um produto ativo para a campanha.");
    }
    if (draft.accountId) {
      const account = await ctx.db.get(draft.accountId);
      if (
        !account ||
        account.kind !== "expense" ||
        (!account.active && current?.accountId !== account._id)
      )
        return invalid("Escolha uma conta de despesa cadastrada.");
    }
    const selectedIds = [
      ...new Set([
        ...draft.slots.map((slot) => slot.assetId),
        draft.whatsapp,
        draft.instagram,
      ]),
    ].filter((id) => id !== undefined);
    for (const id of selectedIds) {
      const asset = await ctx.db.get(id);
      if (!asset || asset.unit !== matriz)
        return invalid("A mídia escolhida não está disponível.");
    }
    if (draft.enabled) {
      const reserving = new Set(
        draft.slots.filter((slot) => slot.enabled).map((slot) => slot.position),
      );
      const active = await ctx.db
        .query("catalogCampaigns")
        .withIndex("by_unit", (q) => q.eq("unit", matriz).eq("enabled", true))
        .collect();
      const conflict = active.some(
        (row) =>
          row._id !== args.id &&
          (!draft.from || !row.to || draft.from <= row.to) &&
          (!draft.to || !row.from || row.from <= draft.to) &&
          row.slots.some(
            (slot) => slot.enabled && reserving.has(slot.position),
          ),
      );
      if (conflict)
        return invalid(
          "Uma posição já está em uso por outra campanha no período.",
        );
    }
    const value = { ...draft, unit: matriz, version: args.expectedVersion + 1 };
    // Optional attributes must be explicitly removed when cleared on an existing campaign.
    const id = current?._id ?? (await ctx.db.insert("catalogCampaigns", value));
    if (current)
      await ctx.db.patch(id, {
        ...value,
        productId: draft.productId,
        combo: draft.combo,
        from: draft.from,
        to: draft.to,
        accountId: draft.accountId,
        whatsapp: draft.whatsapp,
        instagram: draft.instagram,
      });
    await audit(
      ctx,
      actor,
      current ? "Campanha atualizada" : "Campanha criada",
      value,
      id,
    );
    return id;
  },
});

export const allowUpload = internalQuery({
  args: credential,
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, matriz);
  },
});
export const storeUpload = internalMutation({
  args: {
    ...credential,
    name: v.string(),
    mime: campaignMime,
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, matriz);
    const id = await ctx.db.insert("catalogCampaignAssets", {
      unit: matriz,
      name: args.name,
      mime: args.mime,
      storageId: args.storageId,
      at: Date.now(),
    });
    await audit(ctx, actor, "Mídia salva", { assetId: id, name: args.name });
    return id;
  },
});
export const upload = action({
  args: {
    ...credential,
    name: v.string(),
    mime: campaignMime,
    chunks: v.array(v.bytes()),
  },
  handler: async (ctx, args): Promise<Id<"catalogCampaignAssets">> => {
    await ctx.runQuery(
      makeFunctionReference<"query", { credential: string }>(
        "catalog/campaigns:allowUpload",
      ),
      {
        credential: args.credential,
      },
    );
    const size = args.chunks.reduce(
      (total, chunk) => total + chunk.byteLength,
      0,
    );
    const name = args.name.trim().slice(0, 100);
    if (
      !name ||
      !size ||
      size > campaignMediaLimit ||
      args.chunks.length > 16 ||
      !chatMediaSignature(new Uint8Array(args.chunks[0]), args.mime)
    )
      return invalid("Envie uma imagem ou um vídeo válido de até 4 MB.");
    const storageId = await ctx.storage.store(
      new Blob(args.chunks, { type: args.mime }),
    );
    try {
      return await ctx.runMutation(
        makeFunctionReference<
          "mutation",
          {
            credential: string;
            name: string;
            mime: CampaignMime;
            storageId: Id<"_storage">;
          },
          Id<"catalogCampaignAssets">
        >("catalog/campaigns:storeUpload"),
        {
          credential: args.credential,
          name,
          mime: args.mime,
          storageId,
        },
      );
    } catch (error) {
      await ctx.storage.delete(storageId);
      throw error;
    }
  },
});

export const history = query({
  args: { ...credential, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, matriz);
    const page = await ctx.db
      .query("catalogCampaignEvents")
      .withIndex("by_unit", (q) => q.eq("unit", matriz))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...page,
      page: page.page.map((event) => ({
        id: event._id,
        action: event.action,
        actor: event.actorName,
        at: event.at,
        title:
          (JSON.parse(event.snapshot) as { title?: string; name?: string })
            .title ?? (JSON.parse(event.snapshot) as { name?: string }).name,
      })),
    };
  },
});

export const results = query({
  args: {
    ...credential,
    unit: v.string(),
    from: v.string(),
    to: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const available = await managedUnits(ctx, args.credential);
    if (
      args.unit === "all"
        ? !available.length
        : !available.some((unit) => unit === args.unit)
    )
      return invalid("client_forbidden");
    const from = campaignDateStart(args.from),
      end = campaignDateStart(args.to);
    if (!Number.isFinite(from) || !Number.isFinite(end) || from > end)
      return invalid("Informe um período válido.");
    // The public order flow currently produces attributed orders in Matriz.
    if (
      !available.includes(matriz) ||
      (args.unit !== "all" && args.unit !== matriz)
    )
      return { page: [], isDone: true, continueCursor: "" };
    const records = await ctx.db
      .query("orderFinancialRecords")
      .withIndex("by_unit_finalized_at", (q) =>
        q
          .eq("unit", matriz)
          .gte("finalized.at", from)
          .lt("finalized.at", end + 86_400_000),
      )
      .paginate(args.paginationOpts);
    const visible = await Promise.all(
      records.page.map(async (record) => {
        if (
          !record.finalized ||
          record.order.kind !== "catalog" ||
          !record.saleId
        )
          return [];
        const request = await ctx.db.get(record.order.requestId);
        if (
          !request?.campaignItems?.length ||
          request.cancelled ||
          request.unit !== record.unit
        )
          return [];
        const receipt = currentReceipt(request);
        const weights = receipt.bag.items.map((item) => item.totalCents);
        const goods = Math.min(
          weights.reduce((sum, cents) => sum + cents, 0),
          Math.max(0, receipt.totalCents - receipt.deliveryCents),
        );
        const netItems = allocateCents(goods, weights);
        const totals = new Map<Id<"catalogCampaigns">, number>();
        for (const attributed of request.campaignItems) {
          const index = receipt.bag.items.findIndex(
            (i) =>
              i.itemKey === attributed.itemKey &&
              i.productId === attributed.productId,
          );
          const cents = netItems[index] ?? 0;
          if (cents > 0)
            totals.set(
              attributed.campaignId,
              (totals.get(attributed.campaignId) ?? 0) + cents,
            );
        }
        return Array.from(totals, ([campaignId, cents]) => ({
          campaignId,
          cents,
          unit: record.unit,
          day: campaignDay(record.finalized!.at),
        }));
      }),
    );
    return { ...records, page: visible.flat() };
  },
});
