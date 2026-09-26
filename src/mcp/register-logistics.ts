import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';
import {
  createSupplySourceBodySchema,
  updateSupplySourceBodySchema,
  updateSupplySourceStatusSchema
} from './schemas/supply-sources.js';
import {
  externalShipmentAcknowledgementBodySchema,
  externalPackagesBodySchema,
  externalPackageBodySchema,
  externalPackageDeliveryStatusBodySchema,
  externalBatchInventoryBodySchema,
  externalShipLabelsBodySchema
} from './schemas/external-fulfillment.js';
import {
  fbaSetPackingInformationBodySchema,
  fbaSetPrepDetailsBodySchema,
  fbaUpdateComplianceBodySchema,
  fbaSourceAddressBodySchema,
  fbaTrackingDetailsBodySchema,
  fbaPlanNameSchema,
  fbaShipmentNameSchema
} from './schemas/fba-inbound.js';
import { redact } from '../core/redaction.js';

export function registerLogisticsTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_fba_inbound_eligibility',{
    description:'Check FBA inbound or commingling eligibility before creating inbound plans.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1),program:z.enum(['INBOUND','COMMINGLING'])})
  },async input=>toolResult(await runtime().fbaInboundEligibility.getItemEligibilityPreview(input.marketplaceId,input)));

  server.registerTool('list_inbound_plans',{
    description:'List FBA inbound plans (v2024-03-20).',
    inputSchema:z.object({marketplaceId:z.string().min(1),pageSize:z.number().int().positive().optional(),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.list(input.marketplaceId,input.pageSize,input.paginationToken)));

  server.registerTool('get_inbound_plan',{
    description:'Get an FBA inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1)})
  },async input=>toolResult(await runtime().fbaInbound.get(input.marketplaceId,input.inboundPlanId)));

  server.registerTool('create_inbound_plan',{
    description:'Create FBA inbound plan. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('cancel_inbound_plan',{
    description:'Cancel FBA inbound plan. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.cancel(input.marketplaceId,input.inboundPlanId,input.approved)));

  server.registerTool('list_inbound_plan_items',{
    description:'List items in an FBA inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.items(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('list_inbound_shipments',{
    description:'List shipments for an FBA inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listShipments(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('get_inbound_shipment',{
    description:'Get one shipment in an FBA inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1)})
  },async input=>toolResult(await runtime().fbaInbound.getShipment(input.marketplaceId,input.inboundPlanId,input.shipmentId)));

  server.registerTool('set_inbound_packing_information',{
    description:'Set inbound packing information. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:fbaSetPackingInformationBodySchema,approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.setPackingInformation(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('generate_inbound_packing_options',{
    description:'Generate FBA inbound packing options and return immediate async operation-status evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().fbaInbound.generatePackingOptions(
    input.marketplaceId,
    input.inboundPlanId
  )));

  server.registerTool('list_inbound_packing_options',{
    description:'List generated FBA inbound packing options.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listPackingOptions(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('confirm_inbound_packing_option',{
    description:'Confirm FBA inbound packing option. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),packingOptionId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.confirmPackingOption(input.marketplaceId,input.inboundPlanId,input.packingOptionId,input.approved)));

  server.registerTool('generate_inbound_placement_options',{
    description:'Generate FBA inbound placement options and return immediate async operation-status evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      body:z.unknown()
    })
  },async input=>toolResult(await runtime().fbaInbound.generatePlacementOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.body
  )));

  server.registerTool('list_inbound_placement_options',{
    description:'List FBA inbound placement options.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listPlacementOptions(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('confirm_inbound_placement_option',{
    description:'Confirm FBA inbound placement option. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),placementOptionId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.confirmPlacementOption(input.marketplaceId,input.inboundPlanId,input.placementOptionId,input.approved)));

  server.registerTool('generate_inbound_transportation_options',{
    description:'Generate FBA inbound transportation options and return immediate async operation-status evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      body:z.unknown()
    })
  },async input=>toolResult(await runtime().fbaInbound.generateTransportationOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.body
  )));

  server.registerTool('list_inbound_transportation_options',{
    description:'List FBA inbound transportation options for a shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listTransportationOptions(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken)));

  server.registerTool('confirm_inbound_transportation_options',{
    description:'Confirm selected inbound transportation options. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.confirmTransportationOptions(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('get_inbound_prep_details',{
    description:'List FBA inbound item prep details.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listPrepDetails(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('set_inbound_prep_details',{
    description:'Set FBA inbound prep details. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:fbaSetPrepDetailsBodySchema,approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.setPrepDetails(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('get_inbound_compliance_details',{
    description:'List item compliance details for an inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listItemComplianceDetails(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('update_inbound_compliance_details',{
    description:'Update item compliance details. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:fbaUpdateComplianceBodySchema,approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.updateItemComplianceDetails(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('update_inbound_tracking',{
    description:'Update shipment tracking details. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),body:fbaTrackingDetailsBodySchema,approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fbaInbound.updateShipmentTrackingDetails(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.body,input.approved)));

  server.registerTool('generate_inbound_delivery_window_options',{
    description:'Generate inbound delivery-window options and return immediate async operation-status evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().fbaInbound.generateDeliveryWindowOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.shipmentId
  )));

  server.registerTool('list_inbound_delivery_window_options',{
    description:'List inbound delivery-window options.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listDeliveryWindowOptions(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken)));

  server.registerTool('confirm_inbound_delivery_window',{
    description:'Confirm an inbound delivery window. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),
      deliveryWindowOptionId:z.string().min(1),approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fbaInbound.confirmDeliveryWindowOptions(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.deliveryWindowOptionId,input.approved
  )));

  server.registerTool('get_inbound_operation_status',{
    description:'Get async Fulfillment Inbound operation status.',
    inputSchema:z.object({marketplaceId:z.string().min(1),operationId:z.string().min(1)})
  },async input=>toolResult(await runtime().fbaInbound.operation(input.marketplaceId,input.operationId)));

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
    description:'Purchase Amazon Shipping v2 shipment. Requires one-time owner approval. Uses Amazon x-amzn-IdempotencyKey; a UUID is generated when idempotencyKey is omitted.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true),
      shippingBusinessId:z.string().optional(),
      idempotencyKey:z.string().min(1).max(128).optional()
    })
  },async input=>toolResult(await runtime().shipping.purchaseShipment(
    input.marketplaceId,
    input.body,
    input.approved,
    input.shippingBusinessId,
    input.idempotencyKey
  )));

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
  server.registerTool('get_eligible_merchant_shipping_services',{
    description:'Get Buy Shipping eligible services for a merchant-fulfilled order.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown()})
  },async input=>toolResult(await runtime().merchantFulfillment.eligibleServices(input.marketplaceId,input.body)));

  server.registerTool('get_merchant_shipping_additional_inputs',{
    description:'Get additional seller inputs required by a Buy Shipping service.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown()})
  },async input=>toolResult(await runtime().merchantFulfillment.additionalSellerInputs(input.marketplaceId,input.body)));

  server.registerTool('create_merchant_fulfillment_shipment',{
    description:'Purchase a Merchant Fulfillment / Buy Shipping label. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().merchantFulfillment.createShipment(input.marketplaceId,input.body,input.approved)));

  server.registerTool('get_merchant_fulfillment_shipment',{
    description:'Get Merchant Fulfillment shipment details using an internal short-lived RDT. Raw RDT is never exposed and PII is redacted before the MCP response.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1)})
  },async input=>{
    const rt=runtime();
    const path=`/mfn/v0/shipments/${encodeURIComponent(input.shipmentId)}`;
    const rdt=await rt.restrictedDataTokens.create(input.marketplaceId,[{
      method:'GET',
      path
    }]);
    const shipment=await rt.merchantFulfillment.getShipment(
      input.marketplaceId,
      input.shipmentId,
      rdt.restrictedDataToken
    );
    return toolResult(redact(shipment));
  });

  server.registerTool('cancel_merchant_fulfillment_shipment',{
    description:'Cancel a Merchant Fulfillment shipment. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().merchantFulfillment.cancelShipment(input.marketplaceId,input.shipmentId,input.approved)));

  server.registerTool('shipping_direct_purchase',{
    description:'Direct-purchase an Amazon Shipping v2 shipment. Requires one-time owner approval. Supports Amazon idempotency key and locale headers.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown(),
      shippingBusinessId:z.string().optional(),
      idempotencyKey:z.string().min(1).max(128).optional(),
      locale:z.string().min(2).max(20).optional(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().shipping.directPurchaseShipment(
    input.marketplaceId,
    input.body,
    input.approved,
    input.shippingBusinessId,
    input.idempotencyKey,
    input.locale
  )));

  server.registerTool('shipping_one_click',{
    description:'Create Amazon Shipping v2 one-click shipment. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),shippingBusinessId:z.string().optional(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().shipping.oneClickShipment(input.marketplaceId,input.body,input.approved,input.shippingBusinessId)));

  server.registerTool('shipping_get_tracking',{
    description:'Get Amazon Shipping v2 tracking information.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({}),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getTracking(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_documents',{
    description:'Get Amazon Shipping v2 shipment documents.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({}),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getShipmentDocuments(input.marketplaceId,input.shipmentId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_cancel_shipment',{
    description:'Request cancellation of an Amazon Shipping v2 shipment. Requires one-time owner approval. Amazon exposes no shipment-status GET for this API, so the tool returns verificationStatus=pending after Amazon accepts the request.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      shippingBusinessId:z.string().optional(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().shipping.cancelShipment(
    input.marketplaceId,
    input.shipmentId,
    input.approved,
    input.shippingBusinessId
  )));

  server.registerTool('shipping_get_additional_inputs',{
    description:'Get Shipping v2 additional-input schema for shipment purchase.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getAdditionalInputs(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_carrier_account_form_inputs',{
    description:'Get Shipping v2 carrier-account form inputs.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getCarrierAccountFormInputs(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_carrier_accounts',{
    description:'Get Shipping v2 carrier accounts.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getCarrierAccounts(input.marketplaceId,input.body,input.shippingBusinessId)));

  server.registerTool('easy_ship_list_handover_slots',{
    description:'List Easy Ship handover slots.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown()})
  },async input=>toolResult(await runtime().easyShip.listHandoverSlots(input.marketplaceId,input.body)));

  server.registerTool('easy_ship_get_scheduled_package',{
    description:'Get Easy Ship scheduled package.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()]))})
  },async input=>toolResult(await runtime().easyShip.getScheduledPackage(input.marketplaceId,input.query)));

  server.registerTool('easy_ship_update_scheduled_packages',{
    description:'Update Easy Ship scheduled package(s). Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().easyShip.updateScheduledPackages(input.marketplaceId,input.body,input.approved)));

  server.registerTool('easy_ship_create_bulk_packages',{
    description:'Create Easy Ship packages in bulk. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().easyShip.createScheduledPackageBulk(input.marketplaceId,input.body,input.approved)));

  server.registerTool('external_fulfillment_list_shipments',{
    description:'List External Fulfillment shipments.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})})
  },async input=>toolResult(await runtime().externalFulfillment.listShipments(input.marketplaceId,input.query)));

  server.registerTool('external_fulfillment_get_shipment',{
    description:'Get one External Fulfillment shipment.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1)})
  },async input=>toolResult(await runtime().externalFulfillment.getShipment(input.marketplaceId,input.shipmentId)));

  server.registerTool('external_fulfillment_process_shipment',{
    description:'Confirm or reject an External Fulfillment shipment. Requires one-time owner approval and returns read-back verification evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      operation:z.enum(['CONFIRM','REJECT']),
      body:externalShipmentAcknowledgementBodySchema.optional(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.processShipment(
    input.marketplaceId,
    input.shipmentId,
    input.operation,
    input.body,
    input.approved
  )));

  server.registerTool('external_fulfillment_create_packages',{
    description:'Create External Fulfillment shipment packages. Requires one-time owner approval and read-back verification.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:externalPackagesBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.createPackages(
    input.marketplaceId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_batch_inventory',{
    description:'Run External Fulfillment batch inventory requests. Because a batch may update inventory, a one-time owner approval is always required; result is marked pending when no single authoritative batch read-back exists.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:externalBatchInventoryBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.batchInventory(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_list_returns',{
    description:'List External Fulfillment returns.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})})
  },async input=>toolResult(await runtime().externalFulfillment.listReturns(input.marketplaceId,input.query)));

  server.registerTool('external_fulfillment_get_return',{
    description:'Get one External Fulfillment return.',
    inputSchema:z.object({marketplaceId:z.string().min(1),returnId:z.string().min(1)})
  },async input=>toolResult(await runtime().externalFulfillment.getReturn(input.marketplaceId,input.returnId)));


  server.registerTool('update_inbound_plan_name',{
    description:'Rename an FBA inbound plan. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      name:fbaPlanNameSchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fbaInbound.updatePlanName(
    input.marketplaceId,input.inboundPlanId,input.name,input.approved
  )));

  server.registerTool('list_inbound_packing_group_boxes',{
    description:'List boxes for an inbound packing group.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      packingGroupId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listPackingGroupBoxes(
    input.marketplaceId,input.inboundPlanId,input.packingGroupId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_items',{
    description:'List items in one FBA inbound shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listShipmentItems(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_boxes',{
    description:'List boxes in one FBA inbound shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listShipmentBoxes(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_pallets',{
    description:'List pallets in one FBA inbound shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listShipmentPallets(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

rt type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { toolResult } from './result.js';
import {
  createSupplySourceBodySchema,
  updateSupplySourceBodySchema,
  updateSupplySourceStatusSchema
} from './schemas/supply-sources.js';
import {
  externalShipmentAcknowledgementBodySchema,
  externalPackagesBodySchema,
  externalPackageBodySchema,
  externalPackageDeliveryStatusBodySchema,
  externalBatchInventoryBodySchema,
  externalShipLabelsBodySchema
} from './schemas/external-fulfillment.js';
import {
  fbaSetPackingInformationBodySchema,
  fbaSetPrepDetailsBodySchema,
  fbaUpdateComplianceBodySchema,
  fbaSourceAddressBodySchema,
  fbaTrackingDetailsBodySchema,
  fbaPlanNameSchema,
  fbaShipmentNameSchema
} from './schemas/fba-inbound.js';
import { redact } from '../core/redaction.js';

export function registerLogisticsTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_fba_inbound_eligibility',{
    description:'Check FBA inbound or commingling eligibility before creating inbound plans.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1),program:z.enum(['INBOUND','COMMINGLING'])})
  },async input=>toolResult(await runtime().fbaInboundEligibility.getItemEligibilityPreview(input.marketplaceId,input)));

  server.registerTool('list_inbound_plans',{
    description:'List FBA inbound plans (v2024-03-20).',
    inputSchema:z.object({marketplaceId:z.string().min(1),pageSize:z.number().int().positive().optional(),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.list(input.marketplaceId,input.pageSize,input.paginationToken)));

  server.registerTool('get_inbound_plan',{
    description:'Get an FBA inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1)})
  },async input=>toolResult(await runtime().fbaInbound.get(input.marketplaceId,input.inboundPlanId)));

  server.registerTool('create_inbound_plan',{
    description:'Create FBA inbound plan. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.create(input.marketplaceId,input.body,input.approved)));

  server.registerTool('cancel_inbound_plan',{
    description:'Cancel FBA inbound plan. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.cancel(input.marketplaceId,input.inboundPlanId,input.approved)));

  server.registerTool('list_inbound_plan_items',{
    description:'List items in an FBA inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.items(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('list_inbound_shipments',{
    description:'List shipments for an FBA inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listShipments(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('get_inbound_shipment',{
    description:'Get one shipment in an FBA inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1)})
  },async input=>toolResult(await runtime().fbaInbound.getShipment(input.marketplaceId,input.inboundPlanId,input.shipmentId)));

  server.registerTool('set_inbound_packing_information',{
    description:'Set inbound packing information. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:fbaSetPackingInformationBodySchema,approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.setPackingInformation(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('generate_inbound_packing_options',{
    description:'Generate FBA inbound packing options and return immediate async operation-status evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().fbaInbound.generatePackingOptions(
    input.marketplaceId,
    input.inboundPlanId
  )));

  server.registerTool('list_inbound_packing_options',{
    description:'List generated FBA inbound packing options.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listPackingOptions(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('confirm_inbound_packing_option',{
    description:'Confirm FBA inbound packing option. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),packingOptionId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.confirmPackingOption(input.marketplaceId,input.inboundPlanId,input.packingOptionId,input.approved)));

  server.registerTool('generate_inbound_placement_options',{
    description:'Generate FBA inbound placement options and return immediate async operation-status evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      body:z.unknown()
    })
  },async input=>toolResult(await runtime().fbaInbound.generatePlacementOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.body
  )));

  server.registerTool('list_inbound_placement_options',{
    description:'List FBA inbound placement options.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listPlacementOptions(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('confirm_inbound_placement_option',{
    description:'Confirm FBA inbound placement option. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),placementOptionId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.confirmPlacementOption(input.marketplaceId,input.inboundPlanId,input.placementOptionId,input.approved)));

  server.registerTool('generate_inbound_transportation_options',{
    description:'Generate FBA inbound transportation options and return immediate async operation-status evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      body:z.unknown()
    })
  },async input=>toolResult(await runtime().fbaInbound.generateTransportationOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.body
  )));

  server.registerTool('list_inbound_transportation_options',{
    description:'List FBA inbound transportation options for a shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listTransportationOptions(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken)));

  server.registerTool('confirm_inbound_transportation_options',{
    description:'Confirm selected inbound transportation options. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.confirmTransportationOptions(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('get_inbound_prep_details',{
    description:'List FBA inbound item prep details.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listPrepDetails(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('set_inbound_prep_details',{
    description:'Set FBA inbound prep details. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:fbaSetPrepDetailsBodySchema,approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.setPrepDetails(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('get_inbound_compliance_details',{
    description:'List item compliance details for an inbound plan.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()})
  },async input=>toolResult(await runtime().fbaInbound.listItemComplianceDetails(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('update_inbound_compliance_details',{
    description:'Update item compliance details. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:fbaUpdateComplianceBodySchema,approved:z.literal(true)})
  },async input=>toolResult(await runtime().fbaInbound.updateItemComplianceDetails(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('update_inbound_tracking',{
    description:'Update shipment tracking details. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),body:z.unknown(),approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fbaInbound.updateShipmentTrackingDetails(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.body,input.approved)));

  server.registerTool('generate_inbound_delivery_window_options',{
    description:'Generate inbound delivery-window options and return immediate async operation-status evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().fbaInbound.generateDeliveryWindowOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.shipmentId
  )));

  server.registerTool('list_inbound_delivery_window_options',{
    description:'List inbound delivery-window options.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listDeliveryWindowOptions(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken)));

  server.registerTool('confirm_inbound_delivery_window',{
    description:'Confirm an inbound delivery window. Requires approved=true.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),
      deliveryWindowOptionId:z.string().min(1),approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fbaInbound.confirmDeliveryWindowOptions(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.deliveryWindowOptionId,input.approved
  )));

  server.registerTool('get_inbound_operation_status',{
    description:'Get async Fulfillment Inbound operation status.',
    inputSchema:z.object({marketplaceId:z.string().min(1),operationId:z.string().min(1)})
  },async input=>toolResult(await runtime().fbaInbound.operation(input.marketplaceId,input.operationId)));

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
    description:'Purchase Amazon Shipping v2 shipment. Requires one-time owner approval. Uses Amazon x-amzn-IdempotencyKey; a UUID is generated when idempotencyKey is omitted.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true),
      shippingBusinessId:z.string().optional(),
      idempotencyKey:z.string().min(1).max(128).optional()
    })
  },async input=>toolResult(await runtime().shipping.purchaseShipment(
    input.marketplaceId,
    input.body,
    input.approved,
    input.shippingBusinessId,
    input.idempotencyKey
  )));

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
  server.registerTool('get_eligible_merchant_shipping_services',{
    description:'Get Buy Shipping eligible services for a merchant-fulfilled order.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown()})
  },async input=>toolResult(await runtime().merchantFulfillment.eligibleServices(input.marketplaceId,input.body)));

  server.registerTool('get_merchant_shipping_additional_inputs',{
    description:'Get additional seller inputs required by a Buy Shipping service.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown()})
  },async input=>toolResult(await runtime().merchantFulfillment.additionalSellerInputs(input.marketplaceId,input.body)));

  server.registerTool('create_merchant_fulfillment_shipment',{
    description:'Purchase a Merchant Fulfillment / Buy Shipping label. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().merchantFulfillment.createShipment(input.marketplaceId,input.body,input.approved)));

  server.registerTool('get_merchant_fulfillment_shipment',{
    description:'Get Merchant Fulfillment shipment details using an internal short-lived RDT. Raw RDT is never exposed and PII is redacted before the MCP response.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1)})
  },async input=>{
    const rt=runtime();
    const path=`/mfn/v0/shipments/${encodeURIComponent(input.shipmentId)}`;
    const rdt=await rt.restrictedDataTokens.create(input.marketplaceId,[{
      method:'GET',
      path
    }]);
    const shipment=await rt.merchantFulfillment.getShipment(
      input.marketplaceId,
      input.shipmentId,
      rdt.restrictedDataToken
    );
    return toolResult(redact(shipment));
  });

  server.registerTool('cancel_merchant_fulfillment_shipment',{
    description:'Cancel a Merchant Fulfillment shipment. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1),approved:z.literal(true)})
  },async input=>toolResult(await runtime().merchantFulfillment.cancelShipment(input.marketplaceId,input.shipmentId,input.approved)));

  server.registerTool('shipping_direct_purchase',{
    description:'Direct-purchase an Amazon Shipping v2 shipment. Requires one-time owner approval. Supports Amazon idempotency key and locale headers.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown(),
      shippingBusinessId:z.string().optional(),
      idempotencyKey:z.string().min(1).max(128).optional(),
      locale:z.string().min(2).max(20).optional(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().shipping.directPurchaseShipment(
    input.marketplaceId,
    input.body,
    input.approved,
    input.shippingBusinessId,
    input.idempotencyKey,
    input.locale
  )));

  server.registerTool('shipping_one_click',{
    description:'Create Amazon Shipping v2 one-click shipment. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),shippingBusinessId:z.string().optional(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().shipping.oneClickShipment(input.marketplaceId,input.body,input.approved,input.shippingBusinessId)));

  server.registerTool('shipping_get_tracking',{
    description:'Get Amazon Shipping v2 tracking information.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({}),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getTracking(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_documents',{
    description:'Get Amazon Shipping v2 shipment documents.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({}),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getShipmentDocuments(input.marketplaceId,input.shipmentId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_cancel_shipment',{
    description:'Request cancellation of an Amazon Shipping v2 shipment. Requires one-time owner approval. Amazon exposes no shipment-status GET for this API, so the tool returns verificationStatus=pending after Amazon accepts the request.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      shippingBusinessId:z.string().optional(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().shipping.cancelShipment(
    input.marketplaceId,
    input.shipmentId,
    input.approved,
    input.shippingBusinessId
  )));

  server.registerTool('shipping_get_additional_inputs',{
    description:'Get Shipping v2 additional-input schema for shipment purchase.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getAdditionalInputs(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_carrier_account_form_inputs',{
    description:'Get Shipping v2 carrier-account form inputs.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getCarrierAccountFormInputs(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_carrier_accounts',{
    description:'Get Shipping v2 carrier accounts.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),shippingBusinessId:z.string().optional()})
  },async input=>toolResult(await runtime().shipping.getCarrierAccounts(input.marketplaceId,input.body,input.shippingBusinessId)));

  server.registerTool('easy_ship_list_handover_slots',{
    description:'List Easy Ship handover slots.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown()})
  },async input=>toolResult(await runtime().easyShip.listHandoverSlots(input.marketplaceId,input.body)));

  server.registerTool('easy_ship_get_scheduled_package',{
    description:'Get Easy Ship scheduled package.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()]))})
  },async input=>toolResult(await runtime().easyShip.getScheduledPackage(input.marketplaceId,input.query)));

  server.registerTool('easy_ship_update_scheduled_packages',{
    description:'Update Easy Ship scheduled package(s). Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().easyShip.updateScheduledPackages(input.marketplaceId,input.body,input.approved)));

  server.registerTool('easy_ship_create_bulk_packages',{
    description:'Create Easy Ship packages in bulk. Requires approved=true.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:z.unknown(),approved:z.literal(true)})
  },async input=>toolResult(await runtime().easyShip.createScheduledPackageBulk(input.marketplaceId,input.body,input.approved)));

  server.registerTool('external_fulfillment_list_shipments',{
    description:'List External Fulfillment shipments.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})})
  },async input=>toolResult(await runtime().externalFulfillment.listShipments(input.marketplaceId,input.query)));

  server.registerTool('external_fulfillment_get_shipment',{
    description:'Get one External Fulfillment shipment.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1)})
  },async input=>toolResult(await runtime().externalFulfillment.getShipment(input.marketplaceId,input.shipmentId)));

  server.registerTool('external_fulfillment_process_shipment',{
    description:'Confirm or reject an External Fulfillment shipment. Requires one-time owner approval and returns read-back verification evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      operation:z.enum(['CONFIRM','REJECT']),
      body:externalShipmentAcknowledgementBodySchema.optional(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.processShipment(
    input.marketplaceId,
    input.shipmentId,
    input.operation,
    input.body,
    input.approved
  )));

  server.registerTool('external_fulfillment_create_packages',{
    description:'Create External Fulfillment shipment packages. Requires one-time owner approval and read-back verification.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:externalPackagesBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.createPackages(
    input.marketplaceId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_batch_inventory',{
    description:'Run External Fulfillment batch inventory requests. Because a batch may update inventory, a one-time owner approval is always required; result is marked pending when no single authoritative batch read-back exists.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:externalBatchInventoryBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.batchInventory(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_list_returns',{
    description:'List External Fulfillment returns.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})})
  },async input=>toolResult(await runtime().externalFulfillment.listReturns(input.marketplaceId,input.query)));

  server.registerTool('external_fulfillment_get_return',{
    description:'Get one External Fulfillment return.',
    inputSchema:z.object({marketplaceId:z.string().min(1),returnId:z.string().min(1)})
  },async input=>toolResult(await runtime().externalFulfillment.getReturn(input.marketplaceId,input.returnId)));


  server.registerTool('update_inbound_plan_name',{
    description:'Rename an FBA inbound plan. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      name:fbaPlanNameSchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fbaInbound.updatePlanName(
    input.marketplaceId,input.inboundPlanId,input.name,input.approved
  )));

  server.registerTool('list_inbound_packing_group_boxes',{
    description:'List boxes for an inbound packing group.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      packingGroupId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listPackingGroupBoxes(
    input.marketplaceId,input.inboundPlanId,input.packingGroupId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_items',{
    description:'List items in one FBA inbound shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listShipmentItems(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_boxes',{
    description:'List boxes in one FBA inbound shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listShipmentBoxes(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_pallets',{
    description:'List pallets in one FBA inbound shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fbaInbound.listShipmentPallets(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

  server.registerTool('update_inbound_shipment_name',{
    description:'Rename an FBA inbound shipment. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      name:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fbaInbound.updateShipmentName(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.name,input.approved
  )));

  server.registerTool('update_inbound_source_address',{
    description:'Update source address for an FBA inbound shipment. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:fbaSourceAddressBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fbaInbound.updateShipmentSourceAddress(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('create_inbound_item_labels',{
    description:'Create marketplace item labels for FBA inbound items.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown()
    })
  },async input=>toolResult(await runtime().fbaInbound.createMarketplaceItemLabels(
    input.marketplaceId,input.body
  )));

  server.registerTool('list_fulfillment_orders',{
    description:'List MCF/Fulfillment Outbound orders.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      queryStartDate:z.string().min(1),
      nextToken:z.string().optional()
    })
  },async input=>toolResult(await runtime().fulfillmentOutbound.list(
    input.marketplaceId,input.queryStartDate,input.nextToken
  )));

  server.registerTool('get_fulfillment_order',{
    description:'Get one MCF/Fulfillment Outbound order.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      sellerFulfillmentOrderId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().fulfillmentOutbound.get(
    input.marketplaceId,input.sellerFulfillmentOrderId
  )));

  server.registerTool('update_fulfillment_order',{
    description:'Update an MCF/Fulfillment Outbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      sellerFulfillmentOrderId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fulfillmentOutbound.update(
    input.marketplaceId,input.sellerFulfillmentOrderId,input.body,input.approved
  )));

  server.registerTool('cancel_fulfillment_order',{
    description:'Cancel an MCF/Fulfillment Outbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      sellerFulfillmentOrderId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fulfillmentOutbound.cancel(
    input.marketplaceId,input.sellerFulfillmentOrderId,input.approved
  )));

  server.registerTool('get_fulfillment_tracking',{
    description:'Get MCF/Fulfillment Outbound package tracking details.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      packageTrackingId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().fulfillmentOutbound.tracking(
    input.marketplaceId,input.packageTrackingId
  )));

  server.registerTool('create_fulfillment_return',{
    description:'Create an MCF/Fulfillment Outbound return. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      sellerFulfillmentOrderId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().fulfillmentOutbound.createReturn(
    input.marketplaceId,input.sellerFulfillmentOrderId,input.body,input.approved
  )));

  server.registerTool('get_supply_source',{
    description:'Get one Supply Source.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      supplySourceId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().supplySources.get(
    input.marketplaceId,input.supplySourceId
  )));

  server.registerTool('create_supply_source',{
    description:'Create a Supply Source. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:createSupplySourceBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().supplySources.create(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('update_supply_source',{
    description:'Update a Supply Source. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      supplySourceId:z.string().min(1),
      body:updateSupplySourceBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().supplySources.update(
    input.marketplaceId,input.supplySourceId,input.body,input.approved
  )));

  server.registerTool('update_supply_source_status',{
    description:'Activate or deactivate a Supply Source. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      supplySourceId:z.string().min(1),
      status:updateSupplySourceStatusSchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().supplySources.updateStatus(
    input.marketplaceId,input.supplySourceId,input.status,input.approved
  )));

  server.registerTool('list_awd_inbound_shipments',{
    description:'List Amazon Warehousing and Distribution inbound shipments.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    })
  },async input=>toolResult(await runtime().awd.listInboundShipments(
    input.marketplaceId,input.query
  )));

  server.registerTool('external_fulfillment_update_package',{
    description:'Update an External Fulfillment package. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      packageId:z.string().min(1),
      body:externalPackageBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.updatePackage(
    input.marketplaceId,input.shipmentId,input.packageId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_update_package_status',{
    description:'Update External Fulfillment package status. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      packageId:z.string().min(1),
      body:externalPackageDeliveryStatusBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.updatePackageStatus(
    input.marketplaceId,input.shipmentId,input.packageId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_shipping_options',{
    description:'Retrieve External Fulfillment shipping options.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    })
  },async input=>toolResult(await runtime().externalFulfillment.retrieveShippingOptions(
    input.marketplaceId,input.shipmentId,input.query
  )));

  server.registerTool('external_fulfillment_generate_invoice',{
    description:'Generate an External Fulfillment invoice. Official operation is bodyless; requires one-time owner approval and verifies invoice retrieval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.generateInvoice(
    input.marketplaceId,input.shipmentId,input.approved
  )));

  server.registerTool('external_fulfillment_retrieve_invoice',{
    description:'Retrieve the current External Fulfillment invoice for a shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().externalFulfillment.retrieveInvoice(
    input.marketplaceId,input.shipmentId
  )));

  server.registerTool('external_fulfillment_generate_ship_labels',{
    description:'Generate External Fulfillment shipping labels for selected packages. Requires one-time owner approval and shipment-status read-back evidence.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:externalShipLabelsBodySchema,
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().externalFulfillment.generateShipLabels(
    input.marketplaceId,input.shipmentId,input.body,input.approved
  )));


  server.registerTool('awd_check_inbound_eligibility',{
    description:'Check AWD inbound eligibility.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown()
    })
  },async input=>toolResult(await runtime().awd.checkInboundEligibility(
    input.marketplaceId,input.body
  )));

  server.registerTool('awd_create_inbound_order',{
    description:'Create an AWD inbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.createInbound(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('awd_get_inbound_order',{
    description:'Get one AWD inbound order.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().awd.getInbound(
    input.marketplaceId,input.orderId
  )));

  server.registerTool('awd_update_inbound_order',{
    description:'Update an AWD inbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.updateInbound(
    input.marketplaceId,input.orderId,input.body,input.approved
  )));

  server.registerTool('awd_cancel_inbound_order',{
    description:'Cancel an AWD inbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.cancelInbound(
    input.marketplaceId,input.orderId,input.approved
  )));

  server.registerTool('awd_confirm_inbound_order',{
    description:'Confirm an AWD inbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.confirmInbound(
    input.marketplaceId,input.orderId,input.approved
  )));

  server.registerTool('awd_get_inbound_shipment',{
    description:'Get one AWD inbound shipment.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().awd.getInboundShipment(
    input.marketplaceId,input.shipmentId
  )));

  server.registerTool('awd_get_inbound_shipment_labels',{
    description:'Get AWD inbound shipment labels.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    })
  },async input=>toolResult(await runtime().awd.getInboundShipmentLabels(
    input.marketplaceId,input.shipmentId,input.query
  )));

  server.registerTool('awd_get_label_page_types',{
    description:'Get supported AWD label page types.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().awd.getLabelPageTypes(
    input.marketplaceId,input.shipmentId
  )));

  server.registerTool('awd_update_inbound_transport',{
    description:'Update AWD inbound shipment transport details. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.updateInboundShipmentTransport(
    input.marketplaceId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('awd_list_outbound_orders',{
    description:'List AWD outbound orders.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    })
  },async input=>toolResult(await runtime().awd.listOutbounds(
    input.marketplaceId,input.query
  )));

  server.registerTool('awd_create_outbound_order',{
    description:'Create an AWD outbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.createOutbound(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('awd_get_outbound_order',{
    description:'Get one AWD outbound order.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().awd.getOutbound(
    input.marketplaceId,input.orderId
  )));

  server.registerTool('awd_update_outbound_order',{
    description:'Update an AWD outbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.updateOutbound(
    input.marketplaceId,input.orderId,input.body,input.approved
  )));

  server.registerTool('awd_confirm_outbound_order',{
    description:'Confirm an AWD outbound order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.confirmOutbound(
    input.marketplaceId,input.orderId,input.approved
  )));

  server.registerTool('awd_list_replenishment_orders',{
    description:'List AWD replenishment orders.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    })
  },async input=>toolResult(await runtime().awd.listReplenishmentOrders(
    input.marketplaceId,input.query
  )));

  server.registerTool('awd_create_replenishment_order',{
    description:'Create an AWD replenishment order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.unknown(),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.createReplenishmentOrder(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('awd_get_replenishment_order',{
    description:'Get one AWD replenishment order.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1)
    })
  },async input=>toolResult(await runtime().awd.getReplenishmentOrder(
    input.marketplaceId,input.orderId
  )));

  server.registerTool('awd_confirm_replenishment_order',{
    description:'Confirm an AWD replenishment order. Requires one-time owner approval.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    })
  },async input=>toolResult(await runtime().awd.confirmReplenishmentOrder(
    input.marketplaceId,input.orderId,input.approved
  )));

}
