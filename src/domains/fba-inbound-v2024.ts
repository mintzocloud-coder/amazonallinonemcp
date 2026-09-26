import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor, RiskLevel } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { deepSubsetMismatches, verificationEvidence } from '../core/verification.js';

const BASE='/inbound/fba/2024-03-20';

function operation(
  id:string,
  method:OperationDescriptor['method'],
  path:string,
  risk:RiskLevel='read',
  rate=2,
  burst=10
):OperationDescriptor {
  return {
    id:`fbaInbound.${id}.2024-03-20`,
    method,
    path:`${BASE}${path}`,
    risk,
    defaultRatePerSecond:rate,
    defaultBurst:burst
  };
}

function asRecord(value:unknown):Record<string,unknown> {
  return value&&typeof value==='object'&&!Array.isArray(value)
    ? value as Record<string,unknown>
    : {};
}

function bind(path:string,values:Record<string,string>):string {
  let result=path;
  for(const [key,value] of Object.entries(values)){
    result=result.replace(`{${key}}`,encodeURIComponent(value));
  }
  return result;
}

export const OPS= {
  list:operation('listInboundPlans','GET','/inboundPlans'),
  get:operation('getInboundPlan','GET','/inboundPlans/{planId}'),
  create:operation('createInboundPlan','POST','/inboundPlans','high-risk-write'),
  shipment:operation('getShipment','GET','/inboundPlans/{planId}/shipments/{shipmentId}'),
  cancel:operation('cancelInboundPlan','PUT','/inboundPlans/{planId}/cancellation','high-risk-write'),
  renamePlan:operation('updateInboundPlanName','PUT','/inboundPlans/{planId}/name','reversible-write'),
  items:operation('listInboundPlanItems','GET','/inboundPlans/{planId}/items'),
  packingInfo:operation('setPackingInformation','POST','/inboundPlans/{planId}/packingInformation','reversible-write'),
  packingOptions:operation('listPackingOptions','GET','/inboundPlans/{planId}/packingOptions'),
  // POST but side-effect-free: Amazon only computes candidate packing options;
  // nothing is persisted until the separately-gated confirmPackingOption call
  // (verified in the Fulfillment Inbound v2024-03-20 API reference).
  generatePacking:operation('generatePackingOptions','POST','/inboundPlans/{planId}/packingOptions'),
  confirmPacking:operation('confirmPackingOption','POST','/inboundPlans/{planId}/packingOptions/{optionId}/confirmation','high-risk-write'),
  packingBoxes:operation('listPackingGroupBoxes','GET','/inboundPlans/{planId}/packingGroups/{groupId}/boxes'),
  placementOptions:operation('listPlacementOptions','GET','/inboundPlans/{planId}/placementOptions'),
  // POST but side-effect-free: Amazon only computes candidate placement
  // options; nothing is persisted until the separately-gated
  // confirmPlacementOption call (verified in the Fulfillment Inbound
  // v2024-03-20 API reference).
  generatePlacement:operation('generatePlacementOptions','POST','/inboundPlans/{planId}/placementOptions'),
  confirmPlacement:operation('confirmPlacementOption','POST','/inboundPlans/{planId}/placementOptions/{optionId}/confirmation','high-risk-write'),
  // Official contract is plan-scoped: GET
  // /inbound/fba/2024-03-20/inboundPlans/{inboundPlanId}/transportationOptions
  // (no /shipments/{shipmentId} segment). Verified against the
  // selling-partner-api-models Fulfillment Inbound v2024-03-20 reference.
  transportationOptions:operation('listTransportationOptions','GET','/inboundPlans/{planId}/transportationOptions'),
  // POST but side-effect-free: Amazon only computes candidate transportation
  // options; nothing is persisted until the separately-gated
  // confirmTransportationOptions call (verified in the Fulfillment Inbound
  // v2024-03-20 API reference).
  generateTransportation:operation('generateTransportationOptions','POST','/inboundPlans/{planId}/transportationOptions'),
  confirmTransportation:operation('confirmTransportationOptions','POST','/inboundPlans/{planId}/transportationOptions/confirmation','high-risk-write'),
  prepDetails:operation('listPrepDetails','GET','/items/prepDetails'),
  setPrepDetails:operation('setPrepDetails','POST','/items/prepDetails','reversible-write'),
  compliance:operation('listItemComplianceDetails','GET','/items/compliance'),
  updateCompliance:operation('updateItemComplianceDetails','PUT','/items/compliance','reversible-write'),
  shipmentItems:operation('listShipmentItems','GET','/inboundPlans/{planId}/shipments/{shipmentId}/items'),
  shipmentBoxes:operation('listShipmentBoxes','GET','/inboundPlans/{planId}/shipments/{shipmentId}/boxes'),
  shipmentPallets:operation('listShipmentPallets','GET','/inboundPlans/{planId}/shipments/{shipmentId}/pallets'),
  renameShipment:operation('updateShipmentName','PUT','/inboundPlans/{planId}/shipments/{shipmentId}/name','reversible-write'),
  sourceAddress:operation('updateShipmentSourceAddress','PUT','/inboundPlans/{planId}/shipments/{shipmentId}/sourceAddress','high-risk-write'),
  tracking:operation('updateShipmentTrackingDetails','PUT','/inboundPlans/{planId}/shipments/{shipmentId}/trackingDetails','reversible-write'),
  labels:operation('createMarketplaceItemLabels','POST','/items/labels','high-risk-write'),
  operationStatus:operation('getInboundOperationStatus','GET','/operations/{operationId}'),
  deliveryOptions:operation('listDeliveryWindowOptions','GET','/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions'),
  // POST but side-effect-free: Amazon only computes candidate delivery window
  // options; nothing is persisted until the separately-gated
  // confirmDeliveryWindowOptions call (verified in the Fulfillment Inbound
  // v2024-03-20 API reference).
  generateDelivery:operation('generateDeliveryWindowOptions','POST','/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions'),
  confirmDelivery:operation('confirmDeliveryWindowOptions','POST','/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions/{optionId}/confirmation','high-risk-write'),
  planBoxes:operation('listInboundPlanBoxes','GET','/inboundPlans/{planId}/boxes'),
  planPallets:operation('listInboundPlanPallets','GET','/inboundPlans/{planId}/pallets'),
  packingGroupItems:operation('listPackingGroupItems','GET','/inboundPlans/{planId}/packingGroups/{groupId}/items'),
  generateContentPreviews:operation('generateShipmentContentUpdatePreviews','POST','/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews','high-risk-write'),
  contentPreviews:operation('listShipmentContentUpdatePreviews','GET','/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews'),
  contentPreview:operation('getShipmentContentUpdatePreview','GET','/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews/{previewId}'),
  confirmContentPreview:operation('confirmShipmentContentUpdatePreview','POST','/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews/{previewId}/confirmation','high-risk-write'),
  // POST but side-effect-free: Amazon only initiates generation of the
  // appointment-slot list; booking a slot happens in the separately-gated
  // scheduleSelfShipAppointment call (verified in the Fulfillment Inbound
  // v2024-03-20 API reference).
  generateSelfShipSlots:operation('generateSelfShipAppointmentSlots','POST','/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots'),
  selfShipSlots:operation('getSelfShipAppointmentSlots','GET','/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots'),
  scheduleSelfShip:operation('scheduleSelfShipAppointment','POST','/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots/{slotId}/schedule','high-risk-write'),
  cancelSelfShip:operation('cancelSelfShipAppointment','PUT','/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentCancellation','high-risk-write'),
  deliveryChallan:operation('getDeliveryChallanDocument','GET','/inboundPlans/{planId}/shipments/{shipmentId}/deliveryChallanDocument')
} as const;

