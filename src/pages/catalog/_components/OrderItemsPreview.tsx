import {
  formatItemCount,
  formatItemQuantity,
} from "@/pages/catalog/_components/catalogQuantityPresentation";
import { useQuery } from "convex/react";
import { useState, type ReactNode } from "react";
import { useItemPreparationControls } from "../../operations/ItemPreparationReturn";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import type { BagResolvedItem } from "@/convex/catalog/bagContracts";
import { saleTotalCents } from "@/convex/catalog/saleQuantity";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { FinanceScope } from "../../operations/PaymentControl";
import { InlineOrderSection } from "./InlineOrderSection";
import { OperationalItemCard } from "./OperationalItemCard";
import { OrderItemCard } from "./OrderItemCard";
import { catalogReadingTextClassName } from "./CatalogChoicePrimitives";
import { OrderItemDetailLabel } from "./OrderItemDetailText";
import { useOrderCardControls } from "./OrderSummaryCard";
import {
  OperationalSaleReading,
  OperationalSaleReceipt,
  type OperationalSaleLine,
} from "./OperationalSaleReceipt";
import { OperationalRegisteredLineEditor } from "../../operations/OperationalRegisteredLineEditor";
import { presencialSaleLine } from "./presencialSaleLine";
import { recipe } from "@/convex/catalog/preparationRecipe";
import {
  orderItemNotePresentation,
  orderItemSectionParts,
} from "./orderItemSectionPresentation";

function configuredReceiptLine(
  item: BagResolvedItem,
  key = item.itemKey,
  highlightObservation = false,
): OperationalSaleLine {
  const prepared = recipe(item);
  return {
    key,
    name: item.pizza ? `Pizza ${item.pizza.size}` : item.name,
    description: item.pizza?.flavors.map((flavor) => flavor.name).join(" / "),
    quantity: item.quantity,
    saleUnit: item.saleUnit,
    unitCents: item.unitCents,
    totalCents: item.totalCents,
    ...orderItemNotePresentation([
      ...(highlightObservation ? [] : [item.note]),
      item.pizza ? null : prepared.size,
      prepared.border ? { label: "Borda:", text: prepared.border } : null,
      ...prepared.sections.flatMap(orderItemSectionParts),
      highlightObservation && item.note ? { label: "Observação:", text: item.note } : null,
    ]),
  };
}

type Scope = { credential: string; unit: string };
type CountProps = {
  actions?: ReactNode;
  count?: number;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: ReactNode;
};
type PresencialItem = FunctionReturnType<
  typeof api.venda.presencial.detail
>["itens"][number];
type TableItem = FunctionReturnType<
  typeof api.venda.mesas.detail
>["items"][number];
export type KnownOrderItem = {
  key?: string;
  name: string;
  quantity: number;
  note?: string;
  details?: readonly string[];
  configuration?: BagResolvedItem;
};
function quantityLabel(count?: number) {
  return count === undefined ? undefined : formatItemCount(count);
}
function LoadingItems() {
  return (
    <p role="status" className={catalogReadingTextClassName}>
      Carregando...
    </p>
  );
}

// InlineOrderSection mounts its children only after Pedido is opened. Each
// adapter uses the existing, authorized read for this queue, never a write.
export function CatalogOrderItemsSection({
  scope,
  requestId,
  count,
  ...section
}: {
  scope: { credential: string; unit?: string };
  requestId: Id<"catalogOrderRequests">;
} & CountProps) {
  return (
    <InlineOrderSection
      {...section}
      title="Pedido"
      summary={quantityLabel(count)}
    >
      <CatalogItems credential={scope.credential} requestId={requestId} />
      {section.children}
    </InlineOrderSection>
  );
}
function CatalogItems({
  credential,
  requestId,
}: {
  credential: string;
  requestId: Id<"catalogOrderRequests">;
}) {
  const card = useOrderCardControls();
  const data = useQuery(api.catalog.tracking.operatorDetail, {
    credential,
    unit: "matriz",
    mode: "atendimento",
    requestId,
  });
  const preparation = useItemPreparationControls(
    { credential, unit: "matriz", mode: "atendimento" },
    { kind: "catalog", requestId },
  );
  if (data === undefined) return <LoadingItems />;
  if (!data) return null;
  if (card?.cleanCounter)
    return (
      <>
        <OperationalSaleReceipt
          compact
          lines={data.receipt.bag.items.map((item) =>
            configuredReceiptLine(item, item.itemKey, card.receivedDeliverySummary),
          )}
          onEdit={(line) => card.editItem(line.key)}
        />
        {preparation.node}
      </>
    );
  return (
    <>
      {data.receipt.bag.items.map((item) => (
        <OperationalItemCard
          key={item.itemKey}
          item={item}
          showPrice
          onEdit={card ? () => card.editItem(item.itemKey) : undefined}
          actions={preparation.action(item.itemKey)}
        />
      ))}
      {preparation.node}
    </>
  );
}

