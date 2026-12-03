import { campaignDraft, campaignItem, campaignMime } from "./catalog/campaignContracts";
import { estimatePeriod, stageEstimateRules } from "./operations/deliveryEstimatesModel";
import { deliveryPixFields } from "./operations/deliveryPixContracts";
import { courierShift, courierShiftHours } from "./operations/courierShiftHours";
import { courierDateAdjustment, courierFrequency, courierScheduleTiming } from "./operations/courierScheduleRules";
import { deliveryWindow, staffAssignmentRef, staffScheduleMember, staffScheduleSource, staffShift } from "./operations/staffScheduleRules";
import { sachetCheckFields, sachetMovementFields, sachetSettings } from "./operations/deliverySachetsContracts";
import {
  customerCreditFields,
  orderCreditFields,
  publicSupplyFields,
  customerReceiptFields,
  clientFinanceEventFields,
  publicInvoiceFields,
} from "./clients/creditContracts";
import { paperPreparationFields } from "./operations/paperPreparationModel";
import { reasonAttachmentFields, reasonMediaKind } from "./operations/reasonMediaContracts";
import { receivedProblemFields } from "./operations/receivedDeliveryContracts";
import {
  dineInSettingsFields,
  dineInLocationFields,
  dineInVisitFields,
  dineInConsumptionFields,
  dineInRequestFields,
  dineInEventFields,
  itemSettlementFields,
} from "./operations/dineInContracts";
import {
  correctionTaskFields,
  correctionTaskEventFields,
} from "./operations/correctionTaskContracts";
import { paymentPortion } from "./operations/paymentPlan";
import { conferenceCorrection } from "./operations/conferenceCorrectionContracts";
import { encomendaFields } from "./encomendas/contracts";
import {
  attentionSnapshotFields,
  attentionStatusValidator,
} from "./catalog/managerIssueContracts";
import {
  terminalFields,
  terminalEventAction,
} from "./operations/terminalsContracts";
import { changeFields, changeEventFields } from "./operations/changesContracts";
import { orderPrintEmissionFields } from "./operations/orderPrintContracts";
import {
  cashPrintDocumentFields,
  cashPrintJobFields,
  cashPrintStationFields,
  cashPrintEventFields,
} from "./operations/attendancePrintContracts";
import {
  sectorReturnEventFields,
  sectorReturnResult,
} from "./operations/returnsContracts";
import {
  accountFields,
  accountingEntryFields,
} from "./operations/accountingContracts";
import {
  reconciliationFields,
  reconciliationEventFields,
} from "./operations/reconciliationContracts";
import { productionStation } from "./production/contracts";
import { functionRole } from "./production/functions";
import { defineSchema, defineTable } from "convex/server";
import { catalogHoursWindow } from "./business/catalogCheckoutContracts";
import { whatsappFlow, whatsappMilestone } from "./operations/whatsappConfig";
import {
  erpChatThreadFields,
  erpChatMessageFields,
  erpChatReadFields,
  erpChatOperationFields,
  erpChatAttachmentFields,
} from "./chat/nativeContracts";
import {
  manualContactFields,
  manualContactResult,
  manualContactStatus,
} from "./operations/manualOrderContactContracts";
import {
  bagProjectionFields,
  bagInputValidator,
  bagResolvedItemValidator,
} from "./catalog/bagContracts";
import {
  requestSnapshotFields,
  requestReceiptValidator,
} from "./catalog/requestContracts";
import {
  attendanceActor,
  attendanceRoute,
} from "./catalog/attendanceContracts";
import {
  preparationItemState,
  preparationEvent,
  preparationActor,
} from "./catalog/preparationContracts";
import {
  deliveryProjectionFields,
  deliveryQuoteValidator,
  deliveryProjectionValidator,
  deliveryRatesValidator,
  deliveryRatesFields,
} from "./catalog/deliveryContracts";
import {
  clientAddressValidator,
  clientAuditStateValidator,
  clientIssueKind,
} from "./clients/contracts";
import { v } from "convex/values";
import { businessIdentity } from "./business/contracts";
import { bankDestination, channelSettings, serviceSetup } from "./business/receivingSetupContracts";
import { purchaseReceiptDocument } from "./operations/receiptContracts";
import { cashCardPayoutFields, cashManualMovementFields, cashShiftFields } from "./operations/cashShiftContracts";
import {
  basketOrder,
  basketState,
  basketFact,
  basketActor,
  basketAction,
} from "./operations/basketContracts";
import {
  dispatchFields,
  dispatchEvent,
  dispatchResult,
} from "./operations/dispatchContracts";
import {
  financeFields,
  financeEventFields,
  paymentMethod,
} from "./operations/financeContracts";
import { merchandisingValidator } from "./catalog/merchandisingUtils";
import { commercialSector, photoMime, productCostScope, productCostSource, productRecipeComponent, reviewProductFields } from "./catalog/productReviewContracts";
import { inventoryLine, movementKind, stockItem, stockRecipeRevision, stockUse } from "./stock/contracts";
import { commissionTarget, fixedCostFields, resultsSale } from "./management/resultsContracts";
import { productClass, unitPriceFields } from "./catalog/productClassContracts";
import { highlightsConfigValidator } from "./catalog/highlightsUtils";
import {
  catalogCustomerUnit,
  customerDataFields,
  customerSnapshotValidator,
} from "./catalog/customerContextContracts";
import {
  cartContractVersionValidator,
  cartItemContractValidator,
  catalogCartContractValidator,
  catalogMigrationStatusValidator,
  conversionSnapshotValidator,
  conversionSnapshotVersionValidator,
  imageOriginValidator,
  imageStatusValidator,
  optionMetadataValidator,
  optionTypeValidator,
  pizzaKindValidator,
  pizzaPricingPolicyValidator,
  priceStatusValidator,
  productOriginValidator,
  upgradeOperationalStatusValidator,
} from "./catalog/contracts";

const enderecoEntrega = v.object({
  cep: v.string(),
  logradouro: v.string(),
  numero: v.string(),
  complemento: v.optional(v.string()),
  bairro: v.string(),
  cidade: v.string(),
  uf: v.string(),
  referencia: v.optional(v.string()),
  latitude: v.optional(v.number()),
  longitude: v.optional(v.number()),
});

const adicionalItem = v.object({
  adicionalId: v.string(),
  nomeSnapshot: v.string(),
  precoSnapshot: v.number(),
  quantidade: v.number(),
});

