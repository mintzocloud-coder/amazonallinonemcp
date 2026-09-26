import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';

export function registerListingTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_listing',{
    description:'Get a seller listing item with attributes/issues/offers/fulfillment data.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),includedData:z.array(z.string()).optional()
    })
  },async input=>toolResult(await runtime().listings.get(input.marketplaceId,input.sku,input.includedData)));

  server.registerTool('search_listings',{
    description:'Search seller listings with current status/SKU filters.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),pageSize:z.number().int().positive().optional(),
      pageToken:z.string().optional(),sku:z.string().optional(),status:z.string().optional(),issueLocale:z.string().optional()
    })
  },async input=>toolResult(await runtime().listings.search(input.marketplaceId,input)));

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

  server.registerTool('delete_listing',{
    description:'Delete a seller listing. High-risk and requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),issueLocale:z.string().optional(),approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().listings.delete(input.marketplaceId,input.sku,input.issueLocale,input.approved)));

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
    inputSchema:z.object({marketplaceId:z.string().min(1),document:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().feeds.submitJsonListingsFeed(input.marketplaceId,input.document,input.approved)));

  server.registerTool('list_feeds',{
    description:'List feeds with feed type/status/date filters.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),feedTypes:z.array(z.string()).optional(),marketplaceIds:z.array(z.string()).optional(),
      pageSize:z.number().int().positive().optional(),processingStatuses:z.array(z.string()).optional(),
      createdSince:z.string().optional(),createdUntil:z.string().optional(),nextToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().feeds.list(input.marketplaceId,input)));

  server.registerTool('get_feed',{
    description:'Get feed processing status.',
    inputSchema:z.object({marketplaceId:z.string().min(1),feedId:z.string().min(1)})
  },async input=>toolResult(await runtime().feeds.getFeed(input.marketplaceId,input.feedId)));

  server.registerTool('cancel_feed',{
    description:'Cancel an IN_QUEUE feed. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),feedId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().feeds.cancel(input.marketplaceId,input.feedId,input.approved)));

  server.registerTool('get_feed_document',{
    description:'Get processed feed document metadata/download URL.',
    inputSchema:z.object({marketplaceId:z.string().min(1),documentId:z.string().min(1)})
  },async input=>toolResult(await runtime().feeds.getFeedDocument(input.marketplaceId,input.documentId)));

  server.registerTool('start_json_listings_feed_job',{
    description:'Start a durable JSON_LISTINGS_FEED job. Requires one-time owner approval; returns local jobId + Amazon feedId.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      document:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().asyncJobs.startJsonListingsFeed(
    input.marketplaceId,
    input.document,
    input.approved
  )));

  server.registerTool('refresh_json_listings_feed_job',{
    description:'Refresh a durable JSON_LISTINGS_FEED job and capture result-feed document metadata when complete.',
    inputSchema:z.object({jobId:z.string().uuid()})
  },async input=>toolResult(await runtime().asyncJobs.refreshFeedJob(input.jobId)));

}
