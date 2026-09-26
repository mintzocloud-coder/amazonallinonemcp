import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';

export function registerListingTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('patch_listing',{
    description:'Patch a listing. VALIDATION_PREVIEW is default; real write requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),productType:z.string().min(1),
      patches:z.array(z.object({
        op:z.enum(['add','replace','delete','merge']),path:z.string().min(1),value:z.array(z.unknown()).optional()
      })).min(1),
      validationPreview:z.boolean().optional(),approved:z.boolean().optional()
    })
  },async input=>toolResult(await runtime().listings.patch(input.marketplaceId,input.sku,input)));

  server.registerTool('put_listing',{
    description:'Full listing replacement. VALIDATION_PREVIEW is default; real write requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),productType:z.string().min(1),
      attributes:z.record(z.unknown()),validationPreview:z.boolean().optional(),approved:z.boolean().optional()
    })
  },async input=>toolResult(await runtime().listings.put(input.marketplaceId,input.sku,input)));

  server.registerTool('get_listing_restrictions',{
    description:'Check listing restrictions, including current productType parameter.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),asin:z.string().min(1),conditionType:z.string().optional(),
      reasonLocale:z.string().optional(),productType:z.string().optional()
    })
  },async input=>toolResult(await runtime().restrictions.get(input.marketplaceId,input)));

  server.registerTool('search_product_types',{
    description:'Search Product Type Definitions.',
    inputSchema:z.object({marketplaceId:z.string().min(1),keywords:z.string().optional(),itemName:z.string().optional()})
  },async input=>toolResult(await runtime().productTypes.search(input.marketplaceId,input)));

  server.registerTool('get_product_type_definition',{
    description:'Get enforced Product Type Definition for listing validation.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),productType:z.string().min(1),
      useCase:z.enum(['CREATE','UPDATE','REPLACE']).optional()
    })
  },async input=>toolResult(await runtime().productTypes.get(input.marketplaceId,input.productType,input.useCase)));

  server.registerTool('submit_json_listings_feed',{
    description:'Upload and submit JSON_LISTINGS_FEED. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),document:z.unknown(),approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().feeds.submitJsonListingsFeed(input.marketplaceId,input.document,input.approved)));

  server.registerTool('get_feed',{
    description:'Get feed processing status.',
    inputSchema:z.object({marketplaceId:z.string().min(1),feedId:z.string().min(1)})
  },async input=>toolResult(await runtime().feeds.getFeed(input.marketplaceId,input.feedId)));
}
