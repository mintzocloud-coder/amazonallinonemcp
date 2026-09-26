import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';

export function registerListingTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_listing',{
    description:'Fetch one seller listing by SKU: attributes, issues, offers, and fulfillment data. Use this only when you already have the SKU; use search_listings to FIND listings by status or SKU filters. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and sku; includedData is optional. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),includedData:z.array(z.string()).optional()
    })
  },async input=>toolResult(await runtime().listings.get(input.marketplaceId,input.sku,input.includedData)));

  server.registerTool('search_listings',{
    description:'Search the seller\'s listings by status or SKU filters to find candidates; ASIN (Amazon catalog product ID) vs SKU (your own seller inventory ID). Use this to FIND listings; use get_listing only when you already have the SKU. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); paginate with pageToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),pageSize:z.number().int().positive().optional(),
      pageToken:z.string().optional(),sku:z.string().optional(),status:z.string().optional(),issueLocale:z.string().optional()
    })
  },async input=>toolResult(await runtime().listings.search(input.marketplaceId,input)));

  server.registerTool('patch_listing',{
    description:'Partially update a listing with one or more JSON patches (add/replace/delete/merge ops on attribute paths). Use this for targeted field changes; use put_listing only to replace the entire listing. Defaults to VALIDATION_PREVIEW dry-run; a real write requires approved=true. Requires marketplaceId, sku, productType, and patches. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),productType:z.string().min(1),
      patches:z.array(z.object({
        op:z.enum(['add','replace','delete','merge']),path:z.string().min(1),value:z.array(z.unknown()).optional()
      })).min(1),
      validationPreview:z.boolean().optional(),approved:z.boolean().optional()
    })
  },async input=>toolResult(await runtime().listings.patch(input.marketplaceId,input.sku,input)));

  server.registerTool('put_listing',{
    description:'Replace a listing\'s full attribute set in one call. Use this only when you want a complete overwrite; use patch_listing for targeted field changes. Defaults to VALIDATION_PREVIEW dry-run; a real write requires approved=true. Requires marketplaceId, sku, productType, and attributes matching the product type schema. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),productType:z.string().min(1),
      attributes:z.record(z.unknown()),validationPreview:z.boolean().optional(),approved:z.boolean().optional()
    })
  },async input=>toolResult(await runtime().listings.put(input.marketplaceId,input.sku,input)));

  server.registerTool('delete_listing',{
    description:'Permanently delete a seller listing — high-risk, no undo. Use only when a listing must be removed entirely, never to hide or fix errors (use patch_listing instead). Requires marketplaceId and sku; issueLocale is optional and approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),issueLocale:z.string().optional(),approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().listings.delete(input.marketplaceId,input.sku,input.issueLocale,input.approved)));

  server.registerTool('get_listing_restrictions',{
    description:'Check whether an ASIN may be listed in a marketplace and which requirements or restrictions apply, including the current productType. Use this before creating a listing for a new or gated product, not to read an existing listing (use get_listing for that). Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and asin; conditionType, reasonLocale, productType are optional. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),asin:z.string().min(1),conditionType:z.string().optional(),
      reasonLocale:z.string().optional(),productType:z.string().optional()
    })
  },async input=>toolResult(await runtime().restrictions.get(input.marketplaceId,input)));

  server.registerTool('search_product_types',{
    description:'Search available product type definitions by keywords to find the right productType for a listing. Use this to FIND a product type; use get_product_type_definition only when you already have the productType. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),keywords:z.string().optional(),itemName:z.string().optional()})
  },async input=>toolResult(await runtime().productTypes.search(input.marketplaceId,input)));

  server.registerTool('get_product_type_definition',{
    description:'Fetch the enforced schema for a product type, used to validate listing attributes before a patch or put. Use this only when you already have the productType; use search_product_types to FIND one. Requires marketplaceId and productType; useCase (CREATE/UPDATE/REPLACE) is optional. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),productType:z.string().min(1),
      useCase:z.enum(['CREATE','UPDATE','REPLACE']).optional()
    })
  },async input=>toolResult(await runtime().productTypes.get(input.marketplaceId,input.productType,input.useCase)));

  server.registerTool('submit_json_listings_feed',{
    description:'Submit a bulk JSON listings feed to create or update many listings at once. Use this for bulk changes instead of looping patch_listing/put_listing calls; then check progress with get_feed and fetch results with get_feed_document. Requires marketplaceId and the JSON document; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),document:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().feeds.submitJsonListingsFeed(input.marketplaceId,input.document,input.approved)));

  server.registerTool('list_feeds',{
    description:'List submitted feeds by feed type, processing status, and date range to track bulk operations. Use this to FIND feeds; use get_feed only when you already have the feedId. Requires marketplaceId; feedTypes, processingStatuses, createdSince, createdUntil are optional; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),feedTypes:z.array(z.string()).optional(),marketplaceIds:z.array(z.string()).optional(),
      pageSize:z.number().int().positive().optional(),processingStatuses:z.array(z.string()).optional(),
      createdSince:z.string().optional(),createdUntil:z.string().optional(),nextToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().feeds.list(input.marketplaceId,input)));

  server.registerTool('get_feed',{
    description:'Get the processing status and details of one submitted feed. Use this only when you already have the feedId; use list_feeds to FIND feeds by filters. Requires marketplaceId and feedId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),feedId:z.string().min(1)})
  },async input=>toolResult(await runtime().feeds.getFeed(input.marketplaceId,input.feedId)));

  server.registerTool('cancel_feed',{
    description:'Cancel a submitted feed that is still IN_QUEUE, before Amazon starts processing it. Use this only to stop a pending feed; once processing begins it cannot be cancelled. Requires marketplaceId and feedId; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),feedId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().feeds.cancel(input.marketplaceId,input.feedId,input.approved)));

  server.registerTool('get_feed_document',{
    description:'Fetch a feed\'s processed result document metadata and download URL, showing per-item success or errors. Use this after get_feed reports the feed as done, not to check status (that is get_feed). Requires marketplaceId and documentId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),documentId:z.string().min(1)})
  },async input=>toolResult(await runtime().feeds.getFeedDocument(input.marketplaceId,input.documentId)));

  server.registerTool('start_json_listings_feed_job',{
    description:'Start a durable local job that wraps the JSON listings feed flow: submit, track, and retain the result across sessions. Use this instead of submit_json_listings_feed for resumable job state; check progress with refresh_json_listings_feed_job. Requires marketplaceId and the JSON document; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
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
    description:'Poll a durable JSON listings feed job and capture the result-feed document metadata when processing completes. Use this after start_json_listings_feed_job to check progress; it only reads job state and never submits anything. Requires the jobId UUID returned at job start. Read-only.',
    inputSchema:z.object({jobId:z.string().uuid()})
  },async input=>toolResult(await runtime().asyncJobs.refreshFeedJob(input.jobId)));

}
