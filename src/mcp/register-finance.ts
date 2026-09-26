import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';

export function registerFinanceTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('list_finance_transactions',{
    description:'List money events (payments, fees, refunds, adjustments) posted to the seller\'s account via the Finances API. Use this to FIND transactions by date range or filters; there is no single-transaction get tool. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),postedAfter:z.string().optional(),postedBefore:z.string().optional(),
      nextToken:z.string().optional(),transactionStatus:z.enum(['RELEASED','DEFERRED','DEFERRED_RELEASED']).optional(),
      relatedIdentifierName:z.string().optional(),relatedIdentifierValue:z.string().optional()
    })
  },async input=>toolResult(await runtime().finances.listTransactions(input.marketplaceId,input)));

  server.registerTool('get_invoice_headers',{
    description:'List invoice headers (summary rows) from the Finances Invoices API; use this to FIND invoices by issue-date range. Use get_invoice only when you already have the invoice identifier. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),nextToken:z.string().optional(),
      fromIssueDate:z.string().optional(),toIssueDate:z.string().optional(),invoicesModifiedAfter:z.string().optional()
    })
  },async input=>toolResult(await runtime().invoices.getHeaders(input.marketplaceId,input)));

  server.registerTool('get_invoice',{
    description:'Fetch one invoice with full details and line items from the Finances Invoices API. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and invoiceIdentifier; line items paginate with nextTokenForLineItems. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),invoiceIdentifier:z.string().min(1),nextTokenForLineItems:z.string().optional()
    })
  },async input=>toolResult(await runtime().invoices.getInvoice(input.marketplaceId,input.invoiceIdentifier,input.nextTokenForLineItems)));

  server.registerTool('seller_wallet_accounts',{
    description:'List the seller\'s Amazon Seller Wallet accounts. Use this to FIND accounts; use seller_wallet_account when you already have the accountId, seller_wallet_balance for an account\'s balance, and seller_wallet_transactions for its transaction history. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1)})
  },async input=>toolResult(await runtime().sellerWallet.listAccounts(input.marketplaceId)));

  server.registerTool('seller_wallet_balance',{
    description:'Get the current balance of one Seller Wallet account. Find the account with seller_wallet_accounts first, then use its accountId here; this is balance only, not transaction history. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and accountId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),accountId:z.string().min(1)})
  },async input=>toolResult(await runtime().sellerWallet.getBalance(input.marketplaceId,input.accountId)));

  server.registerTool('seller_wallet_transactions',{
    description:'List transactions for one Seller Wallet account, filterable by created date range. Use this to FIND transactions; use seller_wallet_transaction only when you already have the transactionId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and accountId; dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; paginate with nextPageToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),accountId:z.string().min(1),nextPageToken:z.string().optional(),
      pageSize:z.number().int().positive().optional(),createdAfter:z.string().optional(),createdBefore:z.string().optional()
    })
  },async input=>toolResult(await runtime().sellerWallet.listTransactions(input.marketplaceId,input)));

  server.registerTool('list_reports',{
    description:'Find existing Reports API report jobs by report type, processing status, and date range. Use this to FIND jobs; use start_report to create a new one and get_report_status to poll a known reportId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and at least one reportTypes value; dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),reportTypes:z.array(z.string()).min(1),processingStatuses:z.array(z.string()).optional(),
      marketplaceIds:z.array(z.string()).optional(),pageSize:z.number().int().positive().optional(),
      createdSince:z.string().optional(),createdUntil:z.string().optional(),nextToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().reports.list(input.marketplaceId,input)));

  server.registerTool('start_report',{
    description:'Start an asynchronous Reports API job for a given report type; returns jobId/reportId immediately without waiting for completion. Use this to create a report; use list_reports to find existing ones and get_report_status to poll. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and reportType; optional dataStartTime/dataEndTime dates in ISO 8601, e.g. 2026-09-01T00:00:00Z. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),reportType:z.string().min(1),dataStartTime:z.string().optional(),
      dataEndTime:z.string().optional(),reportOptions:z.record(z.string()).optional()
    })
  },async input=>toolResult(await runtime().reports.start(input.marketplaceId,input)));

  server.registerTool('get_report_status',{
    description:'Get the current processing status (e.g. IN_QUEUE, IN_PROGRESS, DONE) of one report by its reportId. Use start_report or list_reports to obtain the reportId first; use get_report_document once the status is DONE. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and reportId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),reportId:z.string().min(1)})
  },async input=>toolResult(await runtime().reports.status(input.marketplaceId,input.reportId)));

  server.registerTool('cancel_report',{
    description:'Cancel a report that is still IN_QUEUE, using its reportId. Only this report tool changes Amazon state; all others are read-only. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), reportId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),reportId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().reports.cancel(input.marketplaceId,input.reportId,input.approved)));

  server.registerTool('get_report_document',{
    description:'Get the document metadata and download URL for a completed report using its documentId. Use get_report_status to learn the documentId once the report is DONE; this only works after completion. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and documentId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),documentId:z.string().min(1)})
  },async input=>toolResult(await runtime().reports.document(input.marketplaceId,input.documentId)));
  server.registerTool('get_report_job',{
    description:'Get the durable local job state (stored by this server) for a report you previously started. This is not an Amazon API call; use get_report_status for live Amazon processing state. Requires jobId (UUID). Read-only.',
    inputSchema:z.object({jobId:z.string().uuid()})
  },async input=>toolResult(await runtime().reports.job(input.jobId)));


  server.registerTool('seller_wallet_account',{
    description:'Fetch one Seller Wallet account by its accountId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and accountId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      accountId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().sellerWallet.getAccount(
    input.marketplaceId,input.accountId
  )));

  server.registerTool('seller_wallet_transaction',{
    description:'Fetch one Seller Wallet transaction by its transactionId. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and transactionId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      transactionId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().sellerWallet.getTransaction(
    input.marketplaceId,input.transactionId
  )));

}
