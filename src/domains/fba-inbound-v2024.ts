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

const OPS={
  list:operation('listInboundPlans','GET','/inboundPlans'),
  get:operation('getInboundPlan','GET','/inboundPlans/{planId}'),
  create:operation('createInboundPlan','POST','/inboundPlans','high-risk-write'),
  shipments:operation('listInboundPlanShipments','GET','/inboundPlans/{planId}/shipments'),
  shipment:operation('getShipment','GET','/inboundPlans/{planId}/shipments/{shipmentId}'),
  cancel:operation('cancelInboundPlan','PUT','/inboundPlans/{planId}/cancellation','high-risk-write'),
  renamePlan:operation('updateInboundPlanName','PUT','/inboundPlans/{planId}/name','reversible-write'),
  items:operation('listInboundPlanItems','GET','/inboundPlans/{planId}/items'),
  packingInfo:operation('setPackingInformation','POST','/inboundPlans/{planId}/packingInformation','reversible-write'),
  packingOptions:operation('listPackingOptions','GET','/inboundPlans/{planId}/packingOptions'),
  generatePacking:operation('generatePackingOptions','POST','/inboundPlans/{planId}/packingOptions'),
  confirmPacking:operation('confirmPackingOption','POST','/inboundPlans/{planId}/packingOptions/{optionId}/confirmation','high-risk-write'),
  packingBoxes:operation('listPackingGroupBoxes','GET','/inboundPlans/{planId}/packingGroups/{groupId}/boxes'),
  placementOptions:operation('listPlacementOptions','GET','/inboundPlans/{planId}/placementOptions'),
  generatePlacement:operation('generatePlacementOptions','POST','/inboundPlans/{planId}/placementOptions'),
  confirmPlacement:operation('confirmPlacementOption','POST','/inboundPlans/{planId}/placementOptions/{optionId}/confirmation','high-risk-write'),
  transportationOptions:operation('listTransportationOptions','GET','/inboundPlans/{planId}/shipments/{shipmentId}/transportationOptions'),
  generateTransportation:operation('generateTransportationOptions','POST','/inboundPlans/{planId}/transportationOptions'),
  confirmTransportation:operation('confirmTransportationOptions','POST','/inboundPlans/{planId}/transportationOptions/confirmation','high-risk-write'),
  prepDetails:operation('listPrepDetails','GET','/inboundPlans/{planId}/items'),
  setPrepDetails:operation('setPrepDetails','POST','/inboundPlans/{planId}/prepDetails','reversible-write'),
  compliance:operation('listItemComplianceDetails','GET','/inboundPlans/{planId}/items'),
  updateCompliance:operation('updateItemComplianceDetails','PUT','/inboundPlans/{planId}/itemComplianceDetails','reversible-write'),
  shipmentItems:operation('listShipmentItems','GET','/inboundPlans/{planId}/shipments/{shipmentId}/items'),
  shipmentBoxes:operation('listShipmentBoxes','GET','/inboundPlans/{planId}/shipments/{shipmentId}/boxes'),
  shipmentPallets:operation('listShipmentPallets','GET','/inboundPlans/{planId}/shipments/{shipmentId}/pallets'),
  renameShipment:operation('updateShipmentName','PUT','/inboundPlans/{planId}/shipments/{shipmentId}/name','reversible-write'),
  sourceAddress:operation('updateShipmentSourceAddress','PUT','/inboundPlans/{planId}/shipments/{shipmentId}/sourceAddress','high-risk-write'),
  tracking:operation('updateShipmentTrackingDetails','PUT','/inboundPlans/{planId}/shipments/{shipmentId}/trackingDetails','reversible-write'),
  labels:operation('createMarketplaceItemLabels','POST','/itemLabels'),
  operationStatus:operation('getInboundOperationStatus','GET','/operations/{operationId}'),
  deliveryOptions:operation('listDeliveryWindowOptions','GET','/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions'),
  generateDelivery:operation('generateDeliveryWindowOptions','POST','/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions'),
  confirmDelivery:operation('confirmDeliveryWindowOptions','POST','/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions/{optionId}/confirmation','high-risk-write')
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
  listShipments(marketplaceId:string,planId:string,paginationToken?:string) {
    return this.call(OPS.shipments,marketplaceId,{ids:{planId},query:{paginationToken}});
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
  listTransportationOptions(
    marketplaceId:string,
    planId:string,
    shipmentId:string,
    paginationToken?:string
  ) {
    return this.call(OPS.transportationOptions,marketplaceId,{
      ids:{planId,shipmentId},query:{paginationToken}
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
  listPrepDetails(marketplaceId:string,planId:string,paginationToken?:string) {
    return this.call(OPS.prepDetails,marketplaceId,{
      ids:{planId},
      query:{paginationToken,includePrepDetails:true}
    });
  }
  setPrepDetails(
    marketplaceId:string,
    planId:string,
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
        ids:{planId},
        body,
        approved
      }
    );
  }
  listItemComplianceDetails(marketplaceId:string,planId:string,paginationToken?:string) {
    return this.call(OPS.compliance,marketplaceId,{
      ids:{planId},
      query:{paginationToken,includeComplianceDetails:true}
    });
  }
  updateItemComplianceDetails(
    marketplaceId:string,
    planId:string,
    body:unknown,
    approved=false
  ) {
    return this.callAsync<{operationId:string}>(
      OPS.updateCompliance,
      marketplaceId,
      {
        ids:{planId},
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
    body:unknown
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
      {body}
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
}
