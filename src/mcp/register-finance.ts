import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { guardToolHandler } from './result.js';

export function registerFinanceTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('list_finance_transactions',{
    description:'List money events (payments, fees, refunds, adjustments) posted to the seller\'s account via the Finances API. Use this to FIND transactions by date range or filters; there is no single-transaction get tool. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),postedAfter:z.string().optional(),postedBefore:z.string().optional(),
      nextToken:z.string().optional(),transactionStatus:z.enum(['RELEASED','DEFERRED','DEFERRED_RELEASED']).optional(),
      relatedIdentifierName:z.string().optional(),relatedIdentifierValue:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List finance transactions' }
  },input=>guardToolHandler(async () => await runtime().finances.listTransactions(input.marketplaceId,input)));

  server.registerTool('get_invoice_headers',{
    description:'VENDOR ONLY — the Invoices API v2026-06-25 (Availability: Vendors only per developer-docs.amazon.com/sp-api/docs/sp-api-models). Do NOT call for a seller account; it will fail. List invoice headers (summary rows) from the Finances Invoices API; use this to FIND invoices by issue-date range. Use get_invoice only when you already have the invoice identifier. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),nextToken:z.string().optional(),
      fromIssueDate:z.string().optional(),toIssueDate:z.string().optional(),invoicesModifiedAfter:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get invoice headers' }
  },input=>guardToolHandler(async () => await runtime().invoices.getHeaders(input.marketplaceId,input)));

  server.registerTool('get_invoice',{
    description:'VENDOR ONLY — the Invoices API v2026-06-25 (Availability: Vendors only per developer-docs.amazon.com/sp-api/docs/sp-api-models). Do NOT call for a seller account; it will fail. Fetch one invoice with full details and line items from the Finances Invoices API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and invoiceIdentifier; line items paginate with nextTokenForLineItems. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),invoiceIdentifier:z.string().min(1),nextTokenForLineItems:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get invoice' }
  },input=>guardToolHandler(async () => await runtime().invoices.getInvoice(input.marketplaceId,input.invoiceIdentifier,input.nextTokenForLineItems)));

  server.registerTool('seller_wallet_accounts',{
    description:'List the seller\'s Amazon Seller Wallet accounts. Use this to FIND accounts; use seller_wallet_account when you already have the accountId, seller_wallet_balance for an account\'s balance, and seller_wallet_transactions for its transaction history. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Seller wallet accounts' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.listAccounts(input.marketplaceId)));

  server.registerTool('seller_wallet_balance',{
    description:'Get the current balance of one Seller Wallet account. Find the account with seller_wallet_accounts first, then use its accountId here; this is balance only, not transaction history. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and accountId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),accountId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Seller wallet balance' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.getBalance(input.marketplaceId,input.accountId)));

  server.registerTool('seller_wallet_transactions',{
    description:'List transactions for one Seller Wallet account. Use this to FIND transactions; use seller_wallet_transaction only when you already have the transactionId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and accountId; paginate with nextPageToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),accountId:z.string().min(1),nextPageToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Seller wallet transactions' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.listTransactions(input.marketplaceId,input)));

  server.registerTool('list_reports',{
    description:'Find existing Reports API report jobs by report type, processing status, and date range. Use this to FIND jobs; use start_report to create a new one and get_report_status to poll a known reportId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and at least one reportTypes value; dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),reportTypes:z.array(z.string()).min(1),processingStatuses:z.array(z.string()).optional(),
      marketplaceIds:z.array(z.string()).optional(),pageSize:z.number().int().positive().optional(),
      createdSince:z.string().optional(),createdUntil:z.string().optional(),nextToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List reports' }
  },input=>guardToolHandler(async () => await runtime().reports.list(input.marketplaceId,input)));

  server.registerTool('start_report',{
    description:'Start an asynchronous Reports API job; returns jobId/reportId immediately. Key reportType values: GET_FLAT_FILE_OPEN_LISTINGS_DATA, GET_MERCHANT_LISTINGS_ALL_DATA, GET_FBA_INVENTORY_AGED_DATA, GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE, GET_FLAT_FILE_ALL_ORDERS_DATA_BY_LAST_UPDATE_GENERAL, GET_FLAT_FILE_RETURNS_DATA_BY_RETURN_DATE, GET_EASYSHIP_DOCUMENTS. Use this to create a report; use list_reports to find existing ones and get_report_status to poll. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), reportType, and approved=true; optional dataStartTime/dataEndTime dates in ISO 8601, e.g. 2026-09-01T00:00:00Z. Mutating: changes live Amazon data. Confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),reportType:z.string().min(1),dataStartTime:z.string().optional(),
      dataEndTime:z.string().optional(),reportOptions:z.record(z.string()).optional(),approved:z.literal(true)
    }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Start report' }
  },input=>guardToolHandler(async () => await runtime().reports.start(input.marketplaceId,input,input.approved)));

  server.registerTool('get_report_status',{
    description:'Get the current processing status (e.g. IN_QUEUE, IN_PROGRESS, DONE) of one report by its reportId. Use start_report or list_reports to obtain the reportId first; use get_report_document once the status is DONE. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and reportId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),reportId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get report status' }
  },input=>guardToolHandler(async () => await runtime().reports.status(input.marketplaceId,input.reportId)));

  server.registerTool('cancel_report',{
    description:'Cancel a report that is still IN_QUEUE, using its reportId. Only this report tool changes Amazon state; all others are read-only. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), reportId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),reportId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Cancel report' }
  },input=>guardToolHandler(async () => await runtime().reports.cancel(input.marketplaceId,input.reportId,input.approved)));

  server.registerTool('get_report_document',{
    description:'Get the document metadata and download URL for a completed report using its documentId. Use get_report_status to learn the documentId once the report is DONE; this only works after completion. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and documentId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),documentId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get report document' }
  },input=>guardToolHandler(async () => await runtime().reports.document(input.marketplaceId,input.documentId)));
  server.registerTool('get_report_job',{
    description:'Get the durable local job state (stored by this server) for a report you previously started. This is not an Amazon API call; use get_report_status for live Amazon processing state. Requires jobId (UUID). Read-only.',
    inputSchema:z.object({jobId:z.string().uuid()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get report job' }
  },input=>guardToolHandler(async () => await runtime().reports.job(input.jobId)));

  server.registerTool('list_report_schedules',{
    description:'List recurring Reports API report schedules. Use this to FIND schedules; use create_report_schedule to set up a new recurring report and get_report_schedule for one schedule\'s details. Optional reportTypes filter; paginate with nextToken. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),reportTypes:z.array(z.string()).optional(),
      nextToken:z.string().optional(),pageSize:z.number().int().positive().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List report schedules' }
  },input=>guardToolHandler(async () => await runtime().reports.listSchedules(input.marketplaceId,input)));

  server.registerTool('create_report_schedule',{
    description:'Create a recurring report schedule (e.g. a daily settlement report). Use this for automated report generation; use start_report for a one-off report and cancel_report_schedule to stop it. Requires marketplaceId, reportType (e.g. GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE), period as an ISO 8601 duration (e.g. P1D); optional marketplaceIds and nextReportCreationTime; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),reportType:z.string().min(1),marketplaceIds:z.array(z.string()).optional(),
      period:z.string().min(1),nextReportCreationTime:z.string().optional(),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create report schedule' }
  },input=>guardToolHandler(async () => await runtime().reports.createSchedule(input.marketplaceId,input,input.approved)));

  server.registerTool('get_report_schedule',{
    description:'Get details of one recurring report schedule by its reportScheduleId. Use this only when you already have the reportScheduleId; use list_report_schedules to FIND schedules. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and reportScheduleId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),reportScheduleId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get report schedule' }
  },input=>guardToolHandler(async () => await runtime().reports.getSchedule(input.marketplaceId,input.reportScheduleId)));

  server.registerTool('cancel_report_schedule',{
    description:'Cancel a recurring report schedule using its reportScheduleId. Use this only to stop an existing schedule; stopping one does not affect reports that were already created. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and reportScheduleId; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),reportScheduleId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Cancel report schedule' }
  },input=>guardToolHandler(async () => await runtime().reports.cancelSchedule(input.marketplaceId,input.reportScheduleId,input.approved)));


  server.registerTool('seller_wallet_account',{
    description:'Fetch one Seller Wallet account by its accountId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and accountId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      accountId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Seller wallet account' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.getAccount(
    input.marketplaceId,input.accountId
  )));

  server.registerTool('seller_wallet_transaction',{
    description:'Fetch one Seller Wallet transaction by its transactionId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and transactionId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      transactionId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Seller wallet transaction' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.getTransaction(
    input.marketplaceId,input.transactionId
  )));

  server.registerTool('preview_wallet_transfer',{
    description:'Preview a Seller Wallet transfer, showing fees and the effective amount before moving money. Use this before create_wallet_transaction to verify the transfer details. Official GET /transferPreview (v2024-03-01) requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), sourceCountryCode, sourceCurrencyCode, destinationCountryCode, destinationCurrencyCode and baseAmount. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sourceCountryCode:z.string().min(1),sourceCurrencyCode:z.string().min(1),
      destinationCountryCode:z.string().min(1),destinationCurrencyCode:z.string().min(1),
      baseAmount:z.union([z.string().min(1),z.number()])
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Preview wallet transfer' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.previewTransfer(input.marketplaceId,input)));

  // Official SP-API Seller Wallet v2024-03-01 BankAccount shape
  // (verified against the official model). Extras pass through.
  const bankAccountSchema=z.object({
    accountCountryCode:z.string().min(1),
    accountCurrency:z.string().min(1),
    bankAccountNumberTail:z.string().min(1),
    bankAccountOwnershipType:z.string().min(1),
    accountHolderName:z.string().optional(),
    accountId:z.string().optional(),
    bankAccountHolderStatus:z.string().optional(),
    bankAccountNumberFormat:z.string().optional(),
    bankName:z.string().optional(),
    bankNumberFormat:z.string().optional(),
    routingNumber:z.string().optional()
  }).passthrough();

  server.registerTool('create_wallet_transaction',{
    description:'CAUTION: Moves real money from a Seller Wallet account to a destination bank account (official TransactionInitiationRequest, v2024-03-01). Use this only when the user explicitly requests the transfer; use preview_wallet_transfer first to verify fees and amounts. Requires marketplaceId, sourceAccountId, destinationTransactionInstrument (accountHolderName, bankAccountNumber, bankAccount with bankAccountOwnershipType, accountCountryCode, accountCurrency, bankAccountNumberTail), sourceAmount (currencyCode, currencyAmount), requestTime (ISO 8601), and the required digital-signature headers destAccountDigitalSignature and amountDigitalSignature (official model marks them required); optional destinationAccountId, transactionDescription, customerPaymentReference; approved must be true. Mutating: moves real money. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sourceAccountId:z.string().min(1),
      destinationTransactionInstrument:z.object({
        accountHolderName:z.string().min(1),
        bankAccountNumber:z.string().min(1),
        bankAccount:bankAccountSchema
      }).passthrough(),
      sourceAmount:z.object({
        currencyCode:z.string().min(1),
        currencyAmount:z.union([z.string().min(1),z.number()])
      }).passthrough(),
      requestTime:z.string().min(1),
      destinationAccountId:z.string().optional(),
      transactionDescription:z.string().optional(),
      customerPaymentReference:z.string().optional(),
      transferRateDetails:z.object({
        baseAmount:z.object({currencyCode:z.string(),currencyAmount:z.union([z.string(),z.number()])}).passthrough(),
        fxRateDetails:z.object({
          fxRateId:z.string(),
          baseRate:z.union([z.string(),z.number()]),
          effectiveFxRate:z.union([z.string(),z.number()]),
          rateDirection:z.string()
        }).passthrough(),
        transferAmount:z.object({currencyCode:z.string(),currencyAmount:z.union([z.string(),z.number()])}).passthrough(),
        fees:z.array(z.object({}).passthrough())
      }).passthrough().optional(),
      destAccountDigitalSignature:z.string().min(1),
      amountDigitalSignature:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create wallet transaction' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.createTransaction(input.marketplaceId,input,input.approved)));

  server.registerTool('list_wallet_transfer_schedules',{
    description:'List recurring Seller Wallet transfer schedules for one wallet account. Use this to FIND schedules; use create_wallet_transfer_schedule to add one and get_wallet_transfer_schedule for details of a known schedule. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and accountId; paginate with nextPageToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),accountId:z.string().min(1),nextPageToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List wallet transfer schedules' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.listTransferSchedules(input.marketplaceId,input)));

  server.registerTool('get_wallet_transfer_schedule',{
    description:'Get one Seller Wallet transfer schedule by its transferScheduleId. Use this only when you already have the transferScheduleId; use list_wallet_transfer_schedules to FIND schedules. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and transferScheduleId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),transferScheduleId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get wallet transfer schedule' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.getTransferSchedule(input.marketplaceId,input.transferScheduleId)));

  // Official SP-API Seller Wallet v2024-03-01 TransferScheduleRequest shape
  // (verified against lineofflight/peddler, generated from the official OpenAPI spec).
  const transferScheduleRequestSchema=z.object({
    sourceAccountId:z.string().min(1),
    sourceCurrencyCode:z.string().min(1),
    destinationAccountId:z.string().min(1),
    destinationTransactionInstrument:z.object({
      accountHolderName:z.string().min(1),
      bankAccountNumber:z.string().min(1),
      bankAccount:bankAccountSchema
    }).passthrough(),
    paymentPreference:z.object({
      paymentPreferencePaymentType:z.enum(['AMOUNT','PERCENTAGE']),
      value:z.number()
    }).passthrough(),
    transactionType:z.string().min(1),
    transferScheduleInformation:z.object({
      scheduleType:z.string().optional(),
      scheduleStartDate:z.string().optional(),
      scheduleEndDate:z.string().optional(),
      scheduleExpression:z.object({
        scheduleExpressionType:z.string().min(1),
        recurringFrequency:z.string().optional()
      }).passthrough().optional()
    }).passthrough(),
    destAccountDigitalSignature:z.string().min(1),
    amountDigitalSignature:z.string().min(1)
  });

  server.registerTool('create_wallet_transfer_schedule',{
    description:'Create a recurring Seller Wallet transfer schedule from a wallet account to a destination bank account. Use for automated repeat transfers; preview one-offs with preview_wallet_transfer. Requires marketplaceId, sourceAccountId, sourceCurrencyCode, destinationAccountId, destinationTransactionInstrument (accountHolderName, bankAccountNumber, bankAccount), paymentPreference (AMOUNT or PERCENTAGE with value), transactionType, transferScheduleInformation, and the required digital-signature headers destAccountDigitalSignature and amountDigitalSignature; approved=true. Mutating: changes live Amazon data. Confirm with the user before calling.',
    inputSchema:transferScheduleRequestSchema.extend({
      marketplaceId:z.string().min(1),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create wallet transfer schedule' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.createTransferSchedule(input.marketplaceId,input,input.approved)));

  // Official SP-API Seller Wallet v2024-03-01 TransferSchedule body used by the
  // updateTransferSchedule operation (PUT on the transferSchedules collection
  // path). Required by the official model: transferScheduleId, transactionType,
  // transactionDestinationAccount, transferScheduleStatus,
  // transferScheduleInformation, transferScheduleFailures (defaulted to []).
  const transferScheduleUpdateSchema=z.object({
    transferScheduleId:z.string().min(1),
    transactionType:z.string().min(1),
    transactionDestinationAccount:z.object({
      destinationAccountId:z.string().min(1).optional(),
      destinationTransactionInstrument:z.object({
        accountHolderName:z.string().min(1),
        bankAccountNumber:z.string().min(1),
        bankAccount:bankAccountSchema
      }).passthrough().optional()
    }).passthrough(),
    transferScheduleStatus:z.string().min(1),
    transferScheduleInformation:z.object({
      scheduleType:z.string().optional(),
      scheduleStartDate:z.string().optional(),
      scheduleEndDate:z.string().optional(),
      scheduleExpression:z.object({
        scheduleExpressionType:z.string().min(1),
        recurringFrequency:z.string().optional()
      }).passthrough().optional()
    }).passthrough(),
    transferScheduleFailures:z.array(z.object({}).passthrough()).optional(),
    destAccountDigitalSignature:z.string().min(1),
    amountDigitalSignature:z.string().min(1)
  });

  server.registerTool('update_wallet_transfer_schedule',{
    description:'Update a Seller Wallet transfer schedule. The official API takes PUT on the transferSchedules collection path with the schedule described by the official TransferSchedule body: requires transferScheduleId, transactionType, transactionDestinationAccount (destinationAccountId and/or destinationTransactionInstrument), transferScheduleStatus, transferScheduleInformation; transferScheduleFailures defaults to []. Use list_wallet_transfer_schedules to find schedules first. Requires marketplaceId and the digital-signature headers destAccountDigitalSignature and amountDigitalSignature; approved=true. Mutating: changes live Amazon data. Confirm with the user before calling.',
    inputSchema:transferScheduleUpdateSchema.extend({
      marketplaceId:z.string().min(1),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update wallet transfer schedule' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.updateTransferSchedule(
    input.marketplaceId,input,input.approved
  )));

  server.registerTool('delete_wallet_transfer_schedule',{
    description:'Delete a Seller Wallet transfer schedule using its transferScheduleId. Use this to stop all future scheduled transfers; it does not reverse already-executed transfers. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and transferScheduleId; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),transferScheduleId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Delete wallet transfer schedule' }
  },input=>guardToolHandler(async () => await runtime().sellerWallet.deleteTransferSchedule(
    input.marketplaceId,input.transferScheduleId,input.approved
  )));

  server.registerTool('list_payouts',{
    description:'List completed payouts from the Transfers API (disbursements to the seller\'s bank). Use this to FIND payouts by creation date range; use list_expected_payouts for upcoming payouts. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),createdAfter:z.string().optional(),createdBefore:z.string().optional(),
      nextToken:z.string().optional(),pageSize:z.number().int().positive().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List payouts' }
  },input=>guardToolHandler(async () => await runtime().transfers.listPayouts(input.marketplaceId,input)));

  server.registerTool('get_payout_payment_methods',{
    description:'List the seller\'s registered payout payment methods (bank accounts or other disbursement destinations). Use this before initiate_payout to confirm where money will go; use list_payouts for payout history. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get payout payment methods' }
  },input=>guardToolHandler(async () => await runtime().transfers.getPayoutPaymentMethods(input.marketplaceId)));

  server.registerTool('list_expected_payouts',{
    description:'List upcoming expected payouts from the Transfers API. Use this to see money Amazon will disburse next; use list_payouts for completed payout history. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),nextToken:z.string().optional(),pageSize:z.number().int().positive().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List expected payouts' }
  },input=>guardToolHandler(async () => await runtime().transfers.listExpectedPayouts(input.marketplaceId,input)));

  server.registerTool('initiate_payout',{
    description:'CAUTION: Moves real money to the seller\'s bank account. Trigger an on-demand payout from the seller\'s Amazon balance to their registered bank account (official InitiatePayoutRequest, transfers v2024-06-01). Use this only when the user explicitly requests an immediate payout; use list_expected_payouts to see upcoming automatic payouts instead. Requires marketplaceId and accountType; approved must be true. Mutating: moves real money. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),accountType:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Initiate payout' }
  },input=>guardToolHandler(async () => await runtime().transfers.initiatePayout(input.marketplaceId,input,input.approved)));

  server.registerTool('list_finance_balances',{
    description:'List the seller\'s finance account balances via the Finances API. Use this to see current balances per balance type; use list_finance_transactions for money events and get_finance_summary for aggregate totals. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),nextToken:z.string().optional(),pageSize:z.number().int().positive().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List finance balances' }
  },input=>guardToolHandler(async () => await runtime().finances.listBalances(input.marketplaceId,input)));

  server.registerTool('get_finance_summary',{
    description:'Get a summary of financial events (totals by category) for a date range via the Finances API. Use this for aggregate views; use list_finance_transactions for individual events and list_finance_balances for current balances. Requires marketplaceId; optional postedAfter/postedBefore in ISO 8601, e.g. 2026-09-01T00:00:00Z. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),postedAfter:z.string().optional(),postedBefore:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get finance summary' }
  },input=>guardToolHandler(async () => await runtime().finances.getSummary(input.marketplaceId,input)));

}
