/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin_index from "../admin/index.js";
import type * as administration_central from "../administration/central.js";
import type * as administration_contracts from "../administration/contracts.js";
import type * as agenda_operational from "../agenda/operational.js";
import type * as agenda_tarefas from "../agenda/tarefas.js";
import type * as auth_operators from "../auth/operators.js";
import type * as auth_pinReset from "../auth/pinReset.js";
import type * as auth_pins from "../auth/pins.js";
import type * as auth_rolePermissions from "../auth/rolePermissions.js";
import type * as auth_sessionUtils from "../auth/sessionUtils.js";
import type * as auth_sessions from "../auth/sessions.js";
import type * as business_contracts from "../business/contracts.js";
import type * as business_profile from "../business/profile.js";
import type * as caixa_vendas from "../caixa/vendas.js";
import type * as catalog_alvoradaCatalogData from "../catalog/alvoradaCatalogData.js";
import type * as catalog_alvoradaMigration from "../catalog/alvoradaMigration.js";
import type * as catalog_attendance from "../catalog/attendance.js";
import type * as catalog_attendanceContracts from "../catalog/attendanceContracts.js";
import type * as catalog_attendanceOrders from "../catalog/attendanceOrders.js";
import type * as catalog_bag from "../catalog/bag.js";
import type * as catalog_bagContracts from "../catalog/bagContracts.js";
import type * as catalog_bagResolver from "../catalog/bagResolver.js";
import type * as catalog_categories from "../catalog/categories.js";
import type * as catalog_contracts from "../catalog/contracts.js";
import type * as catalog_customerContextContracts from "../catalog/customerContextContracts.js";
import type * as catalog_customerContexts from "../catalog/customerContexts.js";
import type * as catalog_customizations from "../catalog/customizations.js";
import type * as catalog_dbHelpers from "../catalog/dbHelpers.js";
import type * as catalog_delivery from "../catalog/delivery.js";
import type * as catalog_deliveryContracts from "../catalog/deliveryContracts.js";
import type * as catalog_deliveryFeeUtils from "../catalog/deliveryFeeUtils.js";
import type * as catalog_helpers from "../catalog/helpers.js";
import type * as catalog_highlights from "../catalog/highlights.js";
import type * as catalog_highlightsUtils from "../catalog/highlightsUtils.js";
import type * as catalog_list from "../catalog/list.js";
import type * as catalog_managerIssueContracts from "../catalog/managerIssueContracts.js";
import type * as catalog_managerIssueSource from "../catalog/managerIssueSource.js";
import type * as catalog_managerIssues from "../catalog/managerIssues.js";
import type * as catalog_merchandisingUtils from "../catalog/merchandisingUtils.js";
import type * as catalog_options from "../catalog/options.js";
import type * as catalog_preparation from "../catalog/preparation.js";
import type * as catalog_preparationContracts from "../catalog/preparationContracts.js";
import type * as catalog_preparationRecipe from "../catalog/preparationRecipe.js";
import type * as catalog_products from "../catalog/products.js";
import type * as catalog_requestContracts from "../catalog/requestContracts.js";
import type * as catalog_requests from "../catalog/requests.js";
import type * as catalog_saleQuantity from "../catalog/saleQuantity.js";
import type * as catalog_tracking from "../catalog/tracking.js";
import type * as catalog_trackingProgress from "../catalog/trackingProgress.js";
import type * as clients_contracts from "../clients/contracts.js";
import type * as clients_manage from "../clients/manage.js";
import type * as clients_registry from "../clients/registry.js";
import type * as dashboard_summary from "../dashboard/summary.js";
import type * as dashboard_managerSales from "../dashboard/managerSales.js";
import type * as operations_deliveryEstimates from "../operations/deliveryEstimates.js";
import type * as operations_orderNotifications from "../operations/orderNotifications.js";
import type * as operations_orderNotificationsSender from "../operations/orderNotificationsSender.js";
import type * as ojc_access from "../ojc/access.js";
import type * as ojc_catalogo from "../ojc/catalogo.js";
import type * as ojc_transferencias from "../ojc/transferencias.js";
import type * as ojc_whatsapp from "../ojc/whatsapp.js";
import type * as operations_accounting from "../operations/accounting.js";
import type * as operations_accountingContracts from "../operations/accountingContracts.js";
import type * as operations_accountingHelpers from "../operations/accountingHelpers.js";
import type * as operations_basketContracts from "../operations/basketContracts.js";
import type * as operations_baskets from "../operations/baskets.js";
import type * as operations_changes from "../operations/changes.js";
import type * as operations_changesContracts from "../operations/changesContracts.js";
import type * as operations_changesHelpers from "../operations/changesHelpers.js";
import type * as operations_deliveryFilterContracts from "../operations/deliveryFilterContracts.js";
import type * as operations_deliveryFilters from "../operations/deliveryFilters.js";
import type * as operations_dispatch from "../operations/dispatch.js";
import type * as operations_deliverySachets from "../operations/deliverySachets.js";
import type * as operations_deliverySachetsContracts from "../operations/deliverySachetsContracts.js";
import type * as operations_commissions from "../operations/commissions.js";
import type * as operations_deliveryCorrections from "../operations/deliveryCorrections.js";
import type * as operations_dispatchContracts from "../operations/dispatchContracts.js";
import type * as operations_finance from "../operations/finance.js";
import type * as operations_financeContracts from "../operations/financeContracts.js";
import type * as operations_financeHelpers from "../operations/financeHelpers.js";
import type * as operations_fulfillment from "../operations/fulfillment.js";
import type * as operations_fulfillmentContracts from "../operations/fulfillmentContracts.js";
import type * as operations_manualChannels from "../operations/manualChannels.js";
import type * as operations_receiptContracts from "../operations/receiptContracts.js";
import type * as operations_receipts from "../operations/receipts.js";
import type * as operations_reconciliationContracts from "../operations/reconciliationContracts.js";
import type * as operations_terminals from "../operations/terminals.js";
import type * as operations_terminalsContracts from "../operations/terminalsContracts.js";
import type * as operators_manage from "../operators/manage.js";
import type * as operators_collaboratorArea from "../operators/collaboratorArea.js";
import type * as production_board from "../production/board.js";
import type * as production_contracts from "../production/contracts.js";
import type * as production_functions from "../production/functions.js";
import type * as production_stations from "../production/stations.js";
import type * as users from "../users.js";
import type * as venda_cart from "../venda/cart.js";
import type * as venda_cartContracts from "../venda/cartContracts.js";
import type * as venda_configuredItems from "../venda/configuredItems.js";
import type * as venda_delivery from "../venda/delivery.js";
import type * as venda_legacyAccess from "../venda/legacyAccess.js";
import type * as venda_mesas from "../venda/mesas.js";
import type * as venda_operadores from "../venda/operadores.js";
import type * as venda_pedidos from "../venda/pedidos.js";
import type * as venda_presencial from "../venda/presencial.js";
import type * as venda_presencialClassification from "../venda/presencialClassification.js";
import type * as venda_presencialPreparation from "../venda/presencialPreparation.js";
import type * as venda_presencialUtils from "../venda/presencialUtils.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "admin/index": typeof admin_index;
  "administration/central": typeof administration_central;
  "administration/contracts": typeof administration_contracts;
  "agenda/operational": typeof agenda_operational;
  "agenda/tarefas": typeof agenda_tarefas;
  "auth/operators": typeof auth_operators;
  "auth/pinReset": typeof auth_pinReset;
  "auth/pins": typeof auth_pins;
  "auth/rolePermissions": typeof auth_rolePermissions;
  "auth/sessionUtils": typeof auth_sessionUtils;
  "auth/sessions": typeof auth_sessions;
  "business/contracts": typeof business_contracts;
  "business/profile": typeof business_profile;
  "caixa/vendas": typeof caixa_vendas;
  "catalog/alvoradaCatalogData": typeof catalog_alvoradaCatalogData;
  "catalog/alvoradaMigration": typeof catalog_alvoradaMigration;
  "catalog/attendance": typeof catalog_attendance;
  "catalog/attendanceContracts": typeof catalog_attendanceContracts;
  "catalog/attendanceOrders": typeof catalog_attendanceOrders;
  "catalog/bag": typeof catalog_bag;
  "catalog/bagContracts": typeof catalog_bagContracts;
  "catalog/bagResolver": typeof catalog_bagResolver;
  "catalog/categories": typeof catalog_categories;
  "catalog/contracts": typeof catalog_contracts;
  "catalog/customerContextContracts": typeof catalog_customerContextContracts;
  "catalog/customerContexts": typeof catalog_customerContexts;
  "catalog/customizations": typeof catalog_customizations;
  "catalog/dbHelpers": typeof catalog_dbHelpers;
  "catalog/delivery": typeof catalog_delivery;
  "catalog/deliveryContracts": typeof catalog_deliveryContracts;
  "catalog/deliveryFeeUtils": typeof catalog_deliveryFeeUtils;
  "catalog/helpers": typeof catalog_helpers;
  "catalog/highlights": typeof catalog_highlights;
  "catalog/highlightsUtils": typeof catalog_highlightsUtils;
  "catalog/list": typeof catalog_list;
  "catalog/managerIssueContracts": typeof catalog_managerIssueContracts;
  "catalog/managerIssueSource": typeof catalog_managerIssueSource;
  "catalog/managerIssues": typeof catalog_managerIssues;
  "catalog/merchandisingUtils": typeof catalog_merchandisingUtils;
  "catalog/options": typeof catalog_options;
  "catalog/preparation": typeof catalog_preparation;
  "catalog/preparationContracts": typeof catalog_preparationContracts;
  "catalog/preparationRecipe": typeof catalog_preparationRecipe;
  "catalog/products": typeof catalog_products;
  "catalog/requestContracts": typeof catalog_requestContracts;
  "catalog/requests": typeof catalog_requests;
  "catalog/saleQuantity": typeof catalog_saleQuantity;
  "catalog/tracking": typeof catalog_tracking;
  "catalog/trackingProgress": typeof catalog_trackingProgress;
  "clients/contracts": typeof clients_contracts;
  "clients/manage": typeof clients_manage;
  "clients/registry": typeof clients_registry;
  "dashboard/summary": typeof dashboard_summary;
  "dashboard/managerSales": typeof dashboard_managerSales;
  "operations/deliveryEstimates": typeof operations_deliveryEstimates;
  "operations/orderNotifications": typeof operations_orderNotifications;
  "operations/orderNotificationsSender": typeof operations_orderNotificationsSender;
  "ojc/access": typeof ojc_access;
  "ojc/catalogo": typeof ojc_catalogo;
  "ojc/transferencias": typeof ojc_transferencias;
  "ojc/whatsapp": typeof ojc_whatsapp;
  "operations/accounting": typeof operations_accounting;
  "operations/accountingContracts": typeof operations_accountingContracts;
  "operations/accountingHelpers": typeof operations_accountingHelpers;
  "operations/basketContracts": typeof operations_basketContracts;
  "operations/baskets": typeof operations_baskets;
  "operations/changes": typeof operations_changes;
  "operations/changesContracts": typeof operations_changesContracts;
  "operations/changesHelpers": typeof operations_changesHelpers;
  "operations/deliveryFilterContracts": typeof operations_deliveryFilterContracts;
  "operations/deliveryFilters": typeof operations_deliveryFilters;
  "operations/dispatch": typeof operations_dispatch;
  "operations/deliverySachets": typeof operations_deliverySachets;
  "operations/deliverySachetsContracts": typeof operations_deliverySachetsContracts;
  "operations/commissions": typeof operations_commissions;
  "operations/deliveryCorrections": typeof operations_deliveryCorrections;
  "operations/dispatchContracts": typeof operations_dispatchContracts;
  "operations/finance": typeof operations_finance;
  "operations/financeContracts": typeof operations_financeContracts;
  "operations/financeHelpers": typeof operations_financeHelpers;
  "operations/fulfillment": typeof operations_fulfillment;
  "operations/fulfillmentContracts": typeof operations_fulfillmentContracts;
  "operations/manualChannels": typeof operations_manualChannels;
  "operations/receiptContracts": typeof operations_receiptContracts;
  "operations/receipts": typeof operations_receipts;
  "operations/reconciliationContracts": typeof operations_reconciliationContracts;
  "operations/terminals": typeof operations_terminals;
  "operations/terminalsContracts": typeof operations_terminalsContracts;
  "operators/manage": typeof operators_manage;
  "operators/collaboratorArea": typeof operators_collaboratorArea;
  "production/board": typeof production_board;
  "production/contracts": typeof production_contracts;
  "production/functions": typeof production_functions;
  "production/stations": typeof production_stations;
  users: typeof users;
  "venda/cart": typeof venda_cart;
  "venda/cartContracts": typeof venda_cartContracts;
  "venda/configuredItems": typeof venda_configuredItems;
  "venda/delivery": typeof venda_delivery;
  "venda/legacyAccess": typeof venda_legacyAccess;
  "venda/mesas": typeof venda_mesas;
  "venda/operadores": typeof venda_operadores;
  "venda/pedidos": typeof venda_pedidos;
  "venda/presencial": typeof venda_presencial;
  "venda/presencialClassification": typeof venda_presencialClassification;
  "venda/presencialPreparation": typeof venda_presencialPreparation;
  "venda/presencialUtils": typeof venda_presencialUtils;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
