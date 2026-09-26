import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const ELIGIBLE:OperationDescriptor={
  id:'merchantFulfillment.getEligibleShipmentServices.v0',
  method:'POST',
  path:'/mfn/v0/eligibleShippingServices',
  risk:'read',
  defaultRatePerSecond:6,
  defaultBurst:12
};
const ADDITIONAL:OperationDescriptor={
  id:'merchantFulfillment.getAdditionalSellerInputs.v0',
  method:'POST',
  path:'/mfn/v0/additionalSellerInputs',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:1
};
const CREATE:OperationDescriptor={
  id:'merchantFulfillment.createShipment.v0',
  method:'POST',
  path:'/mfn/v0/shipments',
  risk:'high-risk-write',
  defaultRatePerSecond:2,
  defaultBurst:2
};
const GET:OperationDescriptor={
  id:'merchantFulfillment.getShipment.v0',
  method:'GET',
  path:'/mfn/v0/shipments/{shipmentId}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:1
};
const CANCEL:OperationDescriptor={
  id:'merchantFulfillment.cancelShipment.v0',
  method:'DELETE',
  path:'/mfn/v0/shipments/{shipmentId}',
  risk:'high-risk-write',
  defaultRatePerSecond:1,
  defaultBurst:1
};

export class MerchantFulfillmentService {
  constructor(private readonly client:AmazonClient) {}

  eligibleServices(marketplaceId:string,body:unknown) {
    return this.client.request(ELIGIBLE,marketplaceId,{body});
  }

  additionalSellerInputs(marketplaceId:string,body:unknown) {
    return this.client.request(ADDITIONAL,marketplaceId,{body});
  }

  createShipment(marketplaceId:string,body:unknown,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(CREATE,marketplaceId,{body});
  }

  getShipment(marketplaceId:string,shipmentId:string,restrictedDataToken?:string) {
    return this.client.request(
      {...GET,path:GET.path.replace('{shipmentId}',encodeURIComponent(shipmentId))},
      marketplaceId,
      {headers:restrictedDataToken?{'x-amz-access-token':restrictedDataToken}:undefined}
    );
  }

  cancelShipment(marketplaceId:string,shipmentId:string,approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(
      {...CANCEL,path:CANCEL.path.replace('{shipmentId}',encodeURIComponent(shipmentId))},
      marketplaceId
    );
  }
}