export function PresencialOrderItemsSection({
  scope,
  pedidoId,
  count,
  ...section
}: { scope: Scope; pedidoId: Id<"pedidos"> } & CountProps) {
  return (
    <InlineOrderSection
      {...section}
      title="Pedido"
      summary={quantityLabel(count)}
    >
      <PresencialItems scope={scope} pedidoId={pedidoId} />
      {section.children}
    </InlineOrderSection>
  );
}
function PresencialItems({
  scope,
  pedidoId,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
}) {
  const controls = useOrderCardControls();
  const accountOpen = controls?.accountOpen;
  const cleanCounter = controls?.cleanCounter;
  const data = useQuery(api.venda.presencial.detail, { ...scope, pedidoId });
  const preparation = useItemPreparationControls(
    { ...scope, mode: "atendimento" },
    { kind: "presencial", pedidoId },
  );
  if (!data) return <LoadingItems />;
  if (accountOpen || cleanCounter)
    return (
      <>
        <CompactPresencialItems scope={scope} pedidoId={pedidoId} data={data} />
        {cleanCounter && preparation.node}
      </>
    );
  return (
    <>
      {data.observacoes && (
        <p className={catalogReadingTextClassName}>
          <OrderItemDetailLabel>Observação:</OrderItemDetailLabel>{" "}
          {data.observacoes}
        </p>
      )}
      {data.itens
        .filter((item) => item.status !== "cancelado")
        .map((item) => (
          <PresencialOrderItemCard
            key={item.id}
            item={item}
            onEdit={
              controls && !["pago", "cancelado"].includes(data.status)
                ? () => controls.editItem(item.id)
                : undefined
            }
            actions={preparation.action(item.id)}
          />
        ))}
      {preparation.node}
    </>
  );
}

function CompactPresencialItems({
  scope,
  pedidoId,
  data,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
  data: FunctionReturnType<typeof api.venda.presencial.detail>;
}) {
  const controls = useOrderCardControls();
  const [editing, setEditing] = useState<OperationalSaleLine | null>(null);
  const active = data.itens.filter((item) => item.status !== "cancelado");
  const selected = active.find((item) => item.id === editing?.key);
  return (
    <>
      {data.observacoes && !data.observacoes.startsWith("[TESTE DEC437]") && (
        <p className={`${catalogReadingTextClassName} py-3`}>
          {data.observacoes}
        </p>
      )}
      <OperationalSaleReceipt
        compact
        lines={active.map((item) =>
          presencialSaleLine(item, {
            compactCounter: controls?.cleanCounter === true,
            readOnly:
              controls?.cleanCounter === true &&
              ["pago", "cancelado"].includes(data.status),
          }),
        )}
        onEdit={
          controls?.cleanCounter
            ? (line) => controls.editItem(line.key)
            : setEditing
        }
      />
      {editing && (
        <OperationalRegisteredLineEditor
          scope={scope}
          pedidoId={pedidoId}
          line={editing}
          onClose={() => setEditing(null)}
          itemDetails={
            selected ? <PresencialOrderItemCard item={selected} /> : undefined
          }
        />
      )}
    </>
  );
}

/** The complete original note is read only when its contextual history opens. */
export function PresencialOrderObservation({
  scope,
  pedidoId,
}: {
  scope: Scope;
  pedidoId: Id<"pedidos">;
}) {
  const data = useQuery(api.venda.presencial.detail, { ...scope, pedidoId });
  if (!data?.observacoes) return null;
  return (
    <details className={catalogReadingTextClassName}>
      <summary className="min-h-11 py-2">Observação original do pedido</summary>
      <p className="whitespace-pre-wrap break-words">{data.observacoes}</p>
    </details>
  );
}

