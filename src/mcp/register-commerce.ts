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
    description:'Search the seller\'s Amazon orders by date range or last-updated window. Use this to FIND orders by filters; use get_order only when you already have the orderId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); dates in ISO 8601, e.g. 2026-09-01T00:00:00Z. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),createdAfter:z.string().optional(),createdBefore:z.string().optional(),
      lastUpdatedAfter:z.string().optional(),lastUpdatedBefore:z.string().optional(),
      paginationToken:z.string().optional(),maxResultsPerPage:z.number().int().positive().optional(),
      includedData:included
    })
  },async input=>toolResult(await runtime().orders.search(input.marketplaceId,input)));

  server.registerTool('get_order',{
    description:'Fetch one Amazon order\'s full details by its orderId. Use the search tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and orderId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),orderId:z.string().min(1),includedData:included})
  },async input=>toolResult(await runtime().orders.get(input.marketplaceId,input.orderId,input.includedData)));

  server.registerTool('search_catalog',{
    description:'Search Amazon\'s product catalog by keywords or identifiers like UPC or EAN. Use this to FIND products; use get_catalog_item only when you already have the ASIN. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),keywords:z.string().optional(),
      identifiers:z.array(z.string()).optional(),identifiersType:z.string().optional(),pageToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().catalog.search(input.marketplaceId,input)));

  server.registerTool('get_catalog_item',{
    description:'Fetch one catalog product\'s full details by its ASIN. ASIN (Amazon catalog product ID) vs SKU (your own seller inventory ID). Use the search tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and asin. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1)})
  },async input=>toolResult(await runtime().catalog.get(input.marketplaceId,input.asin)));

  server.registerTool('get_inventory_summaries',{
    description:'Get FBA inventory stock levels, optionally filtered to specific sellerSkus. ASIN (Amazon catalog product ID) vs SKU (your own seller inventory ID): this tool filters by SKU. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); paginate with nextToken. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),sellerSkus:z.array(z.string()).optional(),nextToken:z.string().optional()})
  },async input=>toolResult(await runtime().inventory.getSummaries(input.marketplaceId,input)));

  server.registerTool('get_sales_metrics',{
    description:'Get order metrics like unit counts and order counts for a date range and granularity of Hour, Day, Week, Month, or Total. Differs from get_inventory_summaries, which reports stock levels, not sales. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); start and end dates in ISO 8601, e.g. 2026-09-01T00:00:00Z; optionally filter by asin or sku. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),start:z.string(),end:z.string(),
      granularity:z.enum(['Hour','Day','Week','Month','Total']),asin:z.string().optional(),sku:z.string().optional()
    })
  },async input=>toolResult(await runtime().sales.getOrderMetrics(input.marketplaceId,input)));

  server.registerTool('get_competitive_summary',{
    description:'Get competitive pricing details such as Buy Box price and competing offers for up to 20 ASINs at once. ASIN (Amazon catalog product ID) vs SKU (your own seller inventory ID): pass catalog ASINs here. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asins:z.array(z.string()).min(1).max(20)})
  },async input=>toolResult(await runtime().pricing.competitiveSummary(input.marketplaceId,input.asins)));

  server.registerTool('estimate_fees_for_sku',{
    description:'Estimate Amazon referral and fulfillment fees for one of your own SKUs at a given price. ASIN (Amazon catalog product ID) vs SKU (your own seller inventory ID): use estimate_fees_for_asin for catalog ASINs and estimate_fees_batch for many at once. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), sku, and a body with the listing price. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),sku:z.string().min(1),body:feesEstimateRequestSchema})
  },async input=>toolResult(await runtime().fees.forSku(input.marketplaceId,input.sku,input.body)));

  server.registerTool('estimate_fees_for_asin',{
    description:'Estimate Amazon referral and fulfillment fees for a catalog ASIN at a given price. ASIN (Amazon catalog product ID) vs SKU (your own seller inventory ID): use estimate_fees_for_sku for your own SKUs and estimate_fees_batch for many at once. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), asin, and a body with the listing price. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1),body:feesEstimateRequestSchema})
  },async input=>toolResult(await runtime().fees.forAsin(input.marketplaceId,input.asin,input.body)));

  server.registerTool('estimate_fees_batch',{
    description:'Estimate Amazon fees for many products in one call, mixing ASIN and SellerSKU identifiers. Use this instead of estimate_fees_for_sku or estimate_fees_for_asin when pricing several products at once. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and a body listing each item with IdType ASIN or SellerSKU, IdValue, and price. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:feesEstimateBatchSchema})
  },async input=>toolResult(await runtime().fees.batch(input.marketplaceId,input.body)));

  server.registerTool('get_item_review_topics',{
    description:'Get the positive and negative review topics buyers mention for one ASIN, e.g. what they praise or complain about. Use this for one ASIN\'s topics; use get_browse_node_review_topics for category-level topics and get_item_review_trends for the six-month trend. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and asin; optionally sortBy MENTIONS or STAR_RATING_IMPACT. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),asin:z.string().min(1),
      sortBy:z.enum(['MENTIONS','STAR_RATING_IMPACT']).optional()
    })
  },async input=>toolResult(await runtime().customerFeedback.itemTopics(input.marketplaceId,input.asin,input.sortBy)));

  server.registerTool('get_item_review_trends',{
    description:'Get the six-month review trend for one ASIN, e.g. how mentions or ratings moved over time. Use this for one ASIN\'s trend; use get_item_review_topics for praise/complaint topics and get_browse_node_review_trends for category-level trends. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and asin. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1)})
  },async input=>toolResult(await runtime().customerFeedback.itemTrends(input.marketplaceId,input.asin)));

  server.registerTool('get_browse_node_review_topics',{
    description:'Get positive and negative review topics aggregated across a whole product category (browse node), not one ASIN. Use this for category-level topics; use get_item_review_topics for a single ASIN and get_browse_node_review_trends for the category six-month trend. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and browseNodeId; optionally sortBy MENTIONS or STAR_RATING_IMPACT. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),browseNodeId:z.string().min(1),
      sortBy:z.enum(['MENTIONS','STAR_RATING_IMPACT']).optional()
    })
  },async input=>toolResult(await runtime().customerFeedback.browseNodeTopics(input.marketplaceId,input.browseNodeId,input.sortBy)));

  server.registerTool('get_browse_node_review_trends',{
    description:'Get the six-month review trend aggregated across a whole product category (browse node), not one ASIN. Use this for category-level trends; use get_browse_node_review_topics for category topics and get_item_review_trends for a single ASIN. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and browseNodeId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),browseNodeId:z.string().min(1)})
  },async input=>toolResult(await runtime().customerFeedback.browseNodeTrends(input.marketplaceId,input.browseNodeId)));

  server.registerTool('get_marketplace_participations',{
    description:'List the Amazon marketplaces the seller account participates in, e.g. amazon.com and amazon.in. Use this to discover which marketplaces to query; use get_seller_account for the account\'s own profile details. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1)})
  },async input=>toolResult(await runtime().sellers.getMarketplaceParticipations(input.marketplaceId)));

  server.registerTool('get_seller_account',{
    description:'Get the seller account\'s own profile and status information. Use this for account details; use get_marketplace_participations to list which marketplaces the account sells in. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1)})
  },async input=>toolResult(await runtime().sellers.getAccount(input.marketplaceId)));
}
