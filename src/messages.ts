import { controlsDe, controlsEn } from './controls-messages';
import { articleNewDe, articleNewEn } from './article-new-messages';
import { recordNewDe, recordNewEn } from './record-new-messages';
import { assistantSheetDe, assistantSheetEn } from './assistant-sheet-messages';
import { bomExplorerDe, bomExplorerEn } from './bom-explorer-messages';
import { refusalDe, refusalEn } from './refusal-messages';
import { stockRunDe, stockRunEn } from './stock-run-messages';
import { mcpDe, mcpEn } from './mcp-messages';
import { assemblyDe, assemblyEn } from './assembly-order-messages';
import { pimDe, pimEn } from './article-pim-messages';
import { documentsDe, documentsEn } from './documents-messages';
import { documentsInboxDe, documentsInboxEn } from './documents-inbox-messages';
import {
  articleStructureDe,
  articleStructureEn,
} from './article-structure-messages';
import {
  classificationDe,
  classificationEn,
} from './article-classification-messages';
import {
  articleUnitRolesDe,
  articleUnitRolesEn,
} from './article-unit-roles-messages';
import {
  classificationHelpDe,
  classificationHelpEn,
} from './classification-help-messages';
import {
  purchaseDirectoryDe,
  purchaseDirectoryEn,
} from './purchase-directory-messages';
import { goodsReceiptDe, goodsReceiptEn } from './goods-receipt-messages';
import { shelfDe, shelfEn } from './shelf-messages';
import { quoteDe, quoteEn } from './quote-messages';
import { aiModelsDe, aiModelsEn } from './workspace-models-messages';
import { companyProfileDe, companyProfileEn } from './company-profile-messages';
import { tagsDe, tagsEn } from './tags-messages';
import {
  masterDataImportDe,
  masterDataImportEn,
} from './master-data-import-messages';
import { accessDe, accessEn } from './access-messages';
import { administrationDe, administrationEn } from './administration-messages';
import {
  notificationsDe,
  notificationsEn,
} from './workspace-notifications-messages';
import { supplierPricesDe, supplierPricesEn } from './supplier-prices-messages';

import { warehouseDe, warehouseEn } from './warehouse-messages';
import { pagePatternsDe, pagePatternsEn } from './page-patterns-messages';
import { kanbanDe, kanbanEn } from './kanban-messages';
import { calculationDe, calculationEn } from './calculation-messages';
import { quotationDe, quotationEn } from './quotation-messages';
import { navigatorDe, navigatorEn } from './navigator-messages';
import { partnerFileDe, partnerFileEn } from './partner-file-messages';
import { partnerPageDe, partnerPageEn } from './partner-page-messages';
import { supplyDe, supplyEn } from './supply-messages';
import { measuredDe, measuredEn } from './measured-definition-messages';
import { salesOrderDe, salesOrderEn } from './sales-order-messages';
import { recordFileDe, recordFileEn } from './record-file-messages';
import { workspaceTasksDe, workspaceTasksEn } from './workspace-tasks-messages';
import { workspaceTodayDe, workspaceTodayEn } from './workspace-today-messages';
import { salesInvoiceDe, salesInvoiceEn } from './sales-invoice-messages';
import { openItemsDe, openItemsEn } from './open-items-messages';
import {
  supplierInvoiceDe,
  supplierInvoiceEn,
} from './supplier-invoice-messages';
import { releaseUpdateDe, releaseUpdateEn } from './release-update-messages';
import { mailDe, mailEn } from './mail-messages';
import { mailWorkDe, mailWorkEn } from './mail-work-messages';
import { articleVersionDe, articleVersionEn } from './article-version-messages';
import {
  priceDevelopmentDe,
  priceDevelopmentEn,
} from './price-development-messages';
import { deliveredUnitDe, deliveredUnitEn } from './delivered-unit-messages';
import {
  orderPurchasingDe,
  orderPurchasingEn,
} from './order-purchasing-messages';
import { orderShippingDe, orderShippingEn } from './order-shipping-messages';
import {
  workspaceAssistantDe,
  workspaceAssistantEn,
} from './workspace-assistant-messages';
import {
  assistantPackageDe,
  assistantPackageEn,
} from './assistant-package-messages';
import { logsV2De, logsV2En } from './diagnostic-logs-v2-messages';
import { runtimeV2De, runtimeV2En } from './runtime-v2-messages';
import { stockCountDe, stockCountEn } from './stock-count-messages';
import { flowDe, flowEn } from './flow-messages';
import { serviceLineDe, serviceLineEn } from './service-line-messages';
import { orderRemainderDe, orderRemainderEn } from './order-remainder-messages';
import { deliveryDateDe, deliveryDateEn } from './delivery-date-messages';
import {
  stockCorrectionDe,
  stockCorrectionEn,
} from './stock-correction-messages';
import {
  articleCommercialDe,
  articleCommercialEn,
} from './article-commercial-messages';
import { orderConfirmDe, orderConfirmEn } from './order-confirm-messages';

