import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';

export function registerFinanceTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('list_finance_transactions',{
    description:'List Finances API v2024-06-19 transactions.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),postedAfter:z.string().optional(),postedBefore:z.string().optional(),
      nextToken:z.string().optional(),transactionStatus:z.enum(['RELEASED','DEFERRED','DEFERRED_RELEASED']).optional(),
      relatedIdentifierName:z.string().optional(),relatedIdentifierValue:z.string().optional()
    })
  },async input=>toolResult(await runtime().finances.listTransactions(input.marketplaceId,input)));

  server.registerTool('get_invoice_headers',{
    description:'Get invoice headers using Finances Invoices API v2026-06-25.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),nextToken:z.string().optional(),
      fromIssueDate:z.string().optional(),toIssueDate:z.string().optional(),invoicesModifiedAfter:z.string().optional()
    })
  },async input=>toolResult(await runtime().invoices.getHeaders(input.marketplaceId,input)));

  server.registerTool('get_invoice',{
    description:'Get invoice details and line items using Finances Invoices API v2026-06-25.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),invoiceIdentifier:z.string().min(1),nextTokenForLineItems:z.string().optional()
    })
  },async input=>toolResult(await runtime().invoices.getInvoice(input.marketplaceId,input.invoiceIdentifier,input.nextTokenForLineItems)));

  server.registerTool('seller_wallet_accounts',{
    description:'List Amazon Seller Wallet accounts. Read only.',
    inputSchema:z.object({marketplaceId:z.string().min(1)})
  },async input=>toolResult(await runtime().sellerWallet.listAccounts(input.marketplaceId)));

  server.registerTool('seller_wallet_balance',{
    description:'Get Seller Wallet account balance. Read only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),accountId:z.string().min(1)})
  },async input=>toolResult(await runtime().sellerWallet.getBalance(input.marketplaceId,input.accountId)));

  server.registerTool('seller_wallet_transactions',{
    description:'List Seller Wallet account transactions. Read only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),accountId:z.string().min(1),nextPageToken:z.string().optional(),
      pageSize:z.number().int().positive().optional(),createdAfter:z.string().optional(),createdBefore:z.string().optional()
    })
  },async input=>toolResult(await runtime().sellerWallet.listTransactions(input.marketplaceId,input)));

  server.registerTool('list_reports',{
    description:'List Reports API report jobs.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),reportTypes:z.array(z.string()).min(1),processingStatuses:z.array(z.string()).optional(),
      marketplaceIds:z.array(z.string()).optional(),pageSize:z.number().int().positive().optional(),
      createdSince:z.string().optional(),createdUntil:z.string().optional(),nextToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().reports.list(input.marketplaceId,input)));

  server.registerTool('start_report',{
    description:'Start a Reports API job and return jobId/reportId without long polling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),reportType:z.string().min(1),dataStartTime:z.string().optional(),
      dataEndTime:z.string().optional(),reportOptions:z.record(z.string()).optional()
    })
  },async input=>toolResult(await runtime().reports.start(input.marketplaceId,input)));

  server.registerTool('get_report_status',{
    description:'Get Reports API processing status.',
    inputSchema:z.object({marketplaceId:z.string().min(1),reportId:z.string().min(1)})
  },async input=>toolResult(await runtime().reports.status(input.marketplaceId,input.reportId)));

  server.registerTool('cancel_report',{
    description:'Cancel an IN_QUEUE report. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),reportId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().reports.cancel(input.marketplaceId,input.reportId,input.approved)));

  server.registerTool('get_report_document',{
    description:'Get report document metadata/download URL after report completion.',
    inputSchema:z.object({marketplaceId:z.string().min(1),documentId:z.string().min(1)})
  },async input=>toolResult(await runtime().reports.document(input.marketplaceId,input.documentId)));
  server.registerTool('get_report_job',{
    description:'Get durable local job state for a previously started report; scoped to the authenticated seller.',
    inputSchema:z.object({jobId:z.string().uuid()})
  },async input=>toolResult(await runtime().reports.job(input.jobId)));


  server.registerTool('seller_wallet_account',{
    description:'Get one Seller Wallet account by accountId. Read only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      accountId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().sellerWallet.getAccount(
    input.marketplaceId,input.accountId
  )));

  server.registerTool('seller_wallet_transaction',{
    description:'Get one Seller Wallet transaction by transactionId. Read only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      transactionId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().sellerWallet.getTransaction(
    input.marketplaceId,input.transactionId
  )));

}
