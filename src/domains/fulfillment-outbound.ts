import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { deepSubsetMismatches, pickDefined, recordAt, verificationEvidence } from '../core/verification.js';

const op=(id:string,method:OperationDescriptor['method'],path:string,risk:OperationDescriptor['risk']='read',version='2026-07-04'):OperationDescriptor=>({
  id:`fulfillmentOutbound.${id}.${version}`,method,path,risk,defaultRatePerSecond:2,defaultBurst:30
});
// v2026-07-04 operations (official migration guide: https://developer-docs.amazon/sp-api/docs/fulfillment-outbound-migration-guide)
// POST but side-effect-free: getOrderPreview only computes a fee/shipment
// preview ("shows fees and promised speeds to shopper") — no order is created
// or held; createOrder is the separately-gated mutating step.
export const PREVIEW=op('getOrderPreview','POST','/fulfillment/outbound/2026-07-04/previews');
// POST but side-effect-free: getOffers only computes delivery options with
// estimated dates from the given criteria; nothing is booked or persisted.
export const OFFERS=op('getOffers','POST','/fulfillment/outbound/2026-07-04/offers');
export const LIST=op('listOrders','GET','/fulfillment/outbound/2026-07-04/orders');
export const CREATE=op('createOrder','POST','/fulfillment/outbound/2026-07-04/orders','high-risk-write');
export const GET=op('getOrder','GET','/fulfillment/outbound/2026-07-04/orders/{orderId}');
export const UPDATE=op('updateOrder','PUT','/fulfillment/outbound/2026-07-04/orders/{orderId}','high-risk-write');
export const CANCEL=op('cancelOrder','PUT','/fulfillment/outbound/2026-07-04/orders/{orderId}/cancel','high-risk-write');
// Superseded by the standalone Shipment Tracking API v2026-01-30 (getShipmentTracking)
export const TRACK=op('getShipmentTracking','GET','/tracking/2026-01-30/shipments/track','read','2026-01-30');
// Deprecated in v2026-07-04 with no replacement; stays on the legacy version
export const RETURN=op('createFulfillmentReturn','PUT','/fba/outbound/2020-07-01/fulfillmentOrders/{id}/return','high-risk-write','2020-07-01');

function asRecord(value:unknown):Record<string,unknown> {
  return value&&typeof value==='object'&&!Array.isArray(value)
    ? value as Record<string,unknown>
    : {};
}

function assertMarketplaceBody(
  marketplaceId:string,
  body:unknown
):void {
  const embedded=asRecord(body).marketplaceId;
  if(typeof embedded==='string'&&embedded!==marketplaceId){
    throw new Error(
      'Fulfillment Outbound body marketplaceId does not match authenticated tool marketplace scope'
    );
  }
}

function orderPath(descriptor:OperationDescriptor,orderId:string):OperationDescriptor {
  return {...descriptor,path:descriptor.path.replace('{orderId}',encodeURIComponent(orderId))};
}

export class FulfillmentOutboundService {
  constructor(private readonly client:AmazonClient) {}
  preview(marketplaceId:string,body:unknown) {
    assertMarketplaceBody(marketplaceId,body);
    return this.client.request(PREVIEW,marketplaceId,{body});
  }
  offers(marketplaceId:string,body:unknown) {
    assertMarketplaceBody(marketplaceId,body);
    return this.client.request(OFFERS,marketplaceId,{body});
  }
  list(marketplaceId:string,updatedAfter:string,pageToken?:string,shipments?:'INCLUDE'|'EXCLUDE') {
    return this.client.request(LIST,marketplaceId,{query:{updatedAfter,pageToken,shipments}});
  }
  get(marketplaceId:string,orderId:string,shipments?:'INCLUDE'|'EXCLUDE') {
    return this.client.request(orderPath(GET,orderId),marketplaceId,{query:{shipments}});
  }
  async create(marketplaceId:string,body:unknown,approved=false) {
    assertMarketplaceBody(marketplaceId,body);
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const input=asRecord(body);
    const id=input.orderId;
    if(typeof id!=='string'||!id){
      throw new Error(
        'createOrder requires orderId for post-write verification'
      );
    }

    const result=await this.client.request(CREATE,marketplaceId,{body});
    const readBack=await this.get(marketplaceId,id);
    const order=recordAt(readBack,'order');
    const expected=pickDefined(input,[
      'orderId',
      'channel',
      'fulfillmentConfiguration',
      'destination',
      'origin',
      'lineItems'
    ]);
    const mismatches=deepSubsetMismatches(order,expected,'$.order');

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async update(marketplaceId:string,orderId:string,action:'SHIP'|'HOLD',approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      orderPath(UPDATE,orderId),
      marketplaceId,
      {body:{fulfillmentConfiguration:{action}}}
    );
    const readBack=await this.get(marketplaceId,orderId);
    const order=recordAt(readBack,'order');
    const mismatches=[
      ...deepSubsetMismatches(
        order.orderId,
        orderId,
        '$.order.orderId'
      ),
      ...deepSubsetMismatches(
        asRecord(order.fulfillmentConfiguration).action,
        action,
        '$.order.fulfillmentConfiguration.action'
      )
    ];

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async cancel(marketplaceId:string,orderId:string,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      orderPath(CANCEL,orderId),
      marketplaceId,
      {body:{}}
    );
    const readBack=await this.get(marketplaceId,orderId);
    const order=recordAt(readBack,'order');
    const mismatches=[
      ...deepSubsetMismatches(
        order.orderId,
        orderId,
        '$.order.orderId'
      )
    ];
    if(order.status!=='CANCELLED'){
      mismatches.push(
        '$.order.status: cancellation accepted but current status is '+
        JSON.stringify(order.status)
      );
    }

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }
  tracking(marketplaceId:string,packageTrackingId:string,carrierCode?:string,aftn?:string) {
    return this.client.request(TRACK,marketplaceId,{query:{
      'carrierTracking.trackingNumber':packageTrackingId,
      'carrierTracking.carrierCode':carrierCode,
      aftn
    }});
  }
  async createReturn(
    marketplaceId:string,
    id:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});

    const input=asRecord(body);
    const requestedItems=Array.isArray(input.items)
      ? input.items
      : [];

    const result=await this.client.request<{
      payload?:{
        returnItems?:Array<{sellerReturnItemId?:string}>;
        invalidReturnItems?:Array<{sellerReturnItemId?:string}>;
        returnAuthorizations?:unknown[];
      };
      errors?:unknown[];
    }>(
      {
        ...RETURN,
        path:RETURN.path.replace(
          '{id}',
          encodeURIComponent(id)
        )
      },
      marketplaceId,
      {body}
    );

    const accounted=new Set<string>();
    for(const item of result.payload?.returnItems??[]){
      if(item.sellerReturnItemId){
        accounted.add(item.sellerReturnItemId);
      }
    }
    for(const item of result.payload?.invalidReturnItems??[]){
      if(item.sellerReturnItemId){
        accounted.add(item.sellerReturnItemId);
      }
    }

    const mismatches:string[]=[];

    for(const item of requestedItems){
      const sellerReturnItemId=
        asRecord(item).sellerReturnItemId;

      if(typeof sellerReturnItemId!=='string'){
        mismatches.push(
          '$.items: requested return item missing sellerReturnItemId'
        );
        continue;
      }

      if(!accounted.has(sellerReturnItemId)){
        mismatches.push(
          '$.payload: return response did not account for sellerReturnItemId '+
          sellerReturnItemId
        );
      }
    }

    return {
      result,
      ...verificationEvidence(
        result,
        mismatches
      )
    };
  }
}
