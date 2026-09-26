import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';
import { aplusContentDocumentBodySchema } from './schemas/aplus.js';
import {
  replenishmentOfferMetricsBodySchema,
  replenishmentPartnerMetricsBodySchema
} from './schemas/replenishment.js';
import {
  notificationDestinationBodySchema
} from './schemas/notifications.js';
import {
  messagingGenericBodySchema
} from '../domains/messaging-contracts.js';

export function registerEngagementTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_messaging_actions',{
    description:'Get Amazon-allowed buyer messaging actions for an order.',
    inputSchema:z.object({marketplaceId:z.string().min(1),amazonOrderId:z.string().min(1)})
  },async input=>toolResult(await runtime().messaging.getActionsForOrder(input.marketplaceId,input.amazonOrderId)));

  server.registerTool('send_messaging_action',{
    description:'Execute an Amazon-provided Messaging API action href. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      actionHref:z.string().min(1),
      body:messagingGenericBodySchema,
      approved:z.literal(true)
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
    inputSchema:z.object({marketplaceId:z.string().min(1),body:aplusContentDocumentBodySchema,approved:z.literal(true)})
  },async input=>toolResult(await runtime().aplus.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('create_data_kiosk_query',{
    description:'Create a Data Kiosk GraphQL query.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.string().min(1)})
  },async input=>toolResult(await runtime().dataKiosk.create(input.marketplaceId,input.query)));

  server.registerTool('list_replenishment_offer_metrics',{
    description:'Get Subscribe & Save/Replenishment offer metrics with the official request schema.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:replenishmentOfferMetricsBodySchema
    })
  },async input=>toolResult(await runtime().replenishment.listOfferMetrics(input.marketplaceId,input.body)));
  server.registerTool('list_notification_subscriptions',{
    description:'List subscriptions for one notification type, including filter-expression variants.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),notificationType:z.string().min(1),payloadVersion:z.string().optional(),
      pageSize:z.number().int().min(30).max(100).optional(),nextToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().notificationSubscriptions.list(input.marketplaceId,input)));

  server.registerTool('get_notification_subscription',{
    description:'Get the subscription for a notification type/payload version.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),notificationType:z.string().min(1),payloadVersion:z.string().optional()
    })
  },async input=>toolResult(await runtime().notificationSubscriptions.get(input.marketplaceId,input.notificationType,input.payloadVersion)));

  server.registerTool('create_notification_subscription',{
    description:'Create a notification subscription. Supports current filterExpression. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),notificationType:z.string().min(1),destinationId:z.string().min(1),
      payloadVersion:z.string().optional(),eventFilter:z.record(z.unknown()).optional(),filterExpression:z.string().optional(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().notificationSubscriptions.create(input.marketplaceId,input)));

  server.registerTool('delete_notification_subscription',{
    description:'Delete a notification subscription. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),notificationType:z.string().min(1),subscriptionId:z.string().min(1),approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().notificationSubscriptions.delete(
    input.marketplaceId,input.notificationType,input.subscriptionId,input.approved
  )));

  server.registerTool('list_notification_destinations',{
    description:'List grantless Notifications API destinations.',
    inputSchema:z.object({marketplaceId:z.string().min(1)})
  },async input=>toolResult(await runtime().notificationDestinations.list(input.marketplaceId)));

  server.registerTool('get_notification_destination',{
    description:'Get one grantless Notifications API destination.',
    inputSchema:z.object({marketplaceId:z.string().min(1),destinationId:z.string().min(1)})
  },async input=>toolResult(await runtime().notificationDestinations.get(input.marketplaceId,input.destinationId)));

  server.registerTool('create_notification_destination',{
    description:'Create a grantless Notifications destination. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:notificationDestinationBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().notificationDestinations.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('delete_notification_destination',{
    description:'Delete a grantless Notifications destination. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),destinationId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().notificationDestinations.delete(input.marketplaceId,input.destinationId,input.approved)));


  server.registerTool('list_notification_events',{
    description:'List durable seller-scoped notification events ingested from Amazon SQS.',
    inputSchema:z.object({
      status:z.enum(['pending','processing','succeeded','failed','dead-letter']).optional(),
      limit:z.number().int().min(1).max(500).optional(),
      after:z.string().optional()
    })
  },async input=>toolResult(await runtime().notificationEvents.list(input)));

  server.registerTool('get_notification_event',{
    description:'Get one durable Amazon notification event by fingerprint ID.',
    inputSchema:z.object({eventId:z.string().min(1)})
  },async input=>toolResult(await runtime().notificationEvents.get(input.eventId)));


  server.registerTool('start_data_kiosk_query_job',{
    description:'Start a durable Data Kiosk query job and return immediately with a local jobId + Amazon queryId.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:z.string().min(1)
    })
  },async input=>toolResult(await runtime().asyncJobs.startDataKioskQuery(
    input.marketplaceId,
    input.query
  )));

  server.registerTool('refresh_data_kiosk_query_job',{
    description:'Refresh a durable Data Kiosk job from Amazon and persist its latest status/document metadata.',
    inputSchema:z.object({jobId:z.string().uuid()})
  },async input=>toolResult(await runtime().asyncJobs.refreshDataKioskJob(input.jobId)));

  server.registerTool('get_async_job',{
    description:'Get a seller-scoped durable local async job by jobId.',
    inputSchema:z.object({jobId:z.string().uuid()})
  },async input=>toolResult(await runtime().asyncJobs.get(input.jobId)));


  const attachmentSchema=z.object({
    fileName:z.string().min(1).max(255),
    contentBase64:z.string().min(4),
    contentType:z.string().min(1).max(200)
  });

  const messagingAttachmentInput=z.discriminatedUnion('actionType',[
    z.object({
      marketplaceId:z.string().min(1),
      amazonOrderId:z.string().min(1),
      actionType:z.literal('confirmCustomizationDetails'),
      body:z.object({
        text:z.string().min(1).max(800).optional()
      }).strict(),
      attachments:z.array(attachmentSchema).min(1).max(5),
      approved:z.literal(true)
    }),
    z.object({
      marketplaceId:z.string().min(1),
      amazonOrderId:z.string().min(1),
      actionType:z.literal('legalDisclosure'),
      body:z.object({}).strict(),
      attachments:z.array(attachmentSchema).min(1).max(5),
      approved:z.literal(true)
    }),
    z.object({
      marketplaceId:z.string().min(1),
      amazonOrderId:z.string().min(1),
      actionType:z.literal('warranty'),
      body:z.object({
        coverageStartDate:z.string().datetime().optional(),
        coverageEndDate:z.string().datetime().optional()
      }).strict(),
      attachments:z.array(attachmentSchema).min(1).max(5),
      approved:z.literal(true)
    }),
    z.object({
      marketplaceId:z.string().min(1),
      amazonOrderId:z.string().min(1),
      actionType:z.literal('digitalAccessKey'),
      body:z.object({
        text:z.string().min(1).max(400).optional()
      }).strict(),
      attachments:z.array(attachmentSchema).min(1).max(5),
      approved:z.literal(true)
    }),
    z.object({
      marketplaceId:z.string().min(1),
      amazonOrderId:z.string().min(1),
      actionType:z.literal('invoice'),
      body:z.object({}).strict(),
      attachments:z.array(attachmentSchema).min(1).max(5),
      approved:z.literal(true)
    })
  ]);

  server.registerTool('send_messaging_action_with_attachments',{
    description:
      'Safely upload 1-5 attachments through the Uploads API and send an Amazon-advertised Messaging action. Supports confirmCustomizationDetails, legalDisclosure, warranty, digitalAccessKey, and invoice. Requires a one-time owner approval token scoped to this tool + seller + marketplace.',
    inputSchema:messagingAttachmentInput
  },async input=>toolResult(await runtime().messagingAttachments.send(
    input.marketplaceId,
    input.amazonOrderId,
    input.actionType,
    input.body,
    input.attachments,
    input.approved
  )));


  server.registerTool('get_aplus_content',{
    description:'Get an A+ Content document by content reference key.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      includedDataSet:z.string().optional()
    })
  },async input=>toolResult(await runtime().aplus.get(
    input.marketplaceId,
    input.contentReferenceKey,
    input.includedDataSet
  )));

  server.registerTool('update_aplus_content',{
    description:'Update an A+ Content document. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      body:aplusContentDocumentBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().aplus.update(
    input.marketplaceId,input.contentReferenceKey,input.body,input.approved
  )));

  server.registerTool('set_aplus_asins',{
    description:'Set ASIN relations for an A+ Content document. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      asinSet:z.array(z.string().min(1)).min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().aplus.setAsins(
    input.marketplaceId,input.contentReferenceKey,input.asinSet,input.approved
  )));

  server.registerTool('submit_aplus_approval',{
    description:'Submit A+ Content for Amazon approval. High-risk write; requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().aplus.submitApproval(
    input.marketplaceId,input.contentReferenceKey,input.approved
  )));

  server.registerTool('get_data_kiosk_query',{
    description:'Get one Data Kiosk query by Amazon queryId.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      queryId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().dataKiosk.get(
    input.marketplaceId,input.queryId
  )));

  server.registerTool('list_data_kiosk_queries',{
    description:'List Data Kiosk queries.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().dataKiosk.list(
    input.marketplaceId,input.paginationToken
  )));

  server.registerTool('get_replenishment_partner_metrics',{
    description:'Get Subscribe & Save/Replenishment selling-partner metrics with the official request schema.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:replenishmentPartnerMetricsBodySchema
    })
  },async input=>toolResult(await runtime().replenishment.getSellingPartnerMetrics(
    input.marketplaceId,input.body
  )));


  server.registerTool('list_aplus_asin_relations',{
    description:'List ASIN relations for an A+ Content document.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      includedDataSet:z.string().optional(),
      asinSet:z.array(z.string().min(10)).optional(),
      pageToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().aplus.listAsins(
    input.marketplaceId,
    input.contentReferenceKey,
    {
      includedDataSet:input.includedDataSet,
      asinSet:input.asinSet,
      pageToken:input.pageToken
    }
  )));

}
