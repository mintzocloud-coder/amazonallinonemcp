import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const RATES:OperationDescriptor={id:'shipping.getRates.v2',method:'POST',path:'/shipping/v2/shipments/rates',risk:'read',defaultRatePerSecond:1,defaultBurst:1};
const PURCHASE:OperationDescriptor={id:'shipping.purchaseShipment.v2',method:'POST',path:'/shipping/v2/shipments',risk:'high-risk-write',defaultRatePerSecond:1,defaultBurst:1};
const ONE_CLICK:OperationDescriptor={id:'shipping.oneClickShipment.v2',method:'POST',path:'/shipping/v2/oneClickShipment',risk:'high-risk-write',defaultRatePerSecond:1,defaultBurst:1};

export class ShippingV2Service {
  constructor(private readonly client:AmazonClient) {}
  getRates(marketplaceId:string,body:unknown,shippingBusinessId?:string) {
    return this.client.request(RATES,marketplaceId,{body,headers:shippingBusinessId?{'x-amzn-shipping-business-id':shippingBusinessId}:undefined});
  }
  purchaseShipment(marketplaceId:string,body:unknown,approved=false,shippingBusinessId?:string) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(PURCHASE,marketplaceId,{body,headers:shippingBusinessId?{'x-amzn-shipping-business-id':shippingBusinessId}:undefined});
  }
  oneClickShipment(marketplaceId:string,body:unknown,approved=false,shippingBusinessId?:string) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(ONE_CLICK,marketplaceId,{body,headers:shippingBusinessId?{'x-amzn-shipping-business-id':shippingBusinessId}:undefined});
  }
}
