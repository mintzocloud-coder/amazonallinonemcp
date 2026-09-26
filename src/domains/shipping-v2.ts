import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor, RiskLevel } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const op=(id:string,method:OperationDescriptor['method'],path:string,risk:RiskLevel='read'):OperationDescriptor=>({
  id:`shipping.${id}.v2`,method,path,risk,defaultRatePerSecond:1,defaultBurst:5
});
const OPS={
  rates:op('getRates','POST','/shipping/v2/shipments/rates'),
  directPurchase:op('directPurchaseShipment','POST','/shipping/v2/shipments/directPurchase','high-risk-write'),
  purchase:op('purchaseShipment','POST','/shipping/v2/shipments','high-risk-write'),
  oneClick:op('oneClickShipment','POST','/shipping/v2/oneClickShipment','high-risk-write'),
  tracking:op('getTracking','GET','/shipping/v2/tracking'),
  documents:op('getShipmentDocuments','GET','/shipping/v2/shipments/{shipmentId}/documents'),
  cancel:op('cancelShipment','PUT','/shipping/v2/shipments/{shipmentId}/cancel','high-risk-write'),
  additionalInputs:op('getAdditionalInputs','GET','/shipping/v2/shipments/additionalInputs/schema'),
  carrierFormInputs:op('getCarrierAccountFormInputs','GET','/shipping/v2/carrierAccountFormInputs'),
  carrierAccounts:op('getCarrierAccounts','PUT','/shipping/v2/carrierAccounts')
} as const;

export class ShippingV2Service {
  constructor(private readonly client:AmazonClient) {}

  private headers(shippingBusinessId?:string):Record<string,string>|undefined {
    return shippingBusinessId?{'x-amzn-shipping-business-id':shippingBusinessId}:undefined;
  }

  getRates(marketplaceId:string,body:unknown,shippingBusinessId?:string) {
    return this.client.request(OPS.rates,marketplaceId,{body,headers:this.headers(shippingBusinessId)});
  }

  directPurchaseShipment(marketplaceId:string,body:unknown,approved=false,shippingBusinessId?:string) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(OPS.directPurchase,marketplaceId,{body,headers:this.headers(shippingBusinessId)});
  }

  purchaseShipment(marketplaceId:string,body:unknown,approved=false,shippingBusinessId?:string) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(OPS.purchase,marketplaceId,{body,headers:this.headers(shippingBusinessId)});
  }

  oneClickShipment(marketplaceId:string,body:unknown,approved=false,shippingBusinessId?:string) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(OPS.oneClick,marketplaceId,{body,headers:this.headers(shippingBusinessId)});
  }

  getTracking(marketplaceId:string,query:Record<string,string|number|boolean|undefined>,shippingBusinessId?:string) {
    return this.client.request(OPS.tracking,marketplaceId,{query,headers:this.headers(shippingBusinessId)});
  }

  getShipmentDocuments(
    marketplaceId:string,
    shipmentId:string,
    query:Record<string,string|number|boolean|undefined>={},
    shippingBusinessId?:string
  ) {
    const path=OPS.documents.path.replace('{shipmentId}',encodeURIComponent(shipmentId));
    return this.client.request({...OPS.documents,path},marketplaceId,{query,headers:this.headers(shippingBusinessId)});
  }

  cancelShipment(marketplaceId:string,shipmentId:string,approved=false,shippingBusinessId?:string) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    const path=OPS.cancel.path.replace('{shipmentId}',encodeURIComponent(shipmentId));
    return this.client.request({...OPS.cancel,path},marketplaceId,{body:{},headers:this.headers(shippingBusinessId)});
  }

  getAdditionalInputs(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>,
    shippingBusinessId?:string
  ) {
    return this.client.request(OPS.additionalInputs,marketplaceId,{query,headers:this.headers(shippingBusinessId)});
  }

  getCarrierAccountFormInputs(
    marketplaceId:string,
    query:Record<string,string|number|boolean|undefined>,
    shippingBusinessId?:string
  ) {
    return this.client.request(OPS.carrierFormInputs,marketplaceId,{query,headers:this.headers(shippingBusinessId)});
  }

  getCarrierAccounts(marketplaceId:string,body:unknown,shippingBusinessId?:string) {
    return this.client.request(OPS.carrierAccounts,marketplaceId,{body,headers:this.headers(shippingBusinessId)});
  }
}
