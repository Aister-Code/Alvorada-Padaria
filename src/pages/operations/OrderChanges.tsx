import { formatItemQuantity } from "@/pages/catalog/_components/catalogQuantityPresentation";
import { orderChangePresentation } from "./orderChangePresentation";
import { changeRequestTitle } from "@/convex/operations/changeRequestPresentation";
import {
  HistoryRecord,
  newestHistoryFirst,
  useCombinedHistory,
} from "./OperationalHistory";
import { EditIconButton } from "@/components/ui/EditIconButton";
import { useOrderCardControls } from "../catalog/_components/OrderSummaryCard";
import { OrderChangeCommunication } from "./OrderChangeCommunication";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionReturnType,
} from "convex/server";
import type * as ChangesApi from "@/convex/operations/changes";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import { api } from "@/convex/_generated/api";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { BagInput } from "@/convex/catalog/bagContracts";
import { Button } from "@/components/ui/button";
import { Banknote, EllipsisVertical, Plus } from "lucide-react";
import { OrderActionRow } from "../catalog/_components/OrderActionRow";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { OperationalDialog } from "../dashboard/_components/OperationalDialog";
import { OperationalActionsMenu } from "../dashboard/_components/OperationalActionsMenu";
import {
  catalogContactFieldClassName,
  CatalogContactFieldLabel,
} from "../catalog/_components/CatalogContactFields";
import {
  orderCardIconControlClassName,
  orderCardIconStrokeWidth,
} from "../catalog/_components/orderCardIconControl";
import { OperationalProductPicker } from "../catalog/_components/OperationalProductPicker";
import { OrderConfiguredItemEditor } from "../catalog/_components/OrderConfiguredItemEditor";
import { CatalogItemRemove } from "../catalog/_components/CatalogItemActions";
import {
  OperationalSaleReceipt,
  OperationalSaleLineDialog,
  type OperationalSaleLine,
} from "../catalog/_components/OperationalSaleReceipt";
import { recipe } from "@/convex/catalog/preparationRecipe";
import {
  orderItemNotePresentation,
  orderItemSectionParts,
} from "../catalog/_components/orderItemSectionPresentation";
import { NativeCancelledOrderItems } from "../catalog/_components/NativeCancelledOrderItems";
import { presencialSaleLine } from "../catalog/_components/presencialSaleLine";
import { OrderActivityRecords } from "../presencial/OrderActivityTimeline";
import { transferHistoryRef } from "./orderTransferReferences";
import { OperationalItemCard } from "../catalog/_components/OperationalItemCard";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import {
  isValidSaleQuantity,
  saleTotalCents,
  type SaleUnit,
} from "@/convex/catalog/saleQuantity";
import {
  catalogReadingTextClassName,
  catalogSectionTitleClassName,
  CatalogChoiceMarker,
  catalogChoiceRowClassName,
} from "../catalog/_components/CatalogChoicePrimitives";
import { clientRequestId, useClientRequests } from "../clientes/clientRequests";
import { formatPaymentCents as money } from "@/convex/operations/financeContracts";
import { PaymentControl, type FinanceScope } from "./PaymentControl";
import { OrderActionsMenu } from "./OrderActionsMenu";
import { OperationalCatalogLayer } from "../catalog/_components/OperationalCatalogLayer";
import { CatalogPanelHeader } from "../catalog/_components/CatalogPanelHeader";
import {
  operationalSaveErrorMessage as message,
  operationalSavedMessage,
} from "../catalog/_components/operationalFeedback";
import { cancellationOptionsRef } from "./cancellationReferences";
import {
  ManagerFilterSelect,
  SelectItem,
} from "../dashboard/_components/ManagerIssuePrimitives";
import type { Id } from "@/convex/_generated/dataModel";
import { formatRoleLabel } from "../dashboard/_lib/roleLabel";
import { RefundResultDetails } from "./RefundResultDetails";
import {
  OrderItemRemovalDialog,
  removalRequesterReason,
  type RemovalRequester,
} from "./OrderItemRemovalDialog";

type Details = FunctionReturnType<typeof api.operations.changes.detail>;
export type OrderChangeHistoryData = Details;
export type OrderChangeHistoryEvent = {
  kind: "changed" | "cancelled";
  actorName: string | null;
  timestamp: number;
};
type Save = ApiFromModules<{ changes: typeof ChangesApi }>["changes"]["save"];
const saveRef = makeFunctionReference<
  "mutation",
  Save["_args"],
  Save["_returnType"]
>("operations/changes:save");
type Review = ApiFromModules<{
  changes: typeof ChangesApi;
}>["changes"]["reviewPreview"];
const reviewRef = makeFunctionReference<
  "query",
  Review["_args"],
  Review["_returnType"]
>("operations/changes:reviewPreview");
type Scope = Omit<FinanceScope, "unit"> & { unit: "matriz" };
const panel =
  "space-y-3 rounded-[14px] border border-[#e6dfd5] bg-white p-3 dark:border-border/50 dark:bg-card";
const control = `min-h-11 ${catalogReadingTextClassName}`;
const decimal = (value: string) =>
  /^\d+(?:[.,]\d{1,2})?$/.test(value.trim())
    ? Math.round(Number(value.replace(",", ".")) * 100)
    : NaN;