/** Snapshot projection shared by both the compact Pedido and its fallback. */
export function PresencialOrderItemCard({
  item,
  actions,
  onEdit,
}: {
  item: PresencialItem;
  actions?: ReactNode;
  onEdit?: () => void;
}) {
  if (item.configuration)
    return (
      <OperationalItemCard
        item={item.configuration}
        showPrice
        actions={actions}
        onEdit={onEdit}
      />
    );
  const snapshot = item.snapshot;
  const pizza = snapshot?.pizzaConfiguration;
  const additions = [
    ...(snapshot?.complements?.map(
      (value) =>
        `${formatItemQuantity(value.quantity)} ${value.itemNameSnapshot}`,
    ) ??
      item.adicionais?.map(
        (value) =>
          `${formatItemQuantity(value.quantidade)} ${value.nomeSnapshot}`,
      ) ??
      []),
    ...(snapshot?.upgrade ? [snapshot.upgrade.nameSnapshot] : []),
  ];
  return (
    <OrderItemCard
      actions={actions}
      onEdit={onEdit}
      name={item.nome}
      quantity={item.quantidade}
      totalCents={Math.round(item.subtotal * 100)}
      note={item.observacao ?? snapshot?.customerNote ?? ""}
      composition={
        snapshot?.productDescriptionSnapshot
          ? [{ description: snapshot.productDescriptionSnapshot }]
          : []
      }
      size={snapshot?.selectedOption?.label ?? pizza?.size}
      sizeLabel={
        snapshot?.selectedOption &&
        !["tamanho", "pizza_tamanho"].includes(
          snapshot.selectedOption.optionType,
        )
          ? "Opção"
          : "Tamanho"
      }
      sections={[
        ...(pizza
          ? [
              {
                label: pizza.secondFlavorNameSnapshot
                  ? `1ª metade · ${pizza.firstFlavorNameSnapshot}`
                  : pizza.firstFlavorNameSnapshot,
                additions: [],
                removals: [],
              },
              ...(pizza.secondFlavorNameSnapshot
                ? [
                    {
                      label: `2ª metade · ${pizza.secondFlavorNameSnapshot}`,
                      additions: [],
                      removals: [],
                    },
                  ]
                : []),
            ]
          : []),
        ...(additions.length ? [{ label: "", additions, removals: [] }] : []),
      ]}
    />
  );
}

export function TableOrderItemsSection({
  scope,
  id,
  count,
  ...section
}: { scope: Scope; id: Id<"presencialComandas"> } & CountProps) {
  return (
    <InlineOrderSection
      {...section}
      title="Pedido"
      summary={quantityLabel(count)}
    >
      <TableItems scope={scope} id={id} />
      {section.children}
    </InlineOrderSection>
  );
}
function TableItems({
  scope,
  id,
}: {
  scope: Scope;
  id: Id<"presencialComandas">;
}) {
  const card = useOrderCardControls();
  const data = useQuery(api.venda.mesas.detail, { ...scope, comandaId: id });
  const preparation = useItemPreparationControls(
    { ...scope, mode: "atendimento" },
    data?.pedidoId
      ? { kind: "presencial", pedidoId: data.pedidoId }
      : undefined,
  );
  if (!data) return <LoadingItems />;
  return (
    <>
      {data.items
        .filter((item) => item.status !== "cancelado")
        .map((item) => (
          <TableItemCard
            key={item.id}
            item={item}
            onEdit={
              card && !data.cancelled ? () => card.editItem(item.id) : undefined
            }
            actions={preparation.action(item.id)}
          />
        ))}
      {preparation.node}
    </>
  );
}
function TableItemCard({
  item,
  actions,
  onEdit,
}: {
  item: TableItem;
  actions?: ReactNode;
  onEdit?: () => void;
}) {
  if (item.configuration)
    return (
      <OperationalItemCard
        item={item.configuration}
        showPrice
        actions={actions}
        onEdit={onEdit}
      />
    );
  return (
    <OrderItemCard
      actions={actions}
      onEdit={onEdit}
      name={item.nome}
      quantity={item.quantidade}
      totalCents={Math.round(item.subtotal * 100)}
      note={item.observacao ?? ""}
      composition={
        item.snapshot?.productDescriptionSnapshot
          ? [{ description: item.snapshot.productDescriptionSnapshot }]
          : []
      }
      size={item.snapshot?.selectedOption?.label}
      sizeLabel={
        item.snapshot?.selectedOption &&
        ["tamanho", "pizza_tamanho"].includes(
          item.snapshot.selectedOption.optionType,
        )
          ? "Tamanho"
          : "Opção"
      }
      sections={[]}
    >
      {item.status === "cancelado" && (
        <p className={catalogReadingTextClassName}>Cancelado</p>
      )}
    </OrderItemCard>
  );
}