export class FbaInboundV2024 {
  constructor(private readonly client:AmazonClient) {}

  private async callAsync<T extends {operationId:string}>(
    op:OperationDescriptor,
    marketplaceId:string,
    args:{
      ids?:Record<string,string>;
      query?:Record<string,string|number|boolean|undefined>;
      body?:unknown;
      approved?:boolean;
    }={}
  ) {
    const result=await this.call<T>(
      op,
      marketplaceId,
      args
    );

    if(!result.operationId){
      throw new Error(
        op.id+' returned no operationId'
      );
    }

    const operationStatus=
      await this.operation(
        marketplaceId,
        result.operationId
      ) as {
        operation?:string;
        operationId?:string;
        operationStatus?:'SUCCESS'|'FAILED'|'IN_PROGRESS';
        operationProblems?:Array<{
          code?:string;
          message?:string;
          severity?:string;
          details?:string;
        }>;
      };

    if(operationStatus.operationId!==result.operationId){
      throw new Error(
        'FBA Inbound operation-status response ID does not match queued operation'
      );
    }

    if(operationStatus.operationStatus==='FAILED'){
      throw new Error(
        'FBA Inbound async operation failed: '+
        JSON.stringify(
          operationStatus.operationProblems??[]
        )
      );
    }

    if(operationStatus.operationStatus==='SUCCESS'){
      return {
        result,
        verified:true,
        verificationStatus:'verified' as const,
        readBack:operationStatus
      };
    }

    return {
      result,
      verified:false,
      verificationStatus:'pending' as const,
      readBack:operationStatus,
      mismatches:[
        'FBA Inbound async operation is still IN_PROGRESS; refresh operationId '+
        result.operationId+
        ' before claiming completion'
      ]
    };
  }

