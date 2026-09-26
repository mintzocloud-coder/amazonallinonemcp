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

export class FulfillmentOutboundService {
  constructor(private readonly client:AmazonClient) {}
  preview(marketplaceId:string,body:unknown) {
    return this.client.request(PREVIEW,marketplaceId,{body});
  }
  list(marketplaceId:string,queryStartDate:string,nextToken?:string) {
    return this.client.request(LIST,marketplaceId,{query:{queryStartDate,nextToken}});
  }
  get(marketplaceId:string,id:string) {
    return this.client.request({...GET,path:GET.path.replace('{id}',encodeURIComponent(id))},marketplaceId);
  }
  async create(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const input=body&&typeof body==='object'
      ? body as Record<string,unknown>
      : {};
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
  createReturn(marketplaceId:string,id:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request({...RETURN,path:RETURN.path.replace('{id}',encodeURIComponent(id))},marketplaceId,{body});
  }
}
