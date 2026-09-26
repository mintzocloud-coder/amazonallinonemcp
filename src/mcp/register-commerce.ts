import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';
import {
  feesEstimateRequestSchema,
  feesEstimateBatchSchema
} from './schemas/product-fees.js';

export function registerCommerceTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  const included=z.array(z.enum([
    'BUYER','RECIPIENT','FULFILLMENT','PROCEEDS','EXPENSE',
    'PROMOTION','CANCELLATION','PACKAGES','TAX','PAYMENT'
  ])).optional();

  server.registerTool('search_orders',{
    description:'Search orders with Orders API v2026-01-01.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),createdAfter:z.string().optional(),createdBefore:z.string().optional(),
      lastUpdatedAfter:z.string().optional(),lastUpdatedBefore:z.string().optional(),
      paginationToken:z.string().optional(),maxResultsPerPage:z.number().int().positive().optional(),
      includedData:included
    })
  },async input=>toolResult(await runtime().orders.search(input.marketplaceId,input)));

  server.registerTool('get_order',{
    description:'Get one order using Orders API v2026-01-01.',
    inputSchema:z.object({marketplaceId:z.string().min(1),orderId:z.string().min(1),includedData:included})
  },async input=>toolResult(await runtime().orders.get(input.marketplaceId,input.orderId,input.includedData)));

  server.registerTool('search_catalog',{
    description:'Search Catalog Items API v2022-04-01.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),keywords:z.string().optional(),
      identifiers:z.array(z.string()).optional(),identifiersType:z.string().optional(),pageToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().catalog.search(input.marketplaceId,input)));

  server.registerTool('get_catalog_item',{
    description:'Get a Catalog Item by ASIN.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1)})
  },async input=>toolResult(await runtime().catalog.get(input.marketplaceId,input.asin)));

  server.registerTool('get_inventory_summaries',{
    description:'Get FBA inventory summaries.',
    inputSchema:z.object({marketplaceId:z.string().min(1),sellerSkus:z.array(z.string()).optional(),nextToken:z.string().optional()})
  },async input=>toolResult(await runtime().inventory.getSummaries(input.marketplaceId,input)));

  server.registerTool('get_sales_metrics',{
    description:'Get Sales API order metrics.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),start:z.string(),end:z.string(),
      granularity:z.enum(['Hour','Day','Week','Month','Total']),asin:z.string().optional(),sku:z.string().optional()
    })
  },async input=>toolResult(await runtime().sales.getOrderMetrics(input.marketplaceId,input)));

  server.registerTool('get_competitive_summary',{
    description:'Get Product Pricing competitive summary for up to 20 ASINs.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asins:z.array(z.string()).min(1).max(20)})
  },async input=>toolResult(await runtime().pricing.competitiveSummary(input.marketplaceId,input.asins)));

  server.registerTool('estimate_fees_for_sku',{
    description:'Get Product Fees API estimate for a seller SKU.',
    inputSchema:z.object({marketplaceId:z.string().min(1),sku:z.string().min(1),body:feesEstimateRequestSchema})
  },async input=>toolResult(await runtime().fees.forSku(input.marketplaceId,input.sku,input.body)));

  server.registerTool('estimate_fees_for_asin',{
    description:'Get Product Fees API estimate for an ASIN.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1),body:feesEstimateRequestSchema})
  },async input=>toolResult(await runtime().fees.forAsin(input.marketplaceId,input.asin,input.body)));

  server.registerTool('estimate_fees_batch',{
    description:'Batch Product Fees API estimates.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:feesEstimateBatchSchema})
  },async input=>toolResult(await runtime().fees.batch(input.marketplaceId,input.body)));

  server.registerTool('get_item_review_topics',{
    description:'Get Customer Feedback API 2024 positive/negative review topics for an ASIN.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),asin:z.string().min(1),
      sortBy:z.enum(['MENTIONS','STAR_RATING_IMPACT']).optional()
    })
  },async input=>toolResult(await runtime().customerFeedback.itemTopics(input.marketplaceId,input.asin,input.sortBy)));

  server.registerTool('get_item_review_trends',{
    description:'Get six-month Customer Feedback review trends for an ASIN.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1)})
  },async input=>toolResult(await runtime().customerFeedback.itemTrends(input.marketplaceId,input.asin)));

  server.registerTool('get_browse_node_review_topics',{
    description:'Get Customer Feedback review topics for a browse node.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),browseNodeId:z.string().min(1),
      sortBy:z.enum(['MENTIONS','STAR_RATING_IMPACT']).optional()
    })
  },async input=>toolResult(await runtime().customerFeedback.browseNodeTopics(input.marketplaceId,input.browseNodeId,input.sortBy)));

  server.registerTool('get_browse_node_review_trends',{
    description:'Get six-month Customer Feedback review trends for a browse node.',
    inputSchema:z.object({marketplaceId:z.string().min(1),browseNodeId:z.string().min(1)})
  },async input=>toolResult(await runtime().customerFeedback.browseNodeTrends(input.marketplaceId,input.browseNodeId)));

  server.registerTool('get_marketplace_participations',{
    description:'Get seller marketplace participations.',
    inputSchema:z.object({marketplaceId:z.string().min(1)})
  },async input=>toolResult(await runtime().sellers.getMarketplaceParticipations(input.marketplaceId)));

  server.registerTool('get_seller_account',{
    description:'Get seller account information.',
    inputSchema:z.object({marketplaceId:z.string().min(1)})
  },async input=>toolResult(await runtime().sellers.getAccount(input.marketplaceId)));
}
