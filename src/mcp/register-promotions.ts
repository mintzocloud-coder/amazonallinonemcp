import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { guardToolHandler } from './result.js';

const promotionStatus=z.enum([
  'PROCESSING','UPCOMING','RUNNING','EXPIRED','FAILED','CANCELLING','CANCELLED'
]);
const promotionType=z.enum([
  'BASKET_BUILDING','DEAL','PRICE_DISCOUNT','COUPON'
]);
const promotionRevision=z.enum(['LATEST','PUBLISHED','ANY']);
const searchIncludedData=z.enum(['ISSUES','CUSTOMER_SEGMENTS']);
const getIncludedData=z.enum(['ISSUES','SELECTION','CUSTOMER_SEGMENTS']);
const selectionIncludedData=z.enum(['ISSUES']);

export function registerPromotionsTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('search_promotions',{
    description:'Search the seller\'s promotions with filters for status, promotion type, ASIN/SKU, and date ranges. Use this to FIND promotions; use get_promotion only when you already have the promotionId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); statuses PROCESSING, UPCOMING, RUNNING, EXPIRED, FAILED, CANCELLING, CANCELLED; promotionTypes DEAL, COUPON, PRICE_DISCOUNT, BASKET_BUILDING; dates in ISO 8601; paginate with paginationToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),locale:z.string().optional(),
      statuses:z.array(promotionStatus).optional(),
      asins:z.array(z.string()).optional(),skus:z.array(z.string()).optional(),
      promotionTypes:z.array(promotionType).optional(),
      startDateBefore:z.string().optional(),startDateAfter:z.string().optional(),
      endDateBefore:z.string().optional(),endDateAfter:z.string().optional(),
      updateDateAfter:z.string().optional(),updateDateBefore:z.string().optional(),
      paginationToken:z.string().optional(),revision:promotionRevision.optional(),
      limit:z.number().int().positive().max(100).optional(),
      includedData:z.array(searchIncludedData).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Search promotions' }
  },input=>guardToolHandler(async () => await runtime().promotions.search(input.marketplaceId,input)));

  server.registerTool('get_promotion',{
    description:'Retrieve full details of one promotion: revisions, budgets, discounts, benefits, and validation issues. Use this only when you already have the promotionId; use search_promotions to FIND promotions. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and promotionId; includedData may be ISSUES, SELECTION, CUSTOMER_SEGMENTS; locale format en_US. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),promotionId:z.string().min(1),
      includedData:z.array(getIncludedData).optional(),locale:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get promotion' }
  },input=>guardToolHandler(async () => await runtime().promotions.get(input.marketplaceId,input.promotionId,input)));

  server.registerTool('get_promotion_selection',{
    description:'Retrieve up to 100 product items in one promotion item selection. Use this after get_promotion to inspect the items a promotion applies to; catalog-type selections are not supported. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), promotionId, selectionId, and revisionId from the get_promotion response; paginate with paginationToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),promotionId:z.string().min(1),selectionId:z.string().min(1),
      revisionId:z.number().int().positive(),locale:z.string().optional(),
      paginationToken:z.string().optional(),limit:z.number().int().positive().max(100).optional(),
      includedData:z.array(selectionIncludedData).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get promotion selection' }
  },input=>guardToolHandler(async () => await runtime().promotions.getSelection(
    input.marketplaceId,input.promotionId,input.selectionId,input.revisionId,input
  )));
}
