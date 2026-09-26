import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { AmazonRuntime } from '../runtime.js';
import { guardToolHandler } from './result.js';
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
  fbaShipmentNameSchema,
  fbaCreateInboundPlanBodySchema,
  fbaGeneratePlacementOptionsBodySchema,
  fbaGenerateTransportationOptionsBodySchema,
  fbaConfirmTransportationOptionsBodySchema,
  fbaCreateMarketplaceItemLabelsBodySchema
} from './schemas/fba-inbound.js';
import {
  awdInboundPackagesBodySchema,
  awdCreateInboundBodySchema,
  awdTransportBodySchema,
  awdCreateOutboundBodySchema,
  awdCreateReplenishmentBodySchema,
  awdUpdateInboundBodySchema,
  awdUpdateOutboundBodySchema
} from './schemas/awd.js';
import {
  fulfillmentPreviewBodySchema,
  createFulfillmentOrderBodySchema,
  createFulfillmentReturnBodySchema
} from './schemas/fulfillment-outbound.js';
import {
  easyShipListSlotsBodySchema,
  easyShipCreatePackageBodySchema,
  easyShipUpdatePackagesBodySchema,
  easyShipBulkBodySchema
} from './schemas/easy-ship.js';
import {
  merchantEligibleServicesBodySchema,
  merchantAdditionalInputsBodySchema,
  merchantCreateShipmentBodySchema
} from './schemas/merchant-fulfillment.js';
import {
  shippingRatesBodySchema,
  shippingPurchaseBodySchema,
  shippingDirectPurchaseBodySchema,
  shippingOneClickBodySchema,
  shippingCarrierAccountsBodySchema
} from './schemas/shipping-v2.js';
import { redact } from '../core/redaction.js';

const fbaItemInputSchema=z.object({
  msku:z.string().min(1),
  quantity:z.number().int().positive(),
  labelOwner:z.string().min(1),
  prepOwner:z.string().min(1),
  expiration:z.string().optional(),
  manufacturingLotCode:z.string().optional()
});

const fbaContentUpdatePreviewBodySchema=z.object({
  boxes:z.array(z.object({
    contentInformationSource:z.string().min(1),
    dimensions:z.record(z.union([z.string(),z.number(),z.boolean()])),
    quantity:z.number().int().positive(),
    weight:z.record(z.union([z.string(),z.number(),z.boolean()])),
    items:z.array(fbaItemInputSchema).optional(),
    packageId:z.string().optional()
  })).min(1),
  items:z.array(fbaItemInputSchema).min(1)
});

const fbaSelfShipSlotRequestSchema=z.object({
  desiredStartDate:z.string().min(1).optional(),
  desiredEndDate:z.string().min(1).optional()
});

const fbaReasonCommentSchema=z.object({
  reasonComment:z.enum([
    'APPOINTMENT_REQUESTED_BY_MISTAKE',
    'VEHICLE_DELAY',
    'SLOT_NOT_SUITABLE',
    'OUTSIDE_CARRIER_BUSINESS_HOURS',
    'UNFAVOURABLE_EXTERNAL_CONDITIONS',
    'PROCUREMENT_DELAY',
    'SHIPPING_PLAN_CHANGED',
    'INCREASED_QUANTITY',
    'OTHER'
  ]).optional()
});

const shippingClaimBodySchema=z.object({
  trackingId:z.string().min(1),
  claimReason:z.enum([
    'LOST_IN_TRANSIT',
    'DAMAGED_IN_TRANSIT',
    'DELIVERED_NOT_RECEIVED',
    'ITEM_MISSING_SWITCHEROO',
    'COD_ABUSE'
  ]),
  settlementType:z.enum(['REFUND','CERTIFICATE_OF_FACT']),
  declaredValue:z.object({
    value:z.number(),
    unit:z.string().min(1)
  }).optional(),
  isReplacementPackageSent:z.boolean().optional(),
  proofs:z.array(z.string().min(1)).optional()
});

const shippingNdrFeedbackBodySchema=z.object({
  trackingId:z.string().min(1),
  ndrAction:z.enum(['RESCHEDULE','REATTEMPT','RTO']),
  ndrRequestData:z.object({
    rescheduleDate:z.string().optional(),
    additionalAddressNotes:z.string().optional()
  }).optional()
});

const shippingAddressSchema=z.object({
  name:z.string().min(1),
  addressLine1:z.string().min(1),
  addressLine2:z.string().optional(),
  addressLine3:z.string().optional(),
  city:z.string().min(1),
  stateOrRegion:z.string().min(1),
  postalCode:z.string().min(1),
  countryCode:z.string().min(1),
  phoneNumber:z.string().optional(),
  email:z.string().optional()
});

const shippingClientReferenceDetailSchema=z.object({
  clientReferenceType:z.string().min(1),
  clientReferenceId:z.string().min(1)
});

const shippingCollectionFormBodySchema=z.object({
  carrierId:z.string().min(1),
  shipFromAddress:shippingAddressSchema.optional(),
  clientReferenceDetails:z.array(shippingClientReferenceDetailSchema).optional()
});

const shippingCollectionFormHistoryBodySchema=z.object({
  maxResults:z.number().int().positive().optional(),
  carrierId:z.string().min(1).optional(),
  shipFromAddress:shippingAddressSchema.optional(),
  dateRange:z.object({
    startDate:z.string().optional(),
    endDate:z.string().optional()
  }).optional(),
  clientReferenceDetails:z.array(shippingClientReferenceDetailSchema).optional()
});

const shippingLinkCarrierAccountBodySchema=z.object({
  carrierAccountType:z.string().min(1),
  carrierAccountAttributes:z.array(z.record(z.union([z.string(),z.number(),z.boolean()]))),
  encryptedCarrierAccountAttributes:z.array(z.record(z.union([z.string(),z.number(),z.boolean()]))).optional(),
  clientReferenceDetails:z.array(shippingClientReferenceDetailSchema).optional()
});

const shippingUnlinkCarrierAccountBodySchema=z.object({
  accountId:z.string().min(1).optional(),
  clientReferenceDetails:z.array(shippingClientReferenceDetailSchema).optional()
});

const fulfillmentOffersBodySchema=z.object({
  items:z.array(z.record(z.union([z.string(),z.number(),z.boolean()]))).min(1),
  origin:z.record(z.union([z.string(),z.number(),z.boolean()])),
  destination:z.record(z.union([z.string(),z.number(),z.boolean()])).optional(),
  fulfillmentConfiguration:z.record(z.union([z.string(),z.number(),z.boolean()])).optional(),
  marketplaceId:z.string().min(1).optional()
});

