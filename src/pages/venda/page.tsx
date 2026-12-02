import { operationalViewportClassName } from "@/pages/dashboard/_components/OperationalViewport";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { ClientCreditTerms } from "../operations/ClientCreditTerms";
import { ClientReceivableLookup } from "../operations/ClientReceivableLookup";
import { clientReceivableScope } from "../operations/clientFinanceReferences";
import { OperationalItemEditor } from "@/pages/catalog/_components/OperationalItemEditor";
import {
  bagReviewMessage,
  bagUnavailableMessage,
} from "@/convex/catalog/bagContracts";
import {
  cartItemRevision,
  stableCartValue,
} from "@/convex/venda/cartContracts";
import { nativeChargeSummary } from "../catalog/_components/OrderFinancialBreakdown";
import { OrderReview, type CartReview } from "./_components/OrderReview";
import {
  OrderReviewEditor,
  type ReviewEdits,
  type ReviewEditorDraft,
} from "./_components/OrderReviewEditor";
import { OperationalSaleEntry, type SaleEntryDraft } from "../catalog/_components/OperationalSaleEntry";
import { OperationalSaleLineDialog } from "../catalog/_components/OperationalSaleReceipt";
import type { BagInput } from "@/convex/catalog/bagContracts";
import { useContext, useEffect, useEffectEvent, useRef, useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api.js";
import type { FunctionArgs } from "convex/server";
import { Plus, Bike, ChevronDown, ReceiptText, Route, Wallet } from "lucide-react";
import { OrderJourneyDialog } from "../operations/OrderJourney";
import CustomerPicker from "@/pages/clientes/CustomerPicker";
import { customerSearchSeparatorClassName } from "@/pages/clientes/CustomerRegistrationInfo";
import { toast } from "@/components/providers/operationToast";
import type { OperatorSession } from "@/App.tsx";
import type { Id } from "@/convex/_generated/dataModel.d.ts";
import { type PriceSelection } from "../price-list/selection";
import NovoPedidoModal from "./_components/NovoPedidoModal.tsx";
import ModalDadosDelivery, {
  type DadosDelivery,
} from "./_components/ModalDadosDelivery.tsx";
import Carrinho, { type CartItem } from "./_components/Carrinho.tsx";
import { Button } from "@/components/ui/button";
import { CatalogReadingSurface } from "@/pages/catalog/page";
import { OperationalPageHeader } from "@/pages/dashboard/_components/OperationalPageHeader";
import { OperationalSectorContext } from "@/pages/dashboard/_components/OperationalSectorSwitcher";
import { HomeSectorCardsContext, OperationalHomeRoutineGrid } from "@/pages/dashboard/_components/OperationalHome";
import { OperationalAppearanceMenu } from "@/pages/dashboard/_components/OperationalAppearanceMenu";
import { operationalMenuRowClassName } from "@/pages/dashboard/_components/OperationalMenuSection";
import { catalogReadingTextClassName } from "@/pages/catalog/_components/CatalogChoicePrimitives";
import { useOperatorAccess } from "@/auth/sessionCredential";
import { hasOperationalRole } from "@/convex/auth/rolePermissions";
import { useCatalogOperationFeedback } from "@/components/providers/catalogOperationFeedback";
import {
  operationalSavedMessage,
  operationalSaveErrorMessage,
} from "@/pages/catalog/_components/operationalFeedback";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import {
  clientErrorMessage,
  clientRequestId,
  useClientRequests,
  type ClientSummary,
} from "@/pages/clientes/clientRequests";
import {
  defaultClientCep,
  defaultClientCity,
  defaultClientUf,
} from "@/convex/clients/contracts";
import { useSaleDraft } from "./_components/useSaleDraft";

const saleWrites = {
  create: api.clients.manage.createOrder,
  add: api.venda.configuredItems.add,
  quantity: api.venda.cart.quantity,
  remove: api.venda.cart.remove,
  line: api.venda.cart.updateLine,
  item: api.venda.cart.edit,
  review: api.venda.cart.saveReviewEdits,
  confirm: api.venda.cart.confirm,
  cancel: api.venda.cart.cancel,
};
type SaleWrite = {
  [K in keyof typeof saleWrites]: {
    kind: K;
    args: Omit<FunctionArgs<(typeof saleWrites)[K]>, "credential">;
  }
}[keyof typeof saleWrites];
function operationVersion({ args }: SaleWrite) {
  if ("expectedRevision" in args) return args.expectedRevision;
  if ("expectedReviewHash" in args) return args.expectedReviewHash;
  if ("expectedItems" in args) return stableCartValue(args.expectedItems);
  if ("expectedState" in args) return args.expectedState;
  return "novo";
}
function withoutCredential<T extends { credential: string }>({ credential: _credential, ...args }: T) {
  return args;
}

type OpenOrder = {
  pedidoId: Id<"pedidos">;
  numero: string;
  canalOrigem: string;
  modalidade: string;
};
type LineDraft = {
  itemId: Id<"itensPedido">;
  quantity: string;
  note: string;
};

type Props = {
  operator: OperatorSession;
  onBack: () => void;
  initialSelection?: PriceSelection;
  initialUnit?: string;
  initialOrder?: OpenOrder;
  onOrderClosed?: () => void;
  reviewOnOpen?: boolean;
  backLabel?: string;
  onBusyChange?: (busy: boolean) => void;
  homeNewSaleRequest?: number;
};

function AuthorizedVendaPage({
  operator,
  onBack,
  initialSelection,
  initialUnit,
  initialOrder,
  onOrderClosed,
  onBusyChange,
  reviewOnOpen = false,
  backLabel,
  homeNewSaleRequest,
}: Props) {
  const { credential } = useOperatorAccess();
  const sector = useContext(OperationalSectorContext);
  const embedded = sector?.embedded && !initialOrder;
  const homeCards = useContext(HomeSectorCardsContext);
  const http = useClientRequests();
  const catalogFeedback = useCatalogOperationFeedback();
  const saveErrorToken = useRef<number | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const unit = initialUnit ?? operator.units?.find((value) => value !== "*") ?? "matriz";
  const receivableScope = clientReceivableScope(credential, operator, unit);
  const openingRequest = useRef<{ payload: string; id: string } | null>(null);
  const [selectedClientId, setSelectedClientId] =
    useState<Id<"clientRegistrations"> | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [receivables, setReceivables] = useState<{
    clientId?: Id<"clientRegistrations">;
  } | null>(null);
  const [chosenClient, setChosenClient] = useState<ClientSummary | null>(null);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [confirmAfterDeliverySave, setConfirmAfterDeliverySave] =
    useState(false);
  const [loadingDelivery, setLoadingDelivery] = useState(false);
  const [pedidoAberto, setPedidoAberto] = useState<OpenOrder | null>(initialOrder ?? null);
  const draftTarget = pedidoAberto?.pedidoId ?? "pdv";
  const actorKey = operator.operatorId;
  const activeDraft = useSaleDraft<OpenOrder>(unit, actorKey, "pdv:ativo");
  const openingDraft = useSaleDraft<SaleWrite>(unit, actorKey, "pdv:abertura");
  const operationDraft = useSaleDraft<SaleWrite>(unit, actorKey, `${draftTarget}:envio`);
  const entryDraft = useSaleDraft<SaleEntryDraft>(unit, actorKey, `${draftTarget}:item`);
  const reviewDraft = useSaleDraft<ReviewEditorDraft>(unit, actorKey, `${draftTarget}:revisao`);
  const lineDraft = useSaleDraft<LineDraft>(unit, actorKey, `${draftTarget}:linha`);
  const [serverConfirmed, setServerConfirmed] = useState(false);
  const activeLoaded = useRef(Boolean(initialOrder));
  useEffect(() => {
    if (activeLoaded.current || !activeDraft.ready) return;
    activeLoaded.current = true;
    if (activeDraft.record) setPedidoAberto(activeDraft.record.value);
  }, [activeDraft.ready, activeDraft.record]);
  const acknowledgeOpening = useEffectEvent((id: string) => { void openingDraft.clear(id); });
  useEffect(() => {
    if (activeDraft.record && activeDraft.record.id === openingDraft.record?.id)
      acknowledgeOpening(activeDraft.record.id);
  }, [activeDraft.record, openingDraft.record]);
  async function rememberOrder(order: OpenOrder, requestId: string) {
    if (!initialOrder && typeof indexedDB !== "undefined")
      await activeDraft.save(order, "aberto", requestId).saved;
    if (mounted.current) setPedidoAberto(order);
  }
  async function recordMutation<T>(operation: SaleWrite, run: () => Promise<T>, committed?: (value: T) => Promise<void>) {
    const journal = operation.kind === "create" ? openingDraft : operationDraft;
    const local = typeof indexedDB !== "undefined"
      ? journal.save(operation, operationVersion(operation), operation.args.requestId)
      : undefined;
    if (local) await local.saved;
    try {
      const result = await run();
      await committed?.(result);
      if (local) await journal.clear(local.id);
      if (mounted.current) setServerConfirmed(true);
      return result;
    } catch (failure) {
      if (local && failure instanceof ConvexError) await journal.clear(local.id);
      throw failure;
    }
  }
  const [loading, setLoading] = useState(false);
  const registry = useQuery(
    api.clients.manage.registryState,
    credential ? { credential, unit } : "skip",
  );
  const quickOpening = useRef<{
    payload: string;
    requestId: string;
  } | null>(null);

  // Pedido em tempo real — fonte da verdade
  const pedidoDetalhe = useQuery(
    api.venda.cart.detail,
    pedidoAberto && credential
      ? { pedidoId: pedidoAberto.pedidoId, credential, unit }
      : "skip",
  );
  useEffect(() => {
    if (!embedded || !sector?.onSummaryChange) return;
    if (pedidoAberto && pedidoDetalhe === undefined) return;
    const status = pedidoDetalhe?.pedido.status;
    sector.onSummaryChange("venda", status === "aberto" || status === "reaberto" ? "Pedido em andamento" : "Novo pedido");
  }, [embedded, pedidoAberto, pedidoDetalhe, sector]);

  const atualizarDadosDelivery = useMutation(
    api.venda.delivery.atualizarDadosDelivery,
  );

  const selectedClient = useQuery(
    api.clients.manage.deliveryContact,
    credential &&
      (selectedClientId ?? pedidoDetalhe?.pedido.clientRegistrationId)
      ? {
          credential,
          unit,
          clientId: (selectedClientId ??
            pedidoDetalhe?.pedido.clientRegistrationId)!,
        }
      : "skip",
  );
  const orderClientId = pedidoDetalhe?.pedido.clientRegistrationId;
  const receivableClientId = pedidoAberto
    ? registry !== undefined && orderClientId !== registry?.general?._id
      ? orderClientId
      : undefined
    : chosenClient?.kind !== "general"
      ? chosenClient?._id
      : undefined;

  const cartItems: CartItem[] = pedidoDetalhe?.itens ?? [];

  const totalLiquido = pedidoDetalhe?.pedido.totalLiquido ?? 0;

  // Iniciar novo atendimento
  const handleIniciarAtendimento = async (
    canal: string,
    modalidade: string,
    obs: string | undefined,
    client: ClientSummary,
  ) => {
    if (!credential || loading) {
      if (mounted.current)
        toast.error("Operador não encontrado. Faça login novamente.");
      return;
    }
    setLoading(true);
    try {
      const data = {
        unit,
        canal,
        modalidade,
        clientId: client._id,
        observacoes: obs,
      };
      const payload = JSON.stringify(data);
      if (openingRequest.current && openingRequest.current.payload !== payload) {
        if (mounted.current) toast.error(bagReviewMessage);
        return;
      }
      openingRequest.current ??= { payload, id: clientRequestId() };
      const args = {
        ...data,
        requestId: openingRequest.current.id,
      };
      const result = await recordMutation({ kind: "create", args },
        () => http.mutation(saleWrites.create, { ...args, credential }),
        (result) => rememberOrder({ ...result, canalOrigem: canal, modalidade }, args.requestId));
      setSelectedClientId(client._id);
      setChosenClient(client);
      openingRequest.current = null;
      if (!mounted.current) return;
      setShowModal(false);
      if (mounted.current) toast.success(`Pedido #${result.numero} aberto`);
    } catch (failure) {
      if (failure instanceof ConvexError) openingRequest.current = null;
      if (mounted.current) toast.error(clientErrorMessage(failure));
    } finally {
      setLoading(false);
    }
  };

  const itemRequest = useRef<{
    payload: string;
    id: string;
    data: {
      unit: string;
      pedidoId: Id<"pedidos">;
      expectedItems: { id: Id<"itensPedido">; quantity: number }[];
      items: BagInput[];
    };
  } | null>(null);
  async function includeConfiguredItems(items: BagInput[]) {
    if (!credential) throw new Error("client_unauthenticated");
    if (!pedidoAberto) {
      const client = chosenClient ?? registry?.general;
      if (!client) throw new ConvexError("client_unavailable");
      const data = {
        unit,
        canal: "balcao",
        modalidade: "consumo_local",
        clientId: client._id,
        items,
      };
      const payload = JSON.stringify(data);
      // A response may be lost after commit. Preserve the original identity;
      // changing the draft must never silently create a second sale.
      if (quickOpening.current && quickOpening.current.payload !== payload)
        throw new ConvexError("bag_review_required");
      quickOpening.current ??= { payload, requestId: clientRequestId() };
      setLoading(true);
      try {
        const args = {
          ...data,
          requestId: quickOpening.current.requestId,
        };
        await recordMutation({ kind: "create", args },
          () => http.mutation(saleWrites.create, { ...args, credential }),
          async (result) => {
            await rememberOrder({
              pedidoId: result.pedidoId,
              numero: result.numero,
              canalOrigem: data.canal,
              modalidade: data.modalidade,
            }, args.requestId);
            await entryDraft.clear();
          });
        if (mounted.current) {
          setSelectedClientId(client._id);
          setChosenClient(client);
        }
        quickOpening.current = null;
      } catch (failure) {
        // Rejected transactions are known not to have committed. An uncertain
        // transport failure retains its request id for a safe identical retry.
        if (failure instanceof ConvexError) quickOpening.current = null;
        throw failure;
      } finally {
        if (mounted.current) setLoading(false);
      }
      return;
    }
    const data = {
      unit,
      pedidoId: pedidoAberto.pedidoId,
      expectedItems: (pedidoDetalhe?.itens ?? []).map((item) => ({
        id: item._id,
        quantity: item.quantidade,
      })),
      items,
    };
    const payload = JSON.stringify({
      unit,
      pedidoId: pedidoAberto.pedidoId,
      items,
    });
    if (itemRequest.current?.payload !== payload)
      itemRequest.current = { payload, data, id: clientRequestId() };
    const args = {
      ...itemRequest.current.data,
      requestId: itemRequest.current.id,
    };
    await recordMutation({ kind: "add", args },
      () => http.mutation(saleWrites.add, { ...args, credential }),
      () => entryDraft.clear());
    itemRequest.current = null;
  }

  const [mobileBag, setMobileBag] = useState(false);
  const [entryPending, setEntryPending] = useState(false);
  const [editing, setEditing] = useState<Id<"itensPedido"> | null>(null);
  const [removing, setRemoving] = useState<CartItem | null>(null);
  const [lineEditing, setLineEditing] = useState<{
    item: CartItem;
    draft?: { quantity: number; note: string };
  } | null>(null);
  const [configurationOrigin, setConfigurationOrigin] =
    useState<typeof lineEditing>(null);
  const [configuredDraftFields, setConfiguredDraftFields] = useState<{ quantity: number; note: string }>();
  const [cancelState, setCancelState] = useState<string | null>(null);
  const [review, setReview] = useState<CartReview | null>(null);
  const [journeyOpen, setJourneyOpen] = useState(false);
  const initialReviewRequested = useRef(false);
  const [reviewEditing, setReviewEditing] = useState<CartReview | null>(null);
  const [working, setWorking] = useState(false),
    [retry, setRetry] = useState(false);
  const handledHomeRequest = useRef<number>(undefined);
  useEffect(() => {
    if (homeNewSaleRequest === undefined || handledHomeRequest.current === homeNewSaleRequest) return;
    handledHomeRequest.current = homeNewSaleRequest;
    if (!pedidoAberto && !loading && !retry && !quickOpening.current) setShowModal(true);
  }, [homeNewSaleRequest, pedidoAberto, loading, retry]);
  const flight = useRef(false);
  const pending = useRef<{
    run: () => Promise<unknown>;
    success: () => void;
    catalogFeedback?: { source: HTMLElement | null };
  } | null>(null);
  const currentReview = useQuery(
    api.venda.cart.review,
    review && credential && pedidoAberto
      ? { credential, unit, pedidoId: pedidoAberto.pedidoId }
      : "skip",
  );
  const editable =
    !pedidoDetalhe ||
    ["aberto", "reaberto"].includes(pedidoDetalhe.pedido.status);
  const unresolved = pedidoAberto
    ? operationDraft.record
    : openingDraft.record;
  const locked =
    working ||
    retry ||
    loading ||
    !activeDraft.ready || !openingDraft.ready || !operationDraft.ready ||
    !entryDraft.ready || !reviewDraft.ready || !lineDraft.ready ||
    Boolean(unresolved) ||
    !editable ||
    Boolean((initialOrder || activeDraft.record) && pedidoAberto && !pedidoDetalhe);
  const isDraft = Boolean(
    pedidoDetalhe &&
    editable &&
    pedidoDetalhe.pedido.statusEntidade === "ativo" &&
    !cartItems.some((item) => item.quantidade > 0),
  );
  useEffect(() => {
    onBusyChange?.(working || retry || loading || loadingDelivery);
  }, [working, retry, loading, loadingDelivery, onBusyChange]);
  function scope() {
    if (!credential || !pedidoAberto) throw new Error("client_unauthenticated");
    return {
      credential,
      unit,
      pedidoId: pedidoAberto.pedidoId,
      requestId: clientRequestId(),
    };
  }
  function resetOrder() {
    setReview(null);
    setReviewEditing(null);
    setEditing(null);
    setLineEditing(null);
    setConfigurationOrigin(null);
    setConfiguredDraftFields(undefined);
    setRemoving(null);
    setCancelState(null);
    setMobileBag(false);
    setPedidoAberto(null);
    setJourneyOpen(false);
    setSelectedClientId(null);
    setChosenClient(null);
    setShowCustomerPicker(false);
    quickOpening.current = null;
  }
  async function clearOrderDraft() {
    await Promise.all([
      entryDraft.clear(),
      reviewDraft.clear(),
      lineDraft.clear(),
      activeDraft.record?.value.pedidoId === pedidoAberto?.pedidoId ? activeDraft.clear() : undefined,
    ]);
  }
  const clearConfirmedDraft = useEffectEvent(async () => {
    await clearOrderDraft();
    if (!mounted.current) return;
    setServerConfirmed(true);
    resetOrder();
  });
  useEffect(() => {
    if (!initialOrder && !editable && !unresolved && operationDraft.ready &&
        entryDraft.ready && lineDraft.ready && reviewDraft.ready &&
        activeDraft.record?.value.pedidoId === pedidoAberto?.pedidoId && pedidoAberto &&
        !working && !retry) {
      void clearConfirmedDraft();
    }
  }, [initialOrder, editable, unresolved, operationDraft.ready, entryDraft.ready, lineDraft.ready,
    reviewDraft.ready, activeDraft.record, pedidoAberto, working, retry]);
  async function recoverOperation() {
    if (!unresolved || !credential || flight.current || working || loading) return;
    const operation = unresolved.value;
    const journal = operation.kind === "create" ? openingDraft : operationDraft;
    flight.current = true;
    setWorking(true);
    try {
      if (operation.kind === "create") {
        const result = await http.mutation(saleWrites.create, { ...operation.args, credential });
        await rememberOrder({
          ...result, canalOrigem: operation.args.canal, modalidade: operation.args.modalidade,
        }, operation.args.requestId);
        await entryDraft.clear();
        setShowModal(false);
        quickOpening.current = null;
        openingRequest.current = null;
      } else {
        await http.mutation(saleWrites[operation.kind], { ...operation.args, credential });
        if (operation.kind === "confirm" || operation.kind === "cancel") {
          await clearOrderDraft();
          resetOrder();
          onOrderClosed?.();
        }
        if (operation.kind === "add") await entryDraft.clear();
        if (operation.kind === "review") {
          await reviewDraft.clear();
          setReviewEditing(null);
        }
        if (operation.kind === "line" || operation.kind === "item") {
          await lineDraft.clear();
          setLineEditing(null);
          setEditing(null);
        }
        itemRequest.current = null;
      }
      await journal.clear(unresolved.id);
      setServerConfirmed(true);
    } catch (failure) {
      if (failure instanceof ConvexError) await journal.clear(unresolved.id);
      if (mounted.current) toast.error(operationalSaveErrorMessage(failure));
    } finally {
      flight.current = false;
      if (mounted.current) setWorking(false);
    }
  }
  async function execute(work = pending.current) {
    if (!work || flight.current) throw new Error("client_operation_pending");
    flight.current = true;
    pending.current = work;
    setWorking(true);
    setRetry(false);
    const loadingToken = work.catalogFeedback
      ? catalogFeedback.show({
          kind: "loading",
          message: "Salvando...",
          source: work.catalogFeedback.source,
        })
      : undefined;
    try {
      await work.run();
      if (!mounted.current) return;
      pending.current = null;
      work.success();
    } catch (failure) {
      if (failure instanceof ConvexError) {
        pending.current = null;
        const code = String(failure.data);
        if (mounted.current && !work.catalogFeedback)
          toast.error(
            code === "mesas_route"
              ? "Setor de preparo pendente. Solicite revisão ao gerente."
              : ["bag_review_required", "mesas_conflict"].includes(code)
                ? bagReviewMessage
                : code.startsWith("bag_")
                  ? bagUnavailableMessage
                  : clientErrorMessage(failure),
          );
      } else {
        setRetry(true);
        if (mounted.current && !work.catalogFeedback)
          toast.error("Não foi possível salvar. Tente novamente.");
      }
      if (mounted.current && work.catalogFeedback)
        saveErrorToken.current = catalogFeedback.show({
          kind: "error",
          message: operationalSaveErrorMessage(failure),
        });
      throw failure;
    } finally {
      if (loadingToken !== undefined) catalogFeedback.clear(loadingToken);
      flight.current = false;
      setWorking(false);
    }
  }
  function perform(
    run: () => Promise<unknown>,
    success: () => void,
    useCatalogFeedback = false,
  ) {
    if (pending.current || flight.current)
      return Promise.reject(new Error("client_operation_pending"));
    return execute({
      run,
      success,
      ...(useCatalogFeedback
        ? {
            catalogFeedback: {
              source:
                document.activeElement instanceof HTMLElement
                  ? document.activeElement
                  : null,
            },
          }
        : {}),
    });
  }
  function changeQuantity(item: CartItem, quantity: number) {
    if (locked) return;
    const data = {
      ...scope(),
      itemId: item._id,
      quantity,
      expectedRevision: cartItemRevision(item),
    };
    void perform(
      () => recordMutation({ kind: "quantity", args: withoutCredential(data) },
        () => http.mutation(saleWrites.quantity, data)),
      () => {},
    ).catch(() => {});
  }
  function removeItem() {
    if (locked || !removing) return;
    const data = {
      ...scope(),
      itemId: removing._id,
      expectedRevision: cartItemRevision(removing),
    };
    void perform(
      () => recordMutation({ kind: "remove", args: withoutCredential(data) },
        () => http.mutation(saleWrites.remove, data),
        () => lineDraft.record?.value.itemId === data.itemId ? lineDraft.clear() : Promise.resolve()),
      () => {
        setRemoving(null);
        if (editing === removing._id) setEditing(null);
        catalogFeedback.show({ kind: "success", message: "Item retirado." });
      },
      true,
    ).catch(() => {});
  }
  async function saveItem(input: BagInput, expectedRevision: string) {
    if (!editing) return;
    const data = {
      ...scope(),
      itemId: editing,
      input,
      expectedRevision: configurationOrigin
        ? cartItemRevision(configurationOrigin.item)
        : expectedRevision,
    };
    await perform(
      () => recordMutation({ kind: "item", args: withoutCredential(data) },
        () => http.mutation(saleWrites.item, data),
        () => lineDraft.clear()),
      () => {
        saveErrorToken.current = undefined;
        setEditing(null);
        setConfigurationOrigin(null);
        if (mounted.current)
          catalogFeedback.show({
            kind: "success",
            message: operationalSavedMessage,
          });
      },
      true,
    );
  }
  async function selectCustomer(client: ClientSummary) {
    if (locked || flight.current || quickOpening.current) return;
    if (!pedidoAberto) {
      setChosenClient(client);
      setSelectedClientId(client._id);
      setShowCustomerPicker(false);
      return;
    }
    if (!credential || !pedidoDetalhe) return;
    const data = {
      credential,
      unit,
      pedidoId: pedidoAberto.pedidoId,
      clientId: client._id,
      expectedClientId: pedidoDetalhe.pedido.clientRegistrationId ?? null,
      expectedClientVersion: client.version,
      requestId: clientRequestId(),
    };
    await execute({
      run: () => http.mutation(api.clients.manage.selectForOrder, data),
      success: () => {
        setChosenClient(client);
        setSelectedClientId(client._id);
        setShowCustomerPicker(false);
      },
    }).catch(() => {});
  }
  function closeReviewEditor() {
    if (locked) return;
    if (saveErrorToken.current !== undefined)
      catalogFeedback.clear(saveErrorToken.current);
    saveErrorToken.current = undefined;
    setReview(reviewEditing);
    setReviewEditing(null);
  }
  async function saveReviewChanges(changes: ReviewEdits) {
    if (!reviewEditing || locked) return;
    if (!changes.length) {
      closeReviewEditor();
      return;
    }
    const data = {
      ...scope(),
      expectedItems: reviewEditing.itens.map((item) => ({
        itemId: item._id,
        revision: cartItemRevision(item),
      })),
      changes,
    };
    let updated: CartReview;
    await perform(
      async () => {
        updated = await recordMutation({ kind: "review", args: withoutCredential(data) },
          () => http.mutation(saleWrites.review, data),
          () => reviewDraft.clear());
      },
      () => {
        saveErrorToken.current = undefined;
        setReview(updated);
        setReviewEditing(null);
        catalogFeedback.show({
          kind: "success",
          message: operationalSavedMessage,
        });
      },
      true,
    );
  }
  async function openReview(contactSaved = false) {
    if (
      locked ||
      flight.current ||
      !cartItems.length ||
      !credential ||
      !pedidoAberto
    )
      return;
    if (
      !contactSaved &&
      pedidoAberto.modalidade === "delivery" &&
      (!pedidoDetalhe?.pedido.clienteNomeSnapshot ||
        !pedidoDetalhe.pedido.clienteTelefoneSnapshot ||
        !pedidoDetalhe.pedido.enderecoEntrega?.logradouro)
    ) {
      setMobileBag(false);
      setConfirmAfterDeliverySave(true);
      setShowDeliveryModal(true);
      return;
    }
    flight.current = true;
    setWorking(true);
    try {
      const result = await http.query(api.venda.cart.review, {
        credential,
        unit,
        pedidoId: pedidoAberto.pedidoId,
      });
      setMobileBag(false);
      if (!mounted.current) return;
      if (pedidoAberto.modalidade === "delivery") {
        const data = {
          credential,
          unit,
          pedidoId: pedidoAberto.pedidoId,
          expectedReviewHash: result.hash,
          requestId: clientRequestId(),
        };
        await recordMutation({ kind: "confirm", args: withoutCredential(data) },
          () => http.mutation(saleWrites.confirm, data), clearOrderDraft);
        toast.success("Pedido enviado para preparo.");
        resetOrder();
        onOrderClosed?.();
        return;
      }
      if (reviewDraft.record) {
        if (reviewDraft.record.originVersion === result.hash) {
          setReviewEditing(result);
          return;
        }
        toast.error("O pedido mudou desde que o rascunho foi salvo. Confira a versão atual.");
      }
      setReview(result);
    } catch (failure) {
      if (mounted.current) toast.error(clientErrorMessage(failure));
    } finally {
      flight.current = false;
      setWorking(false);
    }
  }
  const requestInitialReview = useEffectEvent(() => {
    void openReview();
  });
  useEffect(() => {
    if (
      reviewOnOpen &&
      !initialReviewRequested.current &&
      !locked &&
      cartItems.length
    ) {
      initialReviewRequested.current = true;
      requestInitialReview();
    }
  }, [reviewOnOpen, locked, cartItems.length, requestInitialReview]);
  function confirmOrder() {
    if (locked || !review) return;
    const data = { ...scope(), expectedReviewHash: review.hash };
    void perform(
      () => recordMutation({ kind: "confirm", args: withoutCredential(data) },
        () => http.mutation(saleWrites.confirm, data), clearOrderDraft),
      () => {
        if (mounted.current)
          toast.success(
            "Pedido #" + pedidoAberto?.numero + " enviado à produção!",
          );
        resetOrder();
        onOrderClosed?.();
      },
    ).catch(() => {});
  }
  function editReviewedOrder() {
    if (!review || locked) return;
    setReviewEditing(review);
    setReview(null);
  }
  function cancelOrder() {
    if (locked || !cancelState) return;
    const data = {
      ...scope(),
      expectedState: cancelState,
      reason: "Cancelado pelo operador no atendimento",
    };
    void perform(
      () => recordMutation({ kind: "cancel", args: withoutCredential(data) },
        () => http.mutation(saleWrites.cancel, data), clearOrderDraft),
      () => {
        resetOrder();
        if (mounted.current)
          toast.success(isDraft ? "Rascunho encerrado." : "Pedido cancelado");
        onOrderClosed?.();
      },
    ).catch(() => {});
  }
  function openLineEditor(item: CartItem) {
    setMobileBag(false);
    const saved = lineDraft.record?.value.itemId === item._id &&
      lineDraft.record.originVersion === cartItemRevision(item)
      ? lineDraft.record.value : undefined;
    if (item.configurationSnapshot) {
      setConfigurationOrigin(null);
      const quantity = Number(saved?.quantity);
      setConfiguredDraftFields(saved && Number.isFinite(quantity) && quantity > 0 ? { quantity, note: saved.note } : undefined);
      setEditing(item._id);
    } else {
      setLineEditing({ item });
    }
  }
  const restoreLineEditor = useEffectEvent(() => {
    const saved = lineDraft.record;
    const item = cartItems.find((row) => row._id === saved?.value.itemId);
    if (saved && item && saved.originVersion === cartItemRevision(item)) openLineEditor(item);
  });
  const restoredOrder = useRef<string>(undefined);
  useEffect(() => {
    if (locked || !pedidoAberto || !pedidoDetalhe || reviewOnOpen || restoredOrder.current === pedidoAberto.pedidoId) return;
    restoredOrder.current = pedidoAberto.pedidoId;
    restoreLineEditor();
  }, [locked, pedidoAberto, pedidoDetalhe, reviewOnOpen]);
  const saleDraftStatus = [entryDraft.status, lineDraft.status, reviewDraft.status, operationDraft.status, openingDraft.status];
  const draftMessage = saleDraftStatus.includes("saving") ? "Salvando neste aparelho…" :
    saleDraftStatus.includes("unavailable") ? "Rascunho local indisponível." :
      saleDraftStatus.includes("saved") ? "Salvo neste aparelho" :
        serverConfirmed ? "Confirmado no servidor" : null;
  const draftFeedback = draftMessage &&
    <p role="status" className="mt-2 text-xs text-muted-foreground">{draftMessage}</p>;
  const cartProps = {
    items: cartItems,
    onQuantity: changeQuantity,
    onRemove: setRemoving,
    onEdit: (id: Id<"itensPedido">) => {
      const item = cartItems.find((row) => row._id === id);
      if (item) openLineEditor(item);
    },
    onConfirm: () => void openReview(),
    confirmLabel:
      pedidoAberto?.modalidade === "delivery"
        ? "Enviar para preparo"
        : "Confirmar pedido",
    onCancel: () => {
      if (pedidoDetalhe)
        setCancelState(
          stableCartValue({
            pedido: pedidoDetalhe.pedido,
            itens: pedidoDetalhe.itens.map(cartItemRevision),
          }),
        );
    },
    loading: locked,
    cancelLabel: isDraft ? "Encerrar rascunho" : undefined,
    pendingEntry: entryPending,
    hasOrder: Boolean(pedidoAberto),
    numero: pedidoAberto?.numero ?? null,
    totalLiquido,
    charges: pedidoDetalhe
      ? nativeChargeSummary(pedidoDetalhe.pedido)
      : undefined,
  };

  const handleSalvarDadosDelivery = async (dados: DadosDelivery) => {
    if (!pedidoAberto || !credential) return;
    setLoadingDelivery(true);
    try {
      await atualizarDadosDelivery({
        pedidoId: pedidoAberto.pedidoId,
        credential,
        unit,
        ...dados,
      });
      if (!mounted.current) return;
      setShowDeliveryModal(false);
      if (mounted.current) toast.success("Dados do delivery salvos");
      // Após salvar, abre a revisão explícita antes do envio.
      if (confirmAfterDeliverySave) {
        await openReview(true);
      }
      setConfirmAfterDeliverySave(false);
    } catch {
      if (mounted.current) toast.error("Erro ao salvar dados do delivery");
    } finally {
      setLoadingDelivery(false);
    }
  };

  const recovery = retry ? (
    <div
      role={editing || lineEditing || reviewEditing ? undefined : "alert"}
      className="space-y-2"
    >
      {!editing && !lineEditing && !reviewEditing && (
        <p className={catalogReadingTextClassName}>
          Não foi possível salvar. Tente novamente.
        </p>
      )}
      <Button
        className="min-h-11 w-full"
        disabled={working}
        onClick={() => void execute().catch(() => {})}
      >
        Tentar novamente
      </Button>
    </div>
  ) : undefined;

  const recoveryPanel = recovery ? (
    <div
      className="fixed left-1/2 top-3 z-[120] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-[14px] border border-border bg-card p-3 shadow-lg"
      style={
        editing
          ? {
              top: "calc(var(--operational-editor-top,0px) + env(safe-area-inset-top) + 5.25rem)",
            }
          : undefined
      }
    >
      {recovery}
    </div>
  ) : undefined;

  return (
    <CatalogReadingSurface>
      <div
        className={`flex flex-col ${operationalViewportClassName} bg-[#fbfaf7] text-[#27251f] dark:bg-background dark:text-foreground`}
      >
        {/* Header */}
        <OperationalPageHeader
          inlineHome={!initialOrder}
          home={!initialOrder}
          backDisabled={working || Boolean(retry)}
          title={pedidoAberto?.modalidade === "delivery" ? "Delivery" : "PDV"}
          backLabel={
            backLabel ?? (initialOrder ? "Voltar para o Histórico" : undefined)
          }
          onBack={() => {
            if (!working && !retry) onBack();
          }}
          unit={unit}
          queueControl={embedded && !homeCards ? (
            <OperationalHomeRoutineGrid label="Rotinas do PDV" options={[
              { label: "Novo pedido", icon: ReceiptText, selected: true,
                disabled: Boolean(pedidoAberto || loading || retry),
                onClick: () => { if (!quickOpening.current) setShowModal(true); } },
            ]} />
          ) : undefined}
          navigationActions={
            <OperationalAppearanceMenu
              title="Opções do PDV"
              context={pedidoAberto ? "Pedido em andamento" : "Sem pedido aberto"}
            >
              {!pedidoAberto ? (
                <Button
                  type="button"
                  variant="ghost"
                  className={operationalMenuRowClassName}
                  disabled={loading || Boolean(quickOpening.current)}
                  onClick={() => setShowModal(true)}
                >
                  <Plus aria-hidden="true" className="size-5 shrink-0" />
                  Novo pedido
                </Button>
              ) : undefined}
            </OperationalAppearanceMenu>
          }
        />
        {pedidoAberto && (
          <div
            className={`flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 ${catalogReadingTextClassName}`}
          >
            <p>
              Pedido #{pedidoAberto.numero} · {pedidoAberto.canalOrigem} /{" "}
              {pedidoAberto.modalidade.replace("_", " ")}
            </p>
            {credential && !review && <Button type="button" variant="ghost" size="icon" className="size-11"
              aria-label="Jornada 360º" title="Jornada 360º" aria-haspopup="dialog" disabled={locked}
              onClick={() => setJourneyOpen(true)}><Route className="size-5" aria-hidden="true" /></Button>}
            {pedidoAberto.modalidade === "delivery" && (
              <Button
                type="button"
                variant="outline"
                disabled={locked}
                onClick={() => {
                  setConfirmAfterDeliverySave(false);
                  setShowDeliveryModal(true);
                }}
                className="min-h-11 text-inherit"
              >
                <Bike className="h-5 w-5" />
                Dados delivery
              </Button>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Catálogo */}
          <div className="grid min-w-0 gap-5 p-3 lg:grid-cols-[minmax(0,1fr)_26rem]">
            <div className="min-w-0">
              <Button
                type="button"
                variant="ghost"
                aria-label="Cliente do pedido"
                aria-haspopup="dialog"
                disabled={
                  locked ||
                  Boolean(quickOpening.current) ||
                  Boolean(pedidoAberto && !pedidoDetalhe)
                }
                onClick={() => setShowCustomerPicker(true)}
                className={`h-auto min-h-11 w-full justify-between px-0 text-left font-semibold whitespace-normal ${catalogReadingTextClassName}`}
              >
                <span className="min-w-0 break-words">
                  {pedidoDetalhe?.pedido.clienteNomeSnapshot ??
                    chosenClient?.name ??
                    selectedClient?.name ??
                    registry?.general?.name ??
                    "Consumidor final"}
                </span>
                <ChevronDown
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </Button>
              <hr
                className={customerSearchSeparatorClassName}
                data-customer-search-separator
              />
              {receivableScope && (
                <Button
                  type="button"
                  variant="outline"
                  className="my-2 h-auto min-h-11 max-w-full gap-2 whitespace-normal"
                  aria-haspopup="dialog"
                  disabled={
                    Boolean(pedidoAberto && !pedidoDetalhe) ||
                    Boolean(orderClientId && registry === undefined)
                  }
                  onClick={() =>
                    setReceivables({ clientId: receivableClientId })
                  }
                >
                  <Wallet className="size-4 shrink-0" aria-hidden="true" />
                  {receivableClientId
                    ? "Contas do cliente"
                    : "Consultar contas a receber"}
                </Button>
              )}
              {pedidoAberto && credential && unit === "matriz" && (
                <ClientCreditTerms
                  scope={{
                    credential,
                    unit,
                    mode: hasOperationalRole(
                      operator,
                      ["gerente", "caixa"],
                      unit,
                    )
                      ? "caixa"
                      : "atendimento",
                  }}
                  order={{
                    kind: "presencial",
                    pedidoId: pedidoAberto.pedidoId,
                  }}
                />
              )}
              <OperationalSaleEntry
                autoFocus
                catalogScope={credential ? { credential, unit, allowSupplies: true } : undefined}
                onPendingChange={setEntryPending}
                focusKey={pedidoAberto?.pedidoId ?? "pdv-pending"}
                disabled={locked || Boolean(editing || lineEditing || review)}
                initialSelection={initialSelection}
                initialDraft={entryDraft.record?.value}
                onDraftChange={(draft) => {
                  if (draft) entryDraft.save(draft, pedidoAberto
                    ? stableCartValue(cartItems.map(cartItemRevision)) : "novo");
                  else void entryDraft.clear();
                }}
                onInclude={includeConfiguredItems}
                isActive={() => mounted.current}
              />
              {!reviewEditing && !editing && !lineEditing && draftFeedback}
              {unresolved && !working && !loading && !retry && (
                <Button type="button" variant="outline" className="mt-2 min-h-11" onClick={() => void recoverOperation()}>
                  Retomar envio do rascunho
                </Button>
              )}
              {reviewDraft.record && !locked && !reviewEditing && !review && (
                <Button type="button" variant="outline" className="mt-2 min-h-11" onClick={() => void openReview()}>
                  Retomar revisão
                </Button>
              )}
            </div>

            <aside
              className="min-w-0 lg:border-l lg:border-border lg:pl-4"
              aria-label="Sacola do pedido"
            >
              <Carrinho {...cartProps} />
            </aside>
          </div>
        </div>
        {mobileBag && (
          <OperationalDialog
            open
            title="Sacola"
            footer={recovery}
            busy={working || retry}
            onClose={() => setMobileBag(false)}
          >
            <Carrinho {...cartProps} embedded />
          </OperationalDialog>
        )}
        {review && (
          <OrderReview
            review={review}
            recovery={recovery}
            busy={working || retry}
            changed={!currentReview || currentReview.hash !== review.hash}
            onConfirm={confirmOrder}
            onEdit={editReviewedOrder}
            onJourney={credential && pedidoAberto ? () => setJourneyOpen(true) : undefined}
            onClose={() => {
              setReview(null);
              if (reviewOnOpen) onBack();
            }}
          />
        )}
        {journeyOpen && pedidoAberto && credential && (
          <OrderJourneyDialog
            scope={{ credential, unit, order: { kind: "presencial", pedidoId: pedidoAberto.pedidoId },
              view: reviewOnOpen ? undefined : "pdv" }}
            onClose={() => setJourneyOpen(false)}
            actions={step => (step === "sale" || step === "entry") && (
              <>
                {review ? <>
                  <Button type="button" variant="outline" className="min-h-11" disabled={locked}
                    onClick={() => { setJourneyOpen(false); editReviewedOrder(); }}>Editar itens</Button>
                  <Button type="button" className="min-h-11"
                    disabled={locked || !currentReview || currentReview.hash !== review.hash || Boolean(review.issues.length)}
                    onClick={() => { setJourneyOpen(false); confirmOrder(); }}>Confirmar pedido</Button>
                </> : <Button type="button" className="min-h-11" disabled={locked || !cartItems.length}
                  onClick={() => { setJourneyOpen(false); void openReview(); }}>Revisar pedido</Button>}
                {pedidoAberto.modalidade === "delivery" && <Button type="button" variant="outline" className="min-h-11"
                  disabled={locked} onClick={() => {
                    setJourneyOpen(false);
                    setConfirmAfterDeliverySave(false);
                    setShowDeliveryModal(true);
                  }}>Alterar entrega</Button>}
              </>
            )}
          />
        )}
        {reviewEditing && credential && (
          <OrderReviewEditor
            review={reviewEditing}
            credential={credential}
            unit={unit}
            busy={working || retry}
            recovery={<>{draftFeedback}{recoveryPanel}</>}
            initialDraft={reviewDraft.record?.originVersion === reviewEditing.hash ? reviewDraft.record.value : undefined}
            onDraftChange={(draft) => reviewDraft.save(draft, reviewEditing.hash)}
            onSave={saveReviewChanges}
            onClose={closeReviewEditor}
          />
        )}
        {editing && pedidoAberto && credential && (
          <OperationalItemEditor
            key={editing}
            credential={credential}
            unit={unit}
            pedidoId={pedidoAberto.pedidoId}
            itemId={editing}
            busy={working || retry || Boolean(removing)}
            feedbackOwner="caller"
            recoveryControl={removing ? undefined : <>{draftFeedback}{recoveryPanel}</>}
            initialOverride={configurationOrigin?.draft ?? configuredDraftFields}
            onDraftChange={({ quantity, note }, originVersion) =>
              lineDraft.save({ itemId: editing, quantity: String(quantity), note }, originVersion)}
            onSave={saveItem}
            onRemove={() => {
              const item = cartItems.find((row) => row._id === editing);
              if (item) setRemoving(item);
            }}
            onClose={() => {
              if (saveErrorToken.current !== undefined)
                catalogFeedback.clear(saveErrorToken.current);
              saveErrorToken.current = undefined;
              setEditing(null);
              setConfiguredDraftFields(undefined);
              if (configurationOrigin) {
                setLineEditing(configurationOrigin);
                setConfigurationOrigin(null);
              }
            }}
          />
        )}
        {lineEditing && (
          <OperationalSaleLineDialog
            feedbackOwner="caller"
            key={lineEditing.item._id}
            line={{
              key: lineEditing.item._id,
              name: lineEditing.item.nomeProdutoSnapshot,
              quantity: lineEditing.item.quantidade,
              saleUnit:
                lineEditing.item.configurationSnapshot?.saleUnit ??
                lineEditing.item.catalogSnapshot?.saleUnit,
              unitCents: Math.round(
                lineEditing.item.precoProdutoSnapshot * 100,
              ),
              totalCents: Math.round(lineEditing.item.subtotal * 100),
              note:
                lineEditing.item.observacaoItem ??
                lineEditing.item.configurationSnapshot?.note,
            }}
            initialDraft={lineEditing.draft ?? (lineDraft.record?.value.itemId === lineEditing.item._id &&
              lineDraft.record.originVersion === cartItemRevision(lineEditing.item) ? lineDraft.record.value : undefined)}
            onDraftChange={(fields) => lineDraft.save({ itemId: lineEditing.item._id, ...fields }, cartItemRevision(lineEditing.item))}
            disabled={working || retry}
            onClose={() => {
              if (saveErrorToken.current !== undefined)
                catalogFeedback.clear(saveErrorToken.current);
              saveErrorToken.current = undefined;
              setLineEditing(null);
            }}
            onConfigure={
              lineEditing.item.configurationSnapshot
                ? (draft) => {
                    setConfigurationOrigin({ ...lineEditing, draft });
                    setLineEditing(null);
                    setEditing(lineEditing.item._id);
                  }
                : undefined
            }
            onSave={async (quantity, note) => {
              const data = {
                ...scope(),
                itemId: lineEditing.item._id,
                expectedRevision: cartItemRevision(lineEditing.item),
                quantity,
                note,
              };
              await perform(
                () => recordMutation({ kind: "line", args: withoutCredential(data) },
                  () => http.mutation(saleWrites.line, data), () => lineDraft.clear()),
                () => {
                  setLineEditing(null);
                  catalogFeedback.show({
                    kind: "success",
                    message: operationalSavedMessage,
                  });
                },
                true,
              );
            }}
            onRemove={async () => {
              const data = {
                ...scope(),
                itemId: lineEditing.item._id,
                expectedRevision: cartItemRevision(lineEditing.item),
                quantity: 0,
                note: lineEditing.item.observacaoItem ?? "",
              };
              await perform(
                () => recordMutation({ kind: "line", args: withoutCredential(data) },
                  () => http.mutation(saleWrites.line, data), () => lineDraft.clear()),
                () => {
                  setLineEditing(null);
                  catalogFeedback.show({
                    kind: "success",
                    message: "Item retirado.",
                  });
                },
                true,
              );
            }}
          >
            {draftFeedback}
            {recovery}
          </OperationalSaleLineDialog>
        )}
        {removing && (
          <OperationalDialog
            open
            title="Excluir este item?"
            busy={working || retry}
            onClose={() => setRemoving(null)}
            footer={
              <div className="space-y-3">
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    disabled={working || retry}
                    onClick={() => setRemoving(null)}
                    className="min-h-11 flex-1"
                  >
                    Cancelar
                  </Button>
                  <Button
                    disabled={locked}
                    onClick={removeItem}
                    className="min-h-11 flex-1"
                  >
                    Excluir
                  </Button>
                </div>
                {recovery}
              </div>
            }
          >
            <p className={catalogReadingTextClassName}>
              <strong>{removing.nomeProdutoSnapshot}</strong> será removido da
              Sacola.
            </p>
          </OperationalDialog>
        )}
        {cancelState && (
          <OperationalDialog
            open
            title={isDraft ? "Encerrar este rascunho?" : "Cancelar pedido"}
            busy={working || retry}
            onClose={() => setCancelState(null)}
            footer={
              <div className="space-y-3">
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    disabled={working || retry}
                    onClick={() => setCancelState(null)}
                    className="min-h-11 flex-1"
                  >
                    Voltar
                  </Button>
                  <Button
                    disabled={locked}
                    onClick={cancelOrder}
                    className="min-h-11 flex-1"
                  >
                    {isDraft ? "Encerrar rascunho" : "Cancelar pedido"}
                  </Button>
                </div>
                {recovery}
              </div>
            }
          >
            <p className={catalogReadingTextClassName}>
              {isDraft ? (
                "O registro e o histórico do pedido serão preservados."
              ) : (
                <>Pedido #{pedidoAberto?.numero}</>
              )}
            </p>
          </OperationalDialog>
        )}
        {retry &&
          !editing &&
          !lineEditing &&
          !review &&
          !reviewEditing &&
          !mobileBag &&
          !removing &&
          !cancelState &&
          !showCustomerPicker &&
          recoveryPanel}

        {receivables && receivableScope && (
          <ClientReceivableLookup
            scope={receivableScope}
            clientId={receivables.clientId}
            onClose={() => setReceivables(null)}
          />
        )}
        {showCustomerPicker && (
          <OperationalDialog
            open
            title="Cliente"
            busy={working || retry}
            onClose={() => setShowCustomerPicker(false)}
            footer={recovery}
          >
            <CustomerPicker
              unit={unit}
              delivery={pedidoAberto?.modalidade === "delivery"}
              value={
                pedidoAberto
                  ? chosenClient?._id ===
                    pedidoDetalhe?.pedido.clientRegistrationId
                    ? chosenClient
                    : null
                  : (chosenClient ?? registry?.general ?? null)
              }
              showHeading={false}
              selectAfterCreate
              disabled={working || retry}
              onChange={(client) => void selectCustomer(client)}
            />
          </OperationalDialog>
        )}

        {/* Modal de novo atendimento */}
        {showModal && (
          <NovoPedidoModal
            onConfirm={handleIniciarAtendimento}
            onClose={() => setShowModal(false)}
            unit={unit}
            loading={loading}
          />
        )}

        {/* Modal de dados delivery */}
        {showDeliveryModal && pedidoAberto && (
          <ModalDadosDelivery
            dadosIniciais={{
              clienteNomeSnapshot: pedidoDetalhe?.pedido.clienteNomeSnapshot,
              clienteTelefoneSnapshot:
                pedidoDetalhe?.pedido.clienteTelefoneSnapshot,
              enderecoEntrega:
                pedidoDetalhe?.pedido.enderecoEntrega ??
                (selectedClient?.addresses[0]
                  ? { ...selectedClient.addresses[0] }
                  : {
                      logradouro: "",
                      numero: "",
                      bairro: "",
                      cidade: defaultClientCity,
                      uf: defaultClientUf,
                      cep: defaultClientCep,
                    }),
            }}
            onConfirm={handleSalvarDadosDelivery}
            onClose={() => {
              setConfirmAfterDeliverySave(false);
              setShowDeliveryModal(false);
            }}
            loading={loadingDelivery}
          />
        )}
      </div>
      {catalogFeedback.node}
    </CatalogReadingSurface>
  );
}

export default function VendaPage(props: Props) {
  const access = useOperatorAccess();
  const requestedUnit = props.initialUnit ?? access.operator?.units.find((value) => value !== "*") ?? "matriz";
  if (
    !access.ready ||
    !access.credential ||
    !access.operator ||
    !hasOperationalRole(
      access.operator,
      ["gerente", "atendente", "caixa"],
      requestedUnit,
    ) || (!access.operator.units.includes(requestedUnit) && !access.operator.units.includes("*"))
  )
    return null;
  return (
    <TrackingBoundary
      key={access.credential + requestedUnit + access.operator.operatorId}
      audience="operator"
      className="contents"
    >
      <AuthorizedVendaPage {...props} initialUnit={requestedUnit} operator={access.operator} />
    </TrackingBoundary>
  );
}