export function KnownOrderItemsSection({
  items,
  count,
  ...section
}: { items: readonly KnownOrderItem[] } & CountProps) {
  const card = useOrderCardControls();
  if (card?.deliveryStageSummary) {
    return <OperationalSaleReading lines={items.map((item, index) => {
      const key = item.key ?? String(index);
      return item.configuration ? configuredReceiptLine(item.configuration, key) : {
        key, name: item.name, quantity: item.quantity,
        description: item.details?.join(" · "), note: item.note,
      };
    })} />;
  }
  const quantity = count ?? items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <InlineOrderSection
      {...section}
      title="Pedido"
      summary={quantityLabel(quantity)}
    >
      {items.map((item, index) =>
        item.configuration ? (
          <OperationalItemCard
            key={item.key ?? index}
            item={item.configuration}
          />
        ) : (
          <OrderItemCard
            key={item.key ?? index}
            itemKey={item.key}
            name={item.name}
            quantity={item.quantity}
            note={item.note ?? ""}
            composition={(item.details ?? []).map((description) => ({
              description,
            }))}
            sections={[]}
          />
        ),
      )}
      {section.children}
    </InlineOrderSection>
  );
}

// Only commercial/assigned delivery callers use this read. Production and
// physical conference use KnownOrderItemsSection with their authorized data.
export function ChangesOrderItemsSection({
  scope,
  order,
  count,
  ...section
}: { scope: FinanceScope; order: BasketOrder } & CountProps) {
  const card = useOrderCardControls();
  if (scope.unit !== "matriz") return null;
  if (card?.deliveryStageSummary) {
    return <ChangedItems scope={{ ...scope, unit: "matriz" }} order={order} />;
  }
  return (
    <InlineOrderSection
      {...section}
      title="Pedido"
      summary={quantityLabel(count)}
    >
      <ChangedItems scope={{ ...scope, unit: "matriz" }} order={order} />
      {section.children}
    </InlineOrderSection>
  );
}
function ChangedItems({
  scope,
  order,
}: {
  scope: FinanceScope & { unit: "matriz" };
  order: BasketOrder;
}) {
  const card = useOrderCardControls();
  const data = useQuery(api.operations.changes.detail, { ...scope, order });
  const preparation = useItemPreparationControls(scope, order);
  if (!data) return <LoadingItems />;
  if (card?.cleanCounter) {
    const lines = data.items
      .filter((item) => item.quantity > 0)
      .map((item) => ({
        ...(item.configuration
          ? configuredReceiptLine(item.configuration, item.key)
          : { key: item.key, name: item.name, saleUnit: item.saleUnit, unitCents: item.unitCents, note: item.note }),
        quantity: item.quantity,
        totalCents: saleTotalCents(
          item.unitCents,
          item.quantity,
          item.configuration ? item.configuration.saleUnit : item.saleUnit,
        ),
        readOnly: data.cancelled,
      }));
    if (card.deliveryStageSummary) return <OperationalSaleReading lines={lines} />;
    return (
      <>
        <OperationalSaleReceipt compact lines={lines} onEdit={(line) => card.editItem(line.key)} />
        {preparation.node}
      </>
    );
  }
  return (
    <>
      {data.items.map((item) =>
        item.configuration ? (
          <OperationalItemCard
            key={item.key}
            item={item.configuration}
            showPrice
            onEdit={
              card && !data.cancelled
                ? () => card.editItem(item.key)
                : undefined
            }
            actions={preparation.action(item.key)}
          />
        ) : (
          <OrderItemCard
            key={item.key}
            itemKey={item.key}
            name={item.name}
            quantity={item.quantity}
            totalCents={
              item.quantity === 0
                ? 0
                : saleTotalCents(item.unitCents, item.quantity, item.saleUnit)
            }
            saleUnit={item.saleUnit}
            note={item.note}
            composition={[]}
            sections={[]}
            onEdit={
              card && !data.cancelled
                ? () => card.editItem(item.key)
                : undefined
            }
            actions={preparation.action(item.key)}
          />
        ),
      )}
      {preparation.node}
    </>
  );
}

type CatalogPreparationScope = Omit<
  FunctionArgs<typeof api.catalog.preparation.detail>,
  "orderId"
