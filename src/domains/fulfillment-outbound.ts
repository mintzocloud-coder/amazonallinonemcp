import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { deepSubsetMismatches, pickDefined, recordAt, verificationEvidence } from '../core/verification.js';

const op=(id:string,method:OperationDescriptor['method'],path:string,risk:OperationDescriptor['risk']='read'):OperationDescriptor=>({
  id:`fulfillmentOutbound.${id}.2020-07-01`,method,path,risk,defaultRatePerSecond:2,defaultBurst:30
});
const PREVIEW=op('getFulfillmentPreview','POST','/fba/outbound/2020-07-01/fulfillmentOrders/preview');
const LIST=op('listAllFulfillmentOrders','GET','/fba/outbound/2020-07-01/fulfillmentOrders');
const CREATE=op('createFulfillmentOrder','POST','/fba/outbound/2020-07-01/fulfillmentOrders','high-risk-write');
const GET=op('getFulfillmentOrder','GET','/fba/outbound/2020-07-01/fulfillmentOrders/{id}');
const UPDATE=op('updateFulfillmentOrder','PUT','/fba/outbound/2020-07-01/fulfillmentOrders/{id}','high-risk-write');
const CANCEL=op('cancelFulfillmentOrder','PUT','/fba/outbound/2020-07-01/fulfillmentOrders/{id}/cancel','high-risk-write');
const TRACK=op('getPackageTrackingDetails','GET','/fba/outbound/2020-07-01/tracking');
const RETURN=op('createFulfillmentReturn','PUT','/fba/outbound/2020-07-01/fulfillmentOrders/{id}/return','high-risk-write');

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

export class FulfillmentOutboundService {
  constructor(private readonly client:AmazonClient) {}
  preview(marketplaceId:string,body:unknown) {
    assertMarketplaceBody(marketplaceId,body);
    return this.client.request(PREVIEW,marketplaceId,{body});
  }
  list(marketplaceId:string,queryStartDate:string,nextToken?:string) {
    return this.client.request(LIST,marketplaceId,{query:{queryStartDate,nextToken}});
  }
  get(marketplaceId:string,id:string) {
    return this.client.request({...GET,path:GET.path.replace('{id}',encodeURIComponent(id))},marketplaceId);
  }
  async create(marketplaceId:string,body:unknown,approved=false) {
    assertMarketplaceBody(marketplaceId,body);
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const input=asRecord(body);
    const id=input.sellerFulfillmentOrderId;
    if(typeof id!=='string'||!id){
      throw new Error(
        'createFulfillmentOrder requires sellerFulfillmentOrderId for post-write verification'
      );
    }

    const result=await this.client.request(CREATE,marketplaceId,{body});
    const readBack=await this.get(marketplaceId,id);
    const order=recordAt(readBack,'payload','fulfillmentOrder');
    const expected=pickDefined(input,[
      'sellerFulfillmentOrderId',
      'marketplaceId',
      'displayableOrderId',
      'displayableOrderDate',
      'displayableOrderComment',
      'shippingSpeedCategory',
      'destinationAddress',
      'fulfillmentAction',
      'fulfillmentPolicy',
      'notificationEmails',
      'featureConstraints'
    ]);
    const mismatches=deepSubsetMismatches(order,expected,'$.payload.fulfillmentOrder');

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async update(marketplaceId:string,id:string,body:unknown,approved=false) {
    assertMarketplaceBody(marketplaceId,body);
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      {...UPDATE,path:UPDATE.path.replace('{id}',encodeURIComponent(id))},
      marketplaceId,
      {body}
    );
    const readBack=await this.get(marketplaceId,id);
    const order=recordAt(readBack,'payload','fulfillmentOrder');
    const expected=pickDefined(body,[
      'displayableOrderId',
      'displayableOrderDate',
      'displayableOrderComment',
      'shippingSpeedCategory',
      'destinationAddress',
      'fulfillmentAction',
      'fulfillmentPolicy',
      'notificationEmails',
      'featureConstraints'
    ]);
    const mismatches=[
      ...deepSubsetMismatches(
        order.sellerFulfillmentOrderId,
        id,
        '$.payload.fulfillmentOrder.sellerFulfillmentOrderId'
      ),
      ...deepSubsetMismatches(order,expected,'$.payload.fulfillmentOrder')
    ];

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }

  async cancel(marketplaceId:string,id:string,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const result=await this.client.request(
      {...CANCEL,path:CANCEL.path.replace('{id}',encodeURIComponent(id))},
      marketplaceId,
      {body:{}}
    );
    const readBack=await this.get(marketplaceId,id);
    const order=recordAt(readBack,'payload','fulfillmentOrder');
    const mismatches=[
      ...deepSubsetMismatches(
        order.sellerFulfillmentOrderId,
        id,
        '$.payload.fulfillmentOrder.sellerFulfillmentOrderId'
      )
    ];
    if(order.fulfillmentOrderStatus!=='Cancelled'){
      mismatches.push(
        '$.payload.fulfillmentOrder.fulfillmentOrderStatus: cancellation accepted but current status is '+
        JSON.stringify(order.fulfillmentOrderStatus)
      );
    }

    return {
      result,
      ...verificationEvidence(readBack,mismatches)
    };
  }
  tracking(marketplaceId:string,packageTrackingId:string) {
    return this.client.request(TRACK,marketplaceId,{query:{packageTrackingId}});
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
