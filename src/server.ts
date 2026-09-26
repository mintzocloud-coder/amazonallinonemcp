import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createRuntime } from './runtime.js';

function textResult(value: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
    structuredContent: value && typeof value === 'object' ? value as Record<string, unknown> : { value }
  };
}

export async function startMcpServer(): Promise<void> {
  const runtime = createRuntime();
  const server = new McpServer({ name: 'amazonallinonemcp', version: '0.1.0' });

  server.registerTool('search_orders', {
    description: 'Search orders using Orders API v2026-01-01.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      createdAfter: z.string().optional(),
      createdBefore: z.string().optional(),
      lastUpdatedAfter: z.string().optional(),
      lastUpdatedBefore: z.string().optional(),
      paginationToken: z.string().optional(),
      maxResultsPerPage: z.number().int().positive().optional(),
      includedData: z.array(z.enum([
        'BUYER','RECIPIENT','FULFILLMENT','PROCEEDS','EXPENSE',
        'PROMOTION','CANCELLATION','PACKAGES','TAX','PAYMENT'
      ])).optional()
    })
  }, async input => textResult(await runtime.orders.search(input.marketplaceId, input)));

  server.registerTool('get_order', {
    description: 'Get a single order using Orders API v2026-01-01.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      orderId: z.string().min(1),
      includedData: z.array(z.enum([
        'BUYER','RECIPIENT','FULFILLMENT','PROCEEDS','EXPENSE',
        'PROMOTION','CANCELLATION','PACKAGES','TAX','PAYMENT'
      ])).optional()
    })
  }, async input => textResult(await runtime.orders.get(input.marketplaceId, input.orderId, input.includedData)));

  server.registerTool('list_finance_transactions', {
    description: 'List finance transactions using Finances API v2024-06-19.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      postedAfter: z.string().optional(),
      postedBefore: z.string().optional(),
      nextToken: z.string().optional(),
      transactionStatus: z.enum(['RELEASED','DEFERRED','DEFERRED_RELEASED']).optional(),
      relatedIdentifierName: z.string().optional(),
      relatedIdentifierValue: z.string().optional()
    })
  }, async input => textResult(await runtime.finances.listTransactions(input.marketplaceId, input)));

  server.registerTool('patch_listing', {
    description: 'Patch a listing. Defaults to VALIDATION_PREVIEW; real writes require approved=true.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      sku: z.string().min(1),
      productType: z.string().min(1),
      patches: z.array(z.object({
        op: z.enum(['add','replace','delete','merge']),
        path: z.string().min(1),
        value: z.array(z.unknown()).optional()
      })).min(1),
      validationPreview: z.boolean().optional(),
      approved: z.boolean().optional()
    })
  }, async input => textResult(await runtime.listings.patch(input.marketplaceId, input.sku, input)));

  server.registerTool('put_listing', {
    description: 'Full listing replacement. Defaults to VALIDATION_PREVIEW; real writes require approved=true.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      sku: z.string().min(1),
      productType: z.string().min(1),
      attributes: z.record(z.unknown()),
      validationPreview: z.boolean().optional(),
      approved: z.boolean().optional()
    })
  }, async input => textResult(await runtime.listings.put(input.marketplaceId, input.sku, input)));

  server.registerTool('search_catalog', {
    description: 'Search Catalog Items API v2022-04-01.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      keywords: z.string().optional(),
      identifiers: z.array(z.string()).optional(),
      identifiersType: z.string().optional(),
      pageToken: z.string().optional()
    })
  }, async input => textResult(await runtime.catalog.search(input.marketplaceId, input)));

  server.registerTool('get_inventory_summaries', {
    description: 'Get FBA inventory summaries.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      sellerSkus: z.array(z.string()).optional(),
      nextToken: z.string().optional()
    })
  }, async input => textResult(await runtime.inventory.getSummaries(input.marketplaceId, input)));

  server.registerTool('get_listing_restrictions', {
    description: 'Get listing restrictions including productType-aware restriction checks.',
    inputSchema: z.object({
      marketplaceId: z.string().min(1),
      asin: z.string().min(1),
      conditionType: z.string().optional(),
      reasonLocale: z.string().optional(),
      productType: z.string().optional()
    })
  }, async input => textResult(await runtime.restrictions.get(input.marketplaceId, input)));

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
