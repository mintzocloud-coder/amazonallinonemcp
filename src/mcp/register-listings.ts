import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { guardToolHandler } from './result.js';

export function registerListingTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_listing',{
    description:'Fetch one seller listing by SKU: attributes, issues, offers, and fulfillment data. Use this only when you already have the SKU; use search_listings to FIND listings by status or SKU filters. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and sku; includedData is optional. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),includedData:z.array(z.string()).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get listing' }
  },input=>guardToolHandler(async () => await runtime().listings.get(input.marketplaceId,input.sku,input.includedData)));

  server.registerTool('search_listings',{
    description:'Search the seller\'s listings by status or SKU filters to find candidates; ASIN (Amazon catalog product ID) vs SKU (your own seller inventory ID). Use this to FIND listings; use get_listing only when you already have the SKU. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); paginate with pageToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),pageSize:z.number().int().positive().optional(),
      pageToken:z.string().optional(),sku:z.string().optional(),status:z.string().optional(),issueLocale:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Search listings' }
  },input=>guardToolHandler(async () => await runtime().listings.search(input.marketplaceId,input)));

  server.registerTool('patch_listing',{
    description:'Partially update a listing with one or more JSON patches (add/replace/delete/merge ops on attribute paths). Use this for targeted field changes; use put_listing only to replace the entire listing. Defaults to VALIDATION_PREVIEW dry-run; a real write requires approved=true. Requires marketplaceId, sku, productType, and patches. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),productType:z.string().min(1),
      patches:z.array(z.object({
        op:z.enum(['add','replace','delete','merge']),path:z.string().min(1),value:z.array(z.unknown()).optional()
      })).min(1),
      validationPreview:z.boolean().optional(),approved:z.boolean().optional()
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Patch listing' }
  },input=>guardToolHandler(async () => await runtime().listings.patch(input.marketplaceId,input.sku,input)));

  server.registerTool('put_listing',{
    description:'Replace a listing\'s full attribute set in one call. Use this only when you want a complete overwrite; use patch_listing for targeted field changes. Defaults to VALIDATION_PREVIEW dry-run; a real write requires approved=true. Requires marketplaceId, sku, productType, and attributes matching the product type schema. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),productType:z.string().min(1),
      attributes:z.record(z.unknown()),validationPreview:z.boolean().optional(),approved:z.boolean().optional()
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Put listing' }
  },input=>guardToolHandler(async () => await runtime().listings.put(input.marketplaceId,input.sku,input)));

  server.registerTool('delete_listing',{
    description:'Permanently delete a seller listing — high-risk, no undo. Use only when a listing must be removed entirely, never to hide or fix errors (use patch_listing instead). Requires marketplaceId and sku; issueLocale is optional and approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().min(1),issueLocale:z.string().optional(),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Delete listing' }
  },input=>guardToolHandler(async () => await runtime().listings.delete(input.marketplaceId,input.sku,input.issueLocale,input.approved)));

  server.registerTool('get_listing_restrictions',{
    description:'Check whether an ASIN may be listed in a marketplace and which requirements or restrictions apply, including the current productType. Use this before creating a listing for a new or gated product, not to read an existing listing (use get_listing for that). Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and asin; conditionType, reasonLocale, productType are optional. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),asin:z.string().min(1),conditionType:z.string().optional(),
      reasonLocale:z.string().optional(),productType:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get listing restrictions' }
  },input=>guardToolHandler(async () => await runtime().restrictions.get(input.marketplaceId,input)));

  server.registerTool('search_product_types',{
    description:'Search available product type definitions by keywords to find the right productType for a listing. Use this to FIND a product type; use get_product_type_definition only when you already have the productType. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),keywords:z.string().optional(),itemName:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Search product types' }
  },input=>guardToolHandler(async () => await runtime().productTypes.search(input.marketplaceId,input)));

  server.registerTool('get_product_type_definition',{
    description:'Fetch the enforced schema for a product type, used to validate listing attributes before a patch or put. Use this only when you already have the productType; use search_product_types to FIND one. Requires marketplaceId and productType; useCase (CREATE/UPDATE/REPLACE) is optional. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),productType:z.string().min(1),
      useCase:z.enum(['CREATE','UPDATE','REPLACE']).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get product type definition' }
  },input=>guardToolHandler(async () => await runtime().productTypes.get(input.marketplaceId,input.productType,input.useCase)));

  server.registerTool('submit_json_listings_feed',{
    description:'Submit a bulk JSON listings feed to create or update many listings at once. Use this ONLY for JSON_LISTINGS_FEED; use create_feed for any other feed type (e.g. POST_INVENTORY_AVAILABILITY_DATA, POST_PRODUCT_PRICING_DATA, POST_ORDER_FULFILLMENT_DATA, POST_PRODUCT_DATA, POST_PRODUCT_IMAGE_DATA). Use this for bulk changes instead of looping patch_listing/put_listing calls; then check progress with get_feed and fetch results with get_feed_document. Requires marketplaceId and the JSON document; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),document:z.unknown(),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Submit json listings feed' }
  },input=>guardToolHandler(async () => await runtime().feeds.submitJsonListingsFeed(input.marketplaceId,input.document,input.approved)));

  server.registerTool('create_feed_document',{
    description:'Create a feed document to get a presigned upload URL and headers for uploading feed content. Use this as the setup step before create_feed: upload your feed file to the returned URL with the returned headers. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and contentType (e.g. application/json; charset=UTF-8, text/tab-separated-values; charset=UTF-8); approved must be true. Mutating: creates an Amazon feed document. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),contentType:z.string().min(1),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create feed document' }
  },input=>guardToolHandler(async () => await runtime().feeds.createFeedDocument(input.marketplaceId,input,input.approved)));

  server.registerTool('create_feed',{
    description:'Submit any non-JSON-listings feed type — e.g. POST_INVENTORY_AVAILABILITY_DATA, POST_PRODUCT_PRICING_DATA, POST_ORDER_FULFILLMENT_DATA, POST_PRODUCT_DATA, POST_PRODUCT_IMAGE_DATA, POST_FLAT_FILE_LISTINGS_DATA — using an uploaded feed document. Use this for any non-JSON-listings feed type; use submit_json_listings_feed only for JSON_LISTINGS_FEED. Requires marketplaceId, feedType, and inputFeedDocumentId from create_feed_document; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),feedType:z.string().min(1),inputFeedDocumentId:z.string().min(1),
      marketplaceIds:z.array(z.string()).optional(),feedOptions:z.record(z.string()).optional(),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create feed' }
  },input=>guardToolHandler(async () => await runtime().feeds.createFeed(input.marketplaceId,input,input.approved)));

  server.registerTool('list_feeds',{
    description:'List submitted feeds by feed type, processing status, and date range to track bulk operations. Use this to FIND feeds; use get_feed only when you already have the feedId. Requires marketplaceId; feedTypes, processingStatuses, createdSince, createdUntil are optional; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),feedTypes:z.array(z.string()).optional(),marketplaceIds:z.array(z.string()).optional(),
      pageSize:z.number().int().positive().optional(),processingStatuses:z.array(z.string()).optional(),
      createdSince:z.string().optional(),createdUntil:z.string().optional(),nextToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List feeds' }
  },input=>guardToolHandler(async () => await runtime().feeds.list(input.marketplaceId,input)));

  server.registerTool('get_feed',{
    description:'Get the processing status and details of one submitted feed. Use this only when you already have the feedId; use list_feeds to FIND feeds by filters. Requires marketplaceId and feedId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),feedId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get feed' }
  },input=>guardToolHandler(async () => await runtime().feeds.getFeed(input.marketplaceId,input.feedId)));

  server.registerTool('cancel_feed',{
    description:'Cancel a submitted feed that is still IN_QUEUE, before Amazon starts processing it. Use this only to stop a pending feed; once processing begins it cannot be cancelled. Requires marketplaceId and feedId; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),feedId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Cancel feed' }
  },input=>guardToolHandler(async () => await runtime().feeds.cancel(input.marketplaceId,input.feedId,input.approved)));

  server.registerTool('get_feed_document',{
    description:'Fetch a feed\'s processed result document metadata and download URL, showing per-item success or errors. Use this after get_feed reports the feed as done, not to check status (that is get_feed). Requires marketplaceId and documentId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),documentId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get feed document' }
  },input=>guardToolHandler(async () => await runtime().feeds.getFeedDocument(input.marketplaceId,input.documentId)));

  server.registerTool('start_json_listings_feed_job',{
    description:'Start a durable local job that wraps the JSON listings feed flow: submit, track, and retain the result across sessions. Use this instead of submit_json_listings_feed for resumable job state; check progress with refresh_json_listings_feed_job. Requires marketplaceId and the JSON document; approved must be true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      document:z.unknown(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Start json listings feed job' }
  },input=>guardToolHandler(async () => await runtime().asyncJobs.startJsonListingsFeed(
    input.marketplaceId,
    input.document,
    input.approved
  )));

  server.registerTool('refresh_json_listings_feed_job',{
    description:'Poll a durable JSON listings feed job and capture the result-feed document metadata when processing completes. Use this after start_json_listings_feed_job to check progress; it only reads job state and never submits anything. Requires the jobId UUID returned at job start. Read-only.',
    inputSchema:z.object({jobId:z.string().uuid()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Refresh json listings feed job' }
  },input=>guardToolHandler(async () => await runtime().asyncJobs.refreshFeedJob(input.jobId)));

}