>;
export function CatalogPreparationItemsSection({
  scope,
  orderId,
  count,
  ...section
}: {
  scope: CatalogPreparationScope;
  orderId: Id<"catalogOperationalOrders">;
} & CountProps) {
  return (
    <InlineOrderSection
      {...section}
      title="Pedido"
      summary={quantityLabel(count)}
    >
      <CatalogPreparationItems scope={scope} orderId={orderId} />
      {section.children}
    </InlineOrderSection>
  );
}
function CatalogPreparationItems({
  scope,
  orderId,
}: {
  scope: CatalogPreparationScope;
  orderId: Id<"catalogOperationalOrders">;
}) {
  const data = useQuery(api.catalog.preparation.detail, { ...scope, orderId });
  const preparation = useItemPreparationControls(
    { credential: scope.credential, unit: scope.unit, mode: scope.mode },
    { kind: "catalogWork", orderId },
  );
  if (!data) return <LoadingItems />;
  return (
    <>
      {" "}
      {preparation.node}
      {data.items.map(({ product }) => (
        <OrderItemCard
          key={product.itemKey}
          actions={preparation.action(product.itemKey)}
          name={product.name}
          quantity={product.quantity}
          saleUnit={product.saleUnit}
          note={product.note}
          composition={product.compositions}
          size={product.size}
          sizeLabel={product.sizeLabel}
          border={product.border}
          sections={product.sections}
        />
      ))}
    </>
  );
}

type PresencialPreparationScope = Omit<
  FunctionArgs<typeof api.venda.presencialPreparation.detail>,
  "pedidoId"
>;
export function PresencialPreparationItemsSection({
  scope,
  pedidoId,
  count,
  ...section
}: {
  scope: PresencialPreparationScope;
  pedidoId: Id<"pedidos">;
} & CountProps) {
  return (
    <InlineOrderSection
      {...section}
      title="Pedido"
      summary={quantityLabel(count)}
    >
      <PresencialPreparationItems scope={scope} pedidoId={pedidoId} />
      {section.children}
    </InlineOrderSection>
  );
}
function PresencialPreparationItems({
  scope,
  pedidoId,
}: {
  scope: PresencialPreparationScope;
  pedidoId: Id<"pedidos">;
}) {
  const data = useQuery(api.venda.presencialPreparation.detail, {
    ...scope,
    pedidoId,
  });
  const preparation = useItemPreparationControls(
    {
      credential: scope.credential,
      unit: scope.unit,
      mode: scope.sector === "cozinha" ? "producao" : "atendimento",
    },
    { kind: "presencial", pedidoId },
  );
  if (!data) return <LoadingItems />;
  return (
    <>
      {preparation.node}
      {data.items.map((item) =>
        item.configuration ? (
          <OperationalItemCard
            key={item.id}
            item={item.configuration}
            actions={preparation.action(item.id)}
          />
        ) : (
          <OrderItemCard
            key={item.id}
            actions={preparation.action(item.id)}
            name={item.name}
            quantity={item.quantity}
            note={item.note}
            composition={
              item.description ? [{ description: item.description }] : []
            }
            size={item.option}
            sizeLabel={
              item.optionType &&
              ["tamanho", "pizza_tamanho"].includes(item.optionType)
                ? "Tamanho"
                : "Opção"
            }
            sections={
              item.additions.length || item.upgrade
                ? [
                    {
                      label: "Adicionais",
                      additions: [
                        ...item.additions,
                        ...(item.upgrade ? [item.upgrade] : []),
                      ],
                      removals: [],
                    },
                  ]
                : []
            }
          />
        ),
      )}
    </>
  );
}

export function BasketOrderItemsSection({
  scope,
  order,
  count,
  itemSummary,
  ...section
}: {
  scope: Scope;
  order: BasketOrder;
  itemSummary?: string;
} & CountProps) {
  return (
    <InlineOrderSection
      {...section}
      title="Pedido"
      summary={quantityLabel(count)}
    >
      <BasketItems scope={scope} order={order} itemSummary={itemSummary} />
      {section.children}
    </InlineOrderSection>
  );
}
function BasketItems({
  scope,
  order,
  itemSummary,
}: {
  scope: Scope;
  order: BasketOrder;
  itemSummary?: string;
}) {
  const data = useQuery(api.operations.fulfillment.detail, { ...scope, order });
  const preparation = useItemPreparationControls(
    { ...scope, mode: "separacao" },
    order,
  );
  if (data === undefined) return <LoadingItems />;
  // Historical manual basket controls can predate physical conference. Keep
  // their existing authorized item summary instead of consulting wider roles.
  if (!data)
    return itemSummary ? (
      <p className={catalogReadingTextClassName}>{itemSummary}</p>
    ) : null;
  return (
    <>
      {preparation.node}
      {data.items.map((item) => (
        <OrderItemCard
          key={item.key}
          actions={preparation.action(item.key)}
          name={item.name}
          quantity={item.quantity}
          note=""
          composition={item.details.map((description) => ({ description }))}
          sections={[]}
        />
      ))}
    </>
  );
}