export default defineSchema({
  operationalExtras: defineTable({
    unit: v.string(),
    operatorId: v.id("operators"),
    action: v.union(
      v.literal("link_delivery_terminal"),
      v.literal("verify_correction"),
      v.literal("resolve_delivery_issue"),
      v.literal("review_refund"),
    ),
    grantedBy: v.id("operators"),
    grantedAt: v.number(),
    revokedBy: v.optional(v.id("operators")),
    revokedAt: v.optional(v.number()),
  }).index("by_operator_action", ["unit", "operatorId", "action"]),
  contextualOrderGrants: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    action: v.union(v.literal("verify_correction"), v.literal("resolve_delivery_issue"), v.literal("review_refund")),
    subject: v.string(),
    version: v.number(),
    operatorId: v.id("operators"),
    grantedBy: v.id("operators"),
    reason: v.string(),
    grantedAt: v.number(),
    expiresAt: v.number(),
    usedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
  }).index("by_context", ["unit", "orderKey", "action", "subject", "operatorId"]),
  refundReviews: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    version: v.number(),
    amountCents: v.number(),
    operatorId: v.id("operators"),
    operatorName: v.string(),
    note: v.string(),
    at: v.number(),
  }).index("by_order_version", ["unit", "orderKey", "version"]),
  orderTerminalGrants: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    operatorId: v.id("operators"),
    courierId: v.id("operators"),
    terminalId: v.id("paymentTerminals"),
    grantedBy: v.id("operators"),
    grantedAt: v.number(),
    expiresAt: v.number(),
    reason: v.string(),
    usedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
    revokedBy: v.optional(v.id("operators")),
  }).index("by_order_operator", ["unit", "orderKey", "operatorId"]),
  dineInSettings: defineTable(dineInSettingsFields).index("by_unit", ["unit"]),
  dineInLocations: defineTable(dineInLocationFields)
    .index("by_token", ["token"])
    .index("by_unit_key", ["unit", "key"]),
  dineInVisits: defineTable(dineInVisitFields)
    .index("by_location_state", ["locationId", "state"])
    .index("by_order", ["pedidoId"])
    .index("by_unit_state", ["unit", "state"]),
  dineInConsumptions: defineTable(dineInConsumptionFields)
    .index("by_visit_credential", ["visitId", "credentialHash"])
    .index("by_location_credential", [
      "locationId",
      "credentialHash",
      "createdAt",
    ])
    .index("by_visit", ["visitId"]),
  dineInRequests: defineTable(dineInRequestFields)
    .index("by_consumption_operation", ["consumptionId", "operationId"])
    .index("by_visit", ["visitId", "createdAt"])
    .index("by_unit_state", ["unit", "state", "createdAt"]),
  dineInEvents: defineTable(dineInEventFields)
    .index("by_order", ["unit", "orderKey", "at"])
    .index("by_visit", ["visitId", "at"]),
  commercialSectorCells: defineTable({
    unit: v.string(),
    key: v.string(),
    label: v.string(),
    position: v.number(),
    active: v.boolean(),
    version: v.number(),
    updated: basketFact,
  }).index("by_unit", ["unit", "key"]),
  orderJourneyReviews: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    step: v.string(),
    cycle: v.number(),
    checked: v.boolean(),
    version: v.number(),
    fact: basketFact,
  })
    .index("by_order", ["unit", "orderKey"])
    .index("by_step", ["unit", "orderKey", "step", "cycle"]),
  orderItemSettlements: defineTable(itemSettlementFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_operation", ["actorId", "unit", "operationId"]),
  cashPrintDocuments: defineTable(cashPrintDocumentFields)
    .index("by_fingerprint", ["unit", "orderKey", "fingerprint"])
    .index("by_order", ["unit", "orderKey"]),
  cashPrintJobs: defineTable(cashPrintJobFields)
    .index("by_request", ["unit", "actorId", "requestId"])
    .index("by_unit_state", ["unit", "state", "createdAt"])
    .index("by_unit_created", ["unit", "createdAt"])
    .index("by_lease", ["unit", "state", "leaseUntil"])
    .index("by_order", ["unit", "orderKey", "createdAt"]),
  cashPrintStations: defineTable(cashPrintStationFields).index("by_unit", [
    "unit",
  ]),
  cashPrintEvents: defineTable(cashPrintEventFields)
    .index("by_order", ["unit", "orderKey", "at"])
    .index("by_job", ["jobId", "at"]),
  operatorPushSubscriptions: defineTable({
    operatorRef: v.id("operators"),
    sessionId: v.id("operatorSessions"),
    unit: v.string(),
    deviceId: v.string(),
    endpoint: v.string(),
    endpointHash: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    origin: v.string(),
    vibration: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
    disabledAt: v.optional(v.number()),
  })
    .index("by_endpoint", ["endpointHash"])
    .index("by_device", ["deviceId"])
    .index("by_session", ["sessionId"])
    .index("by_operator_unit", ["operatorRef", "unit"])
    .index("by_unit", ["unit"]),
  deliveryPushAlerts: defineTable({
    unit: v.string(),
    dispatchId: v.id("orderDispatches"),
    courierId: v.id("operators"),
    fingerprint: v.string(),
    active: v.boolean(),
    createdAt: v.number(),
    dueAt: v.number(),
    escalatedAt: v.optional(v.number()),
  })
    .index("by_dispatch_fingerprint", ["dispatchId", "fingerprint"])
    .index("by_unit_active_due", ["unit", "active", "dueAt"]),
  deliveryPushDeliveries: defineTable({
    alertId: v.id("deliveryPushAlerts"),
    subscriptionId: v.id("operatorPushSubscriptions"),
    kind: v.union(v.literal("courier"), v.literal("manager")),
    state: v.union(
      v.literal("pending"),
      v.literal("sending"),
      v.literal("sent"),
      v.literal("failed"),
      v.literal("skipped"),
    ),
    attempts: v.number(),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
    statusCode: v.optional(v.number()),
  }).index("by_alert_subscription_kind", ["alertId", "subscriptionId", "kind"]),
  orderPrintEmissions: defineTable(orderPrintEmissionFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_operation", ["unit", "actorId", "operationId"]),
  operationalQueueReceipts: defineTable({
    operatorRef: v.id("operators"),
    unit: v.string(),
    context: v.string(),
    queue: v.string(),
    key: v.string(),
    revision: v.string(),
    viewedAt: v.number(),
  })
    .index("by_operator_unit_context", ["operatorRef", "unit", "context"])
    .index("by_operator_queue_key", [
      "operatorRef",
      "unit",
      "context",
      "queue",
      "key",
    ]),
  businessProfiles: defineTable({
    unit: v.string(),
    identity: businessIdentity,
    version: v.number(),
    updated: basketFact,
  }).index("by_unit", ["unit"]),
  receivingSetup: defineTable({
    whatsappFlow: v.optional(whatsappFlow),
    unit: v.string(),
    version: v.number(),
    channels: v.array(channelSettings),
    services: v.array(serviceSetup),
    bank: v.optional(bankDestination),
    bankProposal: v.optional(bankDestination),
  }).index("by_unit", ["unit"]),
  receivingSetupEvents: defineTable({
    unit: v.string(),
    action: v.string(),
    fact: basketFact,
  }).index("by_unit", ["unit"]),
  businessProfileEvents: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    requestId: v.string(),
    fingerprint: v.string(),
    version: v.number(),
    before: v.union(businessIdentity, v.null()),
    after: businessIdentity,
    fact: basketFact,
  })
    .index("by_request", ["unit", "actorId", "requestId"])
    .index("by_unit", ["unit"]),
  purchaseReceipts: defineTable({
    unit: v.string(),
    order: basketOrder,
    orderKey: v.string(),
    fingerprint: v.string(),
    document: purchaseReceiptDocument,
    issuedBy: basketActor,
  })
    .index("by_fingerprint", ["unit", "orderKey", "fingerprint"])
    .index("by_order", ["unit", "orderKey"]),
  orderConferences: defineTable({
    unit: v.string(),
    order: basketOrder,
    orderKey: v.string(),
    version: v.number(),
    state: v.union(
      v.literal("pending"),
      v.literal("claimed"),
      v.literal("released"),
      v.literal("served"),
      v.literal("picked_up"),
    ),
    fingerprint: v.string(),
    courierReview: v.optional(
      v.object({
        fingerprint: v.string(),
        courierId: v.id("operators"),
        changeId: v.id("orderChanges"),
        fact: basketFact,
      }),
    ),
    checkedKeys: v.array(v.string()),
    readyRegularization: v.optional(
      v.object({
        decisionId: v.literal("DEC-CATALOGO-415"),
        at: v.number(),
        previousVersion: v.number(),
        previousUpdatedAt: v.number(),
        previousRelease: basketFact,
        previousConfirmation: v.optional(
          v.object({
            fact: basketFact,
            fingerprint: v.string(),
            version: v.number(),
          }),
        ),
      }),
    ),
    corrections: v.optional(v.array(conferenceCorrection)),
    problemRoutingRequired: v.optional(v.boolean()),
    confirmation: v.optional(
      v.object({
        fact: basketFact,
        fingerprint: v.string(),
        version: v.number(),
      }),
    ),
    sender: basketFact,
    owner: v.optional(basketFact),
    designated: v.optional(basketActor),
    designatedBy: v.optional(basketFact),
    impediment: v.optional(v.string()),
    released: v.optional(basketFact),
    service: v.optional(basketFact),
    updatedAt: v.number(),
  })
    .index("by_order", ["unit", "orderKey"])
    .index("by_unit", ["unit", "updatedAt"]),
  conferenceResponsibilitySettings: defineTable({
    unit: v.string(),
    operatorId: v.id("operators"),
    version: v.number(),
    fact: basketFact,
  }).index("by_unit", ["unit"]),
  conferenceResponsibilityEvents: defineTable({
    unit: v.string(),
    operationId: v.string(),
    operatorId: v.id("operators"),
    version: v.number(),
    fact: basketFact,
    fingerprint: v.string(),
  }).index("by_operation", ["unit", "operationId"]),
  orderConferenceEvents: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    conferenceId: v.id("orderConferences"),
    version: v.number(),
    action: v.string(),
    fact: basketFact,
    note: v.string(),
    fingerprint: v.string(),
  })
    .index("by_order", ["unit", "orderKey", "version"])
    .index("by_unit_activity", ["unit", "fact.at"]),
  orderConferenceOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    version: v.number(),
  }).index("by_operation", ["unit", "actorId", "operationId"]),
  orderSectorReturnEvents: defineTable(sectorReturnEventFields)
    .index("by_order", ["unit", "orderKey", "version"])
    .index("by_unit_activity", ["unit", "fact.at"]),
  orderSectorReturnOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    result: sectorReturnResult,
  }).index("by_operation", ["unit", "actorId", "operationId"]),
  manualWhatsAppChannels: defineTable({
    unit: v.string(),
    numbers: v.array(
      v.object({ id: v.string(), label: v.string(), phone: v.string() }),
    ),
    activeId: v.union(v.string(), v.null()),
    catalogUrl: v.string(),
    version: v.number(),
    updatedBy: v.id("operators"),
    updatedAt: v.number(),
  }).index("by_unit", ["unit"]),
  manualOrderContacts: defineTable(manualContactFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_unit_status", ["unit", "status"]),
  manualOrderContactEvents: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    order: basketOrder,
    actorId: v.id("operators"),
    actorName: v.string(),
    operationId: v.string(),
    fingerprint: v.string(),
    before: v.union(manualContactStatus, v.null()),
    result: manualContactResult,
    at: v.number(),
  })
    .index("by_operation", ["unit", "actorId", "operationId"])
    .index("by_order", ["unit", "orderKey", "at"]),
  manualWhatsAppChannelEvents: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    actorName: v.string(),
    operationId: v.string(),
    fingerprint: v.string(),
    before: v.string(),
    after: v.string(),
    version: v.number(),
    at: v.number(),
  }).index("by_operation", ["actorId", "operationId"]),
  cashShifts: defineTable(cashShiftFields)
    .index("by_owner", ["unit", "owner.operatorId", "opened.at"])
    .index("by_status", ["unit", "status", "opened.at"]),
  cashCardPayouts: defineTable(cashCardPayoutFields)
    .index("by_source", ["unit", "sourceKey"])
    .index("by_shift", ["shiftId"])
    .index("by_unit_settled", ["unit", "settledAt"]),
  cashManualMovements: defineTable(cashManualMovementFields)
    .index("by_shift", ["shiftId", "fact.at"])
    .index("by_reversal", ["reversalOf"])
    .index("by_operation", ["unit", "fact.actor.operatorId", "operationId"]),
  cashShiftOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    shiftId: v.id("cashShifts"),
  }).index("by_operation", ["unit", "actorId", "operationId"]),
  financialAccounts: defineTable(accountFields)
    .index("by_code", ["code"])
    .index("by_default", ["defaultKey"]),
  financialAccountEvents: defineTable({
    accountId: v.id("financialAccounts"),
    fact: basketFact,
    version: v.number(),
    before: v.string(),
    after: v.string(),
    reason: v.string(),
  }).index("by_account", ["accountId", "version"]),
  financialAccountOperations: defineTable({
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
  }).index("by_operation", ["actorId", "operationId"]),
  accountingEntries: defineTable(accountingEntryFields)
    .index("by_source", ["sourceKey"])
    .index("by_sale", ["saleId"])
    .index("by_unit_time", ["unit", "fact.at"]),
  bankReconciliations: defineTable(reconciliationFields).index("by_unit", [
    "unit",
  ]),
  bankReconciliationEvents: defineTable(reconciliationEventFields).index(
    "by_reconciliation",
    ["reconciliationId", "version"],
  ),
  orderCorrectionTasks: defineTable(correctionTaskFields)
    .index("by_unit_time", ["unit", "updatedAt"])
    .index("by_order", ["unit", "orderKey"])
    .index("by_recipient", ["unit", "recipient.operatorId", "state"])
    .index("by_requester", ["unit", "reported.actor.operatorId", "state"]),
  orderCorrectionTaskEvents: defineTable(correctionTaskEventFields)
    .index("by_task", ["taskId", "version"])
    .index("by_unit_time", ["unit", "fact.at"])
    .index("by_order", ["unit", "orderKey", "fact.at"]),
  orderCorrectionTaskOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    taskId: v.id("orderCorrectionTasks"),
    version: v.number(),
  }).index("by_operation", ["unit", "actorId", "operationId"]),
  orderChanges: defineTable(changeFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_requester", ["unit", "requested.actor.operatorId"])
    .index("by_decider", ["unit", "decided.actor.operatorId"])
    .index("by_refund_responsible", [
      "unit",
      "cancellationRouting.responsible.operatorId",
    ])
    .index("by_state", ["unit", "state"]),
  cancellationSettings: defineTable({
    unit: v.literal("matriz"),
    primaryRole: v.union(v.literal("gerente"), v.literal("proprietario")),
    primaryId: v.optional(v.id("operators")),
    substituteId: v.optional(v.id("operators")),
    version: v.number(),
    updatedBy: v.id("operators"),
    updatedAt: v.number(),
    operationId: v.string(),
    operationFingerprint: v.string(),
  }).index("by_unit", ["unit"]),
  orderChangeEvents: defineTable(changeEventFields)
    .index("by_change", ["changeId", "at"])
    .index("by_order", ["unit", "orderKey", "at"])
    .index("by_unit_activity", ["unit", "at"]),
  orderChangeOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    changeId: v.id("orderChanges"),
    version: v.number(),
  }).index("by_operation", ["unit", "actorId", "operationId"]),
  orderFinancialSaleAdjustments: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    saleId: v.id("orderFinancialSales"),
    previousCents: v.number(),
    totalCents: v.number(),
    deltaCents: v.number(),
    fact: basketFact,
    note: v.string(),
  })
    .index("by_sale", ["saleId"])
    .index("by_unit_fact", ["unit", "fact.at"]),
  paymentTerminals: defineTable(terminalFields)
    .index("by_unit", ["unit"])
    .index("by_holder", ["unit", "holderId"])
    .index("by_number", ["unit", "brand", "terminalNumber"]),
  paymentTerminalEvents: defineTable({
    unit: v.string(),
    terminalId: v.id("paymentTerminals"),
    actor: basketActor,
    action: terminalEventAction,
    version: v.number(),
    at: v.number(),
    before: v.string(),
    after: v.string(),
    note: v.optional(v.string()),
    outingKey: v.optional(v.string()),
    orderNumbers: v.optional(v.array(v.string())),
  })
    .index("by_terminal_version", ["terminalId", "version"])
    .index("by_terminal_outing", ["terminalId", "outingKey", "version"]),
  paymentTerminalOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    terminalId: v.id("paymentTerminals"),
    version: v.number(),
  }).index("by_operation", ["actorId", "unit", "operationId"]),
  orderFinancialRecords: defineTable(financeFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_unit_state", ["unit", "state"])
    .index("by_unit_finalized_at", ["unit", "finalized.at"]),
  orderFinancialEvents: defineTable(financeEventFields)
    .index("by_order_version", ["unit", "orderKey", "version"])
    .index("by_unit_at", ["unit", "at"]),
  orderFinancialOperations: defineTable({
    actorId: v.id("operators"),
    unit: v.string(),
    operationId: v.string(),
    orderKey: v.optional(v.string()),
    fingerprint: v.string(),
    version: v.number(),
  }).index("by_operation", ["actorId", "unit", "operationId"]),
  orderFinancialSales: defineTable({
    unit: v.string(),
    order: basketOrder,
    orderKey: v.string(),
    totalCents: v.number(),
    method: v.union(paymentMethod, v.literal("mixed")),
    payments: v.optional(v.array(paymentPortion)),
    fact: basketFact,
    legacySaleId: v.optional(v.id("vendas")),
  })
    .index("by_order", ["unit", "orderKey"])
    .index("by_unit_time", ["unit"])
    .index("by_unit_fact", ["unit", "fact.at"]),
  saleConfirmations: defineTable({
    unit: v.string(),
    pedidoId: v.optional(v.id("pedidos")),
    vendaId: v.optional(v.id("vendas")),
    catalogRequestId: v.optional(v.id("catalogOrderRequests")),
    financialSaleId: v.optional(v.id("orderFinancialSales")),
    at: v.number(),
    results: v.optional(resultsSale),
    items: v.array(v.object({
      itemId: v.string(),
      productId: v.id("products"),
      quantity: v.number(),
    })),
  })
    .index("by_order", ["unit", "pedidoId"])
    .index("by_catalog_order", ["unit", "catalogRequestId"])
    .index("by_unit_at", ["unit", "at"]),
  unitFixedCosts: defineTable({
    unit: v.string(), month: v.string(), key: v.string(), ...fixedCostFields,
    active: v.boolean(), version: v.number(), fact: basketFact,
  }).index("by_period", ["unit", "month", "key", "version"]),
  unitMarginPolicies: defineTable({
    unit: v.string(), minimumBps: v.number(), fact: basketFact,
  }).index("by_unit", ["unit"]),
  commercialCommissionRules: defineTable({
    unit: v.string(), target: commissionTarget, key: v.string(), starts: v.string(),
    bps: v.number(), goalCents: v.number(), version: v.number(), fact: basketFact,
  }).index("by_target", ["unit", "key", "starts", "version"]),
  stockControls: defineTable({
    unit: v.string(), frequencyDays: v.number(),
    openedAt: v.optional(v.number()), lastApprovedAt: v.optional(v.number()),
  }).index("by_unit", ["unit"]),
  firstSaleRehearsals: defineTable({
    unit: v.string(), completed: basketFact,
  }).index("by_unit", ["unit"]),
  stockBalances: defineTable({
    unit: v.string(), ...stockItem, quantityMilli: v.number(), revision: v.number(),
  }).index("by_item", ["unit", "productId", "measure"]).index("by_unit_balance", ["unit", "quantityMilli"]),
  stockMovements: defineTable({
    unit: v.string(), ...stockItem, key: v.string(), kind: movementKind,
    deltaMilli: v.number(), at: v.number(), actorId: v.optional(v.id("operators")),
    saleId: v.optional(v.id("saleConfirmations")), itemKey: v.optional(v.string()),
    recipeVersion: v.optional(v.number()),
    costCents: v.optional(v.number()), commercialSector: v.optional(commercialSector),
  }).index("by_key", ["unit", "key"]).index("by_unit_at", ["unit", "at"]),
  stockSaleApplications: defineTable({
    unit: v.string(), saleId: v.id("saleConfirmations"), orderKey: v.string(),
    appliedAt: v.number(), issues: v.array(v.string()), recipes: v.array(stockRecipeRevision),
    needsReview: v.boolean(),
  }).index("by_sale", ["saleId"]).index("by_unit_review", ["unit", "needsReview", "appliedAt"]),
  stockOrderPlans: defineTable({
    unit: v.string(), orderKey: v.string(), signature: v.string(), uses: v.array(stockUse),
    issues: v.array(v.string()), recipes: v.array(stockRecipeRevision), packagingItemKeys: v.array(v.string()),
    checked: v.optional(basketFact),
  }).index("by_order", ["unit", "orderKey"]),
  stockBenchEntries: defineTable({
    unit: v.string(), ...stockItem, requestId: v.string(), day: v.string(), at: v.number(),
    actorId: v.id("operators"), usableMilli: v.number(), discardedMilli: v.number(),
    destination: v.string(), reason: v.string(),
  }).index("by_request", ["unit", "requestId"]).index("by_day", ["unit", "day"]),
  stockInventories: defineTable({
    unit: v.string(), requestId: v.string(), state: v.union(v.literal("pending"), v.literal("approved"), v.literal("recount")),
    opening: v.boolean(), lines: v.array(inventoryLine),
    submitted: basketFact, reviewed: v.optional(basketFact),
    note: v.optional(v.string()),
  }).index("by_unit_state", ["unit", "state"]).index("by_request", ["unit", "requestId"]),
  orderDispatchConfirmations: defineTable({
    unit: v.string(),
    order: basketOrder,
    dispatchId: v.id("orderDispatches"),
    fingerprint: v.string(),
    fact: basketFact,
    checked: v.optional(basketFact),
    outcome: v.optional(
      v.union(
        v.literal("checked"),
        v.literal("received"),
        v.literal("refused"),
      ),
    ),
    refused: v.optional(basketFact),
    correctionId: v.optional(v.string()),
  }).index("by_dispatch_fingerprint", ["dispatchId", "fingerprint"]),
  orderStatusRecipientConsents: defineTable({
    unit: v.string(), order: basketOrder, orderKey: v.string(),
    phone: v.string(), grantedAt: v.number(), active: v.boolean(), version: v.number(),
    flow: v.optional(whatsappFlow),
    catalogJourney: v.optional(v.boolean()),
    operatorId: v.optional(v.id("operators")),
  }).index("by_order", ["unit", "orderKey"]),
  orderStatusNotifications: defineTable({
    unit: v.string(), order: basketOrder, eventKey: v.string(),
    stage: whatsappMilestone,
    at: v.number(), phone: v.string(), customer: v.string(), protocol: v.string(), forecast: v.string(),
    optedInAt: v.optional(v.number()),
    dineInRequestId: v.optional(v.id("dineInRequests")),
    status: v.union(v.literal("prepared"), v.literal("sending"), v.literal("accepted"), v.literal("uncertain")),
    messageId: v.optional(v.string()),
  }).index("by_event", ["unit", "eventKey"]),
  deliveryEstimateSettings: defineTable({
    unit: v.string(),
    periods: v.array(estimatePeriod),
    rules: v.optional(stageEstimateRules),
    version: v.number(),
    updatedAt: v.number(),
    updatedBy: v.id("operators"),
  }).index("by_unit", ["unit"]),
  deliveryPaymentSettings: defineTable({
    unit: v.string(),
    requireTerminal: v.boolean(),
    version: v.number(),
    fact: basketFact,
  }).index("by_unit", ["unit"]),
  deliveryOrderTerminalPlans: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    pixOnTerminal: v.boolean(),
    fact: basketFact,
  }).index("by_order", ["unit", "orderKey"]),
  deliveryPixCharges: defineTable(deliveryPixFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_unit_state", ["unit", "state"])
    .index("by_end_to_end", ["endToEndId"]),
  deliveryCourierSettings: defineTable({
    unit: v.string(),
    version: v.number(),
    fact: basketFact,
  }).index("by_unit", ["unit"]),
  deliveryCourierShiftHours: defineTable({
    unit: v.string(),
    hours: courierShiftHours,
    version: v.number(),
    fact: basketFact,
  }).index("by_unit", ["unit"]),
  deliveryCourierPeriods: defineTable({
    unit: v.string(),
    courierId: v.id("operators"),
    startAt: v.number(),
    endAt: v.number(),
    shift: v.optional(courierShift),
    created: basketFact,
    cancelled: v.optional(basketFact),
  }).index("by_unit_end", ["unit", "endAt"])
    .index("by_unit_start", ["unit", "startAt"]),
  deliveryCourierPeriodOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    version: v.number(),
    periodId: v.id("deliveryCourierPeriods"),
    fact: basketFact,
    edit: v.optional(v.object({
      before: v.object({ courierId: v.id("operators"), startAt: v.number(), endAt: v.number() }),
      after: v.object({ courierId: v.id("operators"), startAt: v.number(), endAt: v.number() }),
    })),
  }).index("by_operation", ["unit", "actorId", "operationId"]),
  deliveryCourierSchedules: defineTable({
    unit: v.string(),
    frequency: courierFrequency,
    days: v.array(v.number()),
    startsOn: v.string(),
    endsOn: v.optional(v.string()),
    timing: courierScheduleTiming,
    courierIds: v.array(v.id("operators")),
    operationId: v.string(),
    created: basketFact,
  }).index("by_unit", ["unit", "startsOn"])
    .index("by_operation", ["unit", "operationId"]),
  deliveryCourierScheduleDates: defineTable({
    scheduleId: v.id("deliveryCourierSchedules"),
    date: v.string(),
    adjustment: courierDateAdjustment,
    fact: basketFact,
  }).index("by_date", ["scheduleId", "date"]),
  deliveryCourierScheduleWork: defineTable({
    scheduleId: v.id("deliveryCourierSchedules"),
    date: v.string(),
    courierId: v.id("operators"),
    agreedCents: v.number(),
    workedMinutes: v.number(),
    plannedMinutes: v.number(),
    amountCents: v.number(),
    fact: basketFact,
  }).index("by_date", ["scheduleId", "date", "courierId"]),
  staffScheduleChanges: defineTable({
    unit: v.string(),
    date: v.string(),
    shift: staffShift,
    source: staffScheduleSource,
    before: v.array(staffScheduleMember),
    after: v.array(staffScheduleMember),
    fact: basketFact,
    authorizedBy: v.optional(basketFact.fields.actor),
    operationId: v.string(),
    fingerprint: v.string(),
    deliveryEdit: v.optional(v.object({ remove: v.array(deliveryWindow), add: v.array(deliveryWindow) })),
    deliveryEndsAt: v.optional(v.number()),
  }).index("by_unit_date", ["unit", "date"])
    .index("by_operation", ["unit", "operationId"])
    .index("by_delivery_end", ["unit", "deliveryEndsAt"]),
  staffSchedulePinAttempts: defineTable({
    operatorId: v.id("operators"),
    unit: v.string(),
    failed: v.number(),
    startedAt: v.number(),
  }).index("by_operator_unit", ["operatorId", "unit"]),
  deliverySachetSettings: defineTable({
    unit: v.string(),
    settings: sachetSettings,
    updated: basketFact,
  }).index("by_unit", ["unit"]),
  deliverySachetChecks: defineTable(sachetCheckFields).index("by_dispatch", ["dispatchId"]),
  deliverySachetMovements: defineTable(sachetMovementFields)
    .index("by_unit", ["unit"])
    .index("by_dispatch", ["dispatchId", "kind"]),

  orderDispatches: defineTable(dispatchFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_courier_return", ["unit", "assignedTo", "returnOpen"])
    .index("by_courier_store_return", ["unit", "assignedTo", "storeReturn.at"])
    .index("by_outing", ["unit", "outingKey"])
    .index("by_unit_state_departed", ["unit", "state", "departed.at"])
    .index("by_unit_state_time", ["unit", "state"])
    .index("by_courier_state_time", ["unit", "assignedTo", "state"]),
  orderDispatchEvents: defineTable(dispatchEvent)
    .index("by_dispatch_version", ["dispatchId", "version"])
    .index("by_unit_activity", ["unit", "timestamp"]),
  orderDeliveryLocations: defineTable({
    unit: v.string(),
    order: basketOrder,
    orderKey: v.string(),
    addressKey: v.string(),
    version: v.number(),
    flag: v.optional(v.object({ note: v.string(), fact: basketFact })),
    suggestion: v.optional(v.object({
      origin: v.string(),
      reference: v.string(),
      point: v.optional(v.object({ latitude: v.number(), longitude: v.number() })),
      state: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"), v.literal("withdrawn")),
      submitted: basketFact,
      decided: v.optional(basketFact),
    })),
  })
    .index("by_order", ["unit", "orderKey"])
    .index("by_unit_state", ["unit", "suggestion.state"]),
  orderDeliveryLocationEvents: defineTable({
    locationId: v.id("orderDeliveryLocations"),
    version: v.number(),
    action: v.string(),
    fact: basketFact,
    note: v.string(),
  }).index("by_location", ["locationId", "version"]),
  commissionRules: defineTable({
    unit: v.string(),
    version: v.number(),
    deliveryCents: v.number(),
    correctionCents: v.number(),
    fact: basketFact,
  }).index("by_unit_version", ["unit", "version"]),
  commissionEntries: defineTable({
    unit: v.string(),
    order: basketOrder,
    orderKey: v.string(),
    origin: v.string(),
    kind: v.union(v.literal("delivery"), v.literal("correction")),
    collaboratorId: v.id("operators"),
    fact: basketFact,
    ruleVersion: v.number(),
    originalCents: v.number(),
    amountCents: v.number(),
    version: v.number(),
    state: v.union(v.literal("pending"), v.literal("due"), v.literal("paid"), v.literal("cancelled")),
    saleRevision: v.string(),
    paid: v.optional(basketFact),
    paymentReference: v.optional(v.string()),
  })
    .index("by_origin", ["unit", "origin"])
    .index("by_unit_time", ["unit", "fact.at"])
    .index("by_collaborator_time", ["unit", "collaboratorId", "fact.at"]),
  commissionEvents: defineTable({
    entryId: v.id("commissionEntries"),
    version: v.number(),
    action: v.string(),
    fact: basketFact,
    previousCents: v.number(),
    amountCents: v.number(),
    saleRevision: v.string(),
    note: v.string(),
  }).index("by_entry", ["entryId", "version"]),
  collaboratorNotices: defineTable({
    unit: v.string(),
    title: v.string(),
    body: v.string(),
    version: v.number(),
    active: v.boolean(),
    fact: basketFact,
  }).index("by_unit_time", ["unit", "fact.at"]),
  collaboratorProfileRequests: defineTable({
    unit: v.string(),
    collaboratorId: v.id("operators"),
    field: v.union(v.literal("name"), v.literal("phone"), v.literal("document")),
    note: v.string(),
    state: v.union(v.literal("pending"), v.literal("withdrawn"), v.literal("reviewed"), v.literal("rejected")),
    fact: basketFact,
    decided: v.optional(basketFact),
    version: v.number(),
  })
    .index("by_collaborator", ["unit", "collaboratorId", "fact.at"])
    .index("by_unit_state", ["unit", "state", "fact.at"]),
  orderDispatchOperations: defineTable({
    actorId: v.id("operators"),
    unit: v.string(),
    operationId: v.string(),
    fingerprint: v.string(),
    result: dispatchResult,
  }).index("by_operation", ["actorId", "unit", "operationId"]),
  orderBasketControls: defineTable({
    unit: v.string(),
    order: basketOrder,
    orderKey: v.string(),
    state: basketState,
    version: v.number(),
    issued: basketFact,
    numbers: v.optional(v.array(v.string())),
    returned: v.optional(basketFact),
    received: v.optional(basketFact),
    issue: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_order", ["unit", "orderKey"])
    .index("by_unit_time", ["unit", "updatedAt"]),
  orderBasketEvents: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    basketId: v.id("orderBasketControls"),
    actor: basketActor,
    action: basketAction,
    previousState: v.union(basketState, v.null()),
    nextState: basketState,
    version: v.number(),
    at: v.number(),
    note: v.optional(v.string()),
    before: v.string(),
    after: v.string(),
  })
    .index("by_order_time", ["unit", "orderKey", "at"])
    .index("by_unit_activity", ["unit", "at"]),
  orderBasketOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    version: v.number(),
    at: v.number(),
  }).index("by_operation", ["actorId", "operationId"]),
  catalogRequestSequences: defineTable({
    unit: v.literal("matriz"),
    nextNumber: v.number(),
    updatedAt: v.number(),
  }).index("by_unit", ["unit"]),
  catalogCampaignBoards: defineTable({
    unit: v.string(),
    enabled: v.boolean(),
    includeCover: v.boolean(),
    version: v.number(),
  }).index("by_unit", ["unit"]),
  catalogCampaigns: defineTable({
    unit: v.string(),
    ...campaignDraft,
    version: v.number(),
  }).index("by_unit", ["unit", "enabled"]),
  catalogCampaignAssets: defineTable({
    unit: v.string(),
    storageId: v.id("_storage"),
    name: v.string(),
    mime: campaignMime,
    at: v.number(),
  }).index("by_unit", ["unit", "at"]),
  catalogCampaignEvents: defineTable({
    unit: v.string(),
    campaignId: v.optional(v.id("catalogCampaigns")),
    actorId: v.id("operators"),
    actorName: v.string(),
    at: v.number(),
    action: v.string(),
    snapshot: v.string(),
  }).index("by_unit", ["unit", "at"]),
  catalogCampaignClicks: defineTable({
    unit: v.string(),
    campaignId: v.id("catalogCampaigns"),
    productId: v.optional(v.id("products")),
    comboVersion: v.optional(v.number()),
    assetId: v.id("catalogCampaignAssets"),
    at: v.number(),
    requestId: v.optional(v.id("catalogOrderRequests")),
  }),
  catalogCheckoutSettings: defineTable({
    unit: v.string(),
    version: v.number(),
    onlineOnly: v.boolean(),
    showCartEstimate: v.optional(v.boolean()),
    hours: v.optional(v.array(catalogHoursWindow)),
    updated: basketFact,
  }).index("by_unit", ["unit"]),
  catalogCheckoutPayments: defineTable({
    contextId: v.id("catalogCustomerContexts"),
    registrationId: v.optional(v.id("clientRegistrations")),
    operationId: v.string(),
    fingerprint: v.string(),
    bagQuoteId: v.id("catalogBagQuotes"),
    deliveryQuoteId: v.id("catalogDeliveryQuotes"),
    snapshot: v.object(requestSnapshotFields),
    provider: v.literal("pix"),
    authorizedBy: basketFact.fields.actor,
    receiverKey: v.string(),
    txid: v.string(),
    amountCents: v.number(),
    expiresAt: v.number(),
    state: v.union(v.literal("creating"), v.literal("pending"), v.literal("paid"), v.literal("expired"), v.literal("review")),
    payload: v.optional(v.string()),
    endToEndId: v.optional(v.string()),
    paidAt: v.optional(v.number()),
    requestId: v.optional(v.id("catalogOrderRequests")),
    notifyByWhatsApp: v.optional(v.boolean()),
  })
    .index("by_context", ["contextId"])
    .index("by_operation", ["contextId", "operationId"])
    .index("by_unit_state", ["snapshot.unit", "state"])
    .index("by_end_to_end", ["endToEndId"]),
  catalogOrderRequests: defineTable({
    fulfillmentAdjustment: v.optional(deliveryQuoteValidator),
    onlinePaymentId: v.optional(v.id("catalogCheckoutPayments")),
    ...requestSnapshotFields,
    campaignItems: v.optional(v.array(campaignItem)),
    cancelled: v.optional(basketFact),
    adjusted: v.optional(
      v.object({
        items: v.array(bagResolvedItemValidator),
        subtotalCents: v.number(),
        deliveryCents: v.number(),
        totalCents: v.number(),
      }),
    ),
    attendanceState: v.optional(v.literal("aceito")),
    attendanceVersion: v.optional(v.number()),
    acceptedOrderId: v.optional(v.id("catalogOperationalOrders")),
    protocolNumber: v.optional(v.number()),
    contextId: v.id("catalogCustomerContexts"),
    registrationId: v.optional(v.id("clientRegistrations")),
    bagQuoteId: v.id("catalogBagQuotes"),
    deliveryQuoteId: v.id("catalogDeliveryQuotes"),
    fingerprint: v.string(),
  })
    .index("by_client", ["unit", "registrationId", "submittedAt"])
    .index("by_review", ["contextId", "bagQuoteId", "deliveryQuoteId"])
    .index("by_context_time", ["contextId", "submittedAt"])
    .index("by_protocol", ["unit", "protocolNumber"])
    .index("by_unit_status_time", ["unit", "status", "submittedAt"])
    .index("by_unit_activity", ["unit", "submittedAt"])
    .index("by_unit_attendance_time", [
      "unit",
      "attendanceState",
      "submittedAt",
    ]),
  orderPaperProducerDefaults: defineTable({
    unit: v.string(),
    station: productionStation,
    operatorRef: v.id("operators"),
    updatedAt: v.number(),
    decisionId: v.string(),
  }).index("by_station", ["unit", "station"]),
  orderPaperTeamConfigurations: defineTable({
    key: v.string(),
    at: v.number(),
    codes: v.array(v.string()),
  }).index("by_key", ["key"]),
  orderPaperPreparations: defineTable(paperPreparationFields).index(
    "by_order",
    ["unit", "orderKey"],
  ),
  orderPaperPreparationEvents: defineTable({
    unit: v.string(),
    orderKey: v.string(),
    operationId: v.string(),
    fingerprint: v.string(),
    version: v.number(),
    fact: basketFact,
    action: v.string(),
    note: v.string(),
  })
    .index("by_order", ["unit", "orderKey", "fact.at"])
    .index("by_operation", ["unit", "fact.actor.operatorId", "operationId"]),
  productionCorrectionCoverage: defineTable({
    unit: v.string(),
    operatorRef: v.id("operators"),
    station: productionStation,
    available: v.boolean(),
    substituteIds: v.array(v.id("operators")),
    version: v.number(),
    updatedBy: v.id("operators"),
    updatedAt: v.number(),
  }).index("by_unit_operator_station", ["unit", "operatorRef", "station"]),
  productionCorrectionCoverageEvents: defineTable({
    unit: v.string(),
    operatorRef: v.id("operators"),
    station: productionStation,
    actor: basketFact,
    operationId: v.string(),
    fingerprint: v.string(),
    before: v.string(),
    after: v.string(),
    version: v.number(),
  }).index("by_operation", ["unit", "actor.actor.operatorId", "operationId"]),
  productionAssignments: defineTable({
    unit: v.string(),
    operatorRef: v.id("operators"),
    stations: v.array(productionStation),
    functions: v.optional(v.array(functionRole)),
    soloShiftAuthorized: v.optional(v.boolean()),
    shareCatalog: v.optional(v.boolean()),
    whatsappAttendance: v.optional(v.boolean()),
    removeOrderItems: v.optional(v.boolean()),
    version: v.number(),
    updatedBy: v.id("operators"),
    updatedAt: v.number(),
  })
    .index("by_unit_operator", ["unit", "operatorRef"])
    .index("by_operator", ["operatorRef"]),
  productionAssignmentEvents: defineTable({
    unit: v.string(),
    operatorRef: v.id("operators"),
    actor: v.id("operators"),
    actorName: v.string(),
    requestId: v.string(),
    fingerprint: v.string(),
    before: v.array(productionStation),
    after: v.array(productionStation),
    permissionsBefore: v.optional(v.string()),
    permissionsAfter: v.optional(v.string()),
    version: v.number(),
    timestamp: v.number(),
  }).index("by_request", ["actor", "unit", "requestId"]),
  catalogOperationalOrders: defineTable({
    conferenceRequired: v.optional(v.boolean()),
    originalReceipt: v.optional(requestReceiptValidator),
    originalRoutes: v.optional(v.array(attendanceRoute)),
    cancelled: v.optional(basketFact),
    requestId: v.id("catalogOrderRequests"),
    unit: v.literal("matriz"),
    mode: v.literal("atendimento"),
    version: v.number(),
    sourceVersion: v.number(),
    state: v.literal("aceito"),
    receipt: requestReceiptValidator,
    routes: v.array(attendanceRoute),
    acceptedAt: v.number(),
    acceptedBy: attendanceActor,
    workItems: v.optional(v.array(preparationItemState)),
    workVersion: v.optional(v.number()),
    kitchenActive: v.optional(v.boolean()),
    separationActive: v.optional(v.boolean()),
    preparationStartedAt: v.optional(v.number()),
    preparationReadyAt: v.optional(v.number()),
  })
    .index("by_request", ["requestId"])
    .index("by_unit_state_time", ["unit", "state", "acceptedAt"])
    .index("by_unit_kitchen", ["unit", "kitchenActive", "acceptedAt"]),
  catalogOperationalOrderEvents: defineTable({
    orderId: v.id("catalogOperationalOrders"),
    requestId: v.id("catalogOrderRequests"),
    unit: v.literal("matriz"),
    mode: v.literal("atendimento"),
    actor: attendanceActor,
    kind: v.literal("order_accepted"),
    version: v.number(),
    sourceVersion: v.number(),
    previousState: v.literal("aguardando_atendente"),
    nextState: v.literal("aceito"),
    routes: v.array(attendanceRoute),
    timestamp: v.number(),
  })
    .index("by_order_version", ["orderId", "version"])
    .index("by_unit_activity", ["unit", "timestamp"]),
  catalogPreparationEvents: defineTable(preparationEvent)
    .index("by_unit_activity", ["unit", "timestamp"])
    .index("by_order_version", ["orderId", "workVersion"])
    .index("by_item_action", ["orderId", "itemKey", "action"])
    .index("by_item_action_version", [
      "orderId",
      "itemKey",
      "action",
      "sourceVersion",
    ]),
  catalogRequestOperations: defineTable({
    contextId: v.id("catalogCustomerContexts"),
    operationId: v.string(),
    fingerprint: v.string(),
    requestId: v.id("catalogOrderRequests"),
    timestamp: v.number(),
  }).index("by_operation", ["contextId", "operationId"]),
  catalogOrderRequestEvents: defineTable(
    v.union(
      v.object({
        requestId: v.id("catalogOrderRequests"),
        unit: v.literal("matriz"),
        origin: v.literal("catalog"),
        actor: v.object({
          kind: v.literal("customer_context"),
          contextId: v.id("catalogCustomerContexts"),
        }),
        kind: v.literal("request_submitted"),
        version: v.number(),
        timestamp: v.number(),
        previousStatus: v.null(),
        nextStatus: v.literal("aguardando_atendente"),
      }),
      v.object({
        requestId: v.id("catalogOrderRequests"),
        unit: v.literal("matriz"),
        origin: v.literal("catalog"),
        actor: v.object({
          kind: v.literal("operator"),
          ...preparationActor.fields,
        }),
        kind: v.union(
          v.literal("preparation_started"),
          v.literal("preparation_ready"),
        ),
        version: v.number(),
        timestamp: v.number(),
        previousStatus: v.union(v.literal("submitted"), v.literal("preparing")),
        nextStatus: v.union(
          v.literal("preparing"),
          v.literal("ready"),
          v.literal("pickup_ready"),
        ),
      }),
      v.object({
        requestId: v.id("catalogOrderRequests"),
        unit: v.literal("matriz"),
        origin: v.literal("catalog"),
        actor: v.object({ kind: v.literal("operator"), ...basketActor.fields }),
        kind: v.union(
          v.literal("delivery_departed"),
          v.literal("delivery_delivered"),
        ),
        version: v.number(),
        timestamp: v.number(),
        previousStatus: v.union(v.literal("ready"), v.literal("en_route")),
        nextStatus: v.union(v.literal("en_route"), v.literal("delivered")),
      }),
    ),
  ).index("by_request_version", ["requestId", "version"]),
  catalogBagQuotes: defineTable({
    ...bagProjectionFields,
    contextId: v.id("catalogCustomerContexts"),
    inputs: v.array(bagInputValidator),
    requestId: v.string(),
    fingerprint: v.string(),
    issuedAt: v.number(),
    confirmedAt: v.optional(v.number()),
  })
    .index("by_request", ["contextId", "requestId"])
    .index("by_context_time", ["contextId", "issuedAt"]),
  clientRegistry: defineTable({
    key: v.literal("clients"),
    nextCode: v.number(),
    limit: v.number(),
    version: v.number(),
    generalId: v.id("clientRegistrations"),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),
  customerCreditSettings: defineTable(customerCreditFields).index("by_client", [
    "unit",
    "clientId",
  ]),
  orderCreditTerms: defineTable(orderCreditFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_unit_started", ["unit", "startedAt"])
    .index("by_client", ["unit", "clientId"])
    .index("by_contract", ["contractId"]),
  publicSupplyContracts: defineTable(publicSupplyFields)
    .index("by_unit", ["unit", "active"])
    .index("by_client", ["unit", "clientId"]),
  customerReceiptBatches: defineTable(customerReceiptFields)
    .index("by_operation", ["actorId", "operationId"])
    .index("by_client", ["unit", "clientId", "at"]),
  clientFinanceEvents: defineTable(clientFinanceEventFields).index(
    "by_client",
    ["unit", "clientId", "at"],
  ),
  publicSupplyInvoices: defineTable(publicInvoiceFields).index("by_contract", [
    "contractId",
    "month",
  ]),
  clientRegistrations: defineTable({
    code: v.number(),
    unit: v.string(),
    kind: v.union(
      v.literal("general"),
      v.literal("catalog"),
      v.literal("legacy"),
      v.literal("presencial"),
    ),
    name: v.string(),
    phone: v.string(),
    addresses: v.array(clientAddressValidator),
    cpf: v.optional(v.string()),
    cpfAuthorized: v.boolean(),
    cpfAuthorization: v.optional(
      v.object({
        operatorId: v.string(),
        reason: v.string(),
        timestamp: v.number(),
      }),
    ),
    ruralCustomer: v.boolean(),
    ruralOverride: v.optional(v.boolean()),
    catalogContextId: v.optional(v.id("catalogCustomerContexts")),
    legacyClientId: v.optional(v.id("clientes")),
    version: v.number(),
    searchText: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_unit_code", ["unit", "code"])
    .index("by_context", ["catalogContextId"])
    .index("by_legacy", ["legacyClientId"])
    .searchIndex("by_search", {
      searchField: "searchText",
      filterFields: ["unit"],
    }),
  clientIssues: defineTable({
    key: v.string(),
    unit: v.string(),
    kind: clientIssueKind,
    status: v.union(v.literal("open"), v.literal("resolved")),
    clientIds: v.array(v.id("clientRegistrations")),
    version: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
    lastCode: v.optional(v.number()),
    resolution: v.optional(v.string()),
    resolvedBy: v.optional(
      v.object({
        kind: v.union(v.literal("operator"), v.literal("system")),
        id: v.string(),
        baseRole: v.string(),
      }),
    ),
  })
    .index("by_key", ["key"])
    .index("by_unit_status", ["unit", "status"]),
  clientAddressMatches: defineTable({
    unit: v.string(),
    clientId: v.id("clientRegistrations"),
    key: v.string(),
  })
    .index("by_client", ["clientId"])
    .index("by_unit_key", ["unit", "key"]),
  clientAuditEvents: defineTable({
    clientId: v.id("clientRegistrations"),
    unit: v.string(),
    action: v.string(),
    mode: v.string(),
    reason: v.string(),
    timestamp: v.number(),
    actor: v.object({
      kind: v.union(v.literal("operator"), v.literal("system")),
      id: v.string(),
      baseRole: v.string(),
    }),
    before: v.optional(clientAuditStateValidator),
    after: clientAuditStateValidator,
    previousLimit: v.optional(v.number()),
    nextLimit: v.optional(v.number()),
  }).index("by_client", ["clientId", "timestamp"]),
  clientOperationReceipts: defineTable({
    actorId: v.string(),
    requestId: v.string(),
    fingerprint: v.string(),
    clientId: v.id("clientRegistrations"),
    timestamp: v.number(),
    orderId: v.optional(v.id("pedidos")),
    orderNumber: v.optional(v.string()),
  }).index("by_request", ["actorId", "requestId"]),
  operatorLoginAttempts: defineTable({
    operatorRef: v.id("operators"),
    failures: v.number(),
    blockedUntil: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_operator", ["operatorRef"]),
  rondoniaAdmins: defineTable({
    key: v.literal("owner"),
    email: v.string(),
    pinHash: v.optional(v.string()),
    setupHash: v.optional(v.string()),
    setupExpiresAt: v.optional(v.number()),
    failures: v.number(),
    blockedUntil: v.optional(v.number()),
    version: v.number(),
  }).index("by_key", ["key"]),
  rondoniaAdminSessions: defineTable({
    credentialHash: v.string(),
    adminId: v.id("rondoniaAdmins"),
    version: v.number(),
    expiresAt: v.number(),
  }).index("by_credential", ["credentialHash"])
    .index("by_admin_expiry", ["adminId", "expiresAt"]),
  rondoniaAdminEvents: defineTable({
    adminId: v.id("rondoniaAdmins"),
    actorEmail: v.string(),
    action: v.union(v.literal("owner_activated"), v.literal("owner_email_changed"),
      v.literal("unit_granted"), v.literal("unit_revoked"), v.literal("operator_pin_reset")),
    operatorCode: v.optional(v.string()),
    operatorName: v.optional(v.string()),
    unit: v.optional(v.string()),
    at: v.number(),
  }).index("by_admin_time", ["adminId", "at"]),
  rondoniaDeploymentChecks: defineTable({
    environment: v.union(v.literal("local"), v.literal("staging"), v.literal("production")),
    unit: v.string(),
    itemId: v.string(),
    revision: v.number(),
    confirmed: v.boolean(),
    actor: v.string(),
    actorLabel: v.string(),
    at: v.number(),
  }).index("by_requirement", ["environment", "unit", "itemId", "revision"]),
  operatorSessions: defineTable({
    credentialHash: v.string(),
    operatorRef: v.id("operators"),
    baseRole: v.string(),
    units: v.array(v.string()),
    authVersion: v.number(),
    createdAt: v.number(),
    expiresAt: v.number(),
    revokedAt: v.optional(v.number()),
    delegation: v.optional(v.object({
      parent: v.id("operatorSessions"),
      unit: v.string(),
      access: v.union(v.literal("Consultar"), v.literal("Operar")),
      grantVersion: v.optional(v.number()),
    })),
  }).index("by_credential", ["credentialHash"])
    .index("by_delegation_parent", ["delegation.parent", "revokedAt"]),
  operatorDelegationGrants: defineTable({
    manager: v.id("operators"),
    unit: v.string(),
    enabled: v.boolean(),
    access: v.union(v.literal("Consultar"), v.literal("Operar")),
    targets: v.array(v.id("operators")),
    version: v.number(),
    updatedBy: v.id("operators"),
    updatedAt: v.number(),
  }).index("by_manager_unit", ["manager", "unit"]),
  operatorDelegationEvents: defineTable({
    actor: v.id("operators"),
    actorName: v.string(),
    target: v.id("operators"),
    targetName: v.string(),
    unit: v.string(),
    action: v.string(),
    timestamp: v.number(),
  }).index("by_unit_time", ["unit", "timestamp"])
    .index("by_actor_unit_time", ["actor", "unit", "timestamp"]),
  operatorAccessEvents: defineTable({
    actor: v.object({
      kind: v.union(
        v.literal("operator"),
        v.literal("provider"),
        v.literal("system"),
      ),
      id: v.string(),
      baseRole: v.string(),
    }),
    mode: v.string(),
    unit: v.optional(v.string()),
    action: v.string(),
    targetOperatorId: v.string(),
    timestamp: v.number(),
    before: v.optional(
      v.object({
        name: v.string(),
        role: v.string(),
        units: v.array(v.string()),
        active: v.boolean(),
      }),
    ),
    after: v.optional(
      v.object({
        name: v.string(),
        role: v.string(),
        units: v.array(v.string()),
        active: v.boolean(),
      }),
    ),
  }).index("by_operator", ["targetOperatorId", "timestamp"]),
  catalogCustomerContexts: defineTable({
    credentialHash: v.string(),
    unit: v.literal(catalogCustomerUnit),
    version: v.number(),
    ...customerDataFields,
    ruralCustomer: v.boolean(),
    ruralOverride: v.optional(v.boolean()),
    registrationId: v.optional(v.id("clientRegistrations")),
    createdAt: v.number(),
    updatedAt: v.number(),
    revokedAt: v.optional(v.number()),
  })
    .index("by_credential", ["credentialHash"])
    .index("by_unit_updated", ["unit", "updatedAt"]),
  catalogCustomerEvents: defineTable({
    contextId: v.id("catalogCustomerContexts"),
    unit: v.literal(catalogCustomerUnit),
    actor: v.literal("customer_context"),
    kind: v.union(
      v.literal("context_created"),
      v.literal("customer_data_saved"),
      v.literal("context_revoked"),
    ),
    version: v.number(),
    timestamp: v.number(),
    previousState: v.optional(v.literal("active")),
    nextState: v.union(v.literal("active"), v.literal("revoked")),
    before: v.optional(customerSnapshotValidator),
    after: customerSnapshotValidator,
  }).index("by_context", ["contextId", "version"]),
  catalogDeliverySettings: defineTable({
    unit: v.literal(catalogCustomerUnit),
    ...deliveryRatesFields,
    updatedAt: v.number(),
  }).index("by_unit", ["unit"]),
  catalogDeliverySettingsEvents: defineTable({
    unit: v.literal(catalogCustomerUnit),
    actorId: v.string(),
    actorName: v.string(),
    requestId: v.string(),
    fingerprint: v.string(),
    reason: v.string(),
    timestamp: v.number(),
    before: deliveryRatesValidator,
    after: deliveryRatesValidator,
  })
    .index("by_request", ["actorId", "requestId"])
    .index("by_unit_time", ["unit", "timestamp"]),
  catalogDeliveryQuotes: defineTable({
    ...deliveryProjectionFields,
    contextId: v.id("catalogCustomerContexts"),
    requestId: v.string(),
    fingerprint: v.string(),
    issuedAt: v.number(),
    confirmedAt: v.optional(v.number()),
  })
    .index("by_request", ["contextId", "requestId"])
    .index("by_context_time", ["contextId", "issuedAt"]),
  catalogAttendance: defineTable({
    key: v.literal("catalog"),
    contacts: v.array(v.object({ name: v.string(), phone: v.string() })),
    activeIndex: v.number(),
    merchandising: v.optional(merchandisingValidator),
    highlights: v.optional(highlightsConfigValidator),
    updatedBy: v.string(),
    updatedAt: v.string(),
  }).index("by_key", ["key"]),
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    role: v.optional(
      v.union(v.literal("superadmin"), v.literal("admin"), v.literal("user")),
    ),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_role", ["role"]),

  operators: defineTable({
    operatorId: v.string(),
    name: v.string(),
    role: v.string(),
    pinHash: v.string(),
    authVersion: v.optional(v.number()),
    operationalGuideUnits: v.optional(v.array(v.string())),
    units: v.array(v.string()),
    active: v.boolean(),
    phone: v.optional(v.string()),
    createdBy: v.optional(v.string()),
    createdAt: v.optional(v.string()),
    updatedAt: v.optional(v.string()),
  }).index("by_operatorId", ["operatorId"]),

  managerIssues: defineTable({
    unit: v.string(),
    key: v.string(),
    ...attentionSnapshotFields,
    status: attentionStatusValidator,
    version: v.number(),
    reason: v.string(),
    updatedAt: v.string(),
    updatedBy: v.string(),
    updatedByName: v.string(),
  })
    .index("by_unit_key", ["unit", "key"])
    .index("by_unit", ["unit"]),
  managerIssueEvents: defineTable({
    snapshot: v.optional(v.object(attentionSnapshotFields)),
    unit: v.string(),
    key: v.string(),
    action: v.string(),
    reason: v.string(),
    date: v.string(),
    actorId: v.string(),
    actorName: v.string(),
  }).index("by_unit_key", ["unit", "key"]),

  administrativeMessages: defineTable({
    conferenceDifference: v.optional(
      v.object({ order: basketOrder, changeId: v.id("orderChanges") }),
    ),
    unit: v.string(),
    senderId: v.id("operators"),
    senderName: v.string(),
    recipientIds: v.array(v.id("operators")),
    recipientNames: v.array(v.string()),
    kind: v.union(v.literal("notice"), v.literal("request")),
    area: attentionSnapshotFields.area,
    title: v.string(),
    note: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
      v.literal("cancelled"),
    ),
    reason: v.string(),
    decidedBy: v.optional(v.id("operators")),
    version: v.number(),
    createdAt: v.string(),
    updatedAt: v.string(),
    operationId: v.string(),
    operationFingerprint: v.string(),
  })
    .index("by_unit", ["unit"])
    .index("by_sender_operation", ["senderId", "operationId"]),
  administrativeReceipts: defineTable({
    unit: v.string(),
    operatorId: v.id("operators"),
    key: v.string(),
    fingerprint: v.string(),
    acknowledgedAt: v.optional(v.string()),
    assumed: v.boolean(),
    response: v.string(),
    responseAt: v.string(),
    archived: v.boolean(),
  })
    .index("by_operator_unit", ["operatorId", "unit"])
    .index("by_unit_key", ["unit", "key"]),
  administrativeNoticeReceipts: defineTable({
    unit: v.string(),
    operatorId: v.id("operators"),
    key: v.string(),
    fingerprint: v.string(),
    acknowledgedAt: v.string(),
  })
    .index("by_operator_unit", ["operatorId", "unit"])
    .index("by_operator_unit_key_fingerprint", [
      "operatorId",
      "unit",
      "key",
      "fingerprint",
    ]),
  administrativeEvents: defineTable({
    unit: v.string(),
    key: v.string(),
    actorId: v.id("operators"),
    actorName: v.string(),
    action: v.string(),
    reason: v.string(),
    date: v.string(),
    snapshot: v.string(),
  }).index("by_unit_key", ["unit", "key"]),
  pinResets: defineTable({
    decisionReason: v.optional(v.string()),
    closedAt: v.optional(v.string()),
    closedBy: v.optional(v.string()),
    operatorId: v.string(),
    newPinHash: v.string(),
    authVersion: v.optional(v.number()),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
  })
    .index("by_operatorId", ["operatorId"])
    .index("by_status", ["status"]),

  categories: defineTable({
    name: v.string(),
    slug: v.string(),
    icon: v.string(),
    order: v.number(),
    active: v.boolean(),
    documentKey: v.optional(v.string()),
    code: v.optional(v.string()),
    description: v.optional(v.string()),
    displayOrder: v.optional(v.number()),
    createdAt: v.optional(v.string()),
    updatedAt: v.optional(v.string()),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.optional(v.string()),
  })
    .index("by_slug", ["slug"])
    .index("by_order", ["order"])
    .index("by_document_key", ["documentKey"])
    .index("by_active_order", ["active", "displayOrder"]),

  products: defineTable({
    saleUnit: v.optional(v.union(v.literal("unidade"), v.literal("kg"))),
    categoryId: v.id("categories"),
    name: v.string(),
    description: v.optional(v.string()),
    price: v.optional(v.number()),
    imageUrl: v.optional(v.string()),
    active: v.boolean(),
    featured: v.boolean(),
    hasSizes: v.optional(v.boolean()),
    sizes: v.optional(
      v.array(v.object({ label: v.string(), extraPrice: v.number() })),
    ),
    documentKey: v.optional(v.string()),
    documentalId: v.optional(v.string()),
    slug: v.optional(v.string()),
    subcategory: v.optional(v.string()),
    family: v.optional(v.string()),
    shortDescription: v.optional(v.string()),
    origin: v.optional(productOriginValidator),
    productClass: v.optional(productClass),
    internalSale: v.optional(v.boolean()),
    displayOrder: v.optional(v.number()),
    basePrice: v.optional(v.number()),
    priceStatus: v.optional(priceStatusValidator),
    productionSector: v.optional(v.string()),
    commercialSector: v.optional(commercialSector),
    migrationStatus: v.optional(catalogMigrationStatusValidator),
    documentVersion: v.optional(v.string()),
    createdAt: v.optional(v.string()),
    updatedAt: v.optional(v.string()),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.optional(v.string()),
  })
    .index("by_category", ["categoryId"])
    .index("by_active", ["active"])
    .index("by_document_key", ["documentKey"])
    .index("by_category_active_order", ["categoryId", "active", "displayOrder"])
    .index("by_documental_id", ["documentalId"]),

  catalogProductReviews: defineTable({
    productId: v.id("products"),
    unit: v.string(),
    referenceCost: v.optional(v.object({
      cents: v.number(), source: productCostSource, recordedAt: v.string(), recordedBy: v.string(),
    })),
    photoStorageId: v.optional(v.id("_storage")),
    approval: v.optional(v.object({ at: v.string(), operator: v.string() })),
    draft: v.optional(v.object({ version: v.number(), fingerprint: v.string(), fields: reviewProductFields })),
  }).index("by_product_unit", ["productId", "unit"]).index("by_unit", ["unit"]),

  productUnitSalePrices: defineTable({
    unit: v.string(), productId: v.id("products"), ...unitPriceFields,
    version: v.number(), updated: basketFact,
  }).index("by_unit_product", ["unit", "productId"]),
  productUnitSalePriceHistory: defineTable({
    unit: v.string(), productId: v.id("products"), ...unitPriceFields,
    version: v.number(), updated: basketFact, copiedFrom: v.optional(v.literal("matriz")),
  }).index("by_unit_product", ["unit", "productId", "version"]),
  productUnitCostProfiles: defineTable({
    ...productCostScope,
    source: v.optional(productCostSource),
    referenceCents: v.optional(v.number()),
    referenceRevision: v.optional(v.number()),
  }).index("by_unit_product_measure", ["unit", "productId", "measure"]),
  productUnitPurchaseEntries: defineTable({
    ...productCostScope, quantityMilli: v.number(), totalCents: v.number(),
    at: v.number(), version: v.number(), actorId: v.id("operators"),
    physicalPosted: v.optional(v.literal(true)),
  }).index("by_unit_product_measure_at", ["unit", "productId", "measure", "at"]),
  productUnitRecipes: defineTable({
    ...productCostScope, yieldMilli: v.number(), components: v.array(productRecipeComponent),
    at: v.number(), version: v.number(), actorId: v.id("operators"),
  }).index("by_unit_product_measure", ["unit", "productId", "measure"]),
  productUnitCostHistory: defineTable({
    ...productCostScope, source: productCostSource, at: v.number(), actorId: v.id("operators"),
    before: v.string(), after: v.string(),
  }).index("by_unit_product_at", ["unit", "productId", "at"]),

  catalogProductPhotoUploads: defineTable({
    unit: v.string(),
    productId: v.id("products"),
    actor: v.id("operators"),
    contentType: photoMime,
    size: v.number(),
    sha256: v.string(),
    expiresAt: v.number(),
    storageId: v.optional(v.id("_storage")),
  }).index("by_storage", ["storageId"]),

  productOptions: defineTable({
    documentKey: v.string(),
    productId: v.id("products"),
    code: v.string(),
    label: v.string(),
    optionType: optionTypeValidator,
    price: v.optional(v.number()),
    priceStatus: priceStatusValidator,
    active: v.boolean(),
    sellable: v.boolean(),
    required: v.boolean(),
    displayOrder: v.number(),
    metadata: v.optional(optionMetadataValidator),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_document_key", ["documentKey"])
    .index("by_product_active_order", ["productId", "active", "displayOrder"])
    .index("by_product_sellable", ["productId", "sellable"]),

  complementGroups: defineTable({
    documentKey: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    minSelections: v.number(),
    maxSelections: v.optional(v.number()),
    required: v.boolean(),
    active: v.boolean(),
    displayOrder: v.number(),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_document_key", ["documentKey"])
    .index("by_active_order", ["active", "displayOrder"]),

  complementItems: defineTable({
    documentKey: v.string(),
    groupId: v.id("complementGroups"),
    name: v.string(),
    price: v.optional(v.number()),
    priceStatus: priceStatusValidator,
    maxQuantity: v.optional(v.number()),
    active: v.boolean(),
    sellable: v.boolean(),
    displayOrder: v.number(),
    metadata: v.optional(v.record(v.string(), v.string())),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_document_key", ["documentKey"])
    .index("by_group_active_order", ["groupId", "active", "displayOrder"])
    .index("by_group_sellable", ["groupId", "sellable"]),

  productComplementGroups: defineTable({
    productId: v.id("products"),
    groupId: v.id("complementGroups"),
    active: v.boolean(),
    displayOrder: v.number(),
    rules: v.optional(v.record(v.string(), v.string())),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_product", ["productId"])
    .index("by_group", ["groupId"])
    .index("by_product_active_order", ["productId", "active", "displayOrder"]),

  commercialUpgrades: defineTable({
    documentKey: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    price: v.optional(v.number()),
    priceStatus: priceStatusValidator,
    operationalStatus: upgradeOperationalStatusValidator,
    active: v.boolean(),
    displayOrder: v.number(),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_document_key", ["documentKey"])
    .index("by_operational_status", ["operationalStatus"])
    .index("by_active_order", ["active", "displayOrder"]),

  productUpgrades: defineTable({
    productId: v.id("products"),
    upgradeId: v.id("commercialUpgrades"),
    active: v.boolean(),
    displayOrder: v.number(),
    rules: v.optional(v.record(v.string(), v.string())),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_product", ["productId"])
    .index("by_upgrade", ["upgradeId"])
    .index("by_product_active_order", ["productId", "active", "displayOrder"]),

  productImages: defineTable({
    documentKey: v.string(),
    productId: v.id("products"),
    assetReference: v.optional(v.string()),
    storageId: v.optional(v.string()),
    externalUrl: v.optional(v.string()),
    origin: imageOriginValidator,
    status: imageStatusValidator,
    altText: v.string(),
    replacementPending: v.boolean(),
    isPrimary: v.boolean(),
    displayOrder: v.number(),
    active: v.boolean(),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_document_key", ["documentKey"])
    .index("by_product", ["productId"])
    .index("by_product_primary", ["productId", "isPrimary"])
    .index("by_origin", ["origin"])
    .index("by_status", ["status"]),

  productUnitAvailability: defineTable({
    productId: v.id("products"),
    unit: v.string(),
    available: v.boolean(),
    temporarilyUnavailable: v.boolean(),
    unavailableReason: v.optional(v.string()),
    active: v.boolean(),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_unit_available", ["unit", "available"])
    .index("by_product_unit", ["productId", "unit"])
    .index("by_product_active", ["productId", "active"]),

  pizzaConfigurations: defineTable({
    productId: v.id("products"),
    pizzaKind: pizzaKindValidator,
    allowedSizes: v.array(
      v.union(v.literal("P"), v.literal("M"), v.literal("G")),
    ),
    maxFlavorsBySize: v.object({
      P: v.number(),
      M: v.number(),
      G: v.number(),
    }),
    secondFlavorAllowed: v.boolean(),
    pricingPolicy: pizzaPricingPolicyValidator,
    active: v.boolean(),
    createdAt: v.string(),
    updatedAt: v.string(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
    version: v.string(),
  })
    .index("by_product", ["productId"])
    .index("by_kind_active", ["pizzaKind", "active"]),

  presencialTableSettings: defineTable({
    unit: v.string(),
    activeKeys: v.array(v.string()),
    groups: v.array(v.array(v.string())),
    version: v.number(),
    updatedAt: v.number(),
    updatedBy: v.id("operators"),
  }).index("by_unit", ["unit"]),
  presencialComandas: defineTable({
    unit: v.string(),
    tableKey: v.string(),
    pedidoId: v.id("pedidos"),
    released: v.optional(basketFact),
    state: v.union(
      v.literal("aberta"),
      v.literal("fechamento"),
      v.literal("cancelada"),
    ),
    currentRound: v.number(),
    version: v.number(),
  })
    .index("by_unit", ["unit"])
    .index("by_order", ["pedidoId"]),
  presencialRounds: defineTable({
    unit: v.string(),
    comandaId: v.id("presencialComandas"),
    number: v.number(),
    registeredAt: v.optional(v.number()),
    registeredBy: v.optional(v.id("operators")),
  }).index("by_comanda", ["comandaId", "number"]),
  presencialOperations: defineTable({
    unit: v.string(),
    actorId: v.id("operators"),
    actorName: v.string(),
    requestId: v.string(),
    fingerprint: v.string(),
    action: v.string(),
    result: v.string(),
    before: v.optional(v.string()),
    after: v.optional(v.string()),
    timestamp: v.number(),
  })
    .index("by_request", ["actorId", "requestId"])
    .index("by_unit", ["unit", "timestamp"]),

  pedidos: defineTable({
    deliveryFeeRequired: v.optional(v.boolean()),
    encomenda: v.optional(encomendaFields),
    fulfillmentAdjustment: v.optional(deliveryProjectionValidator),
    conferenceRequired: v.optional(v.boolean()),
    adjustmentCancelled: v.optional(basketFact),
    presencialComandaId: v.optional(v.id("presencialComandas")),
    mesaAreaSnapshot: v.optional(
      v.union(v.literal("salao"), v.literal("calcada")),
    ),
    clientRegistrationId: v.optional(v.id("clientRegistrations")),
    numero: v.string(),
    unit: v.string(),
    canalOrigem: v.string(),
    modalidadeAtendimento: v.string(),
    status: v.string(),
    statusEntidade: v.string(),
    operadorAberturaId: v.id("operators"),
    operadorAberturaNomeSnapshot: v.string(),
    operadorFechamentoId: v.optional(v.id("operators")),
    operadorFechamentoNomeSnapshot: v.optional(v.string()),
    operadorCancelamentoId: v.optional(v.id("operators")),
    operadorCancelamentoNomeSnapshot: v.optional(v.string()),
    operadorEntregaId: v.optional(v.id("operators")),
    operadorEntregaNomeSnapshot: v.optional(v.string()),
    clienteId: v.optional(v.id("clientes")),
    clienteNomeSnapshot: v.optional(v.string()),
    clienteNomeImpressaoSnapshot: v.optional(v.string()),
    clienteNomeEntregaSnapshot: v.optional(v.string()),
    clienteTelefoneSnapshot: v.optional(v.string()),
    clienteCpfSnapshot: v.optional(v.string()),
    conversaWhatsAppId: v.optional(v.id("conversasWhatsApp")),
    mesaId: v.optional(v.string()),
    mesaNumeroSnapshot: v.optional(v.number()),
    enderecoEntrega: v.optional(enderecoEntrega),
    totalBruto: v.number(),
    desconto: v.optional(v.number()),
    totalLiquido: v.number(),
    formaPagamento: v.optional(v.string()),
    troco: v.optional(v.number()),
    observacoes: v.optional(v.string()),
    motivoCancelamento: v.optional(v.string()),
    dataAbertura: v.string(),
    dataFechamento: v.optional(v.string()),
    dataCancelamento: v.optional(v.string()),
  })
    .index("by_registered_client", [
      "unit",
      "clientRegistrationId",
      "dataAbertura",
    ])
    .index("by_unit_encomenda_due", ["unit", "encomenda.dueAt"])
    .index("by_unit_status", ["unit", "status"])
    .index("by_unit_data", ["unit", "dataAbertura"])
    .index("by_unit_numero", ["unit", "numero"])
    .index("by_mesa", ["mesaId"])
    .index("by_cliente", ["clienteId"])
    .index("by_conversa_whatsapp", ["conversaWhatsAppId"])
    .index("by_operador_abertura", ["operadorAberturaId"]),

  encomendaReferencePhotos: defineTable({
    unit: v.string(),
    pedidoId: v.id("pedidos"),
    storageId: v.id("_storage"),
    actorId: v.id("operators"),
    actorName: v.string(),
    operationId: v.string(),
    contentHash: v.string(),
    fileName: v.string(),
    createdAt: v.number(),
  })
    .index("by_order", ["pedidoId", "createdAt"])
    .index("by_operation", ["actorId", "operationId"]),

  itensPedido: defineTable({
    presencialWorkStation: v.optional(productionStation),
    presencialWorkSector: v.optional(
      v.union(v.literal("cozinha"), v.literal("atendimento")),
    ),
    presencialWorkVersion: v.optional(v.number()),
    presencialPreparationWaiting: v.optional(v.boolean()),
    presencialSentAt: v.optional(v.number()),
    presencialSentBy: v.optional(v.id("operators")),
    presencialCompletedAt: v.optional(v.number()),
    presencialCompletedBy: v.optional(v.id("operators")),
    presencialRoundId: v.optional(v.id("presencialRounds")),
    pedidoId: v.id("pedidos"),
    unit: v.string(),
    produtoId: v.id("products"),
    nomeProdutoSnapshot: v.string(),
    precoProdutoSnapshot: v.number(),
    categoriaProdutoSnapshot: v.string(),
    quantidade: v.number(),
    subtotal: v.number(),
    adicionais: v.optional(v.array(adicionalItem)),
    catalogSnapshot: v.optional(cartItemContractValidator),
    configurationSnapshot: v.optional(bagResolvedItemValidator),
    observacaoItem: v.optional(v.string()),
    statusProducao: v.string(),
    statusEntidade: v.string(),
    dataAdicionado: v.string(),
  })
    .index("by_pedido", ["pedidoId"])
    .index("by_status_producao", ["pedidoId", "statusProducao"])
    .index("by_presencial_work", [
      "unit",
      "presencialWorkSector",
      "statusProducao",
      "presencialSentAt",
    ]),

  eventosPedido: defineTable({
    pedidoId: v.id("pedidos"),
    unit: v.string(),
    tipo: v.string(),
    categoria: v.string(),
    operadorId: v.id("operators"),
    operadorNomeSnapshot: v.string(),
    payload: v.optional(v.string()),
    timestamp: v.string(),
  })
    .index("by_pedido", ["pedidoId"])
    .index("by_unit_data", ["unit", "timestamp"])
    .index("by_categoria", ["pedidoId", "categoria"])
    .index("by_pedido_tipo", ["pedidoId", "tipo"]),

  vendas: defineTable({
    pedidoId: v.id("pedidos"),
    unit: v.string(),
    numero: v.string(),
    status: v.string(),
    statusEntidade: v.string(),
    totalBruto: v.number(),
    desconto: v.number(),
    totalLiquido: v.number(),
    formaPagamento: v.string(),
    payments: v.optional(v.array(paymentPortion)),
    troco: v.optional(v.number()),
    operadorCaixaId: v.id("operators"),
    operadorCaixaNomeSnapshot: v.string(),
    dataVenda: v.string(),
  })
    .index("by_unit_status", ["unit", "status"])
    .index("by_data", ["dataVenda"])
    .index("by_pedido", ["pedidoId"])
    .index("by_unit_data", ["unit", "dataVenda"]),

  clientes: defineTable({
    unit: v.string(),
    nome: v.string(),
    nomeImpressao: v.optional(v.string()),
    nomeEntrega: v.optional(v.string()),
    telefone: v.string(),
    telefoneNormalizado: v.optional(v.string()),
    cpf: v.optional(v.string()),
    enderecos: v.optional(v.array(enderecoEntrega)),
    observacoes: v.optional(v.string()),
    statusEntidade: v.string(),
  })
    .index("by_unit_telefone", ["unit", "telefone"])
    .index("by_unit_telefone_normalizado", ["unit", "telefoneNormalizado"])
    .index("by_unit_status", ["unit", "statusEntidade"]),

  conversasWhatsApp: defineTable({
    unit: v.string(),
    clienteId: v.optional(v.id("clientes")),
    clienteNomeSnapshot: v.optional(v.string()),
    clienteTelefoneSnapshot: v.string(),
    telefoneNormalizado: v.string(),
    whatsappChatId: v.string(),
    whatsappProvider: v.optional(v.literal("meta")),
    canalOrigem: v.literal("whatsapp"),
    status: v.union(
      v.literal("nova"),
      v.literal("em_atendimento"),
      v.literal("aguardando_cliente"),
      v.literal("convertida_pedido"),
      v.literal("encerrada"),
    ),
    prioridade: v.union(
      v.literal("info"),
      v.literal("attention"),
      v.literal("important"),
      v.literal("critical"),
    ),
    operadorResponsavelId: v.optional(v.id("operators")),
    operadorResponsavelNomeSnapshot: v.optional(v.string()),
    pedidoId: v.optional(v.id("pedidos")),
    ultimoTextoSnapshot: v.optional(v.string()),
    ultimaMensagemEm: v.optional(v.string()),
    naoLidas: v.number(),
    dataCriacao: v.string(),
    dataAtualizacao: v.string(),
    dataEncerramento: v.optional(v.string()),
  })
    .index("by_unit_status", ["unit", "status"])
    .index("by_unit_ultima", ["unit", "ultimaMensagemEm"])
    .index("by_unit_provider_time", ["unit", "whatsappProvider", "ultimaMensagemEm"])
    .index("by_unit_provider_status_unread", ["unit", "whatsappProvider", "status", "naoLidas"])
    .index("by_chat", ["whatsappChatId"])
    .index("by_cliente", ["clienteId"])
    .index("by_pedido", ["pedidoId"])
    .index("by_operador", ["operadorResponsavelId"])
    .index("by_unit_telefone", ["unit", "telefoneNormalizado"]),

  mensagensWhatsApp: defineTable({
    conversaId: v.id("conversasWhatsApp"),
    unit: v.string(),
    whatsappMessageId: v.optional(v.string()),
    direcao: v.union(v.literal("entrada"), v.literal("saida")),
    tipo: v.union(
      v.literal("texto"),
      v.literal("imagem"),
      v.literal("audio"),
      v.literal("documento"),
      v.literal("sistema"),
    ),
    texto: v.optional(v.string()),
    mediaUrl: v.optional(v.string()),
    payload: v.optional(v.string()),
    status: v.union(
      v.literal("recebida"),
      v.literal("enviada"),
      v.literal("entregue"),
      v.literal("lida"),
      v.literal("erro"),
    ),
    operadorId: v.optional(v.id("operators")),
    operadorNomeSnapshot: v.optional(v.string()),
    timestamp: v.string(),
  })
    .index("by_conversa", ["conversaId", "timestamp"])
    .index("by_unit_timestamp", ["unit", "timestamp"])
    .index("by_whatsapp_message", ["whatsappMessageId"]),

  sessoesCatalogo: defineTable({
    unit: v.string(),
    clienteId: v.optional(v.id("clientes")),
    clienteNomeSnapshot: v.optional(v.string()),
    clienteTelefoneSnapshot: v.optional(v.string()),
    telefoneNormalizado: v.optional(v.string()),
    canalOrigem: v.string(),
    origemDetalhe: v.optional(v.string()),
    conversaWhatsAppId: v.optional(v.id("conversasWhatsApp")),
    pedidoId: v.optional(v.id("pedidos")),
    status: v.union(
      v.literal("navegando"),
      v.literal("carrinho"),
      v.literal("aguardando"),
      v.literal("abandonada"),
      v.literal("assumida"),
      v.literal("convertida"),
      v.literal("encerrada"),
    ),
    prioridade: v.union(
      v.literal("info"),
      v.literal("attention"),
      v.literal("important"),
      v.literal("critical"),
    ),
    itensSnapshot: v.optional(v.string()),
    cartContractVersion: v.optional(cartContractVersionValidator),
    cartSnapshot: v.optional(catalogCartContractValidator),
    quantidadeItens: v.optional(v.number()),
    valorEstimado: v.optional(v.number()),
    conversionSnapshotVersion: v.optional(conversionSnapshotVersionValidator),
    conversionSnapshot: v.optional(conversionSnapshotValidator),
    enderecoEntregaSnapshot: v.optional(v.string()),
    observacoes: v.optional(v.string()),
    responsavelAtualId: v.optional(v.id("operators")),
    responsavelAtualNomeSnapshot: v.optional(v.string()),
    ajudaSolicitada: v.boolean(),
    ajudaSolicitadaEm: v.optional(v.string()),
    criadaEm: v.string(),
    atualizadaEm: v.string(),
    ultimaInteracaoEm: v.optional(v.string()),
    abandonadaEm: v.optional(v.string()),
    assumidaEm: v.optional(v.string()),
    convertidaEm: v.optional(v.string()),
    encerradaEm: v.optional(v.string()),
  })
    .index("by_unit_status", ["unit", "status"])
    .index("by_unit_atualizada", ["unit", "atualizadaEm"])
    .index("by_cliente", ["clienteId"])
    .index("by_telefone", ["unit", "telefoneNormalizado"])
    .index("by_conversa_whatsapp", ["conversaWhatsAppId"])
    .index("by_pedido", ["pedidoId"])
    .index("by_responsavel", ["responsavelAtualId"])
    .index("by_ajuda", ["unit", "ajudaSolicitada"]),

  catalogConversionSnapshots: defineTable({
    sessaoCatalogoId: v.id("sessoesCatalogo"),
    unit: v.string(),
    snapshotVersion: conversionSnapshotVersionValidator,
    cartContractVersion: cartContractVersionValidator,
    conversionSnapshot: conversionSnapshotValidator,
    status: v.union(
      v.literal("preparado"),
      v.literal("vinculado_pedido"),
      v.literal("cancelado"),
    ),
    pedidoId: v.optional(v.id("pedidos")),
    createdAt: v.string(),
    createdBy: v.optional(v.string()),
  })
    .index("by_sessao", ["sessaoCatalogoId"])
    .index("by_unit_status", ["unit", "status"])
    .index("by_pedido", ["pedidoId"]),

  transferenciasTrabalho: defineTable({
    unit: v.string(),
    origemTipo: v.string(),
    origemId: v.string(),
    dePerfil: v.string(),
    deOperadorId: v.id("operators"),
    paraPerfil: v.string(),
    paraOperadorId: v.optional(v.id("operators")),
    motivo: v.string(),
    acaoEsperada: v.string(),
    contexto: v.string(),
    prioridade: v.union(
      v.literal("info"),
      v.literal("attention"),
      v.literal("important"),
      v.literal("critical"),
    ),
    status: v.union(
      v.literal("pendente"),
      v.literal("aceita"),
      v.literal("concluida"),
      v.literal("cancelada"),
    ),
    criadaEm: v.string(),
    aceitaEm: v.optional(v.string()),
    concluidaEm: v.optional(v.string()),
  })
    .index("by_unit_status", ["unit", "status"])
    .index("by_destino_perfil_status", ["unit", "paraPerfil", "status"])
    .index("by_destino_operador_status", ["paraOperadorId", "status"])
    .index("by_de_operador", ["deOperadorId"])
    .index("by_origem", ["origemTipo", "origemId"])
    .index("by_unit_criada", ["unit", "criadaEm"]),

  tarefasAgenda: defineTable({
    unit: v.string(),
    titulo: v.string(),
    descricao: v.optional(v.string()),
    dataReferencia: v.string(),
    horario: v.optional(v.string()),
    dataHoraInicio: v.optional(v.string()),
    modoOperacional: v.string(),
    operadorResponsavelId: v.id("operators"),
    operadorResponsavelCodigo: v.string(),
    operadorResponsavelNomeSnapshot: v.string(),
    criadoPorOperadorId: v.id("operators"),
    criadoPorOperadorCodigo: v.string(),
    criadoPorOperadorNomeSnapshot: v.string(),
    origemTipo: v.string(),
    origemId: v.optional(v.string()),
    scheduleContext: v.optional(staffAssignmentRef),
    prioridade: v.union(
      v.literal("info"),
      v.literal("attention"),
      v.literal("important"),
      v.literal("critical"),
    ),
    status: v.union(
      v.literal("pendente"),
      v.literal("em_andamento"),
      v.literal("concluida"),
      v.literal("cancelada"),
      v.literal("atrasada"),
    ),
    alertaAtivo: v.boolean(),
    alertaQuando: v.optional(v.string()),
    despertadorAtivo: v.boolean(),
    criadaEm: v.string(),
    atualizadaEm: v.string(),
    concluidaEm: v.optional(v.string()),
    canceladaEm: v.optional(v.string()),
    version: v.optional(v.number()),
  })
    .index("by_unit_data", ["unit", "dataReferencia"])
    .index("by_responsavel_data", ["operadorResponsavelId", "dataReferencia"])
    .index("by_unit_status_data", ["unit", "status", "dataReferencia"])
    .index("by_criado_por", ["criadoPorOperadorId"]),
  agendaOperations: defineTable({
    actorId: v.id("operators"),
    operationId: v.string(),
    fingerprint: v.string(),
    taskId: v.id("tarefasAgenda"),
  }).index("by_actor_operation", ["actorId", "operationId"]),
  agendaScheduleUploads: defineTable({
    unit: v.string(),
    uploaderId: v.id("operators"),
    operationId: v.string(),
    slot: staffAssignmentRef,
    taskId: v.optional(v.id("tarefasAgenda")),
    storageId: v.optional(v.id("_storage")),
    kind: reasonMediaKind,
    fileName: v.string(),
    contentType: v.string(),
    size: v.number(),
    sha256: v.string(),
    expiresAt: v.number(),
  }).index("by_task", ["taskId"]).index("by_storage", ["storageId"]),
  agendaEvents: defineTable({
    taskId: v.id("tarefasAgenda"),
    unit: v.string(),
    actorId: v.id("operators"),
    actorName: v.string(),
    actorRole: v.string(),
    actorSessionId: v.id("operatorSessions"),
    kind: v.union(
      v.literal("created"),
      v.literal("updated"),
      v.literal("completed"),
    ),
    version: v.number(),
    before: v.optional(v.string()),
    after: v.string(),
    timestamp: v.number(),
  }).index("by_task_version", ["taskId", "version"]),
  erpChatThreads: defineTable(erpChatThreadFields)
    .index("by_unit_context_target", ["unit", "contextId", "targetKey"])
    .index("by_context_time", ["contextId", "updatedAt"])
    .index("by_unit_time", ["unit", "updatedAt"])
    .index("by_unit_status_time", ["unit", "status", "updatedAt"])
    .index("by_context_unread_time", [
      "contextId",
      "customerUnread",
      "updatedAt",
    ]),
  erpChatMessages: defineTable(erpChatMessageFields)
    .index("by_thread_seq", ["threadId", "seq"])
    .index("by_thread_author_seq", ["threadId", "authorKind", "seq"]),
  erpChatReadReceipts: defineTable(erpChatReadFields).index("by_thread_actor", [
    "threadId",
    "actorKey",
  ]),
  erpChatOperations: defineTable(erpChatOperationFields).index(
    "by_actor_operation",
    ["actorKey", "operationId"],
  ),
  receivedDeliveryProblems: defineTable(receivedProblemFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_report", ["unit", "orderKey", "reported.actorId", "reported.operationId"])
    .index("by_state", ["unit", "state"]),
  operationalReasonAttachments: defineTable(reasonAttachmentFields)
    .index("by_order", ["unit", "orderKey"])
    .index("by_storage", ["storageId"]),
  erpChatAttachments: defineTable(erpChatAttachmentFields)
    .index("by_thread", ["threadId"])
    .index("by_storage", ["storageId"])
    .index("by_state_expiry", ["state", "expiresAt"]),
});