export function registerLogisticsTools(server:McpServer,runtime:()=>AmazonRuntime):void {
  server.registerTool('get_fba_inbound_eligibility',{
    description:'Check whether an item is eligible for FBA inbound (program INBOUND) or commingling (program COMMINGLING) before planning. Call this first in the pipeline, before create_inbound_plan. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and the ASIN (Amazon catalog product ID). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),asin:z.string().min(1),program:z.enum(['INBOUND','COMMINGLING'])}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get fba inbound eligibility' }
  },input=>guardToolHandler(async () => await runtime().fbaInboundEligibility.getItemEligibilityPreview(input.marketplaceId,input)));

  server.registerTool('list_inbound_plans',{
    description:'List the seller\'s FBA inbound plans. Use this to FIND a plan; use get_inbound_plan only when you already have the inboundPlanId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); paginate with nextToken. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),pageSize:z.number().int().positive().optional(),paginationToken:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound plans' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.list(input.marketplaceId,input.pageSize,input.paginationToken)));

  server.registerTool('get_inbound_plan',{
    description:'Get one FBA inbound plan\'s details by ID. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and inboundPlanId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get inbound plan' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.get(input.marketplaceId,input.inboundPlanId)));

  server.registerTool('create_inbound_plan',{
    description:'Create an FBA inbound plan with the official 2024-03-20 request schema. This starts the pipeline; check eligibility first and set packing information next. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the plan body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:fbaCreateInboundPlanBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create inbound plan' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.create(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('cancel_inbound_plan',{
    description:'Cancel an existing FBA inbound plan. Use list_inbound_plans to FIND the plan and get_inbound_plan to inspect it before cancelling. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Cancel inbound plan' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.cancel(input.marketplaceId,input.inboundPlanId,input.approved)));

  server.registerTool('list_inbound_plan_items',{
    description:'List the items inside an FBA inbound plan. Use get_inbound_plan for the plan header; use this for its item list. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and inboundPlanId; paginate with nextToken. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound plan items' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.items(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('get_inbound_shipment',{
    description:'Get one shipment\'s details within an FBA inbound plan. Use the list tool to FIND by filters; use the get_* tool only when you already have the ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, and shipmentId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get inbound shipment' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.getShipment(input.marketplaceId,input.inboundPlanId,input.shipmentId)));

  server.registerTool('set_inbound_packing_information',{
    description:'Set the packing information (boxes and pallets) for an FBA inbound plan. This runs right after create_inbound_plan and before generating packing options. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, the packing body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),body:fbaSetPackingInformationBodySchema,approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Set inbound packing information' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.setPackingInformation(input.marketplaceId,input.inboundPlanId,input.body,input.approved)));

  server.registerTool('generate_inbound_packing_options',{
    description:'Compute the available FBA inbound packing options for a plan. This starts the generate -> list -> confirm sequence for packing: generate to compute, list_inbound_packing_options to view, confirm_inbound_packing_option to lock the choice. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and inboundPlanId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Generate inbound packing options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.generatePackingOptions(
    input.marketplaceId,
    input.inboundPlanId
  )));

  server.registerTool('list_inbound_packing_options',{
    description:'Show the FBA inbound packing options already generated for a plan. Use generate_inbound_packing_options first if no options exist; use confirm_inbound_packing_option to lock one. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and inboundPlanId; paginate with nextToken. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound packing options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listPackingOptions(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('confirm_inbound_packing_option',{
    description:'Lock in the chosen FBA inbound packing option for a plan. This is the mutating step of the generate -> list -> confirm packing sequence. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, packingOptionId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),packingOptionId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Confirm inbound packing option' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.confirmPackingOption(input.marketplaceId,input.inboundPlanId,input.packingOptionId,input.approved)));

  server.registerTool('generate_inbound_placement_options',{
    description:'Compute the available FBA inbound placement options (which fulfillment centers receive the inventory) for a plan. This starts the generate -> list -> confirm sequence for placement, run after packing is confirmed. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, and the placement request body. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      body:fbaGeneratePlacementOptionsBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Generate inbound placement options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.generatePlacementOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.body
  )));

  server.registerTool('list_inbound_placement_options',{
    description:'Show the FBA inbound placement options already generated for a plan. Use generate_inbound_placement_options first if none exist; use confirm_inbound_placement_option to lock one. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and inboundPlanId; paginate with nextToken. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),paginationToken:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound placement options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listPlacementOptions(input.marketplaceId,input.inboundPlanId,input.paginationToken)));

  server.registerTool('confirm_inbound_placement_option',{
    description:'Lock in the chosen FBA inbound placement option for a plan, deciding which fulfillment centers get the stock. This is the mutating step of the generate -> list -> confirm placement sequence. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, placementOptionId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),placementOptionId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Confirm inbound placement option' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.confirmPlacementOption(input.marketplaceId,input.inboundPlanId,input.placementOptionId,input.approved)));

  server.registerTool('generate_inbound_transportation_options',{
    description:'Compute the available FBA inbound transportation options (carrier and shipment method choices) for a plan. This starts the generate -> list -> confirm sequence for transportation, run after placement is confirmed. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, and the transportation request body. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      body:fbaGenerateTransportationOptionsBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Generate inbound transportation options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.generateTransportationOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.body
  )));

  server.registerTool('list_inbound_transportation_options',{
    description:'Show the FBA inbound transportation options already generated for a shipment. Unlike the packing and placement lists, this one is per shipment. Use generate_inbound_transportation_options first if none exist; use confirm_inbound_transportation_options to lock the choice. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, and shipmentId; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound transportation options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listTransportationOptions(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken)));

  server.registerTool('confirm_inbound_transportation_options',{
    description:'Lock in the chosen FBA inbound transportation options for a plan. This is the mutating step of the generate -> list -> confirm transportation sequence. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, the confirmation body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      body:fbaConfirmTransportationOptionsBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Confirm inbound transportation options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.confirmTransportationOptions(
    input.marketplaceId,input.inboundPlanId,input.body,input.approved
  )));

  server.registerTool('get_inbound_prep_details',{
    description:'Get prep details (labelling and polybagging requirements) for items by their MSKU list. Use this to read the current prep state; use set_inbound_prep_details to change it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and mskus as a string list. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),mskus:z.array(z.string().min(1)).min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get inbound prep details' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listPrepDetails(input.marketplaceId,input.mskus)));

  server.registerTool('set_inbound_prep_details',{
    description:'Set the prep details for items by their MSKU list. Read the current state with get_inbound_prep_details first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the prep body with a matching marketplaceId and mskuPrepDetails, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:fbaSetPrepDetailsBodySchema,approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Set inbound prep details' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.setPrepDetails(input.marketplaceId,input.body,input.approved)));

  server.registerTool('get_inbound_compliance_details',{
    description:'Get item compliance details for items by their MSKU list. Use this to read the current compliance state; use update_inbound_compliance_details to change it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and mskus as a string list. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),mskus:z.array(z.string().min(1)).min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get inbound compliance details' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listItemComplianceDetails(input.marketplaceId,input.mskus)));

  server.registerTool('update_inbound_compliance_details',{
    description:'Update item compliance details for one MSKU. Read the current state with get_inbound_compliance_details first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the compliance body with msku and taxDetails, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),body:fbaUpdateComplianceBodySchema,approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update inbound compliance details' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.updateItemComplianceDetails(input.marketplaceId,input.body,input.approved)));

  server.registerTool('update_inbound_tracking',{
    description:'Update the tracking details for one shipment in an FBA inbound plan. This is per shipment, so use get_inbound_plan to FIND the shipmentId first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, shipmentId, the tracking body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),body:fbaTrackingDetailsBodySchema,approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update inbound tracking' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.updateShipmentTrackingDetails(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.body,input.approved)));

  server.registerTool('generate_inbound_delivery_window_options',{
    description:'Compute the available delivery-window options for a shipment in an FBA inbound plan. This starts the generate -> list -> confirm sequence for the delivery window, run near the end of the pipeline. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, and shipmentId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Generate inbound delivery window options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.generateDeliveryWindowOptions(
    input.marketplaceId,
    input.inboundPlanId,
    input.shipmentId
  )));

  server.registerTool('list_inbound_delivery_window_options',{
    description:'Show the delivery-window options already generated for a shipment in an FBA inbound plan. Use generate_inbound_delivery_window_options first if none exist; use confirm_inbound_delivery_window to lock one. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, and shipmentId; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound delivery window options' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listDeliveryWindowOptions(input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken)));

  server.registerTool('confirm_inbound_delivery_window',{
    description:'Lock in the chosen delivery window for a shipment in an FBA inbound plan. This is the mutating step of the generate -> list -> confirm delivery-window sequence. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), inboundPlanId, shipmentId, deliveryWindowOptionId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),inboundPlanId:z.string().min(1),shipmentId:z.string().min(1),
      deliveryWindowOptionId:z.string().min(1),approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Confirm inbound delivery window' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.confirmDeliveryWindowOptions(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.deliveryWindowOptionId,input.approved
  )));

  server.registerTool('get_inbound_operation_status',{
    description:'Poll the status of an async FBA inbound operation, such as option generation. Use this to check whether a generate_* operation finished before listing its options. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and operationId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),operationId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get inbound operation status' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.operation(input.marketplaceId,input.operationId)));

  server.registerTool('get_fulfillment_preview',{
    description:'Estimate an MCF order\'s cost, timing, and fulfillability without creating anything (v2026-07-04 getOrderPreview). Run before create_fulfillment_order to sanity-check the plan. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and the preview body with destination, origin countryCode, lineItems, and service tiers; excludeEstimatedFees skips fee estimates. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:fulfillmentPreviewBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get fulfillment preview' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.preview(
    input.marketplaceId,input.body
  )));

  server.registerTool('create_fulfillment_order',{
    description:'Create an MCF order so Amazon ships it from FBA inventory (v2026-07-04 createOrder). Use get_fulfillment_preview to estimate cost. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), orderId, destination, origin countryCode, lineItems, and approved=true; optional channel and fulfillmentConfiguration (service tiers, SHIP/HOLD action, packaging). May process asynchronously (202 Accepted). Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:createFulfillmentOrderBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create fulfillment order' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.create(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('shipping_get_rates',{
    description:'Quote Amazon Shipping v2 rates for a shipment without buying a label. This starts the rate -> purchase -> track sequence. Use this to FIND rates; use shipping_purchase_shipment, shipping_direct_purchase, or shipping_one_click to buy. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and the rates request body. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingRatesBodySchema,
      shippingBusinessId:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get rates' }
  },input=>guardToolHandler(async () => await runtime().shipping.getRates(
    input.marketplaceId,input.body,input.shippingBusinessId
  )));

  server.registerTool('shipping_purchase_shipment',{
    description:'Buy an Amazon Shipping v2 label after quoting rates. Use shipping_get_rates first to compare quotes; use shipping_one_click for the fastest purchase flow. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the purchase body, and approved=true; optional idempotencyKey (a UUID is generated if omitted). Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingPurchaseBodySchema,
      approved:z.literal(true),
      shippingBusinessId:z.string().optional(),
      idempotencyKey:z.string().min(1).max(128).optional()
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Shipping purchase shipment' }
  },input=>guardToolHandler(async () => await runtime().shipping.purchaseShipment(
    input.marketplaceId,
    input.body,
    input.approved,
    input.shippingBusinessId,
    input.idempotencyKey
  )));

  server.registerTool('easy_ship_create_scheduled_package',{
    description:'Create an Easy Ship (India) scheduled package for an order. Use easy_ship_list_handover_slots first to pick a pickup slot; use easy_ship_create_bulk_packages for many orders at once. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the package body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:easyShipCreatePackageBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Easy ship create scheduled package' }
  },input=>guardToolHandler(async () => await runtime().easyShip.createScheduledPackage(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('list_awd_inventory',{
    description:'List inventory held in Amazon Warehousing and Distribution (AWD). Optionally filter by SKU (your own seller inventory ID). Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),sku:z.string().optional(),sortOrder:z.enum(['ASCENDING','DESCENDING']).optional(),
      details:z.enum(['SHOW','HIDE']).optional(),nextToken:z.string().optional(),maxResults:z.number().int().positive().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List awd inventory' }
  },input=>guardToolHandler(async () => await runtime().awd.listInventory(input.marketplaceId,input)));

  server.registerTool('list_supply_sources',{
    description:'List the seller\'s configured supply sources (origins of inbound inventory, referenced when creating inbound plans). Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); paginate with nextToken. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),nextPageToken:z.string().optional(),pageSize:z.number().int().positive().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List supply sources' }
  },input=>guardToolHandler(async () => await runtime().supplySources.list(input.marketplaceId,input.nextPageToken,input.pageSize)));
  server.registerTool('get_eligible_merchant_shipping_services',{
    description:'Get the eligible Buy Shipping (Merchant Fulfillment) services for a seller-fulfilled order. This starts the eligible services -> additional inputs -> create shipment sequence. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and the request body. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:merchantEligibleServicesBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get eligible merchant shipping services' }
  },input=>guardToolHandler(async () => await runtime().merchantFulfillment.eligibleServices(
    input.marketplaceId,input.body
  )));

  server.registerTool('get_merchant_shipping_additional_inputs',{
    description:'Get the extra seller inputs a Buy Shipping service requires before purchase. Call after get_eligible_merchant_shipping_services and before create_merchant_fulfillment_shipment. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and the request body. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:merchantAdditionalInputsBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get merchant shipping additional inputs' }
  },input=>guardToolHandler(async () => await runtime().merchantFulfillment.additionalSellerInputs(
    input.marketplaceId,input.body
  )));

  server.registerTool('create_merchant_fulfillment_shipment',{
    description:'Buy a Merchant Fulfillment (Buy Shipping) label for a seller-fulfilled order. Call after get_eligible_merchant_shipping_services and get_merchant_shipping_additional_inputs. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the shipment body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:merchantCreateShipmentBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create merchant fulfillment shipment' }
  },input=>guardToolHandler(async () => await runtime().merchantFulfillment.createShipment(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('get_merchant_fulfillment_shipment',{
    description:'Get a Merchant Fulfillment shipment\'s details by shipmentId. PII in the response is redacted before it reaches you. Use this to inspect a shipment created by create_merchant_fulfillment_shipment. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and shipmentId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get merchant fulfillment shipment' }
  },input=>guardToolHandler(async () => {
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
    return redact(shipment);
  }));

  server.registerTool('cancel_merchant_fulfillment_shipment',{
    description:'Cancel a Merchant Fulfillment shipment. Use get_merchant_fulfillment_shipment to inspect it first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), shipmentId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1),approved:z.literal(true)}),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Cancel merchant fulfillment shipment' }
  },input=>guardToolHandler(async () => await runtime().merchantFulfillment.cancelShipment(input.marketplaceId,input.shipmentId,input.approved)));

  server.registerTool('shipping_direct_purchase',{
    description:'Buy an Amazon Shipping v2 label in one call without a separate rate quote. Use shipping_get_rates first if you want to compare quotes. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the purchase body, and approved=true; optional idempotencyKey and locale. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingDirectPurchaseBodySchema,
      shippingBusinessId:z.string().optional(),
      idempotencyKey:z.string().min(1).max(128).optional(),
      locale:z.string().min(2).max(20).optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Shipping direct purchase' }
  },input=>guardToolHandler(async () => await runtime().shipping.directPurchaseShipment(
    input.marketplaceId,
    input.body,
    input.approved,
    input.shippingBusinessId,
    input.idempotencyKey,
    input.locale
  )));

  server.registerTool('shipping_one_click',{
    description:'Buy an Amazon Shipping v2 label with the fastest one-click purchase flow. Use shipping_get_rates first to compare quotes; use shipping_purchase_shipment or shipping_direct_purchase for the standard purchase flow. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the request body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingOneClickBodySchema,
      shippingBusinessId:z.string().optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Shipping one click' }
  },input=>guardToolHandler(async () => await runtime().shipping.oneClickShipment(
    input.marketplaceId,input.body,input.approved,input.shippingBusinessId
  )));

  server.registerTool('shipping_get_tracking',{
    description:'Get Amazon Shipping v2 tracking information for a shipment. Use this after buying a label; use shipping_get_documents for the label documents. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and query filters; optional shippingBusinessId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({}),shippingBusinessId:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get tracking' }
  },input=>guardToolHandler(async () => await runtime().shipping.getTracking(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_documents',{
    description:'Get Amazon Shipping v2 shipment documents (labels and forms) for a purchased shipment. Use this after buying a label; use shipping_get_tracking for status updates. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and shipmentId; optional shippingBusinessId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({}),shippingBusinessId:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get documents' }
  },input=>guardToolHandler(async () => await runtime().shipping.getShipmentDocuments(input.marketplaceId,input.shipmentId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_cancel_shipment',{
    description:'Request cancellation of an Amazon Shipping v2 shipment. Amazon exposes no status GET for this API, so verification stays pending after Amazon accepts the request. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), shipmentId, and approved=true; optional shippingBusinessId. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      shippingBusinessId:z.string().optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping cancel shipment' }
  },input=>guardToolHandler(async () => await runtime().shipping.cancelShipment(
    input.marketplaceId,
    input.shipmentId,
    input.approved,
    input.shippingBusinessId
  )));

  server.registerTool('shipping_get_additional_inputs',{
    description:'Get the extra required inputs schema needed to purchase an Amazon Shipping v2 shipment. Call this when a purchase asks for more inputs, before retrying the buy. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and query filters; optional shippingBusinessId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])),shippingBusinessId:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get additional inputs' }
  },input=>guardToolHandler(async () => await runtime().shipping.getAdditionalInputs(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_carrier_account_form_inputs',{
    description:'Get the form inputs needed to set up an Amazon Shipping v2 carrier account. Use this to see what fields a carrier requires; use shipping_get_carrier_accounts to list existing accounts. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and query filters; optional shippingBusinessId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])),shippingBusinessId:z.string().optional()}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get carrier account form inputs' }
  },input=>guardToolHandler(async () => await runtime().shipping.getCarrierAccountFormInputs(input.marketplaceId,input.query,input.shippingBusinessId)));

  server.registerTool('shipping_get_carrier_accounts',{
    description:'List the seller\'s Amazon Shipping v2 carrier accounts. Use this to FIND an account; use shipping_get_carrier_account_form_inputs for the setup form of a new one. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and the request body; optional shippingBusinessId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingCarrierAccountsBodySchema,
      shippingBusinessId:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get carrier accounts' }
  },input=>guardToolHandler(async () => await runtime().shipping.getCarrierAccounts(
    input.marketplaceId,input.body,input.shippingBusinessId
  )));

  server.registerTool('easy_ship_list_handover_slots',{
    description:'List Easy Ship (India) handover slots, the pickup times available for scheduled packages. Call this before easy_ship_create_scheduled_package to pick a slot. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and the request body. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:easyShipListSlotsBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Easy ship list handover slots' }
  },input=>guardToolHandler(async () => await runtime().easyShip.listHandoverSlots(
    input.marketplaceId,input.body
  )));

  server.registerTool('easy_ship_get_scheduled_package',{
    description:'Get an Easy Ship (India) scheduled package\'s details. Use this to inspect a package; use easy_ship_update_scheduled_packages to change it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and query filters. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()]))}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Easy ship get scheduled package' }
  },input=>guardToolHandler(async () => await runtime().easyShip.getScheduledPackage(input.marketplaceId,input.query)));

  server.registerTool('easy_ship_update_scheduled_packages',{
    description:'Update Easy Ship (India) scheduled packages. Inspect the current state with easy_ship_get_scheduled_package first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the update body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:easyShipUpdatePackagesBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Easy ship update scheduled packages' }
  },input=>guardToolHandler(async () => await runtime().easyShip.updateScheduledPackages(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('easy_ship_create_bulk_packages',{
    description:'Create Easy Ship (India) packages in bulk from many orders at once. Use easy_ship_create_scheduled_package for a single package. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), the bulk body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:easyShipBulkBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Easy ship create bulk packages' }
  },input=>guardToolHandler(async () => await runtime().easyShip.createScheduledPackageBulk(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_list_shipments',{
    description:'List shipments handled by external (third-party) fulfillment providers rather than Amazon. Use this to FIND shipments before fetching a single one by ID. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in); query filters are optional. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'External fulfillment list shipments' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.listShipments(input.marketplaceId,input.query)));

  server.registerTool('external_fulfillment_get_shipment',{
    description:'Fetch full details of one External Fulfillment shipment, a shipment managed at a third-party warehouse. Use external_fulfillment_list_shipments to FIND a shipment; use this tool only when you already have the shipmentId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and shipmentId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),shipmentId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'External fulfillment get shipment' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.getShipment(input.marketplaceId,input.shipmentId)));

  server.registerTool('external_fulfillment_process_shipment',{
    description:'Confirm or reject an External Fulfillment shipment, accepting or refusing the warehouse\'s proposed shipment. Check the shipment with external_fulfillment_get_shipment first, then pass operation as CONFIRM or REJECT. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in), shipmentId, and operation. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      operation:z.enum(['CONFIRM','REJECT']),
      body:externalShipmentAcknowledgementBodySchema.optional(),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'External fulfillment process shipment' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.processShipment(
    input.marketplaceId,
    input.shipmentId,
    input.operation,
    input.body,
    input.approved
  )));

  server.registerTool('external_fulfillment_create_packages',{
    description:'Create packages inside an External Fulfillment shipment, defining the parcels the warehouse will ship. Use this to add new packages; use external_fulfillment_update_package to edit an existing package. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), shipmentId, and the package request body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:externalPackagesBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'External fulfillment create packages' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.createPackages(
    input.marketplaceId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_batch_inventory',{
    description:'Run batch inventory requests for External Fulfillment. A batch may update inventory quantities, so this always needs owner approval even when you only intend to read. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the batch request body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:externalBatchInventoryBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'External fulfillment batch inventory' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.batchInventory(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_list_returns',{
    description:'List External Fulfillment returns with optional filters. Use this tool to FIND a return; use external_fulfillment_get_return only when you already have the returnId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'External fulfillment list returns' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.listReturns(input.marketplaceId,input.query)));

  server.registerTool('external_fulfillment_get_return',{
    description:'Fetch full details of one External Fulfillment return. Use external_fulfillment_list_returns to FIND the return first; use this tool only when you already have the returnId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and returnId. Read-only.',
    inputSchema:z.object({marketplaceId:z.string().min(1),returnId:z.string().min(1)}),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'External fulfillment get return' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.getReturn(input.marketplaceId,input.returnId)));


  server.registerTool('update_inbound_plan_name',{
    description:'Rename an FBA inbound plan, the whole plan grouping its shipments. This renames the plan only; use update_inbound_shipment_name to rename an individual shipment inside the plan. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), inboundPlanId, and the new name. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      name:fbaPlanNameSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update inbound plan name' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.updatePlanName(
    input.marketplaceId,input.inboundPlanId,input.name,input.approved
  )));

  server.registerTool('list_inbound_packing_group_boxes',{
    description:'List the boxes defined for one packing group inside an FBA inbound plan. This is a packing-group-level drill-down, not shipment-level; use list_inbound_shipment_boxes for boxes of a specific shipment. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), inboundPlanId, and packingGroupId; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      packingGroupId:z.string().min(1),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound packing group boxes' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listPackingGroupBoxes(
    input.marketplaceId,input.inboundPlanId,input.packingGroupId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_items',{
    description:'List the items (products) packed in one FBA inbound shipment. Use this for items; use list_inbound_shipment_boxes for the shipment\'s boxes and list_inbound_shipment_pallets for its pallets. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), inboundPlanId, and shipmentId; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound shipment items' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listShipmentItems(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_boxes',{
    description:'List the boxes of one FBA inbound shipment. Use this for boxes of a shipment; use list_inbound_packing_group_boxes for boxes of a packing group, and list_inbound_shipment_items for the products inside. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), inboundPlanId, and shipmentId; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound shipment boxes' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listShipmentBoxes(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

  server.registerTool('list_inbound_shipment_pallets',{
    description:'List the pallets of one FBA inbound shipment. Use this for pallets; use list_inbound_shipment_boxes for boxes and list_inbound_shipment_items for products. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), inboundPlanId, and shipmentId; paginate with nextToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound shipment pallets' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listShipmentPallets(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.paginationToken
  )));

  server.registerTool('update_inbound_shipment_name',{
    description:'Rename one FBA inbound shipment inside an inbound plan. This renames the shipment only; use update_inbound_plan_name to rename the whole inbound plan. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), inboundPlanId, shipmentId, and the new name. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      name:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update inbound shipment name' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.updateShipmentName(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.name,input.approved
  )));

  server.registerTool('update_inbound_source_address',{
    description:'Update the pickup (source) address of one FBA inbound shipment. Use this only for the address; use update_inbound_shipment_name to rename the shipment. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), inboundPlanId, shipmentId, and the address body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:fbaSourceAddressBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update inbound source address' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.updateShipmentSourceAddress(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('create_inbound_item_labels',{
    description:'Create marketplace item labels, the product labels Amazon scans when receiving FBA inventory, for inbound items. Use this for item labels, not box or pallet labels. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), the label body with a matching marketplaceId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:fbaCreateMarketplaceItemLabelsBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create inbound item labels' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.createMarketplaceItemLabels(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('list_fulfillment_orders',{
    description:'List MCF orders for the seller\'s non-Amazon channels (v2026-07-04 listOrders). Use this to FIND orders by update time; use get_fulfillment_order only when you already have an orderId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and updatedAfter (ISO 8601, e.g. 2026-09-01T00:00:00Z); paginate with pageToken; shipments INCLUDE adds package details. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      updatedAfter:z.string().min(1),
      pageToken:z.string().optional(),
      shipments:z.enum(['INCLUDE','EXCLUDE']).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List fulfillment orders' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.list(
    input.marketplaceId,input.updatedAfter,input.pageToken,input.shipments
  )));

  server.registerTool('get_fulfillment_order',{
    description:'Fetch full details of one MCF order (v2026-07-04 getOrder). Use list_fulfillment_orders to FIND the order first; use this only when you already have an orderId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and orderId; shipments INCLUDE adds shipments, packages, and carrier tracking. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      shipments:z.enum(['INCLUDE','EXCLUDE']).optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get fulfillment order' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.get(
    input.marketplaceId,input.orderId,input.shipments
  )));

  server.registerTool('update_fulfillment_order',{
    description:'Switch a pending MCF order between HOLD and SHIP (v2026-07-04 updateOrder; only the action can change). View it first with get_fulfillment_order; use cancel_fulfillment_order to void it instead. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), orderId, action (SHIP or HOLD), and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      action:z.enum(['SHIP','HOLD']),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update fulfillment order' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.update(
    input.marketplaceId,input.orderId,input.action,input.approved
  )));

  server.registerTool('cancel_fulfillment_order',{
    description:'Cancel an MCF order that has not shipped yet (v2026-07-04 cancelOrder; processed asynchronously). Use update_fulfillment_order to switch HOLD/SHIP instead of voiding. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), orderId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Cancel fulfillment order' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.cancel(
    input.marketplaceId,input.orderId,input.approved
  )));

  server.registerTool('get_fulfillment_tracking',{
    description:'Get shipment tracking milestones for an MCF package via the grantless Shipment Tracking API (v2026-01-30 getShipmentTracking; US store only). Use get_fulfillment_order with shipments INCLUDE for an order\'s packages; use this with a carrier tracking number. Requires marketplaceId and packageTrackingId; optional carrierCode and aftn. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      packageTrackingId:z.string().min(1),
      carrierCode:z.string().optional(),
      aftn:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get fulfillment tracking' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.tracking(
    input.marketplaceId,input.packageTrackingId,input.carrierCode,input.aftn
  )));

  server.registerTool('create_fulfillment_return',{
    description:'Create a return for an MCF order, starting the customer-return process. Deprecated in v2026-07-04 with no replacement, so this still calls the legacy v2020-07-01 operation. Confirm the order exists with get_fulfillment_order first. Requires marketplaceId, sellerFulfillmentOrderId, the return body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      sellerFulfillmentOrderId:z.string().min(1),
      body:createFulfillmentReturnBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create fulfillment return' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.createReturn(
    input.marketplaceId,input.sellerFulfillmentOrderId,input.body,input.approved
  )));

  server.registerTool('get_supply_source',{
    description:'Fetch details of one Supply Source, a location Amazon pulls inventory from. Use this only when you already have the supplySourceId; use create_supply_source to register a new source. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and supplySourceId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      supplySourceId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get supply source' }
  },input=>guardToolHandler(async () => await runtime().supplySources.get(
    input.marketplaceId,input.supplySourceId
  )));

  server.registerTool('create_supply_source',{
    description:'Create a new Supply Source, registering a location Amazon can pull inventory from. This creates a record; use update_supply_source to edit an existing one. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the supply source body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:createSupplySourceBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Create supply source' }
  },input=>guardToolHandler(async () => await runtime().supplySources.create(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('update_supply_source',{
    description:'Update the details of an existing Supply Source, such as its name, address, or contacts. Use create_supply_source to register a new one; use update_supply_source_status to activate or deactivate instead. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), supplySourceId, and the update body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      supplySourceId:z.string().min(1),
      body:updateSupplySourceBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update supply source' }
  },input=>guardToolHandler(async () => await runtime().supplySources.update(
    input.marketplaceId,input.supplySourceId,input.body,input.approved
  )));

  server.registerTool('update_supply_source_status',{
    description:'Activate or deactivate a Supply Source. This changes only the status; use update_supply_source to edit its details. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), supplySourceId, and the status value. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      supplySourceId:z.string().min(1),
      status:updateSupplySourceStatusSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Update supply source status' }
  },input=>guardToolHandler(async () => await runtime().supplySources.updateStatus(
    input.marketplaceId,input.supplySourceId,input.status,input.approved
  )));

  server.registerTool('list_awd_inbound_shipments',{
    description:'List AWD (Amazon Warehousing and Distribution) inbound shipments, the consolidated view across inbound orders. Use this tool to FIND shipments; use awd_get_inbound_shipment only when you already have the shipmentId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List awd inbound shipments' }
  },input=>guardToolHandler(async () => await runtime().awd.listInboundShipments(
    input.marketplaceId,input.query
  )));

  server.registerTool('external_fulfillment_update_package',{
    description:'Edit an existing package inside an External Fulfillment shipment, such as its contents or dimensions. Use external_fulfillment_create_packages to add new packages; use external_fulfillment_update_package_status only for the delivery status. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), shipmentId, packageId, and the package body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      packageId:z.string().min(1),
      body:externalPackageBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'External fulfillment update package' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.updatePackage(
    input.marketplaceId,input.shipmentId,input.packageId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_update_package_status',{
    description:'Update the delivery status of one External Fulfillment package, such as shipped or delivered. This changes only the status; use external_fulfillment_update_package for general package edits. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), shipmentId, packageId, and the delivery-status body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      packageId:z.string().min(1),
      body:externalPackageDeliveryStatusBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'External fulfillment update package status' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.updatePackageStatus(
    input.marketplaceId,input.shipmentId,input.packageId,input.body,input.approved
  )));

  server.registerTool('external_fulfillment_shipping_options',{
    description:'Retrieve the available shipping options for an External Fulfillment shipment before you choose one. This only shows options and books nothing; use external_fulfillment_generate_ship_labels after choosing. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and shipmentId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'External fulfillment shipping options' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.retrieveShippingOptions(
    input.marketplaceId,input.shipmentId,input.query
  )));

  server.registerTool('external_fulfillment_generate_invoice',{
    description:'Generate the invoice for an External Fulfillment shipment, creating the official invoice document. Use external_fulfillment_retrieve_invoice when you only want to view the current invoice without creating anything. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and shipmentId. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'External fulfillment generate invoice' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.generateInvoice(
    input.marketplaceId,input.shipmentId,input.approved
  )));

  server.registerTool('external_fulfillment_retrieve_invoice',{
    description:'Retrieve the current invoice for an External Fulfillment shipment without creating anything new. Use external_fulfillment_generate_invoice when you need to create the invoice first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and shipmentId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'External fulfillment retrieve invoice' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.retrieveInvoice(
    input.marketplaceId,input.shipmentId
  )));

  server.registerTool('external_fulfillment_generate_ship_labels',{
    description:'Generate shipping labels for the selected packages of an External Fulfillment shipment. Check options with external_fulfillment_shipping_options before generating. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), shipmentId, and the label request body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:externalShipLabelsBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'External fulfillment generate ship labels' }
  },input=>guardToolHandler(async () => await runtime().externalFulfillment.generateShipLabels(
    input.marketplaceId,input.shipmentId,input.body,input.approved
  )));


  server.registerTool('awd_check_inbound_eligibility',{
    description:'Check whether packages are eligible to send to AWD, the first step in the AWD inbound pipeline. Run this before creating anything; use awd_create_inbound_order only after eligibility passes. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the packages body. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:awdInboundPackagesBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd check inbound eligibility' }
  },input=>guardToolHandler(async () => await runtime().awd.checkInboundEligibility(
    input.marketplaceId,input.body
  )));

  server.registerTool('awd_create_inbound_order',{
    description:'Create an AWD inbound order, booking a shipment of inventory into AWD storage. Run awd_check_inbound_eligibility first; use awd_get_inbound_order to track it after. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the inbound order body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:awdCreateInboundBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Awd create inbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.createInbound(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('awd_get_inbound_order',{
    description:'Fetch one AWD inbound order. Use this only when you already have the orderId, e.g. from awd_create_inbound_order. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and orderId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd get inbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.getInbound(
    input.marketplaceId,input.orderId
  )));

  server.registerTool('awd_update_inbound_order',{
    description:'Update an AWD inbound order while it is still editable. Review it first with awd_get_inbound_order; use awd_confirm_inbound_order to lock it or awd_cancel_inbound_order to void it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), orderId, and the update body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      body:awdUpdateInboundBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd update inbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.updateInbound(
    input.marketplaceId,input.orderId,input.body,input.approved
  )));

  server.registerTool('awd_cancel_inbound_order',{
    description:'Cancel an AWD inbound order. Use this to void it; use awd_update_inbound_order to change its details or awd_confirm_inbound_order to approve it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and orderId. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd cancel inbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.cancelInbound(
    input.marketplaceId,input.orderId,input.approved
  )));

  server.registerTool('awd_confirm_inbound_order',{
    description:'Confirm an AWD inbound order, approving and locking it in for receipt. Review it with awd_get_inbound_order first; use awd_update_inbound_order to change details before confirming. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and orderId. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Awd confirm inbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.confirmInbound(
    input.marketplaceId,input.orderId,input.approved
  )));

  server.registerTool('awd_get_inbound_shipment',{
    description:'Fetch one AWD inbound shipment, the physical shipment backing an inbound order. Use list_awd_inbound_shipments to FIND shipments; use this tool only when you already have the shipmentId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and shipmentId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd get inbound shipment' }
  },input=>guardToolHandler(async () => await runtime().awd.getInboundShipment(
    input.marketplaceId,input.shipmentId
  )));

  server.registerTool('awd_get_inbound_shipment_labels',{
    description:'Get the shipping labels for one AWD inbound shipment. Call awd_get_label_page_types first to learn the valid page types for the shipment. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), shipmentId, and optional query filters. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd get inbound shipment labels' }
  },input=>guardToolHandler(async () => await runtime().awd.getInboundShipmentLabels(
    input.marketplaceId,input.shipmentId,input.query
  )));

  server.registerTool('awd_get_label_page_types',{
    description:'List the label page types supported for one AWD inbound shipment, such as paper sizes and formats. Use this before awd_get_inbound_shipment_labels to pick a valid page type. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and shipmentId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd get label page types' }
  },input=>guardToolHandler(async () => await runtime().awd.getLabelPageTypes(
    input.marketplaceId,input.shipmentId
  )));

  server.registerTool('awd_update_inbound_transport',{
    description:'Update transport details, such as carrier or appointment information, for an AWD inbound shipment. Review the shipment with awd_get_inbound_shipment first. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), shipmentId, and the transport body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:awdTransportBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd update inbound transport' }
  },input=>guardToolHandler(async () => await runtime().awd.updateInboundShipmentTransport(
    input.marketplaceId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('awd_list_outbound_orders',{
    description:'List AWD outbound orders, inventory moving out of AWD storage. Use this tool to FIND orders; use awd_get_outbound_order only when you already have the orderId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd list outbound orders' }
  },input=>guardToolHandler(async () => await runtime().awd.listOutbounds(
    input.marketplaceId,input.query
  )));

  server.registerTool('awd_create_outbound_order',{
    description:'Create an AWD outbound order, moving inventory out of AWD storage. Use awd_get_outbound_order to track it after creation. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the outbound order body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:awdCreateOutboundBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Awd create outbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.createOutbound(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('awd_get_outbound_order',{
    description:'Fetch one AWD outbound order. Use awd_list_outbound_orders to FIND it; use this tool only when you already have the orderId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and orderId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd get outbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.getOutbound(
    input.marketplaceId,input.orderId
  )));

  server.registerTool('awd_update_outbound_order',{
    description:'Update an AWD outbound order while it is still editable. Review it first with awd_get_outbound_order; use awd_confirm_outbound_order to lock it. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com), orderId, and the update body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      body:awdUpdateOutboundBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd update outbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.updateOutbound(
    input.marketplaceId,input.orderId,input.body,input.approved
  )));

  server.registerTool('awd_confirm_outbound_order',{
    description:'Confirm an AWD outbound order, locking it in so the outbound shipment executes. Review it with awd_get_outbound_order first; update with awd_update_outbound_order before confirming. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and orderId. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Awd confirm outbound order' }
  },input=>guardToolHandler(async () => await runtime().awd.confirmOutbound(
    input.marketplaceId,input.orderId,input.approved
  )));

  server.registerTool('awd_list_replenishment_orders',{
    description:'List AWD replenishment orders, restocking transfers between AWD and Amazon fulfillment. Use this tool to FIND orders; use awd_get_replenishment_order only when you already have the orderId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in). Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      query:z.record(z.union([z.string(),z.number(),z.boolean()])).default({})
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd list replenishment orders' }
  },input=>guardToolHandler(async () => await runtime().awd.listReplenishmentOrders(
    input.marketplaceId,input.query
  )));

  server.registerTool('awd_create_replenishment_order',{
    description:'Create an AWD replenishment order to restock between AWD and Amazon fulfillment. Use awd_get_replenishment_order to track it after creation. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and the replenishment order body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:awdCreateReplenishmentBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Awd create replenishment order' }
  },input=>guardToolHandler(async () => await runtime().awd.createReplenishmentOrder(
    input.marketplaceId,input.body,input.approved
  )));

  server.registerTool('awd_get_replenishment_order',{
    description:'Fetch one AWD replenishment order. Use awd_list_replenishment_orders to FIND it; use this tool only when you already have the orderId. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com, A21TJRUUN4KGV for amazon.in) and orderId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Awd get replenishment order' }
  },input=>guardToolHandler(async () => await runtime().awd.getReplenishmentOrder(
    input.marketplaceId,input.orderId
  )));

  server.registerTool('awd_confirm_replenishment_order',{
    description:'Confirm an AWD replenishment order, locking it in so the restock transfer executes. Review it first with awd_get_replenishment_order. Requires marketplaceId (e.g. ATVPDKIKX0DER for amazon.com) and orderId. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      orderId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Awd confirm replenishment order' }
  },input=>guardToolHandler(async () => await runtime().awd.confirmReplenishmentOrder(
    input.marketplaceId,input.orderId,input.approved
  )));

  server.registerTool('list_inbound_plan_boxes',{
    description:'List the boxes defined across an FBA inbound plan. Use this for plan-level boxes; use list_inbound_shipment_boxes for a shipment\'s boxes and list_inbound_packing_group_boxes for a packing group\'s boxes. Requires marketplaceId and inboundPlanId; pageSize 1-1000; paginate with paginationToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      pageSize:z.number().int().min(1).max(1000).optional(),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound plan boxes' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listPlanBoxes(
    input.marketplaceId,input.inboundPlanId,input.pageSize,input.paginationToken
  )));

  server.registerTool('list_inbound_plan_pallets',{
    description:'List the pallets defined across an FBA inbound plan. Use this for plan-level pallets; use list_inbound_shipment_pallets for a shipment\'s pallets and list_inbound_plan_boxes for boxes. Requires marketplaceId and inboundPlanId; pageSize 1-1000; paginate with paginationToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      pageSize:z.number().int().min(1).max(1000).optional(),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound plan pallets' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listPlanPallets(
    input.marketplaceId,input.inboundPlanId,input.pageSize,input.paginationToken
  )));

  server.registerTool('list_inbound_packing_group_items',{
    description:'List the items inside one packing group of an FBA inbound plan. Use this for packing-group items; use list_inbound_plan_items for plan items and list_inbound_shipment_items for shipment items. Requires marketplaceId, inboundPlanId, and packingGroupId; paginate with paginationToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      packingGroupId:z.string().min(1),
      pageSize:z.number().int().positive().optional(),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound packing group items' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listPackingGroupItems(
    input.marketplaceId,input.inboundPlanId,input.packingGroupId,input.pageSize,input.paginationToken
  )));

  server.registerTool('generate_inbound_shipment_content_update_previews',{
    description:'Generate content-update previews for an FBA inbound shipment, proposing new box and item contents. This starts the generate -> list -> get -> confirm sequence; apply one with confirm_inbound_shipment_content_update_preview. Requires marketplaceId, inboundPlanId, shipmentId, the boxes+items body, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:fbaContentUpdatePreviewBodySchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Generate inbound shipment content update previews' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.generateShipmentContentUpdatePreviews(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('list_inbound_shipment_content_update_previews',{
    description:'List the content-update previews already generated for an FBA inbound shipment. Generate first with generate_inbound_shipment_content_update_previews; inspect one with get_inbound_shipment_content_update_preview. Requires marketplaceId, inboundPlanId, and shipmentId; pageSize 1-20; paginate with paginationToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      pageSize:z.number().int().min(1).max(20).optional(),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound shipment content update previews' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listShipmentContentUpdatePreviews(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.pageSize,input.paginationToken
  )));

  server.registerTool('get_inbound_shipment_content_update_preview',{
    description:'Get one content-update preview for an FBA inbound shipment. List previews with list_inbound_shipment_content_update_previews first; use confirm_inbound_shipment_content_update_preview to apply it. Requires marketplaceId, inboundPlanId, shipmentId, and contentUpdatePreviewId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      contentUpdatePreviewId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get inbound shipment content update preview' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.getShipmentContentUpdatePreview(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.contentUpdatePreviewId
  )));

  server.registerTool('confirm_inbound_shipment_content_update_preview',{
    description:'Apply a confirmed content-update preview to an FBA inbound shipment. This is the mutating step of the generate -> list -> get -> confirm sequence; review the preview first. Requires marketplaceId, inboundPlanId, shipmentId, contentUpdatePreviewId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      contentUpdatePreviewId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Confirm inbound shipment content update preview' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.confirmShipmentContentUpdatePreview(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.contentUpdatePreviewId,input.approved
  )));

  server.registerTool('generate_inbound_self_ship_appointment_slots',{
    description:'Compute self-ship appointment slots for an FBA inbound shipment (seller-arranged transport). This starts the generate -> list -> schedule sequence; optional ISO-8601 desiredStartDate and desiredEndDate bound the search. Requires marketplaceId, inboundPlanId, and shipmentId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:fbaSelfShipSlotRequestSchema.optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Generate inbound self ship appointment slots' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.generateSelfShipAppointmentSlots(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.body
  )));

  server.registerTool('list_inbound_self_ship_appointment_slots',{
    description:'Show the self-ship appointment slots already generated for an FBA inbound shipment. Generate first with generate_inbound_self_ship_appointment_slots; book one with schedule_inbound_self_ship_appointment. Requires marketplaceId, inboundPlanId, and shipmentId; paginate with paginationToken. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      pageSize:z.number().int().positive().optional(),
      paginationToken:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'List inbound self ship appointment slots' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.listSelfShipAppointmentSlots(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.pageSize,input.paginationToken
  )));

  server.registerTool('schedule_inbound_self_ship_appointment',{
    description:'Book a self-ship appointment slot for an FBA inbound shipment. This is the mutating step of the generate -> list -> schedule sequence; optional reasonComment documents why. Requires marketplaceId, inboundPlanId, shipmentId, slotId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      slotId:z.string().min(1),
      body:fbaReasonCommentSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Schedule inbound self ship appointment' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.scheduleSelfShipAppointment(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.slotId,input.body,input.approved
  )));

  server.registerTool('cancel_inbound_self_ship_appointment',{
    description:'Cancel the self-ship appointment of an FBA inbound shipment. Use schedule_inbound_self_ship_appointment to book instead; optional reasonComment with a reason code explains why. Requires marketplaceId, inboundPlanId, shipmentId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1),
      body:fbaReasonCommentSchema,
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Cancel inbound self ship appointment' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.cancelSelfShipAppointment(
    input.marketplaceId,input.inboundPlanId,input.shipmentId,input.body,input.approved
  )));

  server.registerTool('get_inbound_delivery_challan_document',{
    description:'Get the delivery challan document for an FBA inbound shipment, used for PCP (partnered carrier) transport in India. Use this only for challan paperwork; use list_inbound_shipment_items for shipment contents. Requires marketplaceId, inboundPlanId, and shipmentId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      inboundPlanId:z.string().min(1),
      shipmentId:z.string().min(1)
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get inbound delivery challan document' }
  },input=>guardToolHandler(async () => await runtime().fbaInbound.getDeliveryChallanDocument(
    input.marketplaceId,input.inboundPlanId,input.shipmentId
  )));

  server.registerTool('shipping_create_claim',{
    description:'File a claim with Amazon Shipping v2 for a lost, damaged, or missing shipment. Use this after delivery problems; use shipping_get_tracking to check status first. Requires marketplaceId, trackingId, claimReason, settlementType, and approved=true; optional declaredValue, isReplacementPackageSent, proofs. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingClaimBodySchema,
      approved:z.literal(true),
      shippingBusinessId:z.string().optional()
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Shipping create claim' }
  },input=>guardToolHandler(async () => await runtime().shipping.createClaim(
    input.marketplaceId,input.body,input.approved,input.shippingBusinessId
  )));

  server.registerTool('shipping_submit_ndr_feedback',{
    description:'Submit non-delivery-report (NDR) feedback for an Amazon Shipping v2 package, e.g. reschedule, reattempt, or RTO. Use this when a delivery attempt failed; Amazon returns 204 with no body so verification stays pending. Requires marketplaceId, trackingId, ndrAction, and approved=true; optional ndrRequestData. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingNdrFeedbackBodySchema,
      approved:z.literal(true),
      shippingBusinessId:z.string().optional()
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Shipping submit ndr feedback' }
  },input=>guardToolHandler(async () => await runtime().shipping.submitNdrFeedback(
    input.marketplaceId,input.body,input.approved,input.shippingBusinessId
  )));

  server.registerTool('shipping_generate_collection_form',{
    description:'Generate a collection form (pickup manifest) for an Amazon Shipping v2 carrier. Use this to create the form; use shipping_get_collection_form to fetch it later and shipping_get_collection_form_history for past forms. Requires marketplaceId, carrierId, and approved=true; optional shipFromAddress and clientReferenceDetails. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingCollectionFormBodySchema,
      approved:z.literal(true),
      shippingBusinessId:z.string().optional()
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Shipping generate collection form' }
  },input=>guardToolHandler(async () => await runtime().shipping.generateCollectionForm(
    input.marketplaceId,input.body,input.approved,input.shippingBusinessId
  )));

  server.registerTool('shipping_get_collection_form_history',{
    description:'List past Amazon Shipping v2 collection forms via a filtered history query. Use this to FIND forms; use shipping_get_collection_form only when you already have the collectionFormId. Requires marketplaceId and the filter body (maxResults, carrierId, shipFromAddress, dateRange, clientReferenceDetails all optional). Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:shippingCollectionFormHistoryBodySchema,
      shippingBusinessId:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get collection form history' }
  },input=>guardToolHandler(async () => await runtime().shipping.getCollectionFormHistory(
    input.marketplaceId,input.body,input.shippingBusinessId
  )));

  server.registerTool('shipping_get_collection_form',{
    description:'Get one Amazon Shipping v2 collection form by ID. Use shipping_get_collection_form_history to FIND forms first; use this only when you already have the collectionFormId. Requires marketplaceId and collectionFormId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      collectionFormId:z.string().min(1),
      shippingBusinessId:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get collection form' }
  },input=>guardToolHandler(async () => await runtime().shipping.getCollectionForm(
    input.marketplaceId,input.collectionFormId,input.shippingBusinessId
  )));

  server.registerTool('shipping_get_unmanifested_shipments',{
    description:'List Amazon Shipping v2 shipments not yet added to a manifest. Use this to find unmanifested work before generating a collection form; optional clientReferenceDetails filter the query. Requires marketplaceId. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:z.object({
        clientReferenceDetails:z.array(shippingClientReferenceDetailSchema).optional()
      }),
      shippingBusinessId:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get unmanifested shipments' }
  },input=>guardToolHandler(async () => await runtime().shipping.getUnmanifestedShipments(
    input.marketplaceId,input.body,input.shippingBusinessId
  )));

  server.registerTool('shipping_link_carrier_account',{
    description:'Link a third-party carrier account to Amazon Shipping v2. Use shipping_get_carrier_accounts to list existing accounts; use shipping_unlink_carrier_account to remove one. Requires marketplaceId, carrierId, carrierAccountType, carrierAccountAttributes, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      carrierId:z.string().min(1),
      body:shippingLinkCarrierAccountBodySchema,
      approved:z.literal(true),
      shippingBusinessId:z.string().optional()
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Shipping link carrier account' }
  },input=>guardToolHandler(async () => await runtime().shipping.linkCarrierAccount(
    input.marketplaceId,input.carrierId,input.body,input.approved,input.shippingBusinessId
  )));

  server.registerTool('shipping_unlink_carrier_account',{
    description:'Unlink a carrier account from Amazon Shipping v2. Use shipping_get_carrier_accounts to FIND the account; use shipping_link_carrier_account to connect one instead. Requires marketplaceId, carrierId, and approved=true; optional accountId and clientReferenceDetails in the body. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      carrierId:z.string().min(1),
      body:shippingUnlinkCarrierAccountBodySchema,
      approved:z.literal(true),
      shippingBusinessId:z.string().optional()
    }),
    annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: true, title: 'Shipping unlink carrier account' }
  },input=>guardToolHandler(async () => await runtime().shipping.unlinkCarrierAccount(
    input.marketplaceId,input.carrierId,input.body,input.approved,input.shippingBusinessId
  )));

  server.registerTool('shipping_get_access_points',{
    description:'Find Amazon Shipping v2 access points (pickup/drop-off locations) near a postal code. Use this to locate nearby points before buying a label. Requires marketplaceId, accessPointTypes as a list, countryCode, and postalCode. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      accessPointTypes:z.array(z.string().min(1)).min(1),
      countryCode:z.string().min(1),
      postalCode:z.string().min(1),
      shippingBusinessId:z.string().optional()
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Shipping get access points' }
  },input=>guardToolHandler(async () => await runtime().shipping.getAccessPoints(
    input.marketplaceId,input.accessPointTypes,input.countryCode,input.postalCode,input.shippingBusinessId
  )));

  server.registerTool('archive_supply_source',{
    description:'CAUTION: permanently archive (delete) a Supply Source; this cannot be undone. Use update_supply_source_status to deactivate instead when you may need the source again. Requires marketplaceId, supplySourceId, and approved=true. Mutating: changes live Amazon data. Requires owner approval — confirm with the user before calling.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      supplySourceId:z.string().min(1),
      approved:z.literal(true)
    }),
    annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: true, title: 'Archive supply source' }
  },input=>guardToolHandler(async () => await runtime().supplySources.archive(
    input.marketplaceId,input.supplySourceId,input.approved
  )));

  server.registerTool('get_fulfillment_offers',{
    description:'Get MCF delivery offers (speed options with estimated delivery dates) for a prospective order without creating anything. Use this to compare options; use get_fulfillment_preview for cost estimates and create_fulfillment_order to buy. Requires marketplaceId and the offers body (items and origin required); body marketplaceId must match when present. Read-only.',
    inputSchema:z.object({
      marketplaceId:z.string().min(1),
      body:fulfillmentOffersBodySchema
    }),
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true, title: 'Get fulfillment offers' }
  },input=>guardToolHandler(async () => await runtime().fulfillmentOutbound.offers(
    input.marketplaceId,input.body
  )));

}
