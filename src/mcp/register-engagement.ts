import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';

export function registerEngagementTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_messaging_actions',{
    description:'Get Amazon-allowed buyer messaging actions for an order.',
    inputSchema:z.object({marketplaceId:z.string().min(1),amazonOrderId:z.string().min(1)})
  },async input=>toolResult(await runtime().messaging.getActionsForOrder(input.marketplaceId,input.amazonOrderId)));

  server.registerTool('send_messaging_action',{
    description:'Execute an Amazon-provided Messaging API action href. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),actionHref:z.string().min(1),body:z.unknown(),approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().messaging.sendAllowedAction(input.marketplaceId,input.actionHref,input.body,input.approved)));

  server.registerTool('get_solicitation_actions',{
    description:'Get available solicitation actions for an order.',
    inputSchema:z.object({marketplaceId:z.string().min(1),amazonOrderId:z.string().min(1)})
  },async input=>toolResult(await runtime().solicitations.getActionsForOrder(input.marketplaceId,input.amazonOrderId)));

  server.registerTool('send_solicitation_action',{
    description:'Execute an Amazon-provided solicitation action. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),actionHref:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().solicitations.sendAllowedAction(input.marketplaceId,input.actionHref,input.approved)));

  server.registerTool('search_aplus_content',{
    description:'Search A+ Content documents.',
    inputSchema:z.object({marketplaceId:z.string().min(1),pageToken:z.string().optional()})
  },async input=>toolResult(await runtime().aplus.search(input.marketplaceId,input.pageToken)));

  server.registerTool('create_aplus_content',{
    description:'Create A+ Content document. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().aplus.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('create_data_kiosk_query',{
    description:'Create a Data Kiosk GraphQL query.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.string().min(1)})
  },async input=>toolResult(await runtime().dataKiosk.create(input.marketplaceId,input.query)));

  server.registerTool('list_replenishment_offer_metrics',{
    description:'Get Subscribe & Save/Replenishment offer metrics.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown()})
  },async input=>toolResult(await runtime().replenishment.listOfferMetrics(input.marketplaceId,input.body)));
}