const price = (value: number) => (value / 100).toFixed(2).replace(".", ",");
function ItemPriceActions({
  name,
  value,
  disabled,
  onApply,
}: {
  name: string;
  value: string;
  disabled: boolean;
  onApply: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);
  return (
    <OperationalActionsMenu
      title={editing ? "Alterar preço" : "Ações do item"}
      label="Ações do item"
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setEditing(false);
          setDraft(value);
          setInvalid(false);
        }
      }}
      trigger={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={orderCardIconControlClassName}
          disabled={disabled}
          aria-label="Ações do item"
        >
          <EllipsisVertical
            aria-hidden="true"
            className="size-5"
            strokeWidth={orderCardIconStrokeWidth}
          />
        </Button>
      }
    >
      {editing ? (
        <form
          aria-label="Alterar preço"
          className={`space-y-3 ${catalogReadingTextClassName}`}
          onSubmit={(event) => {
            event.preventDefault();
            if (disabled) return;
            const cents = decimal(draft);
            if (!Number.isSafeInteger(cents)) {
              setInvalid(true);
              return;
            }
            onApply(price(cents));
            setOpen(false);
          }}
        >
          <p className="font-semibold">{name}</p>
          <label className="grid gap-1.5">
            <CatalogContactFieldLabel>Preço unitário</CatalogContactFieldLabel>
            <input
              autoFocus
              className={catalogContactFieldClassName}
              inputMode="decimal"
              value={draft}
              disabled={disabled}
              aria-invalid={invalid || undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                setInvalid(false);
              }}
            />
          </label>
          {invalid && <p role="alert">Informe um preço válido.</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" className="min-h-11" disabled={disabled}>
              Aplicar preço
            </Button>
          </div>
        </form>
      ) : (
        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          className={`h-auto min-h-11 w-full justify-start gap-3 whitespace-normal py-3 text-left ${catalogReadingTextClassName}`}
          onClick={() => setEditing(true)}
        >
          <Banknote aria-hidden="true" className="size-5 shrink-0" />
          Alterar preço
        </Button>
      )}
    </OperationalActionsMenu>
  );
}
export function OrderChanges({
  scope,
  order,
  hideEditAction = false,
}: {
  scope: FinanceScope;
  order: BasketOrder;
  hideEditAction?: boolean;
}) {
  if (scope.unit !== "matriz") return null;
  return (
    <ChangesControl
      scope={{ ...scope, unit: "matriz" }}
      order={order}
      hideEditAction={hideEditAction}
    />
  );
}
function ChangesControl({
  scope,
  order,
  hideEditAction,
}: {
  scope: Scope;
  order: BasketOrder;
  hideEditAction: boolean;
}) {
  const data = useQuery(api.operations.changes.detail, { ...scope, order });
  const [editing, setEditing] = useState(false);
  if (!data) return <p role="status">Carregando alterações...</p>;
  const visibleChanges =
    hideEditAction || data.automaticPrices
      ? data.changes.filter((change) => change.state === "pending")
      : data.changes;
  return (
    <>
      {data.automaticPrices && (
        <ServiceItemDelivery scope={scope} order={order} />
      )}
      {!(hideEditAction && visibleChanges.length === 0) && (
        <section className={panel} aria-label="Alterações do pedido">
          <h3 className={catalogSectionTitleClassName}>Alterações do pedido</h3>
          {!data.cancelled && !hideEditAction && (
            <EditIconButton
              label="Editar pedido"
              onClick={() => setEditing(true)}
            />
          )}
          {data.cancelled && (
            <p className="font-bold text-red-700 dark:text-red-300">
              Pedido cancelado
            </p>
          )}
          {editing && (
            <OrderChangeEditor
              scope={scope}
              order={order}
              initial={data}
              current={data}
              onClose={() => setEditing(false)}
            />
          )}
          {visibleChanges.map((change) => (
            <Decision
              key={change._id}
              scope={scope}
              change={change}
              canAuthorize={data.canAuthorize}
            />
          ))}
        </section>
      )}
    </>
  );
}
/** Canonical action shared by counter/table order details; no whole-order delivery shortcut. */
function ServiceItemDelivery({
  scope,
  order,
}: {
  scope: FinanceScope;
  order: BasketOrder;
}) {
  const data = useQuery(api.operations.fulfillment.serviceDeliveryContext, {
    credential: scope.credential,
    unit: scope.unit,
    order,
  });
  const http = useClientRequests(),
    feedback = useCatalogOperationFeedback(),
    flight = useRef(false),
    intent = useRef<{ payload: string; operationId: string } | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function deliver() {
    if (!data?.items.length || flight.current) return;
    const payload = {
      credential: scope.credential,
      unit: scope.unit,
      order,
      keys: data.items.map((item) => item.key),
      expectedFingerprint: data.fingerprint,
    };
    const signature = JSON.stringify(payload);
    if (intent.current?.payload !== signature)
      intent.current = { payload: signature, operationId: clientRequestId() };
    flight.current = true;
    setBusy(true);
    setError("");
    try {
      await http.mutation(api.operations.fulfillment.deliverServiceItems, {
        ...payload,
        operationId: intent.current.operationId,
      });
      intent.current = null;
      feedback.show({ kind: "success", message: "Entrega registrada." });
    } catch {
      setError(
        "Pedido atualizado ou entrega indisponível. Confira os itens antes de tentar novamente.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      {feedback.node}
      {error && (
        <p role="alert" className={catalogReadingTextClassName}>
          {error}
        </p>
      )}
      {!!data?.items.length && (
        <section aria-label="Itens para entregar" className="space-y-3 py-3">
          <h3 className={catalogSectionTitleClassName}>A entregar</h3>
          <p className={catalogReadingTextClassName}>{data.summary}</p>
          <Button
            className={`${control} w-full font-bold`}
            disabled={busy}
            onClick={() => void deliver()}
          >
            {busy ? "Salvando..." : "Concluir e entregar"}
          </Button>
        </section>
      )}
    </>
  );
}
export function OrderChangeEditor({
  scope,
  order,
  initial,
  current,
  onClose,
  cancelAllInitially = false,
  initialAction = "edit",
  removeItemKey,
  initialItemKey,
  refundCredit,
  deliveryRevision = false,
}: {
  scope: Scope;
  order: BasketOrder;
  initial: Details;
  current: Details;
  onClose: () => void;
  cancelAllInitially?: boolean;
  initialAction?: "edit" | "add" | "remove";
  removeItemKey?: string;
  initialItemKey?: string;
  deliveryRevision?: boolean;
  refundCredit?: {
    recordId: Id<"orderFinancialRecords">;
    version: number;
    amountCents: number;
  };
}) {
  const feedback = useCatalogOperationFeedback();
  const card = useOrderCardControls();
  const convenienceOnly = deliveryRevision && initial.deliveryRevisionWindow === "convenience";
  const revisionClosed = deliveryRevision && !current.deliveryRevisionWindow;
  const [customerConfirmed, setCustomerConfirmed] = useState(false);
  const [requestedBy, setRequestedBy] = useState<RemovalRequester>("customer");
  const [communicationId, setCommunicationId] =
    useState<Id<"orderChanges"> | null>(null);
  const http = useClientRequests(),
    [lines, setLines] = useState(() =>
      initial.items.map((i) => ({
        key: i.key,
        name: i.name,
        quantity:
          cancelAllInitially || removeItemKey === i.key
            ? "0"
            : String(i.quantity),
        unit: price(i.unitCents),
        note: i.note,
        configurationInput: undefined as BagInput | undefined,
        saleUnit: i.configuration?.saleUnit ?? i.saleUnit,
      })),
    ),
    [additions, setAdditions] = useState<BagInput[]>([]),
    [showProducts, setShowProducts] = useState(
      initialAction === "add" && !cancelAllInitially,
    ),
    [additionPrices, setAdditionPrices] = useState<Record<string, string>>({}),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [expected, setExpected] = useState(initial.fingerprint),
    [cancelRequested, setCancelRequested] = useState(cancelAllInitially);
  const [responsibleId, setResponsibleId] = useState<string>();
  const [removingKey, setRemovingKey] = useState<string | null>(() => {
    const activeItems = initial.items.filter((item) => item.quantity > 0);
    return initialAction === "remove" &&
      initial.canRemoveItems &&
      initial.canCancelDirect &&
      activeItems.length === 1
      ? activeItems[0].key
      : null;
  });
  const removalContext = useRef<(() => void) | null>(null);
  const [removalRequesters, setRemovalRequesters] = useState<
    Record<string, RemovalRequester>
  >({});
  const [reviewSnapshot, setReviewSnapshot] = useState<
    Review["_returnType"] | null
  >(null);
  const [staging, setStaging] = useState(false),
    [reviewStarted, setReviewStarted] = useState(false);
  const cancellationReasonField = useRef<HTMLInputElement>(null);
  const products = useQuery(
    api.catalog.list.listProducts,
    additions.length || (convenienceOnly && showProducts) ? {} : "skip",
  );
  const productCategories = useQuery(api.catalog.list.listCategories, convenienceOnly && showProducts ? {} : "skip");
  const convenienceProductIds = convenienceOnly ? (products ?? []).filter((item) => {
    const category = productCategories?.find(({ _id }) => _id === item.categoryId);
    return category?.slug === "conveniencia" || (category?.slug === "bebidas" && item.origin === "revendido");
  }).map(({ _id }) => String(_id)) : undefined;
  const directEntry =
    !deliveryRevision && !cancelAllInitially &&
    initialAction === "edit" &&
    (initialItemKey
      ? Boolean(
          initial.items.find((item) => item.key === initialItemKey)
            ?.configuration,
        )
      : initial.items.length === 1 && Boolean(initial.items[0].configuration));
  const directItemKey =
    !deliveryRevision && !cancelAllInitially && initialAction === "edit"
      ? (initialItemKey ??
        (initial.items.length === 1 ? initial.items[0].key : null))
      : null;
  const [lineEditorKey, setLineEditorKey] = useState<string | null>(() =>
    directItemKey && !directEntry ? directItemKey : null,
  );
  const [selectedPrice, setSelectedPrice] = useState(() =>
    price(initial.items.find((i) => i.key === directItemKey)?.unitCents ?? 0),
  );
  const [configuring, setConfiguring] = useState<string | null>(() =>
    directEntry ? (initialItemKey ?? initial.items[0].key) : null,
  );
  const flight = useRef(false),
    mounted = useRef(true),
    pending = useRef<{ signature: string; id: string } | null>(null);
  const inclusion = useRef<{
    signature: string;
    lines: typeof lines;
    additions: BagInput[];
    prices: typeof additionPrices;
    preview?: Review["_returnType"];
  } | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const stale = expected !== current.fingerprint;
  const locked = busy || staging;
  const reviewing = !directItemKey || reviewStarted || additions.length > 0;
  const unitFor = (key: string): SaleUnit => {
    const item = current.items.find((item) => item.key === key);
    return (
      item?.configuration?.saleUnit ??
      item?.saleUnit ??
      lines.find((line) => line.key === key)?.saleUnit ??
      "unidade"
    );
  };
  const amount = (unitCents: number, quantity: number, unit?: SaleUnit) => {
    if (quantity === 0) return 0;
    try {
      return saleTotalCents(unitCents, quantity, unit);
    } catch {
      return NaN;
    }
  };
  const parsedQuantity = (value: string) =>
    Number(value.trim().replace(",", "."));
  const additionUnit = (input: BagInput): SaleUnit | undefined => {
    const resolved = reviewSnapshot?.items.find(
      (item) => item.key === input.itemKey,
    );
    if (resolved)
      return resolved.configuration?.saleUnit ?? resolved.saleUnit ?? "unidade";
    const product = products?.find(
      (product) => (product.documentKey ?? product._id) === input.productKey,
    );
    return product ? (product.saleUnit ?? "unidade") : undefined;
  };
  const subtotal =
    lines.reduce(
      (sum, i) =>
        sum +
        amount(decimal(i.unit), parsedQuantity(i.quantity), unitFor(i.key)),
      0,
    ) +
    additions.reduce(
      (sum, i) =>
        sum +
        (additionUnit(i)
          ? amount(
              decimal(additionPrices[i.itemKey]),
              i.quantity,
              additionUnit(i),
            )
          : NaN),
      0,
    );
  const active =
    lines.some((i) => parsedQuantity(i.quantity) > 0) || additions.length > 0;
  const cancelling = cancelRequested || !active;
  const removalReason = removalRequesterReason(
    Object.entries(removalRequesters)
      .filter(([key]) =>
        lines.some(
          (line) => line.key === key && parsedQuantity(line.quantity) === 0,
        ),
      )
      .map(([, requester]) => requester),
  );
  const changeReason = refundCredit
    ? "Crédito da devolução aplicado em produtos"
    : cancelling
      ? note.trim()
      : removalReason;
  const cancellingFromRemoval = Boolean(
    removingKey &&
    (reviewSnapshot?.items ?? initial.items).filter((item) => item.quantity > 0)
      .length === 1,
  );
  const routing = useQuery(
    cancellationOptionsRef,
    (cancelling || cancellingFromRemoval) && !current.canCancelDirect
      ? { credential: scope.credential, unit: scope.unit }
      : "skip",
  );
  const effectiveResponsible =
    responsibleId ?? routing?.routing?.responsible.operatorId;
  useEffect(() => {
    if (responsibleId === undefined && routing?.routing?.responsible.operatorId)
      setResponsibleId(routing.routing.responsible.operatorId);
  }, [responsibleId, routing?.routing?.responsible.operatorId]);
  const selectedResponsible = routing?.people?.find(
    (person) => person.id === effectiveResponsible,
  );
  const confirmOwnCancellation = Boolean(
    routing?.canConfigure &&
    selectedResponsible &&
    selectedResponsible.id === routing.actorId,
  );
  const saveLabel =
    (convenienceOnly ? current.canSaveConvenience : current.canSaveDirect) && !cancelling
      ? "Salvar alterações"
      : "Solicitar alteração";
  const total =
    reviewSnapshot?.totalCents ??
    (active
      ? Math.max(0, subtotal - current.discountCents) + current.deliveryCents
      : 0);
  const inputFor = (
    nextLines = lines,
    nextAdditions = additions,
    nextPrices = additionPrices,
  ): Save["_args"]["input"] => ({
    ...(refundCredit ? { refundCredit } : {}),
    ...(deliveryRevision ? { deliveryRevision: { requestedBy, customerConfirmed: true as const } } : {}),
    lines: nextLines.map((i) => ({
      key: i.key,
      quantity: parsedQuantity(i.quantity),
      unitCents: decimal(i.unit),
      note: i.note,
      ...(i.configurationInput && parsedQuantity(i.quantity) > 0
        ? {
            configurationInput: {
              ...i.configurationInput,
              itemKey: i.key,
              quantity: parsedQuantity(i.quantity),
              note: i.note,
            },
          }
        : {}),
    })),
    additions: nextAdditions,
    additionPrices: nextAdditions.map((i) => ({
      key: i.itemKey,
      unitCents: decimal(nextPrices[i.itemKey]),
    })),
  });
  async function stage(
    nextLines = lines,
    nextAdditions = additions,
    nextPrices = additionPrices,
    nextExpected = expected,
  ) {
    if (flight.current) throw new ConvexError("change_conflict");
    if (nextExpected !== current.fingerprint)
      throw new ConvexError("change_conflict");
    flight.current = true;
    setStaging(true);
    try {
      const snapshot = await http.query(reviewRef, {
        ...scope,
        order,
        input: inputFor(nextLines, nextAdditions, nextPrices),
        expectedFingerprint: nextExpected,
      });
      if (!mounted.current) return;
      if (snapshot.fingerprint !== nextExpected)
        throw new ConvexError("change_conflict");
      setLines(nextLines);
      setAdditions(nextAdditions);
      setAdditionPrices(nextPrices);
      setReviewSnapshot(snapshot);
      setCustomerConfirmed(false);
    } finally {
      flight.current = false;
      if (mounted.current) setStaging(false);
    }
  }
  async function submit(
    nextLines = lines,
    fromConfigured = false,
    operation?: {
      kind: "cancellation" | "removal" | "addition";
      additions: typeof additions;
      prices: typeof additionPrices;
      reason: string;
      preview?: Review["_returnType"];
    },
  ) {
    if (flight.current) return;
    const isCancellation = operation
      ? operation.kind === "cancellation"
      : cancelling;
    const isRemoval = operation?.kind === "removal";
    if (revisionClosed || (deliveryRevision && !isCancellation && !customerConfirmed)) return;
    const resolvedAdditionUnit = (item: BagInput) => {
      if (!operation?.preview) return additionUnit(item);
      const resolved = operation.preview.items.find(
        (row) => row.key === item.itemKey,
      );
      return resolved
        ? (resolved.configuration?.saleUnit ?? resolved.saleUnit ?? "unidade")
        : undefined;
    };
    const submitReason = operation?.reason ?? changeReason;
    if (isCancellation && !current.canCancelDirect && !selectedResponsible) {
      feedback.show({
        kind: "error",
        message: "Selecione uma pessoa autorizada para responder.",
      });
      return;
    }
    const input = inputFor(
      nextLines,
      operation?.additions ?? additions,
      operation?.prices ?? additionPrices,
    );
    if (isCancellation) delete input.deliveryRevision;
    if (
      input.lines.some(
        (i) =>
          (i.quantity !== 0 &&
            !isValidSaleQuantity(i.quantity, unitFor(i.key))) ||
          i.quantity < 0 ||
          i.quantity > 999 ||
          !Number.isSafeInteger(i.unitCents),
      ) ||
      input.additionPrices.some((i) => !Number.isSafeInteger(i.unitCents)) ||
      input.additions.some(
        (i) =>
          !resolvedAdditionUnit(i) ||
          !isValidSaleQuantity(i.quantity, resolvedAdditionUnit(i)),
      ) ||
      ((isCancellation || isRemoval) && submitReason.length < 3) ||
      submitReason.length > 500
    ) {
      if (fromConfigured) throw new ConvexError("change_invalid");
      feedback.show({
        kind: "error",
        message: isCancellation
          ? "Confira os valores e informe o motivo."
          : "Confira os valores.",
      });
      return;
    }
    const payload = {
        ...scope,
        order,
        input,
        expectedFingerprint: expected,
        reason: submitReason,
        ...(isCancellation && !current.canCancelDirect && effectiveResponsible
          ? { responsibleId: effectiveResponsible as Id<"operators"> }
          : {}),
      },
      signature = JSON.stringify(payload);
    if (stale && pending.current?.signature !== signature) {
      if (fromConfigured) throw new ConvexError("change_conflict");
      feedback.show({
        kind: "error",
        message: message(new ConvexError("change_conflict")),
      });
      return;
    }
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    if (!fromConfigured)
      feedback.show({ kind: "loading", message: "Salvando..." });
    try {
      const saved = await http.mutation(saveRef, {
        ...payload,
        operationId: pending.current.id,
      });
      if (saved.state === "rejected") throw new ConvexError("change_rejected");
      if (saved.state !== "approved" && saved.state !== "pending")
        throw new Error("operation_result_unconfirmed");
      pending.current = null;
      if (!mounted.current) {
        // The confirmed cancellation can remove this editor through the live
        // query before the mutation response reaches its caller.
        if (isCancellation || isRemoval || operation?.kind === "addition")
          onClose();
        return;
      }
      if (saved.state === "approved")
        feedback.show({
          kind: "success",
          message: isCancellation
            ? "Pedido cancelado."
            : isRemoval
              ? "Item excluído do pedido."
              : operationalSavedMessage,
        });
      else
        feedback.show({
          kind: "info",
          message: isCancellation
            ? `Cancelamento solicitado${selectedResponsible ? ` · ${selectedResponsible.name}` : ""}. Aguarda autorização.`
            : isRemoval
              ? "Exclusão enviada para autorização."
              : "Solicitação registrada. Aguarda autorização.",
        });
      if (saved.state === "approved" && !isCancellation) {
        if (removalContext.current) removalContext.current();
        else card?.revealPrimaryAction();
      }
      if (
        saved.state === "approved" &&
        saved.id &&
        !isCancellation &&
        !isRemoval &&
        operation?.kind !== "addition" &&
        initialAction === "edit"
      ) {
        setConfiguring(null);
        setLineEditorKey(null);
        setShowProducts(false);
        setCommunicationId(saved.id);
        return;
      }
      onClose();
    } catch (error) {
      if (fromConfigured) throw error;
      if (mounted.current)
        feedback.show({ kind: "error", message: message(error) });
    } finally {
      flight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const cancelOrder = () => {
    if (flight.current) return;
    setCancelRequested(true);
    setConfiguring(null);
    setLineEditorKey(null);
    setReviewSnapshot(null);
    setShowProducts(false);
    setLines((rows) => rows.map((i) => ({ ...i, quantity: "0" })));
    setAdditions([]);
    setAdditionPrices({});
    setResponsibleId(undefined);
  };
  const includeProducts = async (items: BagInput[]) => {
    if (!mounted.current) return;
    if (flight.current) throw new ConvexError("change_conflict");
    if (initialAction === "add" && !reviewStarted) {
      // A lost response must replay the exact operation, including addition keys.
      // The picker assigns fresh transient keys each time it rebuilds its input.
      const signature = JSON.stringify(
        items.map((item) => ({ ...item, itemKey: "" })),
      );
      if (inclusion.current?.signature !== signature) {
        if (pending.current) throw new ConvexError("change_conflict");
        const unique = items.map((item) => ({
          ...item,
          itemKey: `addition:${clientRequestId()}`,
        }));
        inclusion.current = {
          signature,
          lines,
          additions: [...additions, ...unique],
          prices: {
            ...additionPrices,
            ...Object.fromEntries(
              unique.map((item) => [
                item.itemKey,
                price(item.expectedUnitCents),
              ]),
            ),
          },
        };
      }
      const intent = inclusion.current;
      if (!intent.preview) {
        if (stale) throw new ConvexError("change_conflict");
        flight.current = true;
        setStaging(true);
        try {
          const snapshot = await http.query(reviewRef, {
            ...scope,
            order,
            input: inputFor(intent.lines, intent.additions, intent.prices),
            expectedFingerprint: expected,
          });
          if (snapshot.fingerprint !== expected)
            throw new ConvexError("change_conflict");
          intent.preview = snapshot;
        } finally {
          flight.current = false;
          if (mounted.current) setStaging(false);
        }
      }
      if (!mounted.current) return;
      await submit(intent.lines, true, {
        kind: "addition",
        additions: intent.additions,
        prices: intent.prices,
        reason: refundCredit ? "Crédito da devolução aplicado em produtos" : "",
        preview: intent.preview,
      });
      return;
    }
    const unique = items.map((i) => ({
      ...i,
      itemKey: `addition:${clientRequestId()}`,
    }));
    const nextPrices = {
      ...additionPrices,
      ...Object.fromEntries(
        unique.map((i) => [i.itemKey, price(i.expectedUnitCents)]),
      ),
    };
    await stage(lines, [...additions, ...unique], nextPrices);
    if (!mounted.current) return;
    setReviewStarted(true);
    setConfiguring(null);
    setLineEditorKey(null);
    feedback.show({ kind: "info", message: "Item incluído na edição." });
    setShowProducts(false);
  };
  const closeProducts = () => {
    if (flight.current) return;
    if (initialAction === "add" && !reviewStarted && !configuring) onClose();
    else setShowProducts(false);
  };
  const reviewItems = reviewSnapshot?.items ?? initial.items;
  const receiptLines: OperationalSaleLine[] = reviewItems
    .filter((item) => item.quantity > 0)
    .map((item) => {
      const configuration = item.configuration;
      const prepared =
        configuration && Array.isArray(configuration.complements)
          ? recipe(configuration)
          : null;
      const notes = [
        item.note,
        configuration?.pizza ? null : prepared?.size,
        prepared?.border ? { label: "Borda:", text: prepared.border } : null,
        ...(prepared?.sections.flatMap(orderItemSectionParts) ?? []),
      ];
      return {
        key: item.key,
        name: configuration?.pizza
          ? `Pizza ${configuration.pizza.size}`
          : item.name,
        description: configuration?.pizza?.flavors
          ?.map((flavor) => flavor.name)
          .join(" / "),
        quantity: item.quantity,
        saleUnit: configuration?.saleUnit ?? item.saleUnit,
        unitCents: item.unitCents,
        totalCents: amount(
          item.unitCents,
          item.quantity,
          configuration?.saleUnit ?? item.saleUnit,
        ),
        ...orderItemNotePresentation(notes),
      };
    });
  const selectedKey = removingKey ?? configuring ?? lineEditorKey;
  const selected = reviewItems.find((item) => item.key === selectedKey);
  const selectedLine = receiptLines.find((item) => item.key === selectedKey);
  const selectedAddition = additions.find(
    (item) => item.itemKey === selectedKey,
  );
  const canRemoveSelected = Boolean(
    selectedAddition ||
    (!convenienceOnly && current.canRemoveItems &&
      (receiptLines.length > 1 || current.canCancelDirect)),
  );
  const priceActions = selected && !deliveryRevision && !current.automaticPrices && (
    <ItemPriceActions
      key={selected.key}
      name={selected.name}
      value={selectedPrice}
      disabled={locked || stale}
      onApply={setSelectedPrice}
    />
  );
  function editLine(key: string) {
    if (locked || stale) return;
    if (convenienceOnly && !additions.some((item) => item.itemKey === key)) return;
    const item = reviewItems.find((item) => item.key === key);
    if (!item) return;
    setSelectedPrice(price(item.unitCents));
    if (item.configuration) setConfiguring(key);
    else setLineEditorKey(key);
  }
  async function saveSimple(quantity: number, itemNote: string) {
    if (!selected || !Number.isSafeInteger(decimal(selectedPrice)))
      throw new ConvexError("change_invalid");
    const nextLines = lines.map((line) =>
      line.key === selected.key
        ? {
            ...line,
            quantity: String(quantity),
            note: itemNote,
            unit: selectedPrice,
          }
        : line,
    );
    if (!reviewing) await submit(nextLines, true);
    else {
      await stage(nextLines);
      setLineEditorKey(null);
    }
  }
  async function removeSelected(requester: RemovalRequester) {
    if (!selected) return;
    const nextLines = lines.map((line) =>
      line.key === selected.key ? { ...line, quantity: "0" } : line,
    );
    const nextAdditions = additions.filter(
      (item) => item.itemKey !== selected.key,
    );
    const nextPrices = { ...additionPrices };
    delete nextPrices[selected.key];
    if (receiptLines.length === 1) {
      if (deliveryRevision && !selectedAddition) {
        setRemovingKey(null);
        setLineEditorKey(null);
        setConfiguring(null);
        setShowProducts(true);
        feedback.show({ kind: "info", message: "Adicione o substituto antes de retirar o último item." });
        return;
      }
      await submit(nextLines, true, {
        kind: "cancellation",
        additions: nextAdditions,
        prices: nextPrices,
        reason: removalRequesterReason([
          ...Object.entries(removalRequesters)
            .filter(([key]) =>
              nextLines.some(
                (line) =>
                  line.key === key && parsedQuantity(line.quantity) === 0,
              ),
            )
            .map(([, value]) => value),
          requester,
        ]),
      });
      return;
    }
    const restoreContext = card?.captureItemRemoval(
      selected.key,
      receiptLines
        .filter((line) => line.key !== selected.key)
        .map((line) => line.key),
    );
    if (initialAction === "remove" && !reviewStarted) {
      removalContext.current = restoreContext ?? (() => {});
      await submit(nextLines, true, {
        kind: "removal",
        additions: nextAdditions,
        prices: nextPrices,
        reason: removalRequesterReason([requester]),
      });
      return;
    }
    await stage(nextLines, nextAdditions, nextPrices);
    removalContext.current = restoreContext ?? (() => {});
    setRemovalRequesters((values) => ({
      ...values,
      [selected.key]: requester,
    }));
    if (deliveryRevision) setRequestedBy(requester);
    setReviewStarted(true);
    setLineEditorKey(null);
    setConfiguring(null);
    setRemovingKey(null);
  }
  async function rebase() {
    const nextLines = current.items.map(
      (item) =>
        lines.find((line) => line.key === item.key) ?? {
          key: item.key,
          name: item.name,
          quantity: cancelRequested ? "0" : String(item.quantity),
          unit: price(item.unitCents),
          note: item.note,
          configurationInput: undefined,
          saleUnit: item.configuration?.saleUnit ?? item.saleUnit,
        },
    );
    try {
      await stage(nextLines, additions, additionPrices, current.fingerprint);
      if (!mounted.current) return;
      setExpected(current.fingerprint);
      pending.current = null;
      inclusion.current = null;
      if (selectedKey && !nextLines.some((line) => line.key === selectedKey)) {
        setConfiguring(null);
        setLineEditorKey(null);
        setReviewStarted(true);
      }
    } catch (error) {
      feedback.show({ kind: "error", message: message(error) });
    }
  }
  const conflictControl = stale && (
    <div>
      <p role="alert">Pedido alterado. Revise antes de salvar.</p>
      <Button
        type="button"
        variant="outline"
        className={control}
        disabled={locked}
        onClick={() => void rebase()}
      >
        Revisar dados atuais
      </Button>
    </div>
  );
  const cancellationResponsibleControl = (
    <>
      {!current.canCancelDirect &&
        (routing ? (
          <fieldset disabled={busy} className="min-w-0">
            <ManagerFilterSelect
              label="Responsável pelo cancelamento"
              value={effectiveResponsible ?? "unavailable"}
              onChange={(id) => {
                setResponsibleId(id);
                requestAnimationFrame(() =>
                  cancellationReasonField.current?.focus(),
                );
              }}
            >
              {!routing.people.length && (
                <SelectItem value="unavailable">
                  Nenhum responsável disponível
                </SelectItem>
              )}
              {effectiveResponsible && !selectedResponsible && (
                <SelectItem value={effectiveResponsible} disabled>
                  Responsável indisponível
                </SelectItem>
              )}
              {routing.people.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.name} · {formatRoleLabel(person.role)}
                </SelectItem>
              ))}
            </ManagerFilterSelect>
          </fieldset>
        ) : (
          <p role="status" className={catalogReadingTextClassName}>
            Carregando responsáveis...
          </p>
        ))}
    </>
  );
  const editorActions = !convenienceOnly && (
    <OrderActionsMenu
      scope={scope}
      order={order}
      editing
      disabled={locked}
      onCancelOrder={cancelOrder}
    />
  );
  const saveAction = (
    <Button
      type="button"
      className={`${control} h-auto w-full whitespace-normal py-2`}
      disabled={
        locked ||
        revisionClosed ||
        (deliveryRevision && !cancelling && (!customerConfirmed || !reviewSnapshot)) ||
        (stale && !pending.current) ||
        (cancelling && !current.canCancelDirect && !selectedResponsible)
      }
      onClick={() => void submit()}
    >
      {busy
        ? "Salvando..."
        : cancelling
          ? current.canCancelDirect || confirmOwnCancellation
            ? "Cancelar pedido"
            : "Solicitar cancelamento"
          : saveLabel}
    </Button>
  );
  if (communicationId)
    return (
      <OrderChangeCommunication
        scope={scope}
        order={order}
        changeId={communicationId}
        onClose={() => {
          card?.retainDetails();
          card?.revealHeading();
          onClose();
        }}
      />
    );
  return (
    <>
      <OperationalDialog
        open={
          initialAction === "remove" &&
          !reviewStarted &&
          (receiptLines.length > 1 || !removingKey)
        }
        title="Remover item"
        onClose={onClose}
        busy={locked || Boolean(removingKey)}
        compact
      >
        <div className="min-w-0 space-y-1">
          {receiptLines.map((line) => {
            const disabled =
              locked ||
              stale ||
              !current.canRemoveItems ||
              (receiptLines.length === 1 && !current.canCancelDirect);
            return (
              <button
                key={line.key}
                type="button"
                aria-label={`Selecionar ${line.name} para remoção`}
                aria-pressed={removingKey === line.key}
                disabled={disabled}
                onClick={() => setRemovingKey(line.key)}
                className={`${catalogChoiceRowClassName} flex w-full items-center gap-3 disabled:opacity-50 ${catalogReadingTextClassName}`}
              >
                <CatalogChoiceMarker
                  active={removingKey === line.key}
                  disabled={disabled}
                />
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatItemQuantity(line.quantity, line.saleUnit)}
                </span>
                <span className="min-w-0 break-words font-semibold">
                  {line.name}
                  {line.description ? ` · ${line.description}` : ""}
                </span>
              </button>
            );
          })}
        </div>
      </OperationalDialog>
      <OperationalDialog
        open={
          !configuring &&
          !lineEditorKey &&
          !showProducts &&
          !(initialAction === "remove" && !reviewStarted)
        }
        title={
          cancelling
            ? current.canCancelDirect || confirmOwnCancellation
              ? "Cancelar pedido"
              : "Solicitar cancelamento"
            : convenienceOnly ? "Adicionar conveniência" : "Editar pedido"
        }
        onClose={onClose}
        busy={locked}
        compact={!cancelling}
        navigation={
          !cancelling
            ? {
                backLabel: "Voltar para o pedido",
                identifier: initial.number,
                subtitle: initial.customer,
                actions: editorActions,
              }
            : undefined
        }
        footer={
          <div className="space-y-3">
            {deliveryRevision && !cancelling && (
              <div className={catalogReadingTextClassName}>
                <p className="flex justify-between gap-2"><span>Total anterior</span><span>{money(initial.totalCents)}</span></p>
                {Number.isSafeInteger(total) && total !== initial.totalCents && (
                  <p className="flex justify-between gap-2">
                    <span>{total > initial.totalCents ? "A mais" : "A menos"}</span>
                    <span>{money(Math.abs(total - initial.totalCents))}</span>
                  </p>
                )}
              </div>
            )}
            <p
              className={`flex flex-wrap justify-between gap-2 font-bold ${catalogReadingTextClassName}`}
            >
              {deliveryRevision ? "Novo total" : "Total previsto:"}{" "}
              <span>
                {Number.isSafeInteger(total)
                  ? money(total)
                  : "Confira os valores"}
              </span>
            </p>
            {deliveryRevision && !cancelling && (
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={customerConfirmed}
                  disabled={locked || !reviewSnapshot || revisionClosed}
                  onChange={(event) => setCustomerConfirmed(event.target.checked)}
                  className="size-4 shrink-0 accent-primary"
                />
                Cliente confirmou os itens e o total
              </label>
            )}
            {cancelling ? (
              saveAction
            ) : (
              <OrderActionRow
                secondary={
                  <Button
                    type="button"
                    variant="contextual"
                    className="font-semibold"
                    disabled={locked || stale || revisionClosed}
                    aria-label="Adicionar produto"
                    onClick={() => setShowProducts(true)}
                  >
                    <Plus aria-hidden="true" />
                    <span className="min-w-0">{convenienceOnly ? "Escolher item" : "Adicionar itens"}</span>
                  </Button>
                }
                primary={saveAction}
              />
            )}
          </div>
        }
      >
        {revisionClosed && <p role="alert">A conferência foi concluída. Atualize a ficha para continuar.</p>}
        {deliveryRevision && !cancelling && (
          <label className="mb-2 flex flex-wrap items-center justify-between gap-2">
            Solicitado por
            <select className={control} value={requestedBy} disabled={locked}
              onChange={(event) => {
                setRequestedBy(event.target.value === "establishment" ? "establishment" : "customer");
                setCustomerConfirmed(false);
              }}>
              <option value="customer">Cliente</option>
              <option value="establishment">Estabelecimento</option>
            </select>
          </label>
        )}
        {cancelling && (
          <p className={catalogReadingTextClassName}>
            Pedido {initial.number} · {initial.customer}
          </p>
        )}
        {cancelRequested && (
          <div className={panel}>
            {current.items.map((item) => (
              <p key={item.key} className={catalogReadingTextClassName}>
                {formatItemQuantity(item.quantity, item.saleUnit)} {item.name}
              </p>
            ))}
          </div>
        )}
        {!cancelRequested && (
          <>
            {cancelling && (
              <div className="flex justify-end">{editorActions}</div>
            )}
            <OperationalSaleReceipt
              compact
              hideLastDivider
              lines={receiptLines}
              onEdit={convenienceOnly ? undefined : (line) => editLine(line.key)}
              disabled={locked || stale}
            />
          </>
        )}
        {cancelling && (
          <p className={`${catalogReadingTextClassName} font-bold`}>
            Valor do pedido: {money(current.totalCents)}
          </p>
        )}
        {cancelling && (
          <div className="space-y-3">
            {cancellationResponsibleControl}
            <label
              data-cancellation-reason
              className={`block space-y-2 rounded-lg border border-primary/30 bg-[#fff1e8] p-3 text-[#26281f] dark:bg-[var(--surface-expanded)] dark:text-[#f7f2ec] ${catalogReadingTextClassName}`}
            >
              <span className="block font-bold">Motivo do cancelamento</span>
              <Input
                ref={cancellationReasonField}
                className={`${control} bg-background`}
                minLength={3}
                required
                maxLength={500}
                value={note}
                disabled={busy}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>
        )}
        {conflictControl}
      </OperationalDialog>
      {lineEditorKey && selectedLine && (
        <OperationalSaleLineDialog
          key={lineEditorKey}
          line={{ ...selectedLine, unitCents: decimal(selectedPrice) }}
          disabled={
            locked || Boolean(removingKey) || (stale && !pending.current)
          }
          saveLabel={reviewing ? "Salvar" : saveLabel}
          onClose={() => (!reviewing ? onClose() : setLineEditorKey(null))}
          onSave={saveSimple}
          onRemove={
            canRemoveSelected
              ? async () => setRemovingKey(selectedKey)
              : undefined
          }
          removalLabel="Excluir item"
          headerActions={priceActions}
        >
          {conflictControl}
          {editorActions}
        </OperationalSaleLineDialog>
      )}
      {configuring && selected && (
        <OrderConfiguredItemEditor
          scope={scope}
          order={order}
          itemKey={configuring}
          previewDraft={
            selectedAddition && selected.configuration
              ? {
                  input: selectedAddition,
                  productId: selected.configuration.productId,
                  pizzaKind: selected.configuration.pizza?.kind ?? null,
                  fingerprint: expected,
                  canSaveDirect: current.canSaveDirect,
                  unitCents: selected.unitCents,
                }
              : undefined
          }
          expectedFingerprint={expected}
          draftInput={
            lines.find((line) => line.key === configuring)?.configurationInput
          }
          quantity={parsedQuantity(
            lines.find((line) => line.key === configuring)?.quantity ??
              String(selectedAddition?.quantity ?? selected.quantity),
          )}
          note={
            lines.find((line) => line.key === configuring)?.note ??
            selectedAddition?.note ??
            selected.note
          }
          busy={locked || Boolean(removingKey)}
          unitCents={decimal(selectedPrice)}
          saveLabel={reviewing ? "Salvar alterações" : saveLabel}
          headerActions={
            canRemoveSelected || priceActions ? (
              <>
                {canRemoveSelected && (
                  <CatalogItemRemove
                    name={selected.name}
                    locked={locked || stale}
                    onRemove={() => setRemovingKey(configuring)}
                  />
                )}
                {priceActions}
              </>
            ) : undefined
          }
          actions={conflictControl}
          onClose={() => (!reviewing ? onClose() : setConfiguring(null))}
          onSave={async (input, fingerprint, summary) => {
            if (flight.current) return;
            if (fingerprint !== expected)
              throw new ConvexError("change_conflict");
            if (selectedAddition) {
              const next =
                summary?.configurationChanged === false
                  ? {
                      ...selectedAddition,
                      quantity: input.quantity,
                      note: input.note,
                    }
                  : { ...input, itemKey: selectedAddition.itemKey };
              const unit =
                summary?.configurationChanged === false
                  ? selectedPrice
                  : price(input.expectedUnitCents);
              await stage(
                lines,
                additions.map((item) =>
                  item.itemKey === next.itemKey ? next : item,
                ),
                { ...additionPrices, [next.itemKey]: unit },
              );
              setConfiguring(null);
              return;
            }
            const values = {
              ...(summary?.configurationChanged === false
                ? {}
                : {
                    configurationInput: input,
                    unit: price(input.expectedUnitCents),
                  }),
              quantity: String(input.quantity),
              note: input.note,
              ...(summary?.configurationChanged === false
                ? { unit: selectedPrice }
                : {}),
              ...(summary?.name ? { name: summary.name } : {}),
            };
            const nextLines = lines.map((line) =>
              line.key === configuring ? { ...line, ...values } : line,
            );
            if (!reviewing) await submit(nextLines, true);
            else {
              await stage(nextLines);
              setConfiguring(null);
            }
          }}
        />
      )}
      {showProducts && (
        <OperationalCatalogLayer
          title="Adicionar produto"
          onClose={closeProducts}
          busy={locked}
        >
          {() => (
            <div className="mx-auto flex h-[var(--operational-editor-height,100dvh)] max-w-md flex-col bg-[#fffdfa] text-[#171b12] dark:bg-[#171711] dark:text-[#f7eadf]">
              <CatalogPanelHeader
                title="Adicionar produto"
                onBack={closeProducts}
                backDisabled={locked}
                backLabel={
                  initialAction === "add" && !reviewStarted
                    ? "Voltar para o pedido"
                    : "Voltar para a edição"
                }
              />
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                <OperationalProductPicker
                  disabled={locked}
                  allowedProductIds={convenienceProductIds}
                  onInclude={includeProducts}
                  successKind="info"
                  successMessage={null}
                />
              </div>
            </div>
          )}
        </OperationalCatalogLayer>
      )}
      {removingKey && selectedLine && selectedKey === removingKey && (
        <OrderItemRemovalDialog
          key={removingKey}
          line={selectedLine}
          lastItem={receiptLines.length === 1}
          canCancelDirect={current.canCancelDirect || confirmOwnCancellation}
          canRemoveDirect={
            initialAction !== "remove" || Boolean(current.canRemoveDirect)
          }
          disabled={
            locked ||
            (stale && !pending.current) ||
            !canRemoveSelected ||
            (cancellingFromRemoval &&
              !current.canCancelDirect &&
              !selectedResponsible)
          }
          recovery={
            <>
              {cancellingFromRemoval && cancellationResponsibleControl}
              {conflictControl}
            </>
          }
          onClose={() => setRemovingKey(null)}
          onConfirm={removeSelected}
        />
      )}
      {feedback.node}
    </>
  );
}
export function OrderChangeHistory({
  scope,
  order,
}: {
  scope: FinanceScope;
  order: BasketOrder;
}) {
  const data = useQuery(
    api.operations.changes.detail,
    scope.unit === "matriz" ? { ...scope, unit: "matriz", order } : "skip",
  );
  if (scope.unit !== "matriz") return null;
  return (
    <>
      <OrderChangeHistoryRecords scope={scope} data={data} />
      {order.kind === "presencial" &&
      data?.fulfillmentOptions?.current === "delivery" ? (
        <NativeDeliveryHistory scope={scope} pedidoId={order.pedidoId} />
      ) : (
        data && <NativeCancelledOrderItems scope={scope} order={order} />
      )}
    </>
  );
}
function NativeDeliveryHistory({
  scope,
  pedidoId,
  cursor = null,
}: {
  scope: FinanceScope;
  pedidoId: Id<"pedidos">;
  cursor?: string | null;
}) {
  const data = useQuery(transferHistoryRef, {
      credential: scope.credential,
      unit: scope.unit,
      pedidoId,
      paginationOpts: { numItems: 20, cursor },
    }),
    [more, setMore] = useState<string | null>(null);
  if (data === undefined) return <p role="status">Carregando histórico...</p>;
  if (!data) return null;
  return (
    <>
      <OrderActivityRecords events={data.page} />
      {!cursor && data.previous.length > 0 && (
        <InlineOrderSection title="Itens cancelados" chevronOnly>
          <OperationalSaleReceipt
            compact
            showEmptyMessage={false}
            lines={data.previous.map((item) =>
              presencialSaleLine(item, { readOnly: true }),
            )}
          />
        </InlineOrderSection>
      )}
      {more ? (
        <NativeDeliveryHistory
          key={more}
          scope={scope}
          pedidoId={pedidoId}
          cursor={more}
        />
      ) : !data.isDone ? (
        <Button
          variant="contextual"
          className="min-h-11 w-full"
          onClick={() => setMore(data.continueCursor)}
        >
          Carregar mais
        </Button>
      ) : null}
    </>
  );
}
export function OrderChangeHistoryRecords({
  scope,
  data,
  supplementalOnly = false,
}: {
  scope: FinanceScope;
  data: OrderChangeHistoryData | undefined;
  supplementalOnly?: boolean;
}) {
  const combined = useCombinedHistory();
  if (scope.unit !== "matriz") return null;
  if (!data) return <p role="status">Carregando alterações...</p>;
  const changes = supplementalOnly
    ? data.changes.filter(
        (change) => change.state !== "approved" || !change.decided,
      )
    : data.changes;
  const communications = data.changes.flatMap((change) =>
    (change.communications ?? []).map((communication) => ({
      change,
      communication,
      at: communication.fact.at,
    })),
  );
  if (
    (supplementalOnly || combined) &&
    changes.length === 0 &&
    communications.length === 0
  )
    return null;
  return (
    <div className="space-y-3">
      {changes.length === 0 && communications.length === 0 ? (
        <p className={catalogReadingTextClassName}>
          Nenhuma alteração registrada.
        </p>
      ) : (
        newestHistoryFirst([
          ...changes.map((change) => ({
            change,
            at: change.decided?.at ?? change.requested.at,
            communication: undefined as
              (typeof communications)[number]["communication"] | undefined,
          })),
          ...communications,
        ]).map(({ change, communication }) =>
          communication ? (
            <HistoryRecord
              key={`communication:${change._id}:${communication.operationId}:${communication.key}`}
              eventKey={`communication:${change._id}:${communication.operationId}:${communication.key}`}
              at={communication.fact.at}
            >
              <div className={`space-y-1 ${catalogReadingTextClassName}`}>
                <p className="font-semibold">
                  {communication.personallyCommunicated
                    ? "Comunicação pessoal confirmada"
                    : communication.queuedForSend
                      ? "Alteração registrada para envio"
                      : "Alteração encaminhada"}
                </p>
                <p className="font-semibold">{communication.itemName}</p>
                <p className="whitespace-pre-line">{communication.request}</p>
                <p className="text-sm">
                  {communication.fact.actor.name} ·{" "}
                  {communication.recipient.name}
                </p>
              </div>
            </HistoryRecord>
          ) : (
            <OrderChangeHistoryRecord
              key={change._id}
              scope={{ ...scope, unit: "matriz" }}
              change={change}
              canAuthorize={data.canAuthorize}
            />
          ),
        )
      )}
    </div>
  );
}
export function OrderChangeHistoryRecord({
  scope,
  change,
  canAuthorize,
  event,
  onBusyChange,
}: {
  scope: FinanceScope;
  change: OrderChangeHistoryData["changes"][number];
  canAuthorize: boolean;
  event?: OrderChangeHistoryEvent;
  onBusyChange?: (busy: boolean) => void;
}) {
  if (scope.unit !== "matriz") return null;
  return (
    <HistoryRecord
      eventKey={`change:${change._id}:${event?.kind ?? change.state}:${event?.timestamp ?? change.decided?.at ?? change.requested.at}`}
      at={event?.timestamp ?? change.decided?.at ?? change.requested.at}
    >
      <Decision
        scope={{ ...scope, unit: "matriz" }}
        change={change}
        canAuthorize={canAuthorize}
        compactHistory
        historyEvent={event}
        onBusyChange={onBusyChange}
      />
    </HistoryRecord>
  );
}
export function OrderCancellationDecision({
  scope,
  change,
  canAuthorize,
  onBusyChange,
  onDecisionBusyChange,
  disabled = false,
}: {
  scope: FinanceScope;
  change: OrderChangeHistoryData["changes"][number];
  canAuthorize: boolean;
  onBusyChange?: (busy: boolean) => void;
  onDecisionBusyChange?: (token: object, busy: boolean) => void;
  disabled?: boolean;
}) {
  const decisionToken = useRef<object>({});
  if (scope.unit !== "matriz" || !change.cancelAll) return null;
  return (
    <Decision
      scope={{ ...scope, unit: "matriz" }}
      change={change}
      canAuthorize={canAuthorize}
      actionsOnly
      onBusyChange={(value) => {
        onDecisionBusyChange?.(decisionToken.current, value);
        onBusyChange?.(value);
      }}
      disabled={disabled}
    />
  );
}
export function OrderPendingDecision(props: { scope: FinanceScope; change: OrderChangeHistoryData["changes"][number]; canAuthorize: boolean; onBusyChange?: (busy: boolean) => void }) {
  if (props.scope.unit !== "matriz") return null;
  return <Decision {...props} scope={{...props.scope,unit:"matriz"}} pendingInline />;
}
function Decision({
  scope,
  change,
  canAuthorize,
  compactHistory = false,
  historyEvent,
  actionsOnly = false,
  pendingInline = false,
  onBusyChange,
  disabled = false,
}: {
  scope: Scope;
  change: Details["changes"][number];
  canAuthorize: boolean;
  compactHistory?: boolean;
  historyEvent?: OrderChangeHistoryEvent;
  actionsOnly?: boolean;
  pendingInline?: boolean;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
}) {
  const http = useClientRequests(),
    [note, setNote] = useState(change.reason),
    [rejecting, setRejecting] = useState(false),
    [confirming, setConfirming] = useState(false),
    [confirmationVersion, setConfirmationVersion] = useState(change.version),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const flight = useRef(false),
    pending = useRef<{ signature: string; id: string } | null>(null);
  const reasonField = useRef<HTMLInputElement>(null);
  const [grantMinutes, setGrantMinutes] = useState<10 | 30>(10);
  const [expiredGrant, setExpiredGrant] = useState<number>();
  const grant = change.executionGrant;
  const expiresAt = grant?.expiresAt;
  useEffect(() => {
    if (!expiresAt || grant?.revoked || grant?.used) return;
    const timer = window.setTimeout(() => setExpiredGrant(expiresAt), Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt, grant?.revoked, grant?.used]);
  const grantActive = !!grant && !grant.revoked && !grant.used && expiredGrant !== expiresAt;
  const repeatedDecisionFact =
    change.decided &&
    !change.decisionNote &&
    change.decided.at === change.requested.at &&
    change.decided.actor.operatorId === change.requested.actor.operatorId &&
    change.decided.actor.name === change.requested.actor.name &&
    change.decided.actor.role === change.requested.actor.role;
  useEffect(() => {
    if (rejecting) reasonField.current?.focus();
  }, [rejecting]);
  async function decide(approve: boolean, executeGrant = false) {
    if (flight.current || disabled || pendingInline && confirming && confirmationVersion !== change.version) return;
    const payload = {
        ...scope,
        id: change._id,
        expectedVersion: change.version,
        approve,
        note: !approve || change.cancelAll ? note : "",
        ...(executeGrant ? { executeGrant: true as const } : {}),
      },
      signature = JSON.stringify(payload);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: clientRequestId() };
    flight.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      await http.mutation(api.operations.changes.decide, {
        ...payload,
        operationId: pending.current.id,
      });
      pending.current = null;
    } catch (error) {
      setError(executeGrant ? "A liberação venceu, foi revogada ou o pedido mudou. Confira a solicitação." : message(error));
    } finally {
      flight.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  async function toggleGrant(enabled: boolean) {
    if (flight.current || disabled) return;
    flight.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      await http.mutation(api.operations.changes.setExecutionGrant, {
        ...scope, id: change._id, expectedVersion: change.version,
        enabled, minutes: grantMinutes, note,
      });
    } catch {
      setError("Não foi possível atualizar a liberação. Confira se a solicitação mudou.");
    } finally {
      flight.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  const presentation = orderChangePresentation(change);
  const requestTitle = change.cancelAll
    ? presentation.title
    : changeRequestTitle(change, {
        includeTotals: false,
        itemSummary: change.previousItems
          ? presentation.lines[0]?.replace(/\.$/, "")
          : undefined,
      });
  const impact =
    change.previousTotalCents !== change.totalCents ? (
      <p>
        Impacto no total ·{" "}
        <strong>
          {money(change.previousTotalCents)} → {money(change.totalCents)}
        </strong>
      </p>
    ) : !compactHistory ? (
      <p>
        Total do pedido · <strong>{money(change.totalCents)}</strong>
      </p>
    ) : null;
  const outcomeTitle =
    change.state === "approved"
      ? requestTitle
          .replace(/^Adicionar /, "Adicionado ")
          .replace(/^Retirar /, "Retirado ")
      : requestTitle;
  const requestedFact = (
    <p>
      {change.requested.actor.name} ·{" "}
      {new Date(change.requested.at).toLocaleString("pt-BR")}
    </p>
  );
  const decidedFact = change.decided && !repeatedDecisionFact && (
    <p>
      {change.decided.actor.name} ·{" "}
      {new Date(change.decided.at).toLocaleString("pt-BR")}
      {change.decisionNote && <> · {change.decisionNote}</>}
    </p>
  );
  const recordedItems = change.input?.fulfillment ? (
    <p>
      {change.input?.fulfillment.fulfillment === "delivery"
        ? "Entrega no endereço cadastrado"
        : "Retirada no balcão"}{" "}
      · Taxa {money(change.deliveryCents)}
    </p>
  ) : (
    change.items.map((item) =>
      item.configuration ? (
        <OperationalItemCard
          key={item.key}
          item={item.configuration}
          showPrice
        />
      ) : (
        <p key={item.key}>
          {formatItemQuantity(item.quantity, item.saleUnit)} {item.name} ·{" "}
          {money(
            item.quantity === 0
              ? 0
              : saleTotalCents(item.unitCents, item.quantity, item.saleUnit),
          )}
          {item.note ? ` · ${item.note}` : ""}
        </p>
      ),
    )
  );
  const recordedReason = change.reason && <p>Motivo: {change.reason}</p>;
  const historyFact = change.decided ?? change.requested;
  const historyActor = historyEvent
    ? historyEvent.actorName
    : historyFact.actor.name;
  const historyTimestamp = historyEvent
    ? historyEvent.timestamp
    : historyFact.at;
  const historyTitle = historyEvent
    ? historyEvent.kind === "cancelled"
      ? "Pedido cancelado"
      : "Pedido atualizado"
    : change.state === "pending"
      ? "Autorização pendente"
      : change.state === "rejected"
        ? "Alteração recusada"
        : change.cancelAll
          ? "Pedido cancelado"
          : "Pedido atualizado";
  const historyMetadata = compactHistory && (
    <div className={catalogReadingTextClassName}>
      {historyActor && change.state !== "pending" && <p>{historyActor}</p>}
      <time dateTime={new Date(historyTimestamp).toISOString()}>
        {new Intl.DateTimeFormat("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(historyTimestamp)}
      </time>
    </div>
  );
  const actions = (
    <>
      {change.requiresExecutionGrant && grant && (
        <p role="status">
          {grant.used ? "Liberação usada" : grant.revoked ? "Liberação revogada" :
            grantActive ? `Liberada até ${new Date(grant.expiresAt).toLocaleTimeString("pt-BR")}` : "Liberação vencida"}
          {" · "}{grant.issued.actor.name}{" · "}{grant.reason}
        </p>
      )}
      {!!change.executionHistory?.length && (
        <details>
          <summary>Histórico da liberação</summary>
          <ul>{change.executionHistory.map(({ actor, action, at, note }, index) => (
            <li key={index}>
              {action === "execution_granted" ? "Liberada" : "Revogada"} · {actor} · {new Date(at).toLocaleString("pt-BR")} · {note}
            </li>
          ))}</ul>
        </details>
      )}
      {change.state === "pending" && change.requiresExecutionGrant && change.canUseExecutionGrant &&
        scope.mode === "atendimento" && grantActive && (
          <Button type="button" className={`${control} w-full`} disabled={busy || disabled}
            onClick={() => void decide(true, true)}>
            Aplicar alteração liberada
          </Button>
        )}
      {change.state === "pending" && canAuthorize && (
        <>
          {(change.cancelAll || rejecting || (change.requiresExecutionGrant && !grantActive)) && (
            <label className="block">
              Motivo / observação
              <Input
                ref={reasonField}
                className={control}
                value={note}
                disabled={busy || disabled}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          )}
          {change.requiresExecutionGrant ? (
            <div className="space-y-2">
              <p>Um uso neste pedido, pelo solicitante.</p>
              {!grantActive && (
                <label className="block">
                  Prazo da liberação
                  <select className={control} value={grantMinutes} disabled={busy || disabled}
                    onChange={(event) => setGrantMinutes(event.target.value === "30" ? 30 : 10)}>
                    <option value={10}>10 minutos</option>
                    <option value={30}>30 minutos</option>
                  </select>
                </label>
              )}
              <label className="flex min-h-11 items-center justify-between gap-3">
                Liberar esta ação
                <Switch checked={grantActive}
                  disabled={busy || disabled || (!grantActive && note.trim().length < 3)}
                  onCheckedChange={(enabled) => void toggleGrant(enabled)} />
              </label>
            </div>
          ) : <Button
            type="button"
            className={`${control} w-full`}
            disabled={
              busy || disabled || (change.cancelAll && note.trim().length < 3)
            }
            onClick={() => { if (pendingInline && !confirming) { setConfirmationVersion(change.version); setConfirming(true); } else void decide(true); }}
          >
            {pendingInline && confirming ? change.cancelAll ? "Confirmar cancelamento" : "Confirmar alteração" : change.cancelAll ? pendingInline ? "Cancelar pedido" : "Aprovar cancelamento" : presentation.approve}
          </Button>}
          <Button
            type="button"
            variant="outline"
            className={`${control} w-full`}
            disabled={
              busy ||
              disabled ||
              ((change.cancelAll || rejecting) && note.trim().length < 3)
            }
            onClick={() => {
              if (change.cancelAll || rejecting) void decide(false);
              else setRejecting(true);
            }}
          >
            {change.cancelAll ? "Recusar" : presentation.reject}
          </Button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
  const resolution =
    change.state === "pending" && change.requiresExecutionGrant && canAuthorize ? (
      <InlineOrderSection title="Resolver aqui">
        {actions}
      </InlineOrderSection>
    ) : (
      actions
    );
  if (pendingInline) return <div className="space-y-2 text-sm">
    {confirming && <div className="rounded-lg bg-secondary/60 p-3 space-y-2"><strong>{change.cancelAll ? "Confirmar cancelamento?" : "Confirmar alteração?"}</strong>{impact}<p>{change.cancelAll ? "O cancelamento seguirá o controle financeiro atual. Valores recebidos e histórico são preservados." : "A alteração seguirá o controle atual do pedido."}</p></div>}
    {confirming && confirmationVersion !== change.version && <p role="alert">Pedido atualizado. Confira os dados antes de confirmar novamente.</p>}
    <div className="flex flex-wrap gap-2 [&>button]:w-auto [&>button]:flex-1 [&>label]:basis-full [&>div]:basis-full">{resolution}</div>
  </div>;
  if (actionsOnly) return resolution;
  return (
    <article className={`${panel} ${catalogReadingTextClassName}`}>
      {change.state === "pending" && (
        <section
          className="space-y-2"
          aria-label="O que precisa ser autorizado"
        >
          <p className="font-bold text-amber-800 dark:text-amber-200">
            {requestTitle}
          </p>
          {presentation.lines
            .filter((line) => line.replace(/\.$/, "") !== requestTitle)
            .map((line, index) => (
              <p key={index} className="font-semibold">
                {line}
              </p>
            ))}
          <p>Solicitado por {change.requested.actor.name}</p>
          {change.previousTotalCents !== change.totalCents && (
            <p>
              Total atual <strong>{money(change.previousTotalCents)}</strong> ·
              Novo total <strong>{money(change.totalCents)}</strong>
            </p>
          )}
        </section>
      )}
      {compactHistory ? (
        <InlineOrderSection
          title={historyTitle}
          titleContent={
            change.state === "pending" ? (
              <span className="text-amber-700 dark:text-amber-300">
                {historyTitle}
              </span>
            ) : undefined
          }
          headerDetails={historyMetadata}
          chevronOnly
        >
          {change.state !== "pending" && (
            <p className="font-semibold">{outcomeTitle}</p>
          )}
          {recordedItems}
          {change.state !== "pending" && impact}
          {recordedReason}
          {change.decided && !repeatedDecisionFact && requestedFact}
          {decidedFact}
        </InlineOrderSection>
      ) : (
        <>
          <p
            className={`font-bold ${change.state === "pending" ? "text-amber-700 dark:text-amber-300" : ""}`}
          >
            {change.state === "pending"
              ? "Autorização pendente"
              : change.state === "approved"
                ? "Alteração aplicada"
                : "Alteração recusada"}
          </p>
          {change.state !== "pending" && (
            <p className="font-semibold">{outcomeTitle}</p>
          )}
          {recordedItems}
          {change.state !== "pending" && impact}
          {recordedReason}
          {requestedFact}
          {decidedFact}
        </>
      )}
      {change.refundResult && (
        <InlineOrderSection title="Devolução conferida" chevronOnly>
          <RefundResultDetails result={change.refundResult} />
        </InlineOrderSection>
      )}
      {resolution}
    </article>
  );
}
export function OrderChangesQueue({ scope }: { scope: FinanceScope }) {
  const [selected, setSelected] = useState<BasketOrder | null>(null),
    [state, setState] = useState<"pending" | "approved" | "rejected">(
      "pending",
    );
  if (scope.unit !== "matriz") return null;
  return (
    <section className="mx-auto max-w-2xl space-y-3 p-3">
      <nav className="flex gap-2 overflow-x-auto">
        {(
          [
            ["pending", "Pendentes"],
            ["approved", "Autorizadas"],
            ["rejected", "Recusadas"],
          ] as const
        ).map(([value, label]) => (
          <Button
            key={value}
            className={control}
            variant={state === value ? "default" : "outline"}
            onClick={() => {
              setSelected(null);
              setState(value);
            }}
          >
            {label}
          </Button>
        ))}
      </nav>
      {selected ? (
        <>
          <Button
            variant="outline"
            className={control}
            onClick={() => setSelected(null)}
          >
            Voltar para alterações
          </Button>
          <OrderChanges scope={scope} order={selected} />
          <ChangePayment
            scope={{ ...scope, unit: "matriz" }}
            order={selected}
          />
        </>
      ) : (
        <ChangeList
          key={state}
          scope={{ ...scope, unit: "matriz" }}
          state={state}
          onSelect={setSelected}
        />
      )}
    </section>
  );
}
function ChangePayment({ scope, order }: { scope: Scope; order: BasketOrder }) {
  const data = useQuery(api.operations.changes.detail, { ...scope, order });
  return data?.financeAvailable ? (
    <PaymentControl scope={scope} order={order} />
  ) : null;
}
function ChangeList({
  scope,
  state,
  onSelect,
  cursor = null,
}: {
  scope: Scope;
  state: "pending" | "approved" | "rejected";
  onSelect: (order: BasketOrder) => void;
  cursor?: string | null;
}) {
  const result = useQuery(api.operations.changes.list, {
      ...scope,
      state,
      paginationOpts: { numItems: 20, cursor },
    }),
    [more, setMore] = useState(false);
  if (!result) return <p role="status">Carregando alterações...</p>;
  return (
    <div className="space-y-3">
      {result.page.length === 0 && result.isDone && cursor === null && (
        <p>Nenhuma alteração nesta etapa.</p>
      )}
      {result.page.map((row) => (
        <Button
          key={row._id}
          type="button"
          variant="outline"
          className={`${control} h-auto w-full justify-start whitespace-normal py-3 text-left`}
          onClick={() => onSelect(row.order)}
        >
          <span>
            <strong className="block">
              Pedido {row.number} · {row.customer}
            </strong>
            <span className="block">
              {row.reason && <>{row.reason} · </>}
              {money(row.previousTotalCents)} → {money(row.totalCents)}
            </span>
          </span>
        </Button>
      ))}
      {!result.isDone &&
        (more ? (
          <ChangeList
            scope={scope}
            state={state}
            onSelect={onSelect}
            cursor={result.continueCursor}
          />
        ) : (
          <Button
            className={`${control} w-full`}
            variant="outline"
            onClick={() => setMore(true)}
          >
            Carregar mais
          </Button>
        ))}
    </div>
  );
}
