import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { guardToolHandler } from './result.js';
import { aplusContentDocumentBodySchema } from './schemas/aplus.js';
import {
  replenishmentOfferMetricsBodySchema,
  replenishmentPartnerMetricsBodySchema,
  replenishmentOffersBodySchema
} from './schemas/replenishment.js';
import {
  notificationDestinationBodySchema
} from './schemas/notifications.js';
import {
  messagingGenericBodySchema
} from '../domains/messaging-contracts.js';

export function registerEngagementTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_messaging_actions',{
    description:'List the Amazon-allowed messaging actions for one order, such as order updates or delay notices. Use this to FIND an allowed action first; call send_messaging_action or its attachments variant to actually send it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and amazonOrderId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),amazonOrderId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get messaging actions' }
  },input=>guardToolHandler(async () => await runtime().messaging.getActionsForOrder(input.marketplaceId,input.amazonOrderId)));

  server.registerTool('send_messaging_action',{
    description:'Send a message to a buyer by executing an action href returned by get_messaging_actions. Use get_messaging_actions first to FIND the correct action; this tool only executes it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), actionHref, the message body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      actionHref:z.string().min(1),
      body:messagingGenericBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Send messaging action' }
  },input=>guardToolHandler(async () => await runtime().messaging.sendAllowedAction(input.marketplaceId,input.actionHref,input.body,input.approved)));

  server.registerTool('get_solicitation_actions',{
    description:'List the solicitation actions Amazon allows for one order, such as product-review or seller-feedback requests. Use this to FIND an allowed solicitation first; call send_solicitation_action to actually send it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and amazonOrderId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),amazonOrderId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get solicitation actions' }
  },input=>guardToolHandler(async () => await runtime().solicitations.getActionsForOrder(input.marketplaceId,input.amazonOrderId)));

  server.registerTool('send_solicitation_action',{
    description:'Execute a solicitation action href returned by get_solicitation_actions to send a review or feedback request. Use get_solicitation_actions first to FIND the allowed action; this tool only executes it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), actionHref, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),actionHref:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Send solicitation action' }
  },input=>guardToolHandler(async () => await runtime().solicitations.sendAllowedAction(input.marketplaceId,input.actionHref,input.approved)));

  server.registerTool('search_aplus_content',{
    description:'Search the seller\'s A+ Content documents. Use this to FIND documents; use get_aplus_content only when you already have the contentReferenceKey. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com); paginate with pageToken. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),pageToken:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Search aplus content' }
  },input=>guardToolHandler(async () => await runtime().aplus.search(input.marketplaceId,input.pageToken)));

  server.registerTool('create_aplus_content',{
    description:'Create a new A+ Content brand document. This creates the document only; link ASINs with set_aplus_asins and publish with submit_aplus_approval. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), the document body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:aplusContentDocumentBodySchema,approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create aplus content' }
  },input=>guardToolHandler(async () => await runtime().aplus.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('create_data_kiosk_query',{
    description:'Create a Data Kiosk GraphQL analytics query on Amazon and start its execution — this consumes your Data Kiosk query quota. Use list_data_kiosk_queries to inspect saved queries and get_data_kiosk_query to poll status. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), the GraphQL query string, and approved=true. Mutating: changes live Amazon data. Confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.string().min(1),approved:z.literal(true)}),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create data kiosk query' }
  },input=>guardToolHandler(async () => await runtime().dataKiosk.create(input.marketplaceId,input.query,input.approved)));

  server.registerTool('list_replenishment_offer_metrics',{
    description:'Fetch Subscribe and Save offer-level replenishment metrics using the official request schema. Use this for per-offer metrics; get_replenishment_partner_metrics is the selling-partner-level counterpart. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the request body; dates in ISO 8601, e.g. 2026-09-01T00:00:00Z. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:replenishmentOfferMetricsBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List replenishment offer metrics' }
  },input=>guardToolHandler(async () => await runtime().replenishment.listOfferMetrics(input.marketplaceId,input.body)));
  server.registerTool('list_notification_subscriptions',{
    description:'List subscriptions registered for one notification type, including filter-expression variants. Use this to FIND a subscription; use get_notification_subscription only when you already have the type and payload version. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and notificationType; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),notificationType:z.string().min(1),payloadVersion:z.string().optional(),
      pageSize:z.number().int().min(30).max(100).optional(),nextToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List notification subscriptions' }
  },input=>guardToolHandler(async () => await runtime().notificationSubscriptions.list(input.marketplaceId,input)));

  server.registerTool('get_notification_subscription',{
    description:'Fetch one notification subscription for a notification type and payload version. Use list_notification_subscriptions to FIND subscriptions by filters first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and notificationType; optional payloadVersion. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),notificationType:z.string().min(1),payloadVersion:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get notification subscription' }
  },input=>guardToolHandler(async () => await runtime().notificationSubscriptions.get(input.marketplaceId,input.notificationType,input.payloadVersion)));

  server.registerTool('create_notification_subscription',{
    description:'Register a new subscription that routes one notification type to a destination. This is a configuration change; use the list and get tools to inspect existing subscriptions. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), notificationType, destinationId, optional filterExpression, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),notificationType:z.string().min(1),destinationId:z.string().min(1),
      payloadVersion:z.string().optional(),eventFilter:z.record(z.unknown()).optional(),filterExpression:z.string().optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create notification subscription' }
  },input=>guardToolHandler(async () => await runtime().notificationSubscriptions.create(input.marketplaceId,input)));

  server.registerTool('delete_notification_subscription',{
    description:'Remove a notification subscription so Amazon stops delivering that type to its destination. Use list_notification_subscriptions to FIND the subscription first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), notificationType, subscriptionId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),notificationType:z.string().min(1),subscriptionId:z.string().min(1),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Delete notification subscription' }
  },input=>guardToolHandler(async () => await runtime().notificationSubscriptions.delete(
    input.marketplaceId,input.notificationType,input.subscriptionId,input.approved
  )));

  server.registerTool('list_notification_destinations',{
    description:'List the grantless notification destinations, e.g. SQS queues, that Amazon can deliver events to. Use this to FIND a destination; use get_notification_destination only when you already have the destinationId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List notification destinations' }
  },input=>guardToolHandler(async () => await runtime().notificationDestinations.list(input.marketplaceId)));

  server.registerTool('get_notification_destination',{
    description:'Fetch one grantless notification destination by ID. Use list_notification_destinations to FIND destinations first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and destinationId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),destinationId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get notification destination' }
  },input=>guardToolHandler(async () => await runtime().notificationDestinations.get(input.marketplaceId,input.destinationId)));

  server.registerTool('create_notification_destination',{
    description:'Create a grantless notification destination, e.g. an SQS queue Amazon pushes events to. Destinations receive events; subscriptions route a notification type to a destination. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), the destination body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:notificationDestinationBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create notification destination' }
  },input=>guardToolHandler(async () => await runtime().notificationDestinations.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('delete_notification_destination',{
    description:'Delete a grantless notification destination. Use list_notification_destinations to FIND the destination first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), destinationId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),destinationId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Delete notification destination' }
  },input=>guardToolHandler(async () => await runtime().notificationDestinations.delete(input.marketplaceId,input.destinationId,input.approved)));


  server.registerTool('list_notification_events',{
    description:'List durable seller-scoped notification events ingested from Amazon SQS. These are stored local events, not live Amazon data; use get_notification_event only when you already have the event fingerprint ID. Optional status filter (pending, processing, succeeded, failed, dead-letter) and limit. Read-only.',
    inputSchema:z.object({
      status:z.enum(['pending','processing','succeeded','failed','dead-letter']).optional(),
      limit:z.number().int().min(1).max(500).optional(),
      after:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List notification events' }
  },input=>guardToolHandler(async () => await runtime().notificationEvents.list(input)));

  server.registerTool('get_notification_event',{
    description:'Fetch one durable notification event by its fingerprint event ID. Use list_notification_events to FIND events by status first. Requires eventId. Read-only.',
    inputSchema:z.object({eventId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get notification event' }
  },input=>guardToolHandler(async () => await runtime().notificationEvents.get(input.eventId)));


  server.registerTool('start_data_kiosk_query_job',{
    description:'Run a Data Kiosk GraphQL analytics query as a durable local async job and return immediately with a local jobId. This creates and starts the query on Amazon (consumes query quota). Poll progress with refresh_data_kiosk_query_job and inspect the job with get_async_job. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), the GraphQL query string, and approved=true. Mutating: changes live Amazon data. Confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Start data kiosk query job' }
  },input=>guardToolHandler(async () => await runtime().asyncJobs.startDataKioskQuery(
    input.marketplaceId,
    input.query,
    input.approved
  )));

  server.registerTool('refresh_data_kiosk_query_job',{
    description:'Poll a running Data Kiosk job from Amazon and persist its latest status and document metadata. Launch the job with start_data_kiosk_query_job; inspect it anytime with get_async_job. Requires jobId (UUID). Read-only.',
    inputSchema:z.object({jobId:z.string().uuid()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Refresh data kiosk query job' }
  },input=>guardToolHandler(async () => await runtime().asyncJobs.refreshDataKioskJob(input.jobId)));

  server.registerTool('get_async_job',{
    description:'Fetch a durable seller-scoped local async job by jobId, e.g. a Data Kiosk query job. This only reads job state; launch with start_data_kiosk_query_job and refresh with refresh_data_kiosk_query_job. Requires jobId (UUID). Read-only.',
    inputSchema:z.object({jobId:z.string().uuid()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get async job' }
  },input=>guardToolHandler(async () => await runtime().asyncJobs.get(input.jobId)));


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
      'Send a buyer message with 1-5 file attachments uploaded through the Uploads API for one of five action types: confirmCustomizationDetails, legalDisclosure, warranty, digitalAccessKey, or invoice. Prefer this over send_messaging_action when files must be included. Requires marketplaceId, amazonOrderId, actionType, body, attachments, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:messagingAttachmentInput,
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Send messaging action with attachments' }
  },input=>guardToolHandler(async () => await runtime().messagingAttachments.send(
    input.marketplaceId,
    input.amazonOrderId,
    input.actionType,
    input.body,
    input.attachments,
    input.approved
  )));


  server.registerTool('get_aplus_content',{
    description:'Fetch one A+ Content document by its content reference key. Use search_aplus_content to FIND documents by filters first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and contentReferenceKey. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      includedDataSet:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get aplus content' }
  },input=>guardToolHandler(async () => await runtime().aplus.get(
    input.marketplaceId,
    input.contentReferenceKey,
    input.includedDataSet
  )));

  server.registerTool('update_aplus_content',{
    description:'Update an existing A+ Content document identified by its content reference key. Use search_aplus_content to FIND the document; create_aplus_content is for new documents. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), contentReferenceKey, the document body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      body:aplusContentDocumentBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update aplus content' }
  },input=>guardToolHandler(async () => await runtime().aplus.update(
    input.marketplaceId,input.contentReferenceKey,input.body,input.approved
  )));

  server.registerTool('set_aplus_asins',{
    description:'Link ASINs to an A+ Content document, replacing its current ASIN set. Use search_aplus_content to FIND the document and list_aplus_asin_relations to inspect current links. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), contentReferenceKey, asinSet, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      asinSet:z.array(z.string().min(1)).min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Set aplus asins' }
  },input=>guardToolHandler(async () => await runtime().aplus.setAsins(
    input.marketplaceId,input.contentReferenceKey,input.asinSet,input.approved
  )));

  server.registerTool('submit_aplus_approval',{
    description:'Submit a finished A+ Content document to Amazon for approval to go live. Use this only after the document and its ASIN links are final; it is the high-risk publish step. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), contentReferenceKey, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Submit aplus approval' }
  },input=>guardToolHandler(async () => await runtime().aplus.submitApproval(
    input.marketplaceId,input.contentReferenceKey,input.approved
  )));

  server.registerTool('get_data_kiosk_query',{
    description:'Fetch one Data Kiosk query by its Amazon queryId. Use list_data_kiosk_queries to FIND queries first; run a query with start_data_kiosk_query_job. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and queryId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      queryId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get data kiosk query' }
  },input=>guardToolHandler(async () => await runtime().dataKiosk.get(
    input.marketplaceId,input.queryId
  )));

  server.registerTool('list_data_kiosk_queries',{
    description:'List the seller\'s Data Kiosk queries. Use this to FIND queries; use get_data_kiosk_query only when you already have the queryId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com); paginate with paginationToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List data kiosk queries' }
  },input=>guardToolHandler(async () => await runtime().dataKiosk.list(
    input.marketplaceId,input.paginationToken
  )));

  server.registerTool('get_replenishment_partner_metrics',{
    description:'Fetch Subscribe and Save selling-partner-level replenishment metrics using the official request schema. Use this for partner-level metrics; list_replenishment_offer_metrics is the per-offer counterpart. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the request body; dates in ISO 8601, e.g. 2026-09-01T00:00:00Z. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:replenishmentPartnerMetricsBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get replenishment partner metrics' }
  },input=>guardToolHandler(async () => await runtime().replenishment.getSellingPartnerMetrics(
    input.marketplaceId,input.body
  )));


  server.registerTool('list_aplus_asin_relations',{
    description:'List the ASINs linked to an A+ Content document. Use set_aplus_asins to change these links; use search_aplus_content to FIND documents. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and contentReferenceKey; paginate with pageToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      includedDataSet:z.string().optional(),
      asinSet:z.array(z.string().min(10)).optional(),
      pageToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List aplus asin relations' }
  },input=>guardToolHandler(async () => await runtime().aplus.listAsins(
    input.marketplaceId,
    input.contentReferenceKey,
    {
      includedDataSet:input.includedDataSet,
      asinSet:input.asinSet,
      pageToken:input.pageToken
    }
  )));

  server.registerTool('validate_aplus_asins',{
    description:'Validate ASINs as eligible for A+ Content attachment before linking them. Use this before set_aplus_asins to catch ineligible ASINs; use list_aplus_asin_relations to inspect current links. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and asins. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      asins:z.array(z.string().min(1)).min(1),
      includedDataSet:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Validate aplus asins' }
  },input=>guardToolHandler(async () => await runtime().aplus.validateAsins(
    input.marketplaceId,
    input.asins,
    input.includedDataSet
  )));

  server.registerTool('list_aplus_publish_records',{
    description:'List the publish records for A+ Content submissions, showing publish status and history. Use this to check where a document is in the approval workflow; use search_aplus_content to FIND documents first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com); paginate with pageToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      pageToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List aplus publish records' }
  },input=>guardToolHandler(async () => await runtime().aplus.listPublishRecords(
    input.marketplaceId,
    input.pageToken
  )));

  server.registerTool('suspend_aplus_content',{
    description:'Suspend a live A+ Content document so its submissions stop being served. Use this when content must be pulled back quickly; re-submit with submit_aplus_approval to go live again. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), contentReferenceKey, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      contentReferenceKey:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Suspend aplus content' }
  },input=>guardToolHandler(async () => await runtime().aplus.suspendContent(
    input.marketplaceId,
    input.contentReferenceKey,
    input.approved
  )));

  server.registerTool('get_messaging_order_attributes',{
    description:'Read one order\'s messaging attributes, e.g. buyer customization details. Use before send_messaging_action when you need buyer customization details first; use get_messaging_actions to FIND the allowed send action. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and amazonOrderId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      amazonOrderId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get messaging order attributes' }
  },input=>guardToolHandler(async () => await runtime().messaging.getOrderAttributes(
    input.marketplaceId,
    input.amazonOrderId
  )));

  server.registerTool('get_notification_subscription_by_id',{
    description:'Fetch one notification subscription by notification type and subscription ID. Use list_notification_subscriptions to FIND subscriptions; use get_notification_subscription when you have the type and payload version. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), notificationType, and subscriptionId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      notificationType:z.string().min(1),
      subscriptionId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get notification subscription by id' }
  },input=>guardToolHandler(async () => await runtime().notificationSubscriptions.getById(
    input.marketplaceId,
    input.notificationType,
    input.subscriptionId
  )));

  server.registerTool('send_notification_test',{
    description:'Trigger a REAL notification delivery for a notification type — Amazon sends a live event to the subscribed destination, not a dry run. Use this to verify a destination before real traffic flows; inspect received events with list_notification_events. Requires marketplaceId, notificationType, and approved=true. Mutating: dispatches a live event. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      notificationType:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Send notification test' }
  },input=>guardToolHandler(async () => await runtime().notificationSubscriptions.test(
    input.marketplaceId,
    input.notificationType,
    input.approved
  )));

  server.registerTool('cancel_data_kiosk_query',{
    description:'Cancel a Data Kiosk query that is still running. Use this to stop a query launched with start_data_kiosk_query_job that is no longer needed; inspect status with get_data_kiosk_query. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), queryId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      queryId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Cancel data kiosk query' }
  },input=>guardToolHandler(async () => await runtime().dataKiosk.cancel(
    input.marketplaceId,
    input.queryId,
    input.approved
  )));

  server.registerTool('get_data_kiosk_document',{
    description:'Fetch a Data Kiosk result document by document ID, returning its download URL. Call after the async query job reports a documentId; poll job progress with refresh_data_kiosk_query_job. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and documentId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      documentId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get data kiosk document' }
  },input=>guardToolHandler(async () => await runtime().dataKiosk.getDocument(
    input.marketplaceId,
    input.documentId
  )));

  server.registerTool('list_replenishment_offers',{
    description:'List the seller\'s Subscribe and Save offers themselves, e.g. enrolled ASINs or SKUs. This lists the offers; use list_replenishment_offer_metrics for their performance numbers. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the request body; dates in ISO 8601, e.g. 2026-09-01T00:00:00Z. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:replenishmentOffersBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List replenishment offers' }
  },input=>guardToolHandler(async () => await runtime().replenishment.listOffers(
    input.marketplaceId,
    input.body
  )));

  server.registerTool('upload_file',{
    description:'Upload a file through the Uploads API (create-destination + PUT) and return its uploadDestinationId. This is the generic upload used by feeds, reports, and messaging attachments; prefer send_messaging_action_with_attachments for buyer messages with files. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), resource, contentType, fileBytesBase64, and approved=true. Mutating: writes file bytes to Amazon. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      resource:z.string().min(1),
      contentType:z.string().min(1).max(200),
      fileBytesBase64:z.string().min(4),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Upload file' }
  },input=>guardToolHandler(async () => await runtime().uploads.uploadFile(
    input.marketplaceId,
    {
      resource:input.resource,
      contentType:input.contentType,
      fileBytesBase64:input.fileBytesBase64
    },
    input.approved
  )));

}
