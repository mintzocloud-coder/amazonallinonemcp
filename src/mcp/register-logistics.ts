import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';

export function registerLogisticsTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_fba_inbound_eligibility',{
    description:'Check FBA inbound or commingling eligibility before creating inbound plans.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1),program:z.enum(['INBOUND','COMMINGLING'])})
  },async input=>toolResult(await runtime().fbaInboundEligibility.getItemEligibilityPreview(input.marketplaceId,input)));

  server.registerTool('list_inbound_plans',{
    description:'List FBA inbound plans (v2024-03-20).',
    inputSchema:z.object({marketplaceId:z.string().min(1),pageSize:z.number().int().positive().optional(),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.list(input.marketplaceId,input.pageSize,input.paginationToken)));

  server.registerTool('create_inbound_plan',{
    description:'Create FBA inbound plan. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('get_fulfillment_preview',{
    description:'Get MCF fulfillment preview.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown()})
  },async input=>toolResult(await runtime().fulfillmentOutbound.preview(input.marketplaceId,input.body)));

  server.registerTool('create_fulfillment_order',{
    description:'Create MCF fulfillment order. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fulfillmentOutbound.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('shipping_get_rates',{
    description:'Get Amazon Shipping v2 rates.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getRates(input.marketplaceId,input.body,input.shippingBusinessId)));

  server.registerTool('shipping_purchase_shipment',{
    description:'Purchase Amazon Shipping v2 shipment. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true),shippingBusinessId:z.string().optional()
    })
  },async input=>toolResult(await runtime().shipping.purchaseShipment(input.marketplaceId,input.body,input.approved,input.shippingBusinessId)));

  server.registerTool('easy_ship_create_scheduled_package',{
    description:'Create an Easy Ship scheduled package. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().easyShip.createScheduledPackage(input.marketplaceId,input.body,input.approved)));

  server.registerTool('list_awd_inventory',{
    description:'List AWD inventory.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().optional(),sortOrder:z.enum(['ASCENDING','DESCENDING']).optional(),
      details:z.enum(['SHOW','HIDE']).optional(),nextToken:z.string().optional(),maxResults:z.number().int().positive().optional()
    })
  },async input=>toolResult(await runtime().awd.listInventory(input.marketplaceId,input)));

  server.registerTool('list_supply_sources',{
    description:'List Supply Sources.',
    inputSchema:z.object({marketplaceId:z.string().min(1),nextPageToken:z.string().optional(),pageSize:z.number().int().positive().optional()})
  },async input=>toolResult(await runtime().supplySources.list(input.marketplaceId,input.nextPageToken,input.pageSize)));
}