const en = {
  ...controlsEn,
  ...articleNewEn,
  ...recordNewEn,
  ...assistantSheetEn,
  ...refusalEn,
  ...pagePatternsEn,
  ...bomExplorerEn,
  ...stockRunEn,
  ...assemblyEn,
  ...mcpEn,
  ...aiModelsEn,
  ...companyProfileEn,
  ...tagsEn,
  ...masterDataImportEn,
  ...stockCorrectionEn,
  ...flowEn,
  ...serviceLineEn,
  ...orderRemainderEn,
  ...deliveryDateEn,
  ...administrationEn,
  ...accessEn,
  ...notificationsEn,
  ...purchaseDirectoryEn,
  ...goodsReceiptEn,
  ...shelfEn,
  ...warehouseEn,
  ...kanbanEn,
  ...calculationEn,
  ...quotationEn,
  ...navigatorEn,
  ...partnerFileEn,
  ...partnerPageEn,
  ...supplyEn,
  ...measuredEn,
  ...salesOrderEn,
  ...recordFileEn,
  ...workspaceTasksEn,
  ...workspaceTodayEn,
  ...salesInvoiceEn,
  ...supplierInvoiceEn,
  ...openItemsEn,
  ...orderPurchasingEn,
  ...releaseUpdateEn,
  ...mailEn,
  ...mailWorkEn,
  ...articleVersionEn,
  ...priceDevelopmentEn,
  ...deliveredUnitEn,
  printLabel: 'Label',
  printLabels: 'All labels',
  printLabelDenied: 'You may not print this label.',
  printLabelFailed: 'The label could not be loaded. Try again.',
  ...orderShippingEn,
  ...workspaceAssistantEn,
  ...assistantPackageEn,
  ...logsV2En,
  ...runtimeV2En,
  ...stockCountEn,
  ...articleCommercialEn,
  ...orderConfirmEn,
  ...classificationEn,
  ...classificationHelpEn,
  ...articleUnitRolesEn,
  ...pimEn,
  ...documentsEn,
  ...documentsInboxEn,
  ...articleStructureEn,
  bomReadGrant:
    'The selected scope requires manufacturing.plan.read to read and preview BOM revisions.',
  bomSkuInvalid:
    'Enter the exact article no. (1–32 uppercase letters, digits or hyphens).',
  bomComponentInvalid:
    'Choose a leaf or enter an exact assembly revision. Enter 1–1,000,000 whole pieces.',
  bomDuplicate:
    'That article no. and revision are already in use. The existing definition was not changed.',
  bomRejected:
    'Manufacturing rejected the definition. Check the articles, exact pins, quantities and any circular references.',
  bomUnknown:
    'The save outcome is unknown. Check the exact article no. and revision before attempting another save.',
  bomReadMissing:
    'Manufacturing has no authored definition for that exact article no. and revision in this scope.',
  bomDenied:
    'Manufacturing workflow access was denied or your session expired.',
  ...quoteEn,
  supplierQuoteGuide: 'Supplier quote guide',
  quoteGuideReview:
    'A supplier quote describes what the supplier offers. A preview checks the entered terms and shows any supported conversion to the stock unit without saving a draft.',
  quoteGuideSave:
    'Where saving is available, a separate confirmation records the reviewed quote as a non-binding draft. Reading a saved quote shows its original evidence. Neither action approves spending, issues a purchase order or changes stock.',
  priceBasisMeaning:
    'The price basis is how many of the price unit the quoted amount pays for. It can differ from the quantity you want to buy.',
  priceBasisExample:
    'Example: For EUR 45 per 100 pieces, enter 45 as the price amount, EUR as the currency, 100 as the basis and EA as the price unit.',
  quoteCurrencyMeaning:
    'Use the currency of the supplier’s quote. The quote review does not exchange currencies.',
  quoteCurrencyExample: 'Example: EUR means euros; USD means US dollars.',
  manualPurchaseGuide: 'Manual purchase draft guide',
  manualPurchaseGuidePreview:
    'Preview checks the requested whole-piece quantity and, where available, looks up the article. A description without an article stays unverified. Preview creates no draft.',
  manualPurchaseGuideSave:
    'Save draft records an internal purchase request for review. It does not record a supplier quote, approve spending, place an order or receive stock. Reopen reads the saved draft in the same scope.',
  quoteQuantityUnitHint: 'Use the supplier’s quoted unit, for example CASE.',
  quoteReferenceHint:
    'Enter the reference from the supplier’s quote, not the saved draft ID.',
  manualPurchasePiecesHint:
    'Pieces (EA), a whole number up to 999,999. Empty means 1.',
  ...supplierPricesEn,
  manualPurchaseTitle: 'Prepare a purchase draft',
  manualPurchaseIntro:
    'Write down what you need and check the preview. Supplier and price follow later.',
  manualPurchaseInput: 'Purchase request',
  manualPurchasePrompt: 'Describe what you need to buy',
  manualPurchaseHint:
    'Article name, article number or your own description. Without a matching article the text is saved as an unverified description.',
  manualPurchaseDescription: 'Description',
  manualPurchasePieces: 'Number of pieces',
  manualPurchaseQuantity: 'Quantity',
  manualPurchaseUnit: 'Unit',
  manualPurchasePrice: 'Unit price',
  manualPurchaseSource: 'Source reference',
  manualPurchaseArticle: 'Matched article',
  manualPurchasePreview: 'Preview request',
  manualPurchaseReview: 'Review purchase draft',
  manualPurchaseReviewReady: 'Review the interpreted request before saving.',
  manualPurchaseDenied:
    'This action requires permission in the selected organization.',
  manualPurchaseSignInRequired: 'Sign in to open this purchase draft.',
  manualPurchasePreviewing: 'Interpreting the request …',
  manualPurchaseSaving: 'Saving the draft …',
  manualPurchaseOpening: 'Opening the draft …',
  manualPurchaseUnavailable: 'The service is unavailable. Try again.',
  manualPurchaseInputInvalid:
    'Check the request format and enter a whole quantity from 1 to 999999.',
  manualPurchaseAmbiguous: 'Several articles match. Select one to preview it.',
  manualPurchaseMore: 'Only the first five matching articles are shown.',
  manualPurchaseNoMatch:
    'No matching article in this organization. Check the exact name or use an unverified description.',
  manualPurchaseUnverified: 'This description has no verified article match.',
  manualPurchaseUnresolved: 'Supplier and unit price are unresolved.',
  manualPurchaseNonBinding:
    'Saving creates a draft only. It does not place an order.',
  manualPurchaseSave: 'Save draft',
  manualPurchaseRetrySave: 'Retry the same save',
  manualPurchaseUncertain:
    'The save could not be confirmed. Retry the same save to avoid creating a duplicate.',
  manualPurchaseConflict:
    'The draft conflicts with an existing save. Review a new preview before saving.',
  manualPurchaseRejected:
    'The draft was rejected. Check your request and preview again.',
  manualPurchaseSaved: 'Draft saved.',
  manualPurchaseOpened: 'Draft opened.',
  manualPurchaseSavedTitle: 'Saved purchase draft',
  manualPurchaseDetails: 'Draft details',
  manualPurchaseSavedNonBinding:
    'This draft is non-binding. No purchase order was placed by saving it.',
  manualPurchaseId: 'Draft ID',
  manualPurchaseMissing: 'Still open',
  manualPurchaseRecord: 'Record',
  manualPurchaseNotFound:
    'No draft was found for this ID in the selected organization.',
  manualPurchaseReopen: 'Open saved draft',
  manualPurchaseRetryOpen: 'Retry opening draft',
  manualPurchaseScopeChanged:
    'Access changed. Open the draft again to check it in the current organization.',
  manualPurchaseNew: 'Prepare another draft',
  articleSearch: 'Article search',
  articleNameSearch: 'Find articles by name',
  articleNameSearchHint: 'Enter the stored article name exactly as written.',
  articleSearchSubmit: 'Search',
  articleSearchResults: 'Search results',
  articleSearchReady:
    'Try an article no. like NM-1000 or “Find article named Gearbox”.',
  articleSearchUseWorkspace: 'Enter your search in the Workspace input above.',
  articleSearchPending: 'Searching …',
  articleSearchFound: 'Matching articles',
  articleSearchEmpty: 'No matching articles in this organization.',
  articleSearchDenied: 'Article search requires a verified read permission.',
  articleSearchUnavailable: 'Article search unavailable. Try again.',
  articleSearchInvalid:
    'Enter an article no. or name with up to 120 characters and eight terms.',
  articleSearchLiteralHint: 'Try part of an article no. or name.',
  articleSearchQuery: 'Article search text',
  articleSearchIncomplete:
    'Search results may be incomplete. Narrow your search by article no. or name.',
  articleSearchStale:
    'Access changed. Search again in the current organization.',
  articleSearchFilter: 'Interpreted filter',
  articleSearchValue: 'Value',
  articleSearchScope: 'Organization',
  articleSearchMore:
    'More matches exist. There is no next page; search by exact article no. to narrow the results.',
  articleContinuationOrigin: 'Exact-name search',
  articleFollowUp: 'Follow-up',
  articleFollowUpHint:
    'Use “Only article no. NM-1000” with a displayed article no.',
  articleFollowUpSubmit: 'Run follow-up',
  articleSelectSku: 'Choose a displayed article no.',
  articleSelectPlaceholder: 'Select an article no.',
  articleSelectionSubmit: 'Check selected article no.',
  articleContinuationClear: 'Clear search context',
  articleContinuationChoose:
    'Several articles match. Choose one by article no.',
  articleContinuationPending: 'Checking the selected article …',
  articleContinuationConfirmed: 'Selected article verified.',
  articleContinuationUnsupported:
    'Use “Only article no. NM-1000” or choose a displayed article no.',
  articleContinuationUnshown:
    'That article no. was not displayed. Search for it separately.',
  articleContinuationStale:
    'The selected article changed or is no longer available. Search again.',
  articleContinuationExpired: 'The search context expired. Search again.',
  administration: 'Administration',
  platformContext: 'Platform operations',
  healthIntro:
    'Observe the actual readiness of configured applications. These readings are not container states or logs.',
  platformGrantRequired: 'A platform diagnostics permission is required.',
  applicationHealth: 'Application health',
  modelCapabilities: 'Optional model capabilities',
  modelCapabilitiesIntro:
    'Registry reports its local configuration and whether an adapter can be called locally at the time of the check. It does not contact the provider or verify end-to-end availability.',
  modelClassicSearch: 'Classic business search works without AI.',
  modelCheckStatus: 'Check model status',
  modelStatusIdle: 'Model status has not been checked in this view.',
  modelStatusLoading: 'Checking model status…',
  modelStatusDenied: 'Access denied to model status.',
  modelStatusUnavailable:
    'Model status is currently unavailable. Try checking again later.',
  modelChat: 'Chat (fast route)',
  modelWorkspaceAssistant: 'Assistant',
  modelUnknown: 'Unknown — no usable capability report',
  modelUsableLocally: 'Configured and locally usable',
  modelNotConfigured: 'Not configured',
  modelConfiguredUnusable: 'Configured but unusable',
  modelReasonDisabled: 'model configuration is disabled',
  modelReasonUnrouted: 'no route is declared',
  modelReasonPolicy: 'model policy is invalid',
  modelReasonMissingProfile: 'the referenced profile is missing',
  modelReasonUnsupportedCapability:
    'the profile does not support this capability',
  modelReasonInvalidProvider: 'provider configuration is invalid',
  modelReasonInvalidSecret:
    'the server-side credential configuration is invalid',
  modelReasonInvalidTrustAnchor: 'the server-side trust anchor is invalid',
  modelReasonUnknown: 'unrecognized reason category',
  healthObservedAt: 'Observed at',
  healthService: 'Service',
  healthReadiness: 'Readiness',
  healthReady: 'Ready',
  healthUnready: 'Unready',
  healthUnreachable: 'Not responding',
  jetstreamCounters: 'JetStream counters',
  jetstreamInventorySales: 'Sales orders to Inventory',
  jetstreamMessages: 'Stored messages',
  jetstreamBytes: 'Stored bytes',
  jetstreamPending: 'Awaiting delivery',
  jetstreamAckPending: 'Awaiting acknowledgement',
  jetstreamRedelivered: 'Redelivered messages',
  jetstreamNotObserved: 'No current observation',
  relayHeartbeat: 'Article changes to other areas',
  relayHeartbeatIntro:
    'Shows when the service that passes article changes on to Sales, Purchasing and the Warehouse last reported. It says nothing about whether the other services are ready.',
  relayHeartbeatWaiting: 'Waiting for the first report',
  relayHeartbeatFresh: 'Reported recently',
  relayHeartbeatStale: 'Report overdue',
  relayHeartbeatDisabled: 'Reports switched off',
  relayHeartbeatUnavailable: 'Reports could not be read',
  relayHeartbeatInterval: 'Reports every (seconds)',
  relayHeartbeatInstance: 'Reporting instance',
  relayHeartbeatAge: 'Seconds since the last report',
  serviceNotObserved: 'Unknown — no observation for this service',
  runtimeObservedAt: 'Runtime scan observed at',
  runtimeExpiresAt: 'Runtime scan expires at',
  diagnosticsMasterData: 'Master data',
  diagnosticsArticleRelay: 'Article change delivery',
  diagnosticLogs: 'Diagnostic logs (preview)',
  logsIntro:
    'Only reviewed diagnostic events from the optional log source are shown, not raw logs.',
  logsRestricted: 'Logs: ask an administrator for access',
  logsNoSource: 'No log source for this service',
  salesOrders: 'Sales orders',
  salesIntro: 'Find, save and confirm customer orders.',
  salesReadRequired: 'This organization does not grant access to sales orders.',
  salesListSignIn: 'Sign in through Workspace access to find sales orders.',
  salesSaveDraft: 'Save draft',
  salesSaved: 'Draft saved',
  salesSavedOrders: 'Saved orders',
  salesOpenOrder: 'Open saved order',
  salesOpenConfirmedOrder: 'Open confirmed order',
  salesOrderDetail: 'Saved customer order',
  salesNavigation: 'Sales order navigation',
  salesOrderDetailIntro:
    'Read the saved customer, line and price from Sales. Opening this link does not change the order.',
  salesOrderId: 'Technical order ID',
  salesCustomerId: 'Technical customer ID',
  salesCustomerCode: 'Customer code',
  salesOrderNumber: 'Order number',
  salesUnnumberedDraft: 'Draft · number assigned on confirmation',
  salesUnnumberedLegacy: 'Legacy order · no order number',
  salesNumberUnavailable: 'Order number unavailable',
  salesSearchField: 'Search orders by',
  salesExactHelp:
    'Choose one exact reference. Order numbers, customer codes and article nos. are case-sensitive. To use a customer name, find the customer first.',
  salesExactValue: 'Exact reference',
  salesFindOrders: 'Find orders',
  salesBrowseOrders: 'Browse all orders',
  salesRetryList: 'Retry order list',
  salesInvalidSearch:
    'Enter a valid exact reference for the selected search field.',
  salesNoMatches:
    'No orders match this reference in the selected organization.',
  salesAmbiguousNumber:
    'More than one order has this number in the selected organization. Search by another exact reference to identify the right order.',
  salesCombinedUnavailable:
    'Combined search is unavailable on this Sales owner.',
  salesLegacyBrowse:
    'This Sales owner supports browsing saved orders without order numbers.',
  salesSearchUnavailable:
    'This Sales owner does not support exact search. Browse all orders to use its existing list.',
  salesCustomerDiscovery: 'Customer name or code',
  salesFindCustomer: 'Find customer',
  chooseSupplier: 'Choose supplier',
  chooseCustomer: 'Choose customer',
  salesCustomerRefine:
    'More customers match. Narrow the name or code if needed.',
  salesNoCustomers: 'No matching customers.',
  salesCustomerDenied: 'Customer lookup is denied in this organization.',
  salesWriteDenied: 'Sales denied this action in the selected organization.',
  salesWorkspaceGoal: 'Find sales orders',
  salesUnitPrice: 'Price per unit',
  /** After a price or a price label, in a company whose prices include VAT. */
  inclVat: 'incl. VAT',
  salesOrderSignIn: 'Sign in through Workspace access to open this order.',
  salesOrderMissing:
    'No matching order was found in the selected organization.',
  salesOrderUnavailable:
    'Sales could not verify this order. Try reading it again.',
  salesRetryOrder: 'Read order again',
  salesOrderGuide: 'Help with saved customer orders',
  salesOrderGuideStatus:
    'A draft records the proposed terms. Confirmation commits those terms; it does not prove stock is reserved or shipped. Review and confirm a draft separately in Sales orders if you have permission.',
  tableScrollHint:
    'Scroll sideways for more columns. Use the arrow keys when the table region is focused.',
  salesOrderTotal: 'Order total',
  salesOrderLine: 'Order line',
  salesNoOrders: 'No orders in this organization.',
  salesOrderStatus: 'Status',
  salesActions: 'Actions',
  salesStatusDraft: 'Draft',
  salesStatusConfirmed: 'Confirmed',
  salesReviewConfirmation: 'Review confirmation',
  salesConfirmationHelp:
    'Confirmation commits the saved commercial terms. Check the reservation separately for available stock.',
  salesConfirm: 'Confirm order',
  salesCancelReview: 'Cancel review',
  salesConfirmationSaved:
    'Order confirmed. Check the reservation for the Inventory outcome.',
  salesConfirmationStale:
    'The order no longer matches this draft. Reopen Sales to see its current status.',
  reservationLink: 'Check reservation',
  reservationIntro:
    'Inventory reserves eligible finished stock. An outstanding quantity is not a purchase or shipment commitment.',
  reservationDenied:
    'You do not have permission to read reservations in this organization.',
  reservationRequested: 'Still needed',
  reservationReserved: 'Reserved',
  reservationOutstanding: 'Outstanding',
  reservationWarehouse: 'Warehouse ID',
  reservationEvent: 'Source event ID',
  reservationTrace: 'Inventory trace',
  reservationMissing: 'No reservation has been recorded for this line yet.',
  reservationRefresh: 'Refresh reservation',
  recordedByYou: 'You',
  recordedByOther: 'Another user',
  stepByName: 'by {name}',
  stepByYou: 'by you',
  stepByOther: 'by another user',
  purchaseOrderId: 'Purchase order ID',
  purchaseDenied: 'Purchase order access was denied or your session expired.',
  technicalIds: 'Technical IDs',
  receiptReview: 'Review receipt',
  receiptConfirmTitle: 'Confirm physical receipt',
  receiptConfirmHelp:
    'Confirm this line and quantity only if this lot is physically present and has not already been recorded. Do not re-enter an uncertain lot after reload or sign-out; ask an operator to reconcile it.',
  receiptCancel: 'Cancel receipt review',
  receiptPendingHelp:
    'Inventory has not confirmed the outcome of this lot. A current allocation may include other receipts. Retry the same receipt only; do not enter the lot again. Keep this tab signed in, or ask an operator to reconcile it.',
  receiptId: 'Receipt ID',
  receiptChanged:
    'This receipt ID does not match the original line or quantity. Do not post the lot again; ask an operator to reconcile it.',
  salesInvalid:
    'Choose an eligible customer and article and enter 1–1,000 whole pieces.',
  partners: 'Business partners',
  partnersIntro:
    'Browse or find customers and suppliers in the selected organization.',
  partnerGrantRequired:
    'This organization does not grant access to business partners.',
  partnerSignInRequired:
    'Sign in to browse business partners in your organization.',
  partnerRole: 'Role',
  customer: 'Customer',
  supplier: 'Supplier',
  allPartners: 'All partners',
  partnerCode: 'Partner code',
  deliveryAddress: 'Delivery address',
  paymentDays: 'Payment term in days',
  nextPage: 'Next page',
  noPartners: 'No partners match this filter.',
  partnerCatalog: 'Partner catalog',
  partnerSearch: 'Partner code or name',
  partnerSearchHint:
    'Search by business code or name. Choose a role to narrow the results.',
  partnerSearchAction: 'Search partners',
  partnerBrowseAction: 'Back to browsing',
  partnerSearchedFor: 'Results for:',
  partnerSearchInvalid: 'Enter a partner code or name (1–120 characters).',
  partnerSearchEmpty:
    'No matching partners for this filter in the selected organization.',
  partnerSearchFound: 'Matching partners are shown below.',
  partnerSearchTruncated:
    'Results are incomplete. Refine the code or name to narrow the search.',
  partnerSearchRetry: 'Retry partner search',
  partnerPrevious: 'Previous page',
  partnerRetry: 'Retry partner list',
  partnerUnavailable:
    'Master Data could not provide business partners. Try again later.',
  partnerCatalogUnsupported:
    'This search or sort is unavailable. Try browsing by partner code, or choose one role for a limited lookup.',
  partnerLegacySearch:
    'This service offers only a limited lookup in its default order, without more pages or sorting.',
  partnerEdit: 'Edit partner details',
  partnerSave: 'Save partner',
  partnerReload: 'Reload partner',
  partnerCreatedOpening:
    'Registration acknowledged. Opening the saved partner.',
  partnerCreateInvalid:
    'Enter a valid partner code and name and select at least one role.',
  partnerCodeConflict:
    'This partner code is already registered. Find it in the catalog before trying a different code.',
  partnerCreateUncertain:
    'Registration could not be verified. Search for the code before registering again.',
  partnerWriteDenied:
    'Access denied for this change in the selected organization.',
  partnerWriteUnsupported:
    'This partner change is unavailable or the record is no longer in scope.',
  partnerEditInvalid:
    'Check the name and any profile fields. Payment days must be a whole number from 0 to 365.',
  partnerEditStale:
    'The partner changed before this edit could be saved. Review the current details before editing again.',
  partnerEditUnverified:
    'The edit could not be verified. Review the current partner before editing again.',
  partnerEditSaved: 'Partner details saved and read back.',
  partnerGoal: 'Browse business partners',
  partnerDetail: 'Business partner',
  partnerProfile: 'Partner profile',
  partnerContactName: 'Contact',
  partnerContactNone: 'No contact person',
  partnerTermsDefaults:
    'Leave a field empty for the company default: 30 days, EUR and the language of the billing country.',
  partnerCurrency: 'Currency',
  partnerBilling: 'Billing address',
  partnerGuide: 'Business partner guide',
  partnerGuideBrowse:
    'Browse the selected organization or enter a code or name, such as NM-SUP. Choose Customer or Supplier to narrow the results.',
  partnerGuideSearchLimit:
    'Use Next page to continue in the selected order. Older services may only offer a limited lookup. Back to browsing clears the search and keeps the selected role.',
  partnerGuideReturn:
    'Open a partner code to read its profile. If you opened it from a filtered catalog, the Business partners link above the profile returns to the same company, organization and role filter without repeating your search.',
  partnerRoleMeaning:
    'You sell to a customer and buy from a supplier. A partner can have both roles.',
  partnerRoleExample:
    'Example: A company can buy spare parts from you and supply packaging to you.',
  paymentDaysMeaning:
    'The payment period recorded on the partner profile, in days.',
  paymentDaysExample:
    'Example: A value of 30 means a 30-day payment period. Check the invoice for its actual due date.',
  partnerProfileMissing:
    'No contact or payment terms are recorded. “Edit partner details” adds them once an address is recorded.',
  partnerAddressesMissing: 'No billing or delivery address is recorded.',
  partnerNotFound:
    'No partner with this ID was found in the selected organization.',
  signIn: 'Sign in with Keycloak',
  signOut: 'Sign out',
  signInFailed: 'Sign-in failed. Start again from the access page.',
  workspaceAccess: 'Workspace access',
  workspaceSignInHint:
    'Use your organization’s account. After signing in, check your company and organization. Sign out before switching accounts.',
  signInUnavailable: 'Sign-in is unavailable. Contact your administrator.',
  signInUnreachable:
    'Sign-in cannot be reached right now. Try again in a moment; if it stays like this, contact your administrator.',
  signInRetry: 'Try again',
  selectScope: 'Company and organization',
  shellScopeCompany: 'Company',
  manufacturing: 'Manufacturing',
  planningProduct: 'Article and revision',
  salesArticleVersion: 'Article and version',
  planningPieces: 'Pieces',
  structure: 'Bill of materials',
  grossMaterials: 'Gross material requirements',
  skip: 'Skip to content',
  scope: 'No company selected',
  returnToRequestedView: 'Return to the requested view',
  recordScopeSelect:
    'Select the company and organization from the link in the Workspace header to open this record.',
  recordScopeDenied:
    'This link does not identify a company and organization where you have permission to open this record.',
  shellSettings: 'Personal settings',
  accountAccess: 'Your access here',
  termExplain: 'Explain term',
  insightAvailable: 'Available',
  insightWarehousesShort: 'warehouses',
  articleFacts: 'Key facts',
  articleSections: 'Article sections',
  articleOverview: 'Overview',
  articleVersionsHistoryTab: 'Versions and history',
  articleDocumentsTab: 'Documents',
  articleHistory: 'History',
  articleHistoryIntro:
    'Every lifecycle and policy change keeps its before and after state, time and reason. Name changes raise the revision.',
  articleHistoryEmpty: 'No lifecycle or policy changes have been recorded.',
  articleHistoryWhen: 'When',
  articleHistoryChange: 'Change',
  articleHistoryReason: 'Reason',
  articleHistoryMore: 'Show older changes',
  articleHistoryPolicy: 'Standard references changed',
  catalogColumns: 'Columns',
  catalogColumnsReset: 'Default view',
  columnsLocal: 'Could not sync these columns. Reopen the list to try again.',
  columnsConflict:
    'Your columns changed on another device. The latest view is loaded. Please repeat your change.',
  catalogTraits: 'Characteristics',
  catalogStatus: 'Status',
  catalogCategory: 'Category',
  stockAges: 'Stock age',
  stockAgesReadRequired:
    'Your role does not include stock and its postings in this organization.',
  stockAgesUnavailable:
    'Stock age is not available right now. Please try again.',
  stockAgesView: 'View',
  stockAgesSlow: 'Slow movers',
  stockAgesOld: 'Longest in stock',
  stockAgesPeriod: 'Period',
  stockAgesAll: 'All',
  stockAgesFrom: 'from {days} days',
  stockAgesOnHand: 'In stock',
  stockAgesIdle: 'Without an issue for',
  stockAgesLastIssue: 'Last issue',
  stockAgesNever: 'never',
  stockAgesSince: 'In stock since',
  stockAgesAtLeast: '{date} or earlier',
  stockAgesUsed: 'Used in 12 months',
  stockAgesRange: 'Lasts for',
  stockAgesBelowMonth: 'less than a month',
  stockAgesMonth: 'about 1 month',
  stockAgesMonths: 'about {months} months',
  stockAgesDay: '{days} day',
  stockAgesDays: '{days} days',
  stockAgesUnknown: 'not recorded',
  stockAgesMore: 'Only the first {count} articles are shown.',
  stockAgesEmpty: 'Nothing here: no article in stock has been lying that long.',
  articleUsedIn: 'Used in',
  articleUsedInNone: 'no assembly',
  articleUsedInOne: '1 assembly',
  articleUsedInMany: '{count} assemblies',
  catalogue: 'Product catalogue',
  catalogueLeave: 'Back to the list',
  catalogueClasses: 'Categories',
  catalogueEmpty:
    'No article has a category yet. Assign one on the page of an article.',
  catalogueArticle: '{count} article',
  catalogueArticles: '{count} articles',
  catalogueNextBy: 'Narrow by',
  catalogueOrder: 'Order of characteristics',
  catalogueOrderHelp:
    'The first characteristics show in the article list and come first in the filters. Without an order of your own, those come first that tell the articles apart best.',
  catalogueUp: 'Move up',
  catalogueDown: 'Move down',
  catalogueOrderSave: 'Save order',
  catalogueOrderReset: 'Order automatically',
  catalogueOrderDenied:
    'Your role does not include changing characteristics in this organization.',
  catalogueOrderFailed: 'The order was not saved. Please try again.',
  catalogMoreCategories: 'Load more categories…',
  catalogCategoriesUnavailable:
    'Could not load all categories. Reload the page to try again.',
  catalogImages: 'Images',
  catalogSituation: 'Stock and orders',
  catalogHasImages: 'Has images',
  insightOrdered: 'Still to come',
  articleDeliveryTime: 'Delivery takes',
  articleDeliveryRange: '{from} to {to}',
  daysOne: '1 day',
  daysMany: '{days} days',
  insightLastPrice: 'Last purchase price',
  insightWarehouses: 'Warehouses with stock',
  insightOrder: 'open purchase order',
  insightOrders: 'open purchase orders',
  termBom: 'BOM (bill of materials)',
  termBomMeaning:
    'The list of components and quantities needed to build one assembly.',
  termBomExample:
    'Example: one lift column needs 1 motor, 2 guide rails and 8 screws.',
  termEffectivityMeaning:
    'The period in which a BOM revision is valid for planning.',
  termEffectivityExample:
    'Example: revision B is valid from 1 March; earlier dates still use revision A.',
  termGross: 'Gross requirement',
  termGrossMeaning:
    'All components needed for a quantity, before stock and open orders are taken into account.',
  termGrossExample:
    'Example: 10 lift columns need 80 screws, even if 50 are in stock.',
  termReservation: 'Reservation',
  termReservationMeaning:
    'Stock that Inventory holds for a confirmed order line so it is not used elsewhere.',
  termReservationExample:
    'Example: 4 of 6 pieces are reserved; 2 pieces are still missing.',
  termKanban: 'Kanban',
  termKanbanMeaning:
    'Refilling a bin when a container becomes empty, instead of planning each movement.',
  termKanbanExample:
    'Example: the empty screw box at the line triggers moving one full box from the store.',
  termLocation: 'Location (bin)',
  termLocationMeaning: 'A place inside a warehouse where stock is kept.',
  termLocationExample: 'Example: shelf A-03 in the central store.',
  termIssuedOrder: 'Issued purchase order',
  termIssuedOrderMeaning:
    'An order that was sent to a supplier; drafts are not issued orders.',
  termIssuedOrderExample:
    'Example: PO-00000012 for 500 screws, confirmed for delivery on 20 March.',
  termShortage: 'Shortage',
  termShortageMeaning:
    'The part of a requirement that stock and reservations could not cover.',
  termShortageExample: 'Example: 80 screws needed, 50 reserved, 30 short.',
  warehouseGuidePurpose:
    'Warehouses show where stock is kept and what is reserved for orders.',
  warehouseGuideWork:
    'Open a warehouse to see its locations, stock and movements. Changes are only offered where your access allows them.',
  kanbanGuidePurpose:
    'Kanban signals that a container is empty and moves one full container to the managed bin.',
  kanbanGuideWork:
    'A refill moves stock between bins; it does not record consumption.',
  bomGuidePurpose:
    'The BOM Explorer shows what an assembly is made of and where a component is used.',
  bomGuideWork:
    'Search by article no. or name in the central search. Open a revision for its structure, or use Where used to see affected assemblies.',
  purchaseDirectoryGuidePurpose:
    'Check issued purchase orders for this organization. An overdue order can also be awaiting supplier confirmation.',
  purchaseDirectoryGuideWork:
    'Use the central search to find an order by number, supplier or article no. Remove the active filter above the results to return to the full list.',
  salesListGuidePurpose:
    'Review saved drafts and confirmed orders. Choose New order to enter one.',
  salesListGuideWork:
    'Use the central search to find an order by customer, order number or article no. Open a confirmed order to check reservations for each line.',
  stockGuidePurpose:
    'Check which articles in a warehouse are below a quantity you choose. Articles without a recorded balance are not counted as zero.',
  supplierPricesGuidePurpose:
    'Preview a supplier price list before taking it into account.',
  supplierPricesGuideWork:
    'The preview does not save or approve prices; it only shows what would change.',
  warehouseGuide: 'About warehouses',
  kanbanGuide: 'About Kanban',
  bomGuide: 'About BOMs',
  purchaseDirectoryGuide: 'About purchase orders',
  salesListGuide: 'About sales orders',
  stockGuide: 'About stock checks',
  supplierPricesGuide: 'About supplier prices',
  accountAccessView: 'View',
  accountAccessChange: 'View and change',
  shellMenu: 'Menu',
  shellModuleEntries: 'Sub-areas of {module}',
  simulationBadge: 'Simulation',
  shellSimulation: 'Simulation · Scenario settings (new tab)',
  shellSignedIn: 'Signed in',
  shellAccessExpiring: 'Sign-in access needs renewal soon.',
  shellAccessExpired: 'Sign in again to continue.',
  shellAccessRenewalRequired: 'Renew sign-in access to continue.',
  shellRenewAccess: 'Renew sign-in access',
  shellWorkspaceGoal: 'Workspace goal',
  searchShortcut: 'Ctrl K',
  shellCollapseRail: 'Collapse module labels',
  shellExpandRail: 'Expand module labels',
  buildDetails: 'Build details',
  buildCommit: 'Build',
  buildTime: 'Built on',
  buildUnknown: 'Unknown',
  versionRelease: 'Release',
  versionComponent: 'Component',
  versionDiffers: 'differs from release',
  versionUpdateAvailable: 'Update available:',
  versionOpenSystem: 'Administration → System',
  versionWhatsNew: "What's new",
  versionNoChanges: 'No user-visible changes.',
  versionBuildsNotReported: 'Service builds are not reported right now.',
  versionBuildsHostAgent:
    'Service builds are reported once the host agent (nabsctl agent) answers.',
  versionWorkspaceUi: 'Workspace UI',
  versionDiagnostics: 'Diagnostics',
  versionRegistry: 'Registry',
  versionDocuments: 'Documents',
  versionSales: 'Sales',
  versionProcurement: 'Purchasing',
  versionInventory: 'Inventory',
  versionBackend: 'Backend',
  shellHealthRestricted: 'System health: ask an administrator for access',
  shellHealthLoading: 'Application checks: loading',
  shellHealthDenied: 'Application checks: access denied',
  shellHealthUnavailable: 'Application checks: unavailable',
  shellHealthUnknown: 'Application checks: no probe results',
  shellHealthStale: 'Application checks: stale',
  shellHealthReady: 'Application checks: ready',
  shellHealthWarning: 'Application checks: warning',
  shellRelayWarning: 'Article changes are reaching other areas late',
  shellStatusDetails: 'Status details',
  shellNotifications: 'Notifications',
  shellClose: 'Close',
  language: 'Language',
  theme: 'Theme',
  density: 'Density',
  systemTheme: 'System theme',
  lightTheme: 'Light theme',
  darkTheme: 'Dark theme',
  comfortable: 'Comfortable',
  compact: 'Compact',
  modules: 'Modules',
  navigation: 'Module navigation',
  help: 'View help',
  pageSettings: 'Page settings',
  pageTools: 'Settings and help',
  hidePageTools: 'Hide settings and help',
  showPageTools: 'Show settings and help',
  close: 'Close panel',
  breadcrumbs: 'Breadcrumbs',
  catalog: 'Catalog',
  workspaceLabel: 'YOUR WORKSPACE',
  workspace: 'Workspace',
  workspaceGoalLabel: 'What do you want to do?',
  workspaceGoalPlaceholder: 'Search or enter a goal',
  pageSearchIn: 'Search',
  searchBack: 'Back',
  searchLeaveScope: 'Search everywhere instead',
  searchFollowUp: 'Ask the assistant…',
  assistantTitle: 'Assistant',
  assistantSend: 'Send',
  assistantYou: 'You',
  searchPagePlaceholder: 'Search this page or ask anything',
  searchFilterPage: 'Filter this page by',
  searchMore: 'more',
  searchOnThisPage: 'On this page',
  searchPageFor: 'Search for',
  searchActions: 'Actions',
  searchAsk: 'Ask',
  searchAskAssistant: 'Ask the assistant: “{text}”',
  searchArticle: 'Article',
  searchOpen: 'Open',
  searchKeysSelect: 'select',
  searchKeysOpen: 'open',
  searchKeysAsk: 'ask assistant',
  searchVerifiedScope: 'Only records from your verified organization',
  searchHomeTitle: 'What do you need?',
  greetingMorning: 'Good morning',
  greetingAfternoon: 'Good afternoon',
  greetingEvening: 'Good evening',
  attentionToday: 'At a glance',
  attentionUnconfirmed: 'Purchase orders awaiting supplier confirmation',
  attentionQuotations: 'Quotations expiring within 7 days',
  attentionReorder: 'Articles to reorder',
  attentionRelease: 'Update available',
  attentionServiceUpdates: 'Services with an update',
  attentionChecks: 'Application checks not ready',
  attentionNothing: 'Nothing needs your attention right now.',
  attentionFailed: 'Some counts could not be loaded.',
  attentionRetry: 'Try again',
  recentRecords: 'Recently opened',
  frequentSearch: 'Frequently used',
  resetFrequentSearch: 'Reset frequently used suggestions',
  reuseSearch: 'Search again',
  rankingCadence: 'Reorder search suggestions with AI',
  rankingOff: 'Off',
  rankingDaily: 'Daily',
  rankingWeekly: 'Weekly',
  rankingFailed: 'Could not verify the search schedule. Read it again.',
  rankingDenied: 'Check your access to search settings in this organization.',
  rankingConflict:
    'Your schedule changed elsewhere. Read it again before saving.',
  pinRecord: 'Add to favorites for this session',
  unpinRecord: 'Remove from favorites',
  searchHomeRecent: 'Recent searches',
  workspaceConversation: 'Workspace conversation',
  workspaceHistoryOpened: 'Opened in Workspace.',
  workspaceHistoryAssistAnswered: 'Assistance returned a result.',
  workspaceHistoryAssistIncomplete: 'Assistance did not return a result.',
  articleIdentityMismatch: 'The service returned a different article.',
  workspaceAiUnavailable:
    'AI assistance is unavailable in this scope. Search and direct navigation are still available.',
  workspaceAiUnverified:
    'Assistance is enabled for this profile. Model availability is checked when you send a supported question.',
  assistantSessionConsent:
    'Allow model assistance until I switch scope or sign out',
  assistantCancel: 'Cancel question',
  assistantCancelled: 'Question cancelled.',
  assistantClear: 'Clear conversation',
  assistantRecentGoals: 'Recent searches and goals',
  assistantCleared: 'Conversation cleared.',
  assistantLoading: 'Checking for an answer in this scope…',
  assistantWorking: 'Working on your question',
  assistantSlow: 'Taking a little longer …',
  assistantStepSearchArticles: 'Searching articles',
  assistantStepSearchArticlesDone: 'Articles searched',
  assistantStepSearchPartners: 'Searching business partners',
  assistantStepSearchPartnersDone: 'Business partners searched',
  assistantStepReadDocuments: 'Reading documents',
  assistantStepReadDocumentsDone: 'Documents read',
  assistantStepReadOrders: 'Reading orders',
  assistantStepReadOrdersDone: 'Orders read',
  assistantStepReadStock: 'Checking stock',
  assistantStepReadStockDone: 'Stock checked',
  assistantStepReadPurchases: 'Reading purchase orders',
  assistantStepReadPurchasesDone: 'Purchase orders read',
  assistantStepPrepareProposal: 'Preparing a proposal',
  assistantStepPrepareProposalDone: 'Proposal prepared',
  assistantStepOther: 'Checking further data',
  assistantStepOtherDone: 'Further data checked',
  assistantStepCount: '{count} found',
  assistantStepsTaken: 'Steps taken ({count})',
  assistantTableCaption: 'Result with {count} rows',
  assistantTableSingle: 'Result with one row',
  assistantTableShown: 'Showing {shown} of {total}.',
  assistantTableMore: 'Show {count} more',
  assistantCopyCustomerText: 'Copy customer text',
  assistantCopied: 'Copied.',
  assistantCopyFailed: 'Copying did not work. Select the text instead.',
  assistantExamples: 'You can ask or say instead:',
  assistantInputInvalid: 'Enter a question of at most 600 UTF-8 bytes.',
  assistantUnsupported:
    'I cannot help with this yet. Ask it differently or use the search.',
  assistantLimit: 'The answer exceeded the assistant’s processing limits.',
  assistantBudget:
    'The AI budget for this month is used up. Questions about one record still work.',
  assistantBusy:
    'Many questions at once right now. Please ask again in a minute.',
  assistantInvalid: 'The assistant did not return a usable answer.',
  streamInterrupted: 'The answer was interrupted. Please ask again.',
  assistantWithheld:
    'No answer could be confirmed from the data. Check the sources below.',
  assistantEvidenceMissing: 'Master data returned nothing for this lookup.',
  assistantEvidenceRejected: 'Master data refused this lookup.',
  assistantEvidenceLimited: 'Only part of the results is shown.',
  assistantNoMatch: 'No matching entries found.',
  assistantClassic: 'Browse articles without AI',
  articleCatalog: 'Article catalog',
  articleEdit: 'Edit name',
  articleRenamed: 'Article name saved and read back.',
  articleRenameInvalid:
    'Enter a name of 1–120 characters without control characters.',
  articleRenameConflict:
    'The article has changed. Retrieve the current revision before editing again.',
  articleRenameUnverified:
    'The change could not be verified. Retrieve the current article before editing again.',
  catalogQuery: 'Search by article no. or name',
  catalogClear: 'Clear filters',
  applyFilters: 'Apply filters',
  additionalFilters: 'Additional filters',
  activeFilters: 'Active filters',
  removeFilter: 'Remove filter',
  extendedSearch: 'Extended Search',
  showAllSearchResults: 'Show all results',
  requiredField: 'Required',
  requiredMissingOne: '1 field still missing',
  requiredMissingMany: '{count} fields still missing',
  requiredMissingFocus: 'Go to the first missing field',
  searchAllTypes: 'All types',
  searchArticles: 'Articles',
  searchPartners: 'Business partners',
  searchResultsFor: 'Results for',
  searchMails: 'Mails',
  searchObjectType: 'Filter by object type',
  searchStartInHeader:
    'Enter a keyword or business reference in the Workspace search above.',
  searchInvalidLink: 'This search link is invalid. Start a new search above.',
  searchLocalOnly:
    'This phrase stays in the current search view and cannot be reopened from its link.',
  searchPartnerLocalOnly:
    'Choose Customer or Supplier to search this phrase with the bounded partner lookup.',
  searchPartial:
    'Results may be partial. Check each result type for its availability and limits.',
  catalogResults: 'Article catalog results',
  catalogInvalid:
    'Master Data did not accept this search or filter combination.',
  catalogTruncated:
    'The result is limited. Refine the search to see other matches.',
  catalogEmpty: 'No articles match in the selected scope.',
  catalogSignIn: 'Connect through Workspace access to browse articles.',
  catalogDenied: 'Access denied for article browsing or search in this scope.',
  catalogUnavailable: 'The service could not return the articles. Try again.',
  catalogSort: 'Sort by',
  columnSort: 'Column sorting',
  moreActions: 'More actions',
  salesKeepOrder: 'Keep order',
  sortPageOnly: 'Sorting applies to this page.',
  sortAscending: 'Ascending',
  csvColumn: 'Column',
  sortDescending: 'Descending',
  catalogRelevance: 'Relevance',
  catalogLegacyOrder: 'Service order',
  catalogLegacySearch:
    'This service offers only a limited lookup in its default order, without more pages or sorting.',
  catalogSortUnavailable:
    'Name sorting is unavailable. Sort by article no. to browse this catalog.',
  catalogPageEmpty:
    'No results remain on this page. Go back or start a new search.',
  catalogPrevious: 'Previous page',
  catalogNext: 'Next page',
  catalogPage: 'Page',
  pageOf: 'of',
  perPage: 'Per page',
  workspaceGoalOpen: 'Continue',
  workspaceWorkflowLinks: 'Workspace workflows',
  workspaceGoalEmpty: 'Enter a goal.',
  workspaceGoalMissingSku: 'Add the exact article no.',
  workspaceGoalMissingName: 'Add the exact article name.',
  workspaceGoalMissingThreshold:
    'Specify the threshold in whole pieces or open the stock form to set the threshold and choose a warehouse.',
  workspaceGoalStockForm: 'Open stock threshold form',
  pilotTitle: 'Optional model assistance — isolated pilot',
  pilotFixtureTitle: 'Optional model assistance — browser fixture only',
  pilotDisclosure:
    'Use synthetic text only. Sending this question lets the gateway use model assistance for an exact article or stock read. Continue uses the classic path.',
  pilotSend: 'Send this question for assistance',
  pilotLoading: 'Waiting for the workspace pilot…',
  pilotUnsupported: 'This question needs clarification. Edit it and try again.',
  pilotReorder: 'A stock observation cannot tell you what to reorder.',
  pilotArticleFilter: 'Specify an exact article no. in the Workspace input.',
  pilotDenied: 'The workspace pilot denied access in the selected scope.',
  pilotFixtureRouteUnavailable: 'The workspace fixture route is unavailable.',
  pilotRouteUnavailable: 'The workspace gateway route is unavailable.',
  pilotUnavailable: 'The workspace pilot or its data is unavailable.',
  pilotTimeout: 'The workspace pilot request timed out.',
  pilotBusy:
    'The workspace pilot is at capacity. Try the classic path with Continue.',
  pilotModelDisabled: 'Model assistance is disabled in this scope.',
  pilotModelUnavailable: 'Model assistance is unavailable.',
  pilotModelTimeout: 'Model assistance timed out.',
  pilotModelBudget: 'The model assistance budget is exhausted.',
  pilotModelInvalid: 'Model assistance did not return a usable interpretation.',
  pilotInvalidEvidence: 'The pilot returned invalid or mismatched evidence.',
  pilotModelSource: 'Interpretation: model-assisted',
  pilotDeterministicSource: 'Interpretation: deterministic',
  pilotArticleEvidence: 'Master Data evidence:',
  pilotStockEvidence: 'Inventory evidence:',
  stockThresholdTitle: 'Check stock below a threshold',
  stockThresholdIntro:
    'See recorded available stock for a selected warehouse. Items without a recorded balance are not counted as zero.',
  stockFilters: 'Stock filters',
  stockWarehouse: 'Warehouse',
  stockChooseWarehouse: 'Select the configured warehouse.',
  stockExclusiveThreshold: 'Available pieces strictly below',
  stockThresholdHint:
    'Enter a whole number from 1 to 1,000,000 without separators.',
  stockRead: 'Check available stock',
  stockAnswer: 'Inventory evidence',
  stockUnit: 'Unit',
  stockPieces: 'Pieces (EA)',
  stockObservedAt: 'Observed at (UTC)',
  stockRevision: 'Material revision',
  stockNoRevision: 'Unrevisioned',
  stockAvailable: 'Available',
  stockPhysical: 'Physical',
  stockHeld: 'Held',
  stockNotEvidenced: 'Not evidenced',
  stockLookUp: 'Find an article by article no.',
  stockMatches: 'Inventory found recorded balances below this threshold.',
  stockEmpty:
    'Inventory checked recorded balances. None are below this threshold.',
  stockMissing:
    'Inventory has no recorded catalog balance evidence for this warehouse and unit.',
  stockDenied:
    'Inventory denied access to the selected warehouse in this organization.',
  stockFailed:
    'A complete Inventory answer was unavailable. Check available stock again.',
  stockOversize:
    'Inventory could not check this warehouse because it has more than 256 balances in this unit. No partial answer is available.',
  stockStale:
    'This Inventory snapshot is no longer current. Check available stock again.',
  stockOwnerUnavailable:
    'Inventory could not verify a fresh, consistent snapshot. Check again later.',
  stockLoading: 'Checking Inventory…',
  stockNotEnabled:
    'Stock checking requires a configured warehouse and a verified Inventory grant in the selected organization.',
  technicalIdsEntry: 'Enter technical IDs',
  workspaceGoalClarify:
    'This request did not match a supported goal. Check the guidance below or use the navigation.',
  workspaceGoalDenied:
    'This goal is not available in the selected access scope.',
  workspaceGoalNotOpened: 'The workspace could not open this goal. Try again.',
  masterData: 'Master data',
  products: 'Articles',
  openProducts: 'Open articles',
  productIntro:
    'Browse articles here, or use Workspace search above to find an article no. or name.',
  favorites: 'Favorites',
  productGuide: 'Article guide',
  scopeMeaning:
    'The company and organization selected in the header set the scope for these records. If a saved link asks for a different scope, select the named company and organization if you have access.',
  guideLookup:
    'Type an article no. or part of a name into the central search (Ctrl K). On this page it filters the catalog; elsewhere it shows matching articles with a preview.',
  guideCatalogColumns:
    'Select a category to filter by its characteristics. In list settings, select the characteristics to show as columns for that category.',
  guideArticleSearchLimit:
    'An exact name search shows up to 5 matches, with no next page. If more matches exist, search by exact article no. to identify the article.',
  guideArticleApproximateSearch:
    'Article no. and name searches show up to 20 matches, with no next page. If the results are incomplete, enter more of the article no. or name to narrow the search.',
  guideRegister:
    'Enter an internal article no. and a name people can recognize. Save article creates the article in Master Data; it does not set units or post inventory.',
  glossary: 'Glossary',
  skuMeaning: 'Your internal number for this article.',
  skuExample: 'Example: BOLT-08.',
  stockUnitMeaning:
    'The stock unit is the base unit for expressing stock quantities. Article unit settings, where enabled, define the unit and increment; saving those settings does not post inventory.',
  stockUnitExample: 'Example: EA for individual pieces.',
  purchaseUnitMeaning:
    'The purchasing unit is how a purchase quantity is expressed. In article unit settings it defaults to the stock unit unless a purchasing pack is configured.',
  purchaseUnitExample:
    'Example: With a configured pack of 12 pieces (EA) per case (CASE), 2 CASE correspond to 24 EA.',
  revisionMeaning:
    'A revision identifies a version of a record or configuration.',
  revisionExample:
    'Example: Revision 2 identifies version 2 of the same record.',
  access: 'Workspace access',
  token: 'Demo token',
  hint: 'Use the short-lived token from the local identity fixture. The credential is held in memory only, until reload.',
  useCredential: 'Use for this session',
  clearCredential: 'Clear session credential',
  credentialReady:
    'Credential stored for this session. The service verifies it on request.',
  credentialCleared: 'Session credential cleared.',
  register: 'Register article',
  lookup: 'Find by article ID',
  retrieve: 'Retrieve article',
  sku: 'Article no.',
  name: 'Name',
  id: 'Article ID',
  skuHint: '1–32 characters: A–Z, digits or hyphens.',
  skuNoSpaces: 'No spaces – use hyphens.',
  listUnavailable:
    'This article catalog operation is unavailable on the current service.',
  registerIntro: 'Create an article with an article no. and name.',
  articleNameHint:
    'Use a recognizable name (up to 120 characters), such as M8 bolt.',
  general: 'General information',
  save: 'Save article',
  cancel: 'Cancel',
  discard: 'Discard unsaved changes?',
  details: 'Article details',
  revision: 'Revision',
  backToProducts: 'Back to articles',
  saved: 'Article registered.',
  loaded: 'Article retrieved.',
  pimHeading: 'Lifecycle, standard part and successors',
  pimPolicy: 'Lifecycle and company policy',
  pimLifecycle: 'Lifecycle',
  pimDraft: 'Draft',
  pimActive: 'Active',
  pimPhaseOut: 'Phase-out',
  pimObsolete: 'Obsolete',
  pimBlocked: 'Blocked',
  pimPreferred: 'Preferred part',
  pimPreferredYes: 'Preferred in this scope',
  pimPreferredNo: 'Not preferred in this scope',
  pimStandardKind: 'Part standard',
  pimRegular: 'Regular part',
  pimStandard: 'Standard part',
  pimCompanyStandard: 'Company standard part',
  pimDocumentUse: 'Owner guidance for new documents',
  pimUseAllowed: 'Allowed',
  pimUseDiscouraged: 'Discouraged',
  pimUseDenied: 'Denied',
  pimRevisionChanged:
    'The management facts are for a different article revision. Reload the article before using them.',
  pimPolicyDenied: 'Access to article management facts was denied.',
  pimPolicyUnavailable:
    'Article management facts are unavailable from Master Data.',
  pimPrimaryImage: 'Primary image',
  pimImageDenied: 'Access to article images is denied.',
  pimImageUnavailable: 'The article image could not be read.',
  pimImageStorageUnavailable: 'Article image storage is unavailable.',
  pimNoImage: 'No primary image is recorded.',
  busy: 'Request in progress …',
  lookupShowHits: 'Show hits',
  tokenMissing: 'Sign in to continue.',
  invalid: 'Check the article no. and name.',
  invalidId:
    'This link does not lead to a record. Open the record from its list.',
  duplicate: 'This article no. already exists. Please change the article no.',
  denied: 'Access denied in this company and organization.',
  missing: 'No article found with this ID.',
  unavailable: 'Request failed. Check the local API service and try again.',
  retryArticle: 'Retry article retrieval',
  articleContextChanged:
    'The access context changed. Retrieve the article again in the selected context.',
};
const de: typeof en = {
  ...controlsDe,
  ...articleNewDe,
  ...recordNewDe,
  ...assistantSheetDe,
  ...refusalDe,
  ...pagePatternsDe,
  ...bomExplorerDe,
  ...stockRunDe,
  ...assemblyDe,
  ...mcpDe,
  ...aiModelsDe,
  ...companyProfileDe,
  ...tagsDe,
  ...masterDataImportDe,
  ...stockCorrectionDe,
  ...flowDe,
  ...serviceLineDe,
  ...orderRemainderDe,
  ...deliveryDateDe,
  ...administrationDe,
  ...accessDe,
  ...notificationsDe,
  ...purchaseDirectoryDe,
  ...goodsReceiptDe,
  ...shelfDe,
  ...warehouseDe,
  ...kanbanDe,
  ...calculationDe,
  ...quotationDe,
  ...navigatorDe,
  ...partnerFileDe,
  ...partnerPageDe,
  ...supplyDe,
  ...measuredDe,
  ...salesOrderDe,
  ...recordFileDe,
  ...workspaceTasksDe,
  ...workspaceTodayDe,
  ...salesInvoiceDe,
  ...supplierInvoiceDe,
  ...openItemsDe,
  ...orderPurchasingDe,
  ...releaseUpdateDe,
  ...mailDe,
  ...mailWorkDe,
  ...articleVersionDe,
  ...priceDevelopmentDe,
  ...deliveredUnitDe,
  printLabel: 'Etikett',
  printLabels: 'Alle Etiketten',
  printLabelDenied: 'Du darfst dieses Etikett nicht drucken.',
  printLabelFailed:
    'Das Etikett konnte nicht geladen werden. Versuche es noch einmal.',
  ...orderShippingDe,
  ...workspaceAssistantDe,
  ...assistantPackageDe,
  ...logsV2De,
  ...runtimeV2De,
  ...stockCountDe,
  ...articleCommercialDe,
  ...orderConfirmDe,
  ...classificationDe,
  ...classificationHelpDe,
  ...articleUnitRolesDe,
  ...pimDe,
  ...documentsDe,
  ...documentsInboxDe,
  ...articleStructureDe,
  bomReadGrant:
    'Zum Lesen und Prüfen von Stücklistenrevisionen ist im gewählten Bereich manufacturing.plan.read erforderlich.',
  bomSkuInvalid:
    'Die genaue Artikelnummer eingeben (1–32 Großbuchstaben, Ziffern oder Bindestriche).',
  bomComponentInvalid:
    'Einzelteil wählen oder die exakte Baugruppenrevision eingeben. 1–1.000.000 ganze Stück eingeben.',
  bomDuplicate:
    'Artikelnummer und Revision sind bereits belegt. Die bestehende Definition wurde nicht verändert.',
  bomRejected:
    'Die Definition wurde abgelehnt. Artikel, exakte Revisionen, Mengen und mögliche Zyklen prüfen.',
  bomUnknown:
    'Das Speicherergebnis ist unbekannt. Vor einem weiteren Speicherversuch die exakte Artikelnummer und Revision prüfen.',
  bomReadMissing:
    'Für diese exakte Artikelnummer und Revision ist im gewählten Bereich keine angelegte Definition vorhanden.',
  bomDenied:
    'Der Zugriff auf den Fertigungsablauf wurde verweigert oder die Sitzung ist abgelaufen.',
  ...quoteDe,
  supplierQuoteGuide: 'Hilfe zum Lieferantenangebot',
  quoteGuideReview:
    'Ein Lieferantenangebot beschreibt, was der Lieferant anbietet. Die Vorschau prüft die eingegebenen Konditionen und zeigt eine unterstützte Umrechnung in die Lagereinheit. Sie speichert keinen Entwurf.',
  quoteGuideSave:
    'Wenn Speichern verfügbar ist, erfasst eine separate Bestätigung das geprüfte Angebot als unverbindlichen Entwurf. Beim Lesen eines gespeicherten Angebots siehst du die ursprünglichen Belege. Keine dieser Aktionen gibt Ausgaben frei, erstellt eine Bestellung oder ändert den Bestand.',
  priceBasisMeaning:
    'Die Preisbasis gibt an, für wie viele Einheiten der angegebene Preis gilt. Diese Anzahl kann von der Einkaufsmenge abweichen.',
  priceBasisExample:
    'Beispiel: Bei 45 EUR je 100 Stück gibst du 45 als Preisbetrag, EUR als Währung, 100 als Preisbasis und EA als Preiseinheit ein.',
  quoteCurrencyMeaning:
    'Verwende die Währung des Lieferantenangebots. Bei der Angebotsprüfung werden keine Währungen umgerechnet.',
  quoteCurrencyExample: 'Beispiel: EUR steht für Euro, USD für US-Dollar.',
  manualPurchaseGuide: 'Hilfe zum manuellen Einkaufsentwurf',
  manualPurchaseGuidePreview:
    'Die Vorschau prüft die gewünschte Menge in ganzen Stück und sucht, sofern verfügbar, den Artikel. Eine Beschreibung ohne Artikel bleibt ungeprüft. Die Vorschau erstellt keinen Entwurf.',
  manualPurchaseGuideSave:
    'Entwurf speichern erfasst einen internen Einkaufsbedarf zur Prüfung. Dabei wird kein Lieferantenangebot erfasst, keine Ausgabe freigegeben, keine Bestellung ausgelöst und kein Bestand gebucht. Beim erneuten Öffnen wird der Entwurf im selben Geltungsbereich gelesen.',
  quoteQuantityUnitHint:
    'Verwende die Einheit aus dem Lieferantenangebot, zum Beispiel CASE für Karton.',
  quoteReferenceHint:
    'Gib die Referenz aus dem Lieferantenangebot ein. Die gespeicherte Entwurfs-ID ist davon unabhängig.',
  manualPurchasePiecesHint: 'Ganze Stück bis 999.999. Leer heißt 1.',
  ...supplierPricesDe,
  manualPurchaseTitle: 'Einkaufsentwurf vorbereiten',
  manualPurchaseIntro:
    'Schreib auf, was du brauchst, und sieh dir die Vorschau an. Lieferant und Preis kommen später dazu.',
  manualPurchaseInput: 'Einkaufsanfrage',
  manualPurchasePrompt: 'Beschreibe, was du einkaufen möchtest',
  manualPurchaseHint:
    'Artikelbezeichnung, Artikelnummer oder eine eigene Beschreibung. Ohne passenden Artikel wird der Text als ungeprüfte Beschreibung gespeichert.',
  manualPurchaseDescription: 'Beschreibung',
  manualPurchasePieces: 'Stückzahl',
  manualPurchaseQuantity: 'Menge',
  manualPurchaseUnit: 'Einheit',
  manualPurchasePrice: 'Stückpreis',
  manualPurchaseSource: 'Quellenangabe',
  manualPurchaseArticle: 'Gefundener Artikel',
  manualPurchasePreview: 'Anfrage prüfen',
  manualPurchaseReview: 'Einkaufsentwurf prüfen',
  manualPurchaseReviewReady: 'Prüfe die erkannte Anfrage vor dem Speichern.',
  manualPurchaseDenied:
    'Diese Aktion erfordert eine Berechtigung in der ausgewählten Organisation.',
  manualPurchaseSignInRequired:
    'Melde dich an, um diesen Einkaufsentwurf zu öffnen.',
  manualPurchasePreviewing: 'Anfrage wird ausgewertet …',
  manualPurchaseSaving: 'Entwurf wird gespeichert …',
  manualPurchaseOpening: 'Entwurf wird geöffnet …',
  manualPurchaseUnavailable:
    'Der Dienst ist nicht verfügbar. Versuche es erneut.',
  manualPurchaseInputInvalid:
    'Prüfe das Anfrageformat und gib eine ganze Stückzahl von 1 bis 999999 ein.',
  manualPurchaseAmbiguous:
    'Mehrere Artikel passen. Wähle einen für die Vorschau aus.',
  manualPurchaseMore: 'Nur die ersten fünf passenden Artikel werden angezeigt.',
  manualPurchaseNoMatch:
    'Kein passender Artikel in dieser Organisation. Prüfe die exakte Bezeichnung oder verwende eine ungeprüfte Beschreibung.',
  manualPurchaseUnverified:
    'Für diese Beschreibung wurde kein Artikel bestätigt.',
  manualPurchaseUnresolved: 'Lieferant und Stückpreis sind noch offen.',
  manualPurchaseNonBinding:
    'Beim Speichern entsteht nur ein Entwurf. Bestellt wird damit noch nichts.',
  manualPurchaseSave: 'Entwurf speichern',
  manualPurchaseRetrySave: 'Speichern wiederholen',
  manualPurchaseUncertain:
    'Das Speichern konnte nicht bestätigt werden. Wiederhole denselben Speichervorgang, um kein Duplikat zu erstellen.',
  manualPurchaseConflict:
    'Der Entwurf steht im Konflikt mit einer bestehenden Speicherung. Prüfe vor dem Speichern eine neue Vorschau.',
  manualPurchaseRejected:
    'Der Entwurf wurde abgelehnt. Prüfe die Anfrage und erstelle eine neue Vorschau.',
  manualPurchaseSaved: 'Entwurf gespeichert.',
  manualPurchaseOpened: 'Entwurf geöffnet.',
  manualPurchaseSavedTitle: 'Gespeicherter Einkaufsentwurf',
  manualPurchaseDetails: 'Entwurfsdetails',
  manualPurchaseSavedNonBinding:
    'Dieser Entwurf ist unverbindlich. Bestellt ist damit noch nichts.',
  manualPurchaseId: 'Entwurfs-ID',
  manualPurchaseMissing: 'Noch offen',
  manualPurchaseRecord: 'Datensatz',
  manualPurchaseNotFound:
    'Für diese ID wurde in der ausgewählten Organisation kein Entwurf gefunden.',
  manualPurchaseReopen: 'Gespeicherten Entwurf öffnen',
  manualPurchaseRetryOpen: 'Öffnen des Entwurfs erneut versuchen',
  manualPurchaseScopeChanged:
    'Der Zugriff hat sich geändert. Öffne den Entwurf erneut, um ihn in der aktuellen Organisation zu prüfen.',
  manualPurchaseNew: 'Weiteren Entwurf vorbereiten',
  articleSearch: 'Artikelsuche',
  articleNameSearch: 'Artikel nach Bezeichnung suchen',
  articleNameSearchHint:
    'Gib die Artikelbezeichnung exakt wie gespeichert ein.',
  articleSearchSubmit: 'Suchen',
  articleSearchResults: 'Suchergebnisse',
  articleSearchReady:
    'Versuche eine Artikelnummer wie NM-1000 oder „Finde Artikel mit Bezeichnung Getriebe“.',
  articleSearchUseWorkspace: 'Gib deine Suche oben im Arbeitsbereich ein.',
  articleSearchPending: 'Suche läuft …',
  articleSearchFound: 'Passende Artikel',
  articleSearchEmpty: 'Keine passenden Artikel in dieser Organisation.',
  articleSearchDenied:
    'Die Artikelsuche erfordert eine verifizierte Leseberechtigung.',
  articleSearchUnavailable: 'Artikelsuche nicht verfügbar. Versuche es erneut.',
  articleSearchInvalid:
    'Gib eine Artikelnummer oder -bezeichnung mit bis zu 120 Zeichen und acht Suchbegriffen ein.',
  articleSearchLiteralHint:
    'Gib einen Teil der Artikelnummer oder der Bezeichnung ein.',
  articleSearchQuery: 'Suchtext für Artikel',
  articleSearchIncomplete:
    'Die Suchergebnisse können unvollständig sein. Grenze die Suche nach Artikelnummer oder Bezeichnung ein.',
  articleSearchStale:
    'Der Zugriff hat sich geändert. Suche erneut in der aktuellen Organisation.',
  articleSearchFilter: 'Interpretierter Filter',
  articleSearchValue: 'Wert',
  articleSearchScope: 'Organisation',
  articleSearchMore:
    'Es gibt weitere Treffer, aber keine Folgeseite. Grenze die Suche mit der genauen Artikelnummer ein.',
  articleContinuationOrigin: 'Suche nach exakter Bezeichnung',
  articleFollowUp: 'Folgeabfrage',
  articleFollowUpHint:
    'Verwende „Nur Artikelnummer NM-1000“ mit einer angezeigten Artikelnummer.',
  articleFollowUpSubmit: 'Folgeabfrage ausführen',
  articleSelectSku: 'Angezeigte Artikelnummer wählen',
  articleSelectPlaceholder: 'Artikelnummer auswählen',
  articleSelectionSubmit: 'Gewählte Artikelnummer prüfen',
  articleContinuationClear: 'Suchkontext löschen',
  articleContinuationChoose:
    'Mehrere Artikel passen. Wähle einen anhand der Artikelnummer.',
  articleContinuationPending: 'Der gewählte Artikel wird geprüft …',
  articleContinuationConfirmed: 'Gewählter Artikel verifiziert.',
  articleContinuationUnsupported:
    'Verwende „Nur Artikelnummer NM-1000“ oder wähle eine angezeigte Artikelnummer.',
  articleContinuationUnshown:
    'Diese Artikelnummer wurde nicht angezeigt. Suche separat danach.',
  articleContinuationStale:
    'Der gewählte Artikel hat sich geändert oder ist nicht mehr verfügbar. Suche erneut.',
  articleContinuationExpired: 'Der Suchkontext ist abgelaufen. Suche erneut.',
  administration: 'Administration',
  platformContext: 'Plattformbetrieb',
  healthIntro:
    'Prüfe die Bereitschaft der konfigurierten Dienste. Das sind keine Containerzustände oder Logs.',
  platformGrantRequired:
    'Hierfür ist die Plattformberechtigung für die Diagnose erforderlich.',
  applicationHealth: 'Anwendungsdiagnose',
  modelCapabilities: 'Optionale Modellfunktionen',
  modelCapabilitiesIntro:
    'Die Registry meldet ihre lokale Konfiguration und ob ein Adapter zum Prüfzeitpunkt lokal aufrufbar ist. Sie kontaktiert dabei keinen Anbieter und prüft keine durchgängige Verfügbarkeit.',
  modelClassicSearch:
    'Die klassische Suche nach Geschäftsdaten funktioniert ohne KI.',
  modelCheckStatus: 'Modellstatus prüfen',
  modelStatusIdle:
    'Der Modellstatus wurde in dieser Ansicht noch nicht geprüft.',
  modelStatusLoading: 'Modellstatus wird geprüft…',
  modelStatusDenied: 'Zugriff auf den Modellstatus verweigert.',
  modelStatusUnavailable:
    'Der Modellstatus ist derzeit nicht verfügbar. Prüfe ihn später erneut.',
  modelChat: 'Chat (schnelle Route)',
  modelWorkspaceAssistant: 'Assistent',
  modelUnknown: 'Unbekannt — kein auswertbarer Funktionsstatus',
  modelUsableLocally: 'Konfiguriert und lokal nutzbar',
  modelNotConfigured: 'Nicht konfiguriert',
  modelConfiguredUnusable: 'Konfiguriert, aber nicht nutzbar',
  modelReasonDisabled: 'die Modellkonfiguration ist deaktiviert',
  modelReasonUnrouted: 'es ist keine Route deklariert',
  modelReasonPolicy: 'die Modellrichtlinie ist ungültig',
  modelReasonMissingProfile: 'das referenzierte Profil fehlt',
  modelReasonUnsupportedCapability:
    'das Profil unterstützt diese Funktion nicht',
  modelReasonInvalidProvider: 'die Anbieterkonfiguration ist ungültig',
  modelReasonInvalidSecret:
    'die serverseitige Zugangskonfiguration ist ungültig',
  modelReasonInvalidTrustAnchor:
    'der serverseitige Vertrauensanker ist ungültig',
  modelReasonUnknown: 'unbekannte Grundkategorie',
  healthObservedAt: 'Geprüft um',
  healthService: 'Dienst',
  healthReadiness: 'Bereitschaft',
  healthReady: 'Bereit',
  healthUnready: 'Nicht bereit',
  healthUnreachable: 'Keine Antwort',
  jetstreamCounters: 'JetStream-Zähler',
  jetstreamInventorySales: 'Kundenaufträge an die Lagerverwaltung',
  jetstreamMessages: 'Gespeicherte Nachrichten',
  jetstreamBytes: 'Gespeicherte Bytes',
  jetstreamPending: 'Warten auf Zustellung',
  jetstreamAckPending: 'Warten auf Bestätigung',
  jetstreamRedelivered: 'Erneut zugestellte Nachrichten',
  jetstreamNotObserved: 'Keine aktuelle Messung',
  relayHeartbeat: 'Artikeländerungen an andere Bereiche',
  relayHeartbeatIntro:
    'Zeigt, wann der Dienst, der Artikeländerungen an Verkauf, Einkauf und Lager weitergibt, zuletzt gemeldet hat. Über die Bereitschaft der anderen Dienste sagt das nichts.',
  relayHeartbeatWaiting: 'Warten auf die erste Meldung',
  relayHeartbeatFresh: 'Kürzlich gemeldet',
  relayHeartbeatStale: 'Meldung überfällig',
  relayHeartbeatDisabled: 'Meldungen ausgeschaltet',
  relayHeartbeatUnavailable: 'Meldungen konnten nicht gelesen werden',
  relayHeartbeatInterval: 'Meldet alle (Sekunden)',
  relayHeartbeatInstance: 'Meldende Instanz',
  relayHeartbeatAge: 'Sekunden seit der letzten Meldung',
  serviceNotObserved: 'Unbekannt — keine Beobachtung für diesen Dienst',
  runtimeObservedAt: 'Containerzustände beobachtet um',
  runtimeExpiresAt: 'Containerbeobachtung gültig bis',
  diagnosticsMasterData: 'Stammdaten',
  diagnosticsArticleRelay: 'Weitergabe von Artikeländerungen',
  diagnosticLogs: 'Diagnoseprotokoll (Vorschau)',
  logsIntro:
    'Aus der optionalen Protokollquelle werden nur geprüfte Diagnoseereignisse angezeigt, keine Rohprotokolle.',
  logsRestricted: 'Protokoll: Zugriff bei der Administration erfragen',
  logsNoSource: 'Keine Protokollquelle für diesen Dienst',
  salesOrders: 'Kundenaufträge',
  salesIntro: 'Finde, speichere und bestätige Kundenaufträge.',
  salesReadRequired:
    'Für diese Organisation fehlt die Leseberechtigung für Kundenaufträge.',
  salesListSignIn:
    'Melde dich über den Arbeitsbereichszugang an, um Kundenaufträge zu finden.',
  salesSaveDraft: 'Entwurf speichern',
  salesSaved: 'Entwurf gespeichert',
  salesSavedOrders: 'Gespeicherte Aufträge',
  salesOpenOrder: 'Gespeicherten Auftrag öffnen',
  salesOpenConfirmedOrder: 'Bestätigten Auftrag öffnen',
  salesOrderDetail: 'Gespeicherter Kundenauftrag',
  salesNavigation: 'Navigation zum Kundenauftrag',
  salesOrderDetailIntro:
    'Lies Kundendaten, Position und Preis wie vom Vertrieb gespeichert. Das Öffnen dieses Links ändert den Auftrag nicht.',
  salesOrderId: 'Technische Auftrags-ID',
  salesCustomerId: 'Technische Kunden-ID',
  salesCustomerCode: 'Kundencode',
  salesOrderNumber: 'Auftragsnummer',
  salesUnnumberedDraft: 'Entwurf · Nummer bei Bestätigung',
  salesUnnumberedLegacy: 'Altauftrag · ohne Auftragsnummer',
  salesNumberUnavailable: 'Auftragsnummer nicht verfügbar',
  salesSearchField: 'Aufträge suchen nach',
  salesExactHelp:
    'Wähle genau eine Referenz. Bei Auftragsnummer, Kundencode und Artikelnummer zählt die Groß- und Kleinschreibung. Suche bei einem Kundennamen zuerst den Kunden.',
  salesExactValue: 'Exakte Referenz',
  salesFindOrders: 'Aufträge suchen',
  salesBrowseOrders: 'Alle Aufträge durchsuchen',
  salesRetryList: 'Auftragsliste erneut laden',
  salesInvalidSearch:
    'Gib eine gültige exakte Referenz für das ausgewählte Suchfeld ein.',
  salesNoMatches:
    'In dieser Organisation entspricht kein Auftrag der Referenz.',
  salesAmbiguousNumber:
    'In dieser Organisation haben mehrere Aufträge diese Nummer. Suche nach einer anderen exakten Referenz, um den richtigen Auftrag zu finden.',
  salesCombinedUnavailable:
    'Die gemeinsame Suche ist bei diesem Vertriebsdienst nicht verfügbar.',
  salesLegacyBrowse:
    'Dieser Vertriebsdienst listet gespeicherte Aufträge ohne Auftragsnummern.',
  salesSearchUnavailable:
    'Dieser Vertriebsdienst unterstützt keine exakte Suche. Unter „Alle Aufträge durchsuchen“ ist die bisherige Liste verfügbar.',
  salesCustomerDiscovery: 'Kundenname oder Kundencode',
  salesFindCustomer: 'Kunde suchen',
  chooseSupplier: 'Lieferant auswählen',
  chooseCustomer: 'Kunde auswählen',
  salesCustomerRefine:
    'Weitere Kunden passen. Grenze den Namen oder Code bei Bedarf ein.',
  salesNoCustomers: 'Keine passenden Kunden.',
  salesCustomerDenied:
    'Die Kundensuche ist in dieser Organisation nicht erlaubt.',
  salesWriteDenied:
    'Der Vertriebsdienst hat diese Aktion in der ausgewählten Organisation abgelehnt.',
  salesWorkspaceGoal: 'Kundenaufträge finden',
  salesUnitPrice: 'Preis pro Einheit',
  inclVat: 'inkl. USt.',
  salesOrderSignIn:
    'Melde dich über den Arbeitsbereichszugang an, um diesen Auftrag zu öffnen.',
  salesOrderMissing:
    'In der ausgewählten Organisation wurde kein passender Auftrag gefunden.',
  salesOrderUnavailable:
    'Der Vertrieb konnte diesen Auftrag nicht verifizieren. Versuche erneut, ihn abzurufen.',
  salesRetryOrder: 'Auftrag erneut abrufen',
  salesOrderGuide: 'Hilfe zu gespeicherten Kundenaufträgen',
  salesOrderGuideStatus:
    'Ein Entwurf hält die vorgeschlagenen Konditionen fest. Die Bestätigung macht sie verbindlich, belegt aber weder eine Reservierung noch einen Versand. Mit der nötigen Berechtigung kannst du einen Entwurf unter Kundenaufträge separat prüfen und bestätigen.',
  tableScrollHint:
    'Seitlich scrollen für weitere Spalten. Im fokussierten Tabellenbereich die Pfeiltasten verwenden.',
  salesOrderTotal: 'Auftragssumme',
  salesOrderLine: 'Auftragsposition',
  salesNoOrders: 'Keine Aufträge in dieser Organisation.',
  salesOrderStatus: 'Status',
  salesActions: 'Aktionen',
  salesStatusDraft: 'Entwurf',
  salesStatusConfirmed: 'Bestätigt',
  salesReviewConfirmation: 'Bestätigung prüfen',
  salesConfirmationHelp:
    'Die Bestätigung macht die gespeicherten Konditionen verbindlich. Verfügbaren Bestand siehst du separat in der Reservierung.',
  salesConfirm: 'Auftrag bestätigen',
  salesCancelReview: 'Prüfung abbrechen',
  salesConfirmationSaved:
    'Auftrag bestätigt. Das Ergebnis der Lagerverwaltung siehst du in der Reservierung.',
  salesConfirmationStale:
    'Der Auftrag entspricht nicht mehr diesem Entwurf. Öffne die Kundenaufträge erneut, um den aktuellen Status zu sehen.',
  reservationLink: 'Reservierung prüfen',
  reservationIntro:
    'Die Lagerverwaltung reserviert verfügbaren Fertigbestand. Eine Fehlmenge ist keine Kauf- oder Lieferzusage.',
  reservationDenied:
    'Für diese Organisation fehlt die Leseberechtigung für Reservierungen.',
  reservationRequested: 'Noch benötigt',
  reservationReserved: 'Reserviert',
  reservationOutstanding: 'Offen',
  reservationWarehouse: 'Lager-ID',
  reservationEvent: 'Quellereignis-ID',
  reservationTrace: 'Bestandsnachweis',
  reservationMissing:
    'Für diese Position wurde noch keine Reservierung erfasst.',
  reservationRefresh: 'Reservierung aktualisieren',
  recordedByYou: 'dir',
  recordedByOther: 'einer anderen Person',
  stepByName: 'von {name}',
  stepByYou: 'von dir',
  stepByOther: 'von einer anderen Person',
  purchaseOrderId: 'Bestell-ID',
  purchaseDenied:
    'Der Zugriff auf Bestellungen wurde verweigert oder deine Sitzung ist abgelaufen.',
  technicalIds: 'Technische IDs',
  receiptReview: 'Wareneingang prüfen',
  receiptConfirmTitle: 'Physischen Wareneingang bestätigen',
  receiptConfirmHelp:
    'Bestätige Position und Menge nur, wenn diese Lieferung tatsächlich vorliegt und noch nicht erfasst wurde. Ungeklärte Lieferungen nach Neuladen oder Abmelden nicht erneut erfassen; bitte den Betrieb um Klärung.',
  receiptCancel: 'Wareneingangsprüfung abbrechen',
  receiptPendingHelp:
    'Das Ergebnis dieser Lieferung wurde nicht bestätigt. Die aktuelle Zuordnung kann andere Wareneingänge enthalten. Nur denselben Wareneingang erneut versuchen, die Lieferung nicht neu erfassen. Bleibe in diesem Tab angemeldet oder bitte den Betrieb um Klärung.',
  receiptId: 'Wareneingangs-ID',
  receiptChanged:
    'Diese Wareneingangs-ID passt nicht zur ursprünglichen Position oder Menge. Buche diese Lieferung nicht erneut; bitte den Betrieb um Klärung.',
  salesInvalid:
    'Wähle einen berechtigten Kunden und einen Artikel und gib 1–1.000 ganze Stück ein.',
  partners: 'Geschäftspartner',
  partnersIntro:
    'Durchsuche den Katalog oder finde Kunden und Lieferanten in der ausgewählten Organisation.',
  partnerGrantRequired:
    'Für diese Organisation fehlt die Leseberechtigung für Geschäftspartner.',
  partnerSignInRequired:
    'Melde dich an, um Geschäftspartner deiner Organisation zu sehen.',
  partnerRole: 'Rolle',
  customer: 'Kunde',
  supplier: 'Lieferant',
  allPartners: 'Alle Geschäftspartner',
  partnerCode: 'Partnernummer',
  deliveryAddress: 'Lieferanschrift',
  paymentDays: 'Zahlungsziel in Tagen',
  nextPage: 'Nächste Seite',
  noPartners: 'Keine Geschäftspartner für diesen Filter.',
  partnerCatalog: 'Geschäftspartnerkatalog',
  partnerSearch: 'Partnernummer oder Name',
  partnerSearchHint:
    'Suche nach Partnernummer oder Name. Wähle eine Rolle, um die Ergebnisse einzugrenzen.',
  partnerSearchAction: 'Geschäftspartner suchen',
  partnerBrowseAction: 'Zurück zum Blättern',
  partnerSearchedFor: 'Ergebnisse für:',
  partnerSearchInvalid:
    'Gib eine Partnernummer oder einen Namen ein (1–120 Zeichen).',
  partnerSearchEmpty:
    'Keine passenden Geschäftspartner für diesen Filter in der ausgewählten Organisation.',
  partnerSearchFound: 'Passende Geschäftspartner stehen unten.',
  partnerSearchTruncated:
    'Die Ergebnisse sind unvollständig. Grenze die Suche mit einer genaueren Nummer oder einem genaueren Namen ein.',
  partnerSearchRetry: 'Geschäftspartner erneut suchen',
  partnerPrevious: 'Vorherige Seite',
  partnerRetry: 'Geschäftspartnerliste erneut abrufen',
  partnerUnavailable:
    'Die Geschäftspartner konnten nicht aus den Stammdaten abgerufen werden. Versuche es später erneut.',
  partnerCatalogUnsupported:
    'Diese Suche oder Sortierung ist nicht verfügbar. Verwende die Sortierung nach Partnernummer oder wähle eine Rolle für eine begrenzte Suche.',
  partnerLegacySearch:
    'Dieser Dienst bietet nur eine begrenzte Suche in seiner Standardreihenfolge, ohne weitere Seiten oder Sortierung.',
  partnerEdit: 'Geschäftspartnerdaten bearbeiten',
  partnerSave: 'Geschäftspartner speichern',
  partnerReload: 'Geschäftspartner erneut laden',
  partnerCreatedOpening:
    'Registrierung bestätigt. Der gespeicherte Geschäftspartner wird geöffnet.',
  partnerCreateInvalid:
    'Gib eine gültige Partnernummer und einen Namen ein und wähle mindestens eine Rolle.',
  partnerCodeConflict:
    'Diese Partnernummer ist bereits registriert. Suche sie im Katalog, bevor du eine andere Nummer verwendest.',
  partnerCreateUncertain:
    'Die Registrierung konnte nicht geprüft werden. Suche nach der Nummer, bevor du erneut registrierst.',
  partnerWriteDenied:
    'Kein Zugriff für diese Änderung in der ausgewählten Organisation.',
  partnerWriteUnsupported:
    'Diese Änderung ist nicht verfügbar oder der Datensatz liegt nicht mehr im ausgewählten Bereich.',
  partnerEditInvalid:
    'Prüfe den Namen und die Profilfelder. Das Zahlungsziel muss eine ganze Zahl von 0 bis 365 sein.',
  partnerEditStale:
    'Der Geschäftspartner wurde vor dem Speichern dieser Änderung geändert. Prüfe die aktuellen Daten, bevor du sie erneut bearbeitest.',
  partnerEditUnverified:
    'Die Änderung konnte nicht geprüft werden. Prüfe den aktuellen Geschäftspartner, bevor du ihn erneut bearbeitest.',
  partnerEditSaved: 'Geschäftspartnerdaten gespeichert und erneut abgerufen.',
  partnerGoal: 'Geschäftspartner durchsuchen',
  partnerDetail: 'Geschäftspartner',
  partnerProfile: 'Geschäftspartnerprofil',
  partnerContactName: 'Kontakt',
  partnerContactNone: 'Keine Kontaktperson',
  partnerTermsDefaults:
    'Lass ein Feld leer, dann gilt der Standard der Firma: 30 Tage, EUR und die Sprache des Rechnungslands.',
  partnerCurrency: 'Währung',
  partnerBilling: 'Rechnungsanschrift',
  partnerGuide: 'Geschäftspartnerhilfe',
  partnerGuideBrowse:
    'Blättere in der ausgewählten Organisation oder gib eine Partnernummer oder einen Namen ein, zum Beispiel NM-SUP. Wähle Kunde oder Lieferant, um die Ergebnisse einzugrenzen.',
  partnerGuideSearchLimit:
    '„Nächste Seite“ setzt die Liste in der gewählten Reihenfolge fort. Ältere Dienste bieten möglicherweise nur eine begrenzte Suche. „Zurück zum Blättern“ löscht die Suche und behält die gewählte Rolle bei.',
  partnerGuideReturn:
    'Öffne das Profil über die Partnernummer. Wenn du es aus einem gefilterten Katalog geöffnet hast, führt der Link „Geschäftspartner“ über dem Profil zurück zum selben Unternehmen, zur selben Organisation und zum selben Rollenfilter, ohne die Suche zu wiederholen.',
  partnerRoleMeaning:
    'An Kunden verkaufst du, von Lieferanten kaufst du ein. Ein Geschäftspartner kann beide Rollen haben.',
  partnerRoleExample:
    'Beispiel: Ein Unternehmen kann Ersatzteile bei dir kaufen und dir Verpackungen liefern.',
  paymentDaysMeaning:
    'Die im Geschäftspartnerprofil hinterlegte Zahlungsfrist in Tagen.',
  paymentDaysExample:
    'Beispiel: Der Wert 30 steht für eine Zahlungsfrist von 30 Tagen. Prüfe das konkrete Fälligkeitsdatum auf der Rechnung.',
  partnerProfileMissing:
    'Es sind kein Kontakt und keine Zahlungsbedingungen hinterlegt. Sobald eine Anschrift hinterlegt ist, ergänzt du sie über „Geschäftspartnerdaten bearbeiten“.',
  partnerAddressesMissing:
    'Es ist keine Rechnungs- oder Lieferanschrift hinterlegt.',
  partnerNotFound:
    'In der ausgewählten Organisation wurde kein Geschäftspartner mit dieser ID gefunden.',
  signIn: 'Mit Keycloak anmelden',
  signOut: 'Abmelden',
  signInFailed: 'Anmeldung fehlgeschlagen. Starte erneut auf der Zugangsseite.',
  workspaceAccess: 'Arbeitsbereich-Zugang',
  workspaceSignInHint:
    'Verwende das Konto deiner Organisation. Prüfe nach der Anmeldung Mandant und Organisation. Melde dich vor einem Kontowechsel ab.',
  signInUnavailable:
    'Die Anmeldung ist nicht verfügbar. Wende dich an deine Administration.',
  signInUnreachable:
    'Die Anmeldung ist gerade nicht erreichbar. Versuche es gleich noch einmal; bleibt es so, wende dich an deine Administration.',
  signInRetry: 'Erneut versuchen',
  selectScope: 'Mandant und Organisation',
  shellScopeCompany: 'Firma',
  manufacturing: 'Fertigung',
  planningProduct: 'Artikel und Revision',
  salesArticleVersion: 'Artikel und Version',
  planningPieces: 'Stück',
  structure: 'Stückliste',
  grossMaterials: 'Bruttomaterialbedarf',
  skip: 'Zum Inhalt',
  scope: 'Kein Mandant ausgewählt',
  returnToRequestedView: 'Zur angeforderten Ansicht zurückkehren',
  recordScopeSelect:
    'Wähle das Unternehmen und die Organisation aus dem Link in der Kopfzeile aus, um den Datensatz zu öffnen.',
  recordScopeDenied:
    'Der Link verweist nicht auf ein Unternehmen und eine Organisation, in denen du diesen Datensatz öffnen darfst.',
  shellSettings: 'Persönliche Einstellungen',
  accountAccess: 'Dein Zugriff hier',
  termExplain: 'Begriff erklären',
  insightAvailable: 'Verfügbar',
  insightWarehousesShort: 'Lager',
  articleFacts: 'Kennzahlen',
  articleSections: 'Artikelbereiche',
  articleOverview: 'Übersicht',
  articleVersionsHistoryTab: 'Versionen und Verlauf',
  articleDocumentsTab: 'Dokumente',
  articleHistory: 'Verlauf',
  articleHistoryIntro:
    'Jede Änderung von Lebenszyklus und Richtlinie behält Vorher- und Nachher-Stand, Zeitpunkt und Grund. Namensänderungen erhöhen die Revision.',
  articleHistoryEmpty:
    'Es wurden noch keine Änderungen an Lebenszyklus oder Richtlinie erfasst.',
  articleHistoryWhen: 'Wann',
  articleHistoryChange: 'Änderung',
  articleHistoryReason: 'Grund',
  articleHistoryMore: 'Ältere Änderungen anzeigen',
  articleHistoryPolicy: 'Normverweise geändert',
  catalogColumns: 'Spalten',
  catalogColumnsReset: 'Standardansicht',
  columnsLocal:
    'Spalten konnten nicht synchronisiert werden. Öffne die Liste erneut, um es noch einmal zu versuchen.',
  columnsConflict:
    'Die Spalten wurden auf einem anderen Gerät geändert. Die aktuelle Ansicht ist geladen. Bitte wiederhole deine Änderung.',
  catalogTraits: 'Merkmale',
  catalogStatus: 'Status',
  catalogCategory: 'Kategorie',
  stockAges: 'Lagerdauer',
  stockAgesReadRequired:
    'Deine Rolle umfasst in dieser Organisation keine Bestände und Lagerbuchungen.',
  stockAgesUnavailable:
    'Die Lagerdauer ist gerade nicht abrufbar. Bitte versuche es noch einmal.',
  stockAgesView: 'Ansicht',
  stockAgesSlow: 'Ladenhüter',
  stockAgesOld: 'Am längsten im Lager',
  stockAgesPeriod: 'Zeitraum',
  stockAgesAll: 'Alle',
  stockAgesFrom: 'ab {days} Tagen',
  stockAgesOnHand: 'Im Lager',
  stockAgesIdle: 'Ohne Abgang seit',
  stockAgesLastIssue: 'Letzter Abgang',
  stockAgesNever: 'noch nie',
  stockAgesSince: 'Im Lager seit',
  stockAgesAtLeast: '{date} oder früher',
  stockAgesUsed: 'Verbrauch in 12 Monaten',
  stockAgesRange: 'Reicht noch',
  stockAgesBelowMonth: 'unter 1 Monat',
  stockAgesMonth: 'etwa 1 Monat',
  stockAgesMonths: 'etwa {months} Monate',
  stockAgesDay: '{days} Tag',
  stockAgesDays: '{days} Tagen',
  stockAgesUnknown: 'nicht erfasst',
  stockAgesMore: 'Es werden nur die ersten {count} Artikel gezeigt.',
  stockAgesEmpty: 'Nichts dabei: Kein Artikel im Lager liegt so lange.',
  articleUsedIn: 'Verwendet in',
  articleUsedInNone: 'keiner Baugruppe',
  articleUsedInOne: '1 Baugruppe',
  articleUsedInMany: '{count} Baugruppen',
  catalogue: 'Produktkatalog',
  catalogueLeave: 'Zurück zur Liste',
  catalogueClasses: 'Kategorien',
  catalogueEmpty:
    'Noch kein Artikel hat eine Kategorie. Du ordnest sie auf der Seite eines Artikels zu.',
  catalogueArticle: '{count} Artikel',
  catalogueArticles: '{count} Artikel',
  catalogueNextBy: 'Eingrenzen nach',
  catalogueOrder: 'Reihenfolge der Merkmale',
  catalogueOrderHelp:
    'Die ersten Merkmale stehen in der Artikelliste und kommen bei den Filtern zuerst. Ohne eigene Reihenfolge stehen die vorn, die Artikel am besten unterscheiden.',
  catalogueUp: 'Nach oben',
  catalogueDown: 'Nach unten',
  catalogueOrderSave: 'Reihenfolge speichern',
  catalogueOrderReset: 'Automatisch ordnen',
  catalogueOrderDenied:
    'Deine Rolle erlaubt in dieser Organisation nicht, Merkmale zu ändern.',
  catalogueOrderFailed:
    'Die Reihenfolge wurde nicht gespeichert. Bitte versuche es noch einmal.',
  catalogMoreCategories: 'Weitere Kategorien laden…',
  catalogCategoriesUnavailable:
    'Die Kategorien konnten nicht vollständig geladen werden. Lade die Seite erneut.',
  catalogImages: 'Bilder',
  catalogSituation: 'Bestand und Bestellungen',
  catalogHasImages: 'Hat Bilder',
  insightOrdered: 'Noch unterwegs',
  articleDeliveryTime: 'Lieferung dauert',
  articleDeliveryRange: '{from} bis {to}',
  daysOne: '1 Tag',
  daysMany: '{days} Tage',
  insightLastPrice: 'Letzter Einkaufspreis',
  insightWarehouses: 'Lager mit Bestand',
  insightOrder: 'offene Bestellung',
  insightOrders: 'offene Bestellungen',
  termBom: 'Stückliste (BOM)',
  termBomMeaning:
    'Die Liste der Komponenten und Mengen, die für eine Baugruppe benötigt werden.',
  termBomExample:
    'Beispiel: Eine Hubsäule braucht 1 Motor, 2 Führungsschienen und 8 Schrauben.',
  termEffectivityMeaning:
    'Der Zeitraum, in dem eine Stücklisten-Revision für die Planung gilt.',
  termEffectivityExample:
    'Beispiel: Revision B gilt ab 1. März; frühere Termine nutzen noch Revision A.',
  termGross: 'Bruttobedarf',
  termGrossMeaning:
    'Alle Komponenten für eine Menge, bevor Bestand und offene Bestellungen berücksichtigt werden.',
  termGrossExample:
    'Beispiel: 10 Hubsäulen brauchen 80 Schrauben, auch wenn 50 auf Lager sind.',
  termReservation: 'Reservierung',
  termReservationMeaning:
    'Bestand, den das Lager für eine bestätigte Auftragsposition zurückhält.',
  termReservationExample:
    'Beispiel: 4 von 6 Stück sind reserviert; 2 Stück fehlen noch.',
  termKanban: 'Kanban',
  termKanbanMeaning:
    'Nachfüllen eines Lagerplatzes, sobald ein Behälter leer ist, statt jede Bewegung zu planen.',
  termKanbanExample:
    'Beispiel: Die leere Schraubenkiste an der Linie löst den Transport einer vollen Kiste aus dem Lager aus.',
  termLocation: 'Lagerplatz',
  termLocationMeaning: 'Ein Ort im Lager, an dem Bestand liegt.',
  termLocationExample: 'Beispiel: Regal A-03 im Zentrallager.',
  termIssuedOrder: 'Erteilte Bestellung',
  termIssuedOrderMeaning:
    'Eine an den Lieferanten gesendete Bestellung; Entwürfe sind keine erteilten Bestellungen.',
  termIssuedOrderExample:
    'Beispiel: PO-00000012 über 500 Schrauben, Lieferung bestätigt zum 20. März.',
  termShortage: 'Fehlmenge',
  termShortageMeaning:
    'Der Teil eines Bedarfs, den Bestand und Reservierungen nicht decken konnten.',
  termShortageExample:
    'Beispiel: 80 Schrauben benötigt, 50 reserviert, 30 fehlen.',
  warehouseGuidePurpose:
    'Lager zeigen, wo Bestand liegt und was für Aufträge reserviert ist.',
  warehouseGuideWork:
    'Öffne ein Lager für Lagerplätze, Bestand und Bewegungen. Änderungen werden nur angeboten, wo dein Zugriff sie erlaubt.',
  kanbanGuidePurpose:
    'Kanban meldet einen leeren Behälter und bewegt einen vollen Behälter zum verwalteten Lagerplatz.',
  kanbanGuideWork:
    'Ein Nachfüllen bewegt Bestand zwischen Lagerplätzen; es bucht keinen Verbrauch.',
  bomGuidePurpose:
    'Der Stücklisten-Explorer zeigt, woraus eine Baugruppe besteht und wo eine Komponente verwendet wird.',
  bomGuideWork:
    'Suche über die zentrale Suche nach Artikelnummer oder Name. Öffne eine Revision für ihre Struktur oder nutze den Verwendungsnachweis für betroffene Baugruppen.',
  purchaseDirectoryGuidePurpose:
    'Hier prüfst du erteilte Bestellungen dieser Organisation. Eine überfällige Bestellung kann gleichzeitig auf die Lieferantenbestätigung warten.',
  purchaseDirectoryGuideWork:
    'Suche oben nach Bestellnummer, Lieferant oder Artikelnummer. Entferne den aktiven Filter über den Ergebnissen, um wieder die ganze Liste zu sehen.',
  salesListGuidePurpose:
    'Hier prüfst du gespeicherte Entwürfe und bestätigte Aufträge. Wähle „Neuer Auftrag“, um einen zu erfassen.',
  salesListGuideWork:
    'Suche oben nach Kunde, Auftragsnummer oder Artikelnummer. Öffne einen bestätigten Auftrag, um die Reservierungen je Position zu prüfen.',
  stockGuidePurpose:
    'Prüfe, welche Artikel eines Lagers unter einer gewählten Menge liegen. Artikel ohne erfassten Bestand zählen nicht als null.',
  supplierPricesGuidePurpose:
    'Prüfe eine Preisliste eines Lieferanten, bevor sie berücksichtigt wird.',
  supplierPricesGuideWork:
    'Die Vorschau speichert oder genehmigt keine Preise; sie zeigt nur, was sich ändern würde.',
  warehouseGuide: 'Über Lager',
  kanbanGuide: 'Über Kanban',
  bomGuide: 'Über Stücklisten',
  purchaseDirectoryGuide: 'Über Bestellungen',
  salesListGuide: 'Über Kundenaufträge',
  stockGuide: 'Über Bestandsprüfungen',
  supplierPricesGuide: 'Über Lieferantenpreise',
  accountAccessView: 'Ansehen',
  accountAccessChange: 'Ansehen und ändern',
  shellMenu: 'Menü',
  shellModuleEntries: 'Unterbereiche von {module}',
  simulationBadge: 'Simulation',
  shellSimulation: 'Simulation · Szenarien (neuer Tab)',
  shellSignedIn: 'Angemeldet',
  shellAccessExpiring: 'Der Zugang muss bald erneuert werden.',
  shellAccessExpired: 'Melde dich erneut an, um fortzufahren.',
  shellAccessRenewalRequired: 'Erneuere deinen Zugang, um fortzufahren.',
  shellRenewAccess: 'Zugang erneuern',
  shellWorkspaceGoal: 'Arbeitsbereichsziel',
  searchShortcut: 'Strg K',
  shellCollapseRail: 'Modulbeschriftungen einklappen',
  shellExpandRail: 'Modulbeschriftungen ausklappen',
  buildDetails: 'Build-Details',
  buildCommit: 'Build',
  buildTime: 'Gebaut am',
  buildUnknown: 'Unbekannt',
  versionRelease: 'Release',
  versionComponent: 'Komponente',
  versionDiffers: 'weicht vom Release ab',
  versionUpdateAvailable: 'Update verfügbar:',
  versionOpenSystem: 'Administration → System',
  versionWhatsNew: 'Neu',
  versionNoChanges: 'Keine sichtbaren Änderungen.',
  versionBuildsNotReported:
    'Die Builds der Dienste werden gerade nicht gemeldet.',
  versionBuildsHostAgent:
    'Die Builds der Dienste erscheinen, sobald der Host-Agent (nabsctl agent) antwortet.',
  versionWorkspaceUi: 'Workspace-UI',
  versionDiagnostics: 'Diagnostics',
  versionRegistry: 'Registry',
  versionDocuments: 'Dokumente',
  versionSales: 'Verkauf',
  versionProcurement: 'Einkauf',
  versionInventory: 'Lager',
  versionBackend: 'Backend',
  shellHealthRestricted:
    'Systemstatus: Zugriff bei der Administration erfragen',
  shellHealthLoading: 'Anwendungsprüfungen: werden geladen',
  shellHealthDenied: 'Anwendungsprüfungen: Zugriff verweigert',
  shellHealthUnavailable: 'Anwendungsprüfungen: nicht verfügbar',
  shellHealthUnknown: 'Anwendungsprüfungen: keine Prüfergebnisse',
  shellHealthStale: 'Anwendungsprüfungen: veraltet',
  shellHealthReady: 'Anwendungsprüfungen: bereit',
  shellHealthWarning: 'Anwendungsprüfungen: Warnung',
  shellRelayWarning: 'Artikeländerungen erreichen andere Bereiche verspätet',
  shellStatusDetails: 'Statusdetails',
  shellNotifications: 'Benachrichtigungen',
  shellClose: 'Schließen',
  language: 'Sprache',
  theme: 'Farbschema',
  density: 'Anzeigedichte',
  systemTheme: 'Systemeinstellung',
  lightTheme: 'Helles Design',
  darkTheme: 'Dunkles Design',
  comfortable: 'Komfortabel',
  compact: 'Kompakt',
  modules: 'Module',
  navigation: 'Modulnavigation',
  help: 'Hilfe zum Bereich',
  pageSettings: 'Seiteneinstellungen',
  pageTools: 'Einstellungen und Hilfe',
  hidePageTools: 'Einstellungen und Hilfe ausblenden',
  showPageTools: 'Einstellungen und Hilfe einblenden',
  close: 'Bereich schließen',
  breadcrumbs: 'Brotkrumennavigation',
  catalog: 'Katalog',
  workspaceLabel: 'DEIN ARBEITSBEREICH',
  workspace: 'Arbeitsbereich',
  workspaceGoalLabel: 'Was möchtest du tun?',
  workspaceGoalPlaceholder: 'Suchen oder Ziel eingeben',
  pageSearchIn: 'Suchen in',
  searchBack: 'Zurück',
  searchLeaveScope: 'Stattdessen überall suchen',
  searchFollowUp: 'Frag den Assistenten …',
  assistantTitle: 'Assistent',
  assistantSend: 'Senden',
  assistantYou: 'Du',
  searchPagePlaceholder: 'Diese Seite durchsuchen oder etwas fragen',
  searchFilterPage: 'Diese Seite filtern nach',
  searchMore: 'weitere',
  searchOnThisPage: 'Auf dieser Seite',
  searchPageFor: 'Suchen nach',
  searchActions: 'Aktionen',
  searchAsk: 'Fragen',
  searchAskAssistant: 'Assistent fragen: „{text}“',
  searchArticle: 'Artikel',
  searchOpen: 'Öffnen',
  searchKeysSelect: 'auswählen',
  searchKeysOpen: 'öffnen',
  searchKeysAsk: 'Assistent fragen',
  searchVerifiedScope: 'Nur Datensätze deiner verifizierten Organisation',
  searchHomeTitle: 'Was brauchst du?',
  greetingMorning: 'Guten Morgen',
  greetingAfternoon: 'Guten Tag',
  greetingEvening: 'Guten Abend',
  attentionToday: 'Auf einen Blick',
  attentionUnconfirmed: 'Bestellungen ohne Lieferantenbestätigung',
  attentionQuotations: 'Angebote, die in 7 Tagen ablaufen',
  attentionReorder: 'Artikel zum Nachbestellen',
  attentionRelease: 'Update verfügbar',
  attentionServiceUpdates: 'Dienste mit Update',
  attentionChecks: 'Anwendungsprüfungen nicht bereit',
  attentionNothing: 'Gerade braucht nichts deine Aufmerksamkeit.',
  attentionFailed: 'Einige Zahlen konnten nicht geladen werden.',
  attentionRetry: 'Erneut versuchen',
  recentRecords: 'Zuletzt geöffnet',
  frequentSearch: 'Häufig genutzt',
  resetFrequentSearch: 'Häufig genutzte Vorschläge zurücksetzen',
  reuseSearch: 'Erneut suchen',
  rankingCadence: 'Suchvorschläge mit KI sortieren',
  rankingOff: 'Aus',
  rankingDaily: 'Täglich',
  rankingWeekly: 'Wöchentlich',
  rankingFailed: 'Zeitplan nicht bestätigt. Lade ihn erneut.',
  rankingDenied:
    'Prüfe deinen Zugriff auf die Sucheinstellungen dieser Organisation.',
  rankingConflict:
    'Der Zeitplan wurde geändert. Lade ihn vor dem Speichern erneut.',
  pinRecord: 'Für diese Sitzung als Favorit merken',
  unpinRecord: 'Aus Favoriten entfernen',
  searchHomeRecent: 'Zuletzt gesucht',
  workspaceConversation: 'Arbeitsbereich-Konversation',
  workspaceHistoryOpened: 'Im Arbeitsbereich geöffnet.',
  workspaceHistoryAssistAnswered: 'Die Assistenz hat ein Ergebnis geliefert.',
  workspaceHistoryAssistIncomplete:
    'Die Assistenz hat kein Ergebnis geliefert.',
  articleIdentityMismatch: 'Es kam ein anderer Artikel zurück.',
  workspaceAiUnavailable:
    'In diesem Bereich ist keine KI-Assistenz verfügbar. Suche und direkte Navigation bleiben verfügbar.',
  workspaceAiUnverified:
    'Assistenz ist für dieses Profil aktiviert. Die Modellverfügbarkeit wird beim Senden einer unterstützten Frage geprüft.',
  assistantSessionConsent:
    'Modellassistenz bis zur Abmeldung oder zum Bereichswechsel erlauben',
  assistantCancel: 'Frage abbrechen',
  assistantCancelled: 'Frage abgebrochen.',
  assistantClear: 'Konversation leeren',
  assistantRecentGoals: 'Letzte Suchen und Ziele',
  assistantCleared: 'Konversation geleert.',
  assistantLoading: 'Antwort für diesen Bereich wird gesucht …',
  assistantWorking: 'Deine Frage wird bearbeitet',
  assistantSlow: 'Dauert etwas länger …',
  assistantStepSearchArticles: 'Artikel werden gesucht',
  assistantStepSearchArticlesDone: 'Artikel gesucht',
  assistantStepSearchPartners: 'Geschäftspartner werden gesucht',
  assistantStepSearchPartnersDone: 'Geschäftspartner gesucht',
  assistantStepReadDocuments: 'Dokumente werden gelesen',
  assistantStepReadDocumentsDone: 'Dokumente gelesen',
  assistantStepReadOrders: 'Aufträge werden gelesen',
  assistantStepReadOrdersDone: 'Aufträge gelesen',
  assistantStepReadStock: 'Bestand wird geprüft',
  assistantStepReadStockDone: 'Bestand geprüft',
  assistantStepReadPurchases: 'Bestellungen werden gelesen',
  assistantStepReadPurchasesDone: 'Bestellungen gelesen',
  assistantStepPrepareProposal: 'Vorschlag wird vorbereitet',
  assistantStepPrepareProposalDone: 'Vorschlag vorbereitet',
  assistantStepOther: 'Weitere Daten werden geprüft',
  assistantStepOtherDone: 'Weitere Daten geprüft',
  assistantStepCount: '{count} gefunden',
  assistantStepsTaken: 'Ausgeführte Schritte ({count})',
  assistantTableCaption: 'Ergebnis mit {count} Zeilen',
  assistantTableSingle: 'Ergebnis mit einer Zeile',
  assistantTableShown: '{shown} von {total} angezeigt.',
  assistantTableMore: '{count} weitere anzeigen',
  assistantCopyCustomerText: 'Kundentext kopieren',
  assistantCopied: 'Kopiert.',
  assistantCopyFailed:
    'Das Kopieren hat nicht geklappt. Markiere den Text stattdessen.',
  assistantExamples: 'Das kannst du stattdessen fragen oder sagen:',
  assistantInputInvalid: 'Gib eine Frage mit höchstens 600 UTF-8-Bytes ein.',
  assistantUnsupported:
    'Damit kann ich noch nicht helfen. Frag es anders oder nutze die Suche.',
  assistantLimit:
    'Die Antwort hat die Verarbeitungsgrenzen der Assistenz überschritten.',
  assistantBudget:
    'Das KI-Budget für diesen Monat ist aufgebraucht. Fragen zu einem einzelnen Beleg gehen weiterhin.',
  assistantBusy:
    'Gerade kommen viele Fragen auf einmal. Bitte frag in einer Minute noch einmal.',
  assistantInvalid: 'Die Assistenz hat keine verwendbare Antwort geliefert.',
  streamInterrupted: 'Die Antwort wurde unterbrochen. Bitte frag noch einmal.',
  assistantWithheld:
    'Aus den Daten ließ sich keine Antwort bestätigen. Prüfe unten die Quellen.',
  assistantEvidenceMissing:
    'Die Stammdaten haben für diese Abfrage nichts geliefert.',
  assistantEvidenceRejected: 'Diese Abfrage wurde abgelehnt.',
  assistantEvidenceLimited: 'Die Ergebnisse werden nur teilweise angezeigt.',
  assistantNoMatch: 'Keine passenden Einträge gefunden.',
  assistantClassic: 'Artikel ohne KI durchsuchen',
  articleCatalog: 'Artikelkatalog',
  articleEdit: 'Bezeichnung bearbeiten',
  articleRenamed: 'Artikelbezeichnung gespeichert und erneut abgerufen.',
  articleRenameInvalid:
    'Eine Bezeichnung mit 1–120 Zeichen ohne Steuerzeichen eingeben.',
  articleRenameConflict:
    'Der Artikel wurde geändert. Vor dem Bearbeiten die aktuelle Revision abrufen.',
  articleRenameUnverified:
    'Die Änderung konnte nicht bestätigt werden. Vor dem Bearbeiten den aktuellen Artikel abrufen.',
  catalogQuery: 'Nach Artikelnummer oder Name suchen',
  catalogClear: 'Filter löschen',
  applyFilters: 'Filter anwenden',
  additionalFilters: 'Weitere Filter',
  activeFilters: 'Aktive Filter',
  removeFilter: 'Filter entfernen',
  extendedSearch: 'Erweiterte Suche',
  showAllSearchResults: 'Alle Ergebnisse anzeigen',
  requiredField: 'Pflichtangabe',
  requiredMissingOne: 'Noch 1 Angabe fehlt',
  requiredMissingMany: 'Noch {count} Angaben fehlen',
  requiredMissingFocus: 'Zur ersten fehlenden Angabe springen',
  searchAllTypes: 'Alle Objekttypen',
  searchArticles: 'Artikel',
  searchPartners: 'Geschäftspartner',
  searchResultsFor: 'Ergebnisse für',
  searchMails: 'E-Mails',
  searchObjectType: 'Nach Objekttyp filtern',
  searchStartInHeader:
    'Gib oben in der Arbeitsbereichssuche einen Suchbegriff oder eine Geschäftsreferenz ein.',
  searchInvalidLink:
    'Dieser Suchlink ist ungültig. Starte oben eine neue Suche.',
  searchLocalOnly:
    'Dieser Suchtext bleibt in der aktuellen Ansicht und kann über den Link nicht erneut geöffnet werden.',
  searchPartnerLocalOnly:
    'Wähle Kunde oder Lieferant, um diesen Suchtext mit der begrenzten Partnersuche zu suchen.',
  searchPartial:
    'Die Ergebnisse können unvollständig sein. Prüfe Verfügbarkeit und Einschränkungen je Objekttyp.',
  catalogResults: 'Ergebnisse im Artikelkatalog',
  catalogInvalid: 'Diese Suche oder Filterkombination wurde nicht akzeptiert.',
  catalogTruncated:
    'Das Ergebnis ist begrenzt. Die Suche verfeinern, um weitere Treffer zu sehen.',
  catalogEmpty: 'Keine passenden Artikel im ausgewählten Bereich.',
  catalogSignIn:
    'Melde dich über den Arbeitsbereich-Zugang an, um Artikel zu durchsuchen.',
  catalogDenied:
    'Kein Zugriff auf die Artikelliste oder Artikelsuche in diesem Bereich.',
  catalogUnavailable:
    'Die Artikeldaten konnten nicht gelesen werden. Versuch es erneut.',
  catalogSort: 'Sortieren nach',
  columnSort: 'Spaltensortierung',
  moreActions: 'Weitere Aktionen',
  salesKeepOrder: 'Auftrag behalten',
  sortPageOnly: 'Sortierung gilt für diese Seite.',
  sortAscending: 'Aufsteigend',
  csvColumn: 'Spalte',
  sortDescending: 'Absteigend',
  catalogRelevance: 'Relevanz',
  catalogLegacyOrder: 'Reihenfolge des Dienstes',
  catalogLegacySearch:
    'Dieser Dienst bietet nur eine begrenzte Suche in seiner Standardreihenfolge, ohne weitere Seiten oder Sortierung.',
  catalogSortUnavailable:
    'Sortieren nach Name ist nicht verfügbar. Sortiere nach Artikelnummer, um den Katalog zu durchsuchen.',
  catalogPageEmpty:
    'Auf dieser Seite sind keine Treffer mehr. Gehe zurück oder starte eine neue Suche.',
  catalogPrevious: 'Vorherige Seite',
  catalogNext: 'Nächste Seite',
  catalogPage: 'Seite',
  pageOf: 'von',
  perPage: 'Pro Seite',
  workspaceGoalOpen: 'Weiter',
  workspaceWorkflowLinks: 'Abläufe im Arbeitsbereich',
  workspaceGoalEmpty: 'Gib ein Ziel ein.',
  workspaceGoalMissingSku: 'Ergänze die genaue Artikelnummer.',
  workspaceGoalMissingName: 'Ergänze die genaue Artikelbezeichnung.',
  workspaceGoalMissingThreshold:
    'Gib die Grenze in ganzen Stückzahlen an oder öffne das Bestandsformular, um die Grenze festzulegen und ein Lager auszuwählen.',
  workspaceGoalStockForm: 'Formular zur Bestandsprüfung öffnen',
  pilotTitle: 'Optionale Modellassistenz — isolierter Pilot',
  pilotFixtureTitle: 'Optionale Modellassistenz — nur Browser-Testdaten',
  pilotDisclosure:
    'Verwende nur synthetischen Text. Beim Senden darf das Gateway Modellassistenz für eine genaue Artikel- oder Bestandsabfrage nutzen. Weiter nutzt den klassischen Weg.',
  pilotSend: 'Diese Frage für Modellassistenz senden',
  pilotLoading: 'Warte auf den Workspace-Piloten…',
  pilotUnsupported:
    'Diese Frage muss präzisiert werden. Passe sie an und versuche es erneut.',
  pilotReorder:
    'Eine Bestandsabfrage sagt nicht, was nachbestellt werden sollte.',
  pilotArticleFilter: 'Gib eine genaue Artikelnummer im Arbeitsbereich ein.',
  pilotDenied:
    'Der Workspace-Pilot hat den Zugriff im gewählten Bereich verweigert.',
  pilotFixtureRouteUnavailable: 'Die Workspace-Testroute ist nicht verfügbar.',
  pilotRouteUnavailable: 'Die Workspace-Gateway-Route ist nicht verfügbar.',
  pilotUnavailable:
    'Der Workspace-Pilot oder seine Quelldaten sind nicht verfügbar.',
  pilotTimeout: 'Die Anfrage an den Workspace-Piloten hat zu lange gedauert.',
  pilotBusy:
    'Der Workspace-Pilot ist ausgelastet. Nutze den klassischen Weg über „Weiter“.',
  pilotModelDisabled: 'Die Modellassistenz ist in diesem Bereich deaktiviert.',
  pilotModelUnavailable: 'Die Modellassistenz ist nicht verfügbar.',
  pilotModelTimeout: 'Die Modellassistenz hat zu lange gedauert.',
  pilotModelBudget: 'Das Budget für die Modellassistenz ist ausgeschöpft.',
  pilotModelInvalid:
    'Die Modellassistenz hat keine verwendbare Interpretation geliefert.',
  pilotInvalidEvidence:
    'Der Pilot hat ungültige oder unpassende Quelldaten geliefert.',
  pilotModelSource: 'Interpretation: modellgestützt',
  pilotDeterministicSource: 'Interpretation: deterministisch',
  pilotArticleEvidence: 'Nachweis aus den Stammdaten:',
  pilotStockEvidence: 'Nachweis aus der Bestandsführung:',
  stockThresholdTitle: 'Bestand unter einer Grenze prüfen',
  stockThresholdIntro:
    'Zeigt den erfassten verfügbaren Bestand für ein ausgewähltes Lager. Artikel ohne erfassten Bestand zählen nicht als null.',
  stockFilters: 'Bestandsfilter',
  stockWarehouse: 'Lager',
  stockChooseWarehouse: 'Wähle das konfigurierte Lager aus.',
  stockExclusiveThreshold: 'Verfügbare Stückzahl kleiner als',
  stockThresholdHint:
    'Gib eine ganze Zahl von 1 bis 1.000.000 ohne Trennzeichen ein.',
  stockRead: 'Verfügbaren Bestand prüfen',
  stockAnswer: 'Bestandsnachweis',
  stockUnit: 'Einheit',
  stockPieces: 'Stück',
  stockObservedAt: 'Erfasst am (UTC)',
  stockRevision: 'Materialrevision',
  stockNoRevision: 'Ohne Revision',
  stockAvailable: 'Verfügbar',
  stockPhysical: 'Physisch',
  stockHeld: 'Gebunden',
  stockNotEvidenced: 'Nicht belegt',
  stockLookUp: 'Artikel nach Artikelnummer suchen',
  stockMatches:
    'Die Bestandsführung hat erfasste Bestände unter dieser Grenze gefunden.',
  stockEmpty:
    'Die erfassten Bestände wurden geprüft. Keiner liegt unter dieser Grenze.',
  stockMissing:
    'Für dieses Lager und diese Einheit liegen keine erfassten Artikelbestände vor.',
  stockDenied:
    'Die Bestandsführung hat den Zugriff auf das gewählte Lager in dieser Organisation verweigert.',
  stockFailed:
    'Es liegt keine vollständige Antwort der Bestandsführung vor. Prüfe den verfügbaren Bestand erneut.',
  stockOversize:
    'Die Prüfung war nicht möglich, weil das Lager mehr als 256 Bestände in dieser Einheit hat. Es gibt kein Teilergebnis.',
  stockStale:
    'Dieser Bestandsnachweis ist nicht mehr aktuell. Prüfe den verfügbaren Bestand erneut.',
  stockOwnerUnavailable:
    'Die Bestandsführung konnte keinen aktuellen, konsistenten Stand bestätigen. Versuch es später erneut.',
  stockLoading: 'Bestand wird geprüft…',
  stockNotEnabled:
    'Die Bestandsprüfung erfordert ein konfiguriertes Lager und eine bestätigte Bestandsberechtigung in der ausgewählten Organisation.',
  technicalIdsEntry: 'Technische IDs eingeben',
  workspaceGoalClarify:
    'Diese Eingabe entspricht keinem unterstützten Ziel. Beachte den Hinweis unten oder nutze die Navigation.',
  workspaceGoalDenied:
    'Dieses Ziel ist im gewählten Zugriffsbereich nicht verfügbar.',
  workspaceGoalNotOpened:
    'Der Arbeitsbereich konnte dieses Ziel nicht öffnen. Versuche es erneut.',
  masterData: 'Stammdaten',
  products: 'Artikel',
  openProducts: 'Artikel öffnen',
  productIntro:
    'Durchstöbere hier die Artikel oder suche oben im Arbeitsbereich nach Artikelnummer oder Bezeichnung.',
  favorites: 'Favoriten',
  productGuide: 'Artikelhilfe',
  scopeMeaning:
    'Das in der Kopfzeile ausgewählte Unternehmen und die Organisation bestimmen den Bereich für diese Datensätze. Verlangt ein gespeicherter Link einen anderen Bereich, wähle das genannte Unternehmen und die Organisation aus, sofern du darauf Zugriff hast.',
  guideLookup:
    'Gib eine Artikelnummer oder einen Teil der Bezeichnung in die zentrale Suche ein (Strg K). Auf dieser Seite filtert sie den Katalog, sonst zeigt sie passende Artikel mit Vorschau.',
  guideCatalogColumns:
    'Wähle eine Kategorie, um nach ihren Merkmalen zu filtern. In den Listeneinstellungen legst du fest, welche Merkmale für diese Kategorie als Spalten erscheinen.',
  guideArticleSearchLimit:
    'Die Suche nach der genauen Bezeichnung zeigt bis zu 5 Treffer und hat keine Folgeseite. Gibt es weitere Treffer, suche mit der genauen Artikelnummer nach dem Artikel.',
  guideArticleApproximateSearch:
    'Die Suche nach einem Teil der Artikelnummer oder einer ähnlichen Bezeichnung zeigt bis zu 20 Treffer und hat keine Folgeseite. Grenze unvollständige Ergebnisse mit mehr Zeichen aus der Artikelnummer oder Bezeichnung ein.',
  guideRegister:
    'Gib eine interne Artikelnummer und eine verständliche Bezeichnung ein. „Artikel speichern“ legt den Artikel in den Stammdaten an. Dabei werden keine Einheiten festgelegt und keine Bestände gebucht.',
  glossary: 'Glossar',
  skuMeaning: 'Deine interne Nummer für diesen Artikel.',
  skuExample: 'Beispiel: BOLT-08.',
  stockUnitMeaning:
    'Die Bestandseinheit ist die Basiseinheit für Bestandsmengen. Wenn die Artikeleinheiten aktiviert sind, legst du dort die Einheit und Schrittweite fest. Das Speichern dieser Einstellungen bucht keinen Bestand.',
  stockUnitExample: 'Beispiel: EA für einzelne Stücke.',
  purchaseUnitMeaning:
    'Die Einkaufseinheit gibt an, in welcher Einheit du eine Menge einkaufst. In den Artikeleinheiten gilt standardmäßig die Bestandseinheit, sofern keine Einkaufspackung konfiguriert ist.',
  purchaseUnitExample:
    'Beispiel: Bei einer konfigurierten Packgröße von 12 Stück (EA) pro Karton (CASE) entsprechen 2 CASE genau 24 EA.',
  revisionMeaning:
    'Eine Revision kennzeichnet eine Version eines Datensatzes oder einer Konfiguration.',
  revisionExample:
    'Beispiel: Revision 2 kennzeichnet Version 2 desselben Datensatzes.',
  access: 'Arbeitsbereich-Zugang',
  token: 'Demo-Token',
  hint: 'Verwende das kurzlebige Token aus der lokalen Identitäts-Testumgebung. Der Zugang bleibt bis zum Neuladen im Arbeitsspeicher.',
  useCredential: 'Für diese Sitzung verwenden',
  clearCredential: 'Sitzungszugang löschen',
  credentialReady:
    'Zugang für diese Sitzung hinterlegt. Der Dienst prüft ihn bei einer Anfrage.',
  credentialCleared: 'Sitzungszugang gelöscht.',
  register: 'Artikel anlegen',
  lookup: 'Über Artikel-ID finden',
  retrieve: 'Artikel abrufen',
  sku: 'Artikelnr.',
  name: 'Bezeichnung',
  id: 'Artikel-ID',
  skuHint: '1–32 Zeichen: A–Z, Ziffern oder Bindestrich.',
  skuNoSpaces: 'Keine Leerzeichen – nutze Bindestriche.',
  listUnavailable:
    'Dieser Vorgang im Artikelkatalog ist beim aktuellen Dienst nicht verfügbar.',
  registerIntro: 'Lege einen Artikel mit Artikelnummer und Bezeichnung an.',
  articleNameHint:
    'Gib eine verständliche Bezeichnung mit bis zu 120 Zeichen ein, zum Beispiel Schraube M8.',
  general: 'Allgemeine Informationen',
  save: 'Artikel speichern',
  cancel: 'Abbrechen',
  discard: 'Nicht gespeicherte Änderungen verwerfen?',
  details: 'Artikeldetails',
  revision: 'Revision',
  backToProducts: 'Zurück zu Artikeln',
  saved: 'Artikel angelegt.',
  loaded: 'Artikel abgerufen.',
  pimHeading: 'Lebenszyklus, Normteil und Nachfolger',
  pimPolicy: 'Lebenszyklus und Unternehmensvorgaben',
  pimLifecycle: 'Lebenszyklus',
  pimDraft: 'Entwurf',
  pimActive: 'Aktiv',
  pimPhaseOut: 'Auslaufend',
  pimObsolete: 'Veraltet',
  pimBlocked: 'Gesperrt',
  pimPreferred: 'Vorzugsteil',
  pimPreferredYes: 'Im gewählten Bereich bevorzugt',
  pimPreferredNo: 'Im gewählten Bereich nicht bevorzugt',
  pimStandardKind: 'Art der Normung',
  pimRegular: 'Reguläres Teil',
  pimStandard: 'Normteil',
  pimCompanyStandard: 'Unternehmensnormteil',
  pimDocumentUse: 'Vorgabe für neue Belege',
  pimUseAllowed: 'Zulässig',
  pimUseDiscouraged: 'Nicht empfohlen',
  pimUseDenied: 'Nicht zulässig',
  pimRevisionChanged:
    'Die Verwaltungsdaten gehören zu einer anderen Artikelrevision. Lade den Artikel erneut, bevor du die Daten verwendest.',
  pimPolicyDenied: 'Zugriff auf Artikelverwaltungsdaten verweigert.',
  pimPolicyUnavailable:
    'Artikelverwaltungsdaten sind im Stammdatendienst nicht verfügbar.',
  pimPrimaryImage: 'Hauptbild',
  pimImageDenied: 'Zugriff auf Artikelbilder verweigert.',
  pimImageUnavailable: 'Das Artikelbild konnte nicht gelesen werden.',
  pimImageStorageUnavailable:
    'Der Speicher für Artikelbilder ist nicht verfügbar.',
  pimNoImage: 'Kein Hauptbild hinterlegt.',
  busy: 'Anfrage läuft …',
  lookupShowHits: 'Treffer zeigen',
  tokenMissing: 'Melde dich an, um fortzufahren.',
  invalid: 'Bitte Artikelnummer und Bezeichnung prüfen.',
  invalidId:
    'Dieser Link führt zu keinem Datensatz. Öffne den Datensatz aus seiner Liste.',
  duplicate:
    'Diese Artikelnummer ist bereits vergeben. Bitte ändere die Artikelnummer.',
  denied: 'Zugriff in diesem Mandanten und dieser Organisation verweigert.',
  missing: 'Kein Artikel mit dieser ID gefunden.',
  unavailable:
    'Die Anfrage ist fehlgeschlagen. Prüfe den lokalen API-Dienst und versuche es erneut.',
  retryArticle: 'Artikel erneut abrufen',
  articleContextChanged:
    'Der Zugriffskontext hat sich geändert. Rufe den Artikel im gewählten Kontext erneut ab.',
};
export const messages = { en, de };
export type Message = keyof typeof en;