  private call<T=unknown>(
    op:OperationDescriptor,
    marketplaceId:string,
    args:{
      ids?:Record<string,string>;
      query?:Record<string,string|number|boolean|undefined>;
      body?:unknown;
      approved?:boolean;
    }={}
  ):Promise<T> {
    assertExecutionAllowed({
      risk:op.risk,
      approved:args.approved,
      dryRun:op.risk==='read'
    });
    return this.client.request<T>(
      {...op,path:bind(op.path,args.ids??{})},
      marketplaceId,
      {query:args.query,body:args.body}
    );
  }

  list(marketplaceId:string,pageSize=20,paginationToken?:string) {
    return this.call(OPS.list,marketplaceId,{query:{pageSize,paginationToken}});
  }
  get(marketplaceId:string,planId:string) {
    return this.call(OPS.get,marketplaceId,{ids:{planId}});
  }
  create(marketplaceId:string,body:unknown,approved=false) {
    return this.callAsync<{
      inboundPlanId:string;
      operationId:string;
    }>(
      OPS.create,
      marketplaceId,
      {body,approved}
    );
  }
  // Amazon v2024-03-20 exposes no plan shipment-list endpoint; the plan
  // payload itself carries the shipment summaries. This compatibility
  // wrapper reads them from getInboundPlan so existing callers keep working.
  async listShipments(marketplaceId:string,planId:string) {
    const plan=await this.get(
      marketplaceId,
      planId
    ) as {
      shipments?:unknown[];
    };

    return {
      inboundPlanId:planId,
      shipments:Array.isArray(plan.shipments)
        ? plan.shipments
        : []
    };
  }
  getShipment(marketplaceId:string,planId:string,shipmentId:string) {
    return this.call(OPS.shipment,marketplaceId,{ids:{planId,shipmentId}});
  }
  cancel(marketplaceId:string,planId:string,approved=false) {
    return this.callAsync<{operationId:string}>(
      OPS.cancel,
      marketplaceId,
      {
        ids:{planId},
        approved
      }
    );
  }
  async updatePlanName(
    marketplaceId:string,
    planId:string,
    name:string,
    approved=false
  ) {
    const result=await this.call(
      OPS.renamePlan,
      marketplaceId,
      {
        ids:{planId},
        body:{name},
        approved
      }
    );
    const readBack=await this.get(
      marketplaceId,
      planId
    ) as Record<string,unknown>;
    return {
      result,
      ...verificationEvidence(
        readBack,
        deepSubsetMismatches(
          readBack.name,
          name,
          '$.name'
        )
      )
    };
  }
  items(marketplaceId:string,planId:string,paginationToken?:string) {
    return this.call(OPS.items,marketplaceId,{ids:{planId},query:{paginationToken}});
  }
  setPackingInformation(
    marketplaceId:string,
    planId:string,
    body:unknown,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.packingInfo,
      marketplaceId,
      {
        ids:{planId},
        body,
        approved
      }
    );
  }
  listPackingOptions(marketplaceId:string,planId:string,paginationToken?:string) {
    return this.call(OPS.packingOptions,marketplaceId,{ids:{planId},query:{paginationToken}});
  }
  generatePackingOptions(marketplaceId:string,planId:string) {
    return this.callAsync<{operationId:string}>(
      OPS.generatePacking,
      marketplaceId,
      {ids:{planId}}
    );
  }
  confirmPackingOption(
    marketplaceId:string,
    planId:string,
    optionId:string,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.confirmPacking,
      marketplaceId,
      {
        ids:{planId,optionId},
        approved
      }
    );
  }
  listPackingGroupBoxes(marketplaceId:string,planId:string,groupId:string,paginationToken?:string) {
    return this.call(OPS.packingBoxes,marketplaceId,{ids:{planId,groupId},query:{paginationToken}});
  }
  listPlacementOptions(marketplaceId:string,planId:string,paginationToken?:string) {
    return this.call(OPS.placementOptions,marketplaceId,{ids:{planId},query:{paginationToken}});
  }
  generatePlacementOptions(
    marketplaceId:string,
    planId:string,
    body:unknown
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.generatePlacement,
      marketplaceId,
      {
        ids:{planId},
        body
      }
    );
  }
  confirmPlacementOption(
    marketplaceId:string,
    planId:string,
    optionId:string,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.confirmPlacement,
      marketplaceId,
      {
        ids:{planId,optionId},
        approved
      }
    );
  }
  // Official listTransportationOptions is plan-scoped: the path carries no
  // shipmentId. The shipmentId argument is accepted for call-site
  // compatibility but is ignored when binding the official path.
  listTransportationOptions(
    marketplaceId:string,
    planId:string,
    _shipmentId?:string,
    paginationToken?:string
  ) {
    return this.call(OPS.transportationOptions,marketplaceId,{
      ids:{planId},query:{paginationToken}
    });
  }
  generateTransportationOptions(
    marketplaceId:string,
    planId:string,
    body:unknown
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.generateTransportation,
      marketplaceId,
      {
        ids:{planId},
        body
      }
    );
  }
  confirmTransportationOptions(
    marketplaceId:string,
    planId:string,
    body:unknown,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.confirmTransportation,
      marketplaceId,
      {
        ids:{planId},
        body,
        approved
      }
    );
  }
  listPrepDetails(marketplaceId:string,mskus:string[]) {
    return this.call(OPS.prepDetails,marketplaceId,{
      query:{
        mskus:mskus.join(','),
        marketplaceId
      }
    });
  }
  setPrepDetails(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    const embeddedMarketplaceId=
      asRecord(body).marketplaceId;

    if(
      typeof embeddedMarketplaceId==='string' &&
      embeddedMarketplaceId!==marketplaceId
    ){
      throw new Error(
        'FBA Inbound prep body marketplaceId does not match authenticated tool marketplace scope'
      );
    }

    return this.callAsync<{operationId:string}>(
      OPS.setPrepDetails,
      marketplaceId,
      {
        body,
        approved
      }
    );
  }
  listItemComplianceDetails(marketplaceId:string,mskus:string[]) {
    return this.call(OPS.compliance,marketplaceId,{
      query:{
        mskus:mskus.join(','),
        marketplaceId
      }
    });
  }
  updateItemComplianceDetails(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.updateCompliance,
      marketplaceId,
      {
        query:{marketplaceId},
        body,
        approved
      }
    );
  }
  listShipmentItems(marketplaceId:string,planId:string,shipmentId:string,paginationToken?:string) {
    return this.call(OPS.shipmentItems,marketplaceId,{ids:{planId,shipmentId},query:{paginationToken}});
  }
  listShipmentBoxes(marketplaceId:string,planId:string,shipmentId:string,paginationToken?:string) {
    return this.call(OPS.shipmentBoxes,marketplaceId,{ids:{planId,shipmentId},query:{paginationToken}});
  }
  listShipmentPallets(marketplaceId:string,planId:string,shipmentId:string,paginationToken?:string) {
    return this.call(OPS.shipmentPallets,marketplaceId,{ids:{planId,shipmentId},query:{paginationToken}});
  }
  async updateShipmentName(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    name:string,
    approved=false
  ) {
    const result=await this.call(
      OPS.renameShipment,
      marketplaceId,
      {
        ids:{planId,shipmentId},
        body:{name},
        approved
      }
    );
    const readBack=await this.getShipment(
      marketplaceId,
      planId,
      shipmentId
    ) as Record<string,unknown>;
    return {
      result,
      ...verificationEvidence(
        readBack,
        deepSubsetMismatches(
          readBack.name,
          name,
          '$.name'
        )
      )
    };
  }
  updateShipmentSourceAddress(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.sourceAddress,
      marketplaceId,
      {
        ids:{planId,shipmentId},
        body,
        approved
      }
    );
  }
  updateShipmentTrackingDetails(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.tracking,
      marketplaceId,
      {
        ids:{planId,shipmentId},
        body,
        approved
      }
    );
  }
  createMarketplaceItemLabels(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    const embeddedMarketplaceId=
      asRecord(body).marketplaceId;

    if(
      typeof embeddedMarketplaceId==='string' &&
      embeddedMarketplaceId!==marketplaceId
    ){
      throw new Error(
        'FBA item-label body marketplaceId does not match authenticated tool marketplace scope'
      );
    }

    return this.call(
      OPS.labels,
      marketplaceId,
      {body,approved}
    );
  }
  operation(marketplaceId:string,operationId:string) {
    return this.call(OPS.operationStatus,marketplaceId,{ids:{operationId}});
  }
  listDeliveryWindowOptions(
    marketplaceId:string,planId:string,shipmentId:string,paginationToken?:string
  ) {
    return this.call(OPS.deliveryOptions,marketplaceId,{
      ids:{planId,shipmentId},query:{paginationToken}
    });
  }
  generateDeliveryWindowOptions(
    marketplaceId:string,
    planId:string,
    shipmentId:string
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.generateDelivery,
      marketplaceId,
      {
        ids:{planId,shipmentId}
      }
    );
  }
  confirmDeliveryWindowOptions(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    optionId:string,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.confirmDelivery,
      marketplaceId,
      {
        ids:{
          planId,
          shipmentId,
          optionId
        },
        approved
      }
    );
  }
  listPlanBoxes(
    marketplaceId:string,
    planId:string,
    pageSize=100,
    paginationToken?:string
  ) {
    return this.call(OPS.planBoxes,marketplaceId,{
      ids:{planId},
      query:{pageSize,paginationToken}
    });
  }
  listPlanPallets(
    marketplaceId:string,
    planId:string,
    pageSize=100,
    paginationToken?:string
  ) {
    return this.call(OPS.planPallets,marketplaceId,{
      ids:{planId},
      query:{pageSize,paginationToken}
    });
  }
  listPackingGroupItems(
    marketplaceId:string,
    planId:string,
    groupId:string,
    pageSize=100,
    paginationToken?:string
  ) {
    return this.call(OPS.packingGroupItems,marketplaceId,{
      ids:{planId,groupId},
      query:{pageSize,paginationToken}
    });
  }
  generateShipmentContentUpdatePreviews(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.generateContentPreviews,
      marketplaceId,
      {
        ids:{planId,shipmentId},
        body,
        approved
      }
    );
  }
  listShipmentContentUpdatePreviews(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    pageSize=20,
    paginationToken?:string
  ) {
    return this.call(OPS.contentPreviews,marketplaceId,{
      ids:{planId,shipmentId},
      query:{pageSize,paginationToken}
    });
  }
  getShipmentContentUpdatePreview(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    previewId:string
  ) {
    return this.call(OPS.contentPreview,marketplaceId,{
      ids:{planId,shipmentId,previewId}
    });
  }
  confirmShipmentContentUpdatePreview(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    previewId:string,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.confirmContentPreview,
      marketplaceId,
      {
        ids:{planId,shipmentId,previewId},
        approved
      }
    );
  }
  generateSelfShipAppointmentSlots(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    body?:unknown
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.generateSelfShipSlots,
      marketplaceId,
      {
        ids:{planId,shipmentId},
        body
      }
    );
  }
  listSelfShipAppointmentSlots(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    pageSize=100,
    paginationToken?:string
  ) {
    return this.call(OPS.selfShipSlots,marketplaceId,{
      ids:{planId,shipmentId},
      query:{pageSize,paginationToken}
    });
  }
  async scheduleSelfShipAppointment(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    slotId:string,
    body:unknown,
    approved=false
  ) {
    const result=await this.call(
      OPS.scheduleSelfShip,
      marketplaceId,
      {
        ids:{planId,shipmentId,slotId},
        body,
        approved
      }
    );

    const mismatches:string[]=[];

    if(
      asRecord(result).selfShipAppointmentDetails===undefined
    ){
      mismatches.push(
        '$.selfShipAppointmentDetails: missing scheduled appointment details'
      );
    }

    return {
      result,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }
  cancelSelfShipAppointment(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    body:unknown,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.cancelSelfShip,
      marketplaceId,
      {
        ids:{planId,shipmentId},
        body,
        approved
      }
    );
  }
  getDeliveryChallanDocument(
    marketplaceId:string,
    planId:string,
    shipmentId:string
  ) {
    return this.call(OPS.deliveryChallan,marketplaceId,{
      ids:{planId,shipmentId}
    });
  }
}
