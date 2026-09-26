import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';
import { verificationEvidence } from '../core/verification.js';

export const ELIGIBLE:OperationDescriptor={
  id:'merchantFulfillment.getEligibleShipmentServices.v0',
  method:'POST',
  path:'/mfn/v0/eligibleShippingServices',
  risk:'read',
  defaultRatePerSecond:6,
  defaultBurst:12
};
export const ADDITIONAL:OperationDescriptor={
  id:'merchantFulfillment.getAdditionalSellerInputs.v0',
  method:'POST',
  path:'/mfn/v0/additionalSellerInputs',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:1
};
export const CREATE:OperationDescriptor={
  id:'merchantFulfillment.createShipment.v0',
  method:'POST',
  path:'/mfn/v0/shipments',
  risk:'high-risk-write',
  defaultRatePerSecond:2,
  defaultBurst:2
};
export const GET:OperationDescriptor={
  id:'merchantFulfillment.getShipment.v0',
  method:'GET',
  path:'/mfn/v0/shipments/{shipmentId}',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:1
};
export const CANCEL:OperationDescriptor={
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

  async createShipment(
    marketplaceId:string,
    body:unknown,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});

    const result=await this.client.request<{
      payload?:{
        ShipmentId?:string;
        Status?:string;
      };
      errors?:unknown;
    }>(
      CREATE,
      marketplaceId,
      {body}
    );

    const mismatches:string[]=[];
    if(!result.payload?.ShipmentId){
      mismatches.push('$.payload.ShipmentId: missing purchased shipment ID');
    }
    if(result.payload?.Status!=='Purchased'){
      mismatches.push(
        '$.payload.Status: expected "Purchased", got '+
        JSON.stringify(result.payload?.Status)
      );
    }

    return {
      result,
      ...verificationEvidence(result,mismatches)
    };
  }

  getShipment(marketplaceId:string,shipmentId:string,restrictedDataToken?:string) {
    return this.client.request(
      {...GET,path:GET.path.replace('{shipmentId}',encodeURIComponent(shipmentId))},
      marketplaceId,
      {headers:restrictedDataToken?{'x-amz-access-token':restrictedDataToken}:undefined}
    );
  }

  async cancelShipment(
    marketplaceId:string,
    shipmentId:string,
    approved=false
  ) {
    assertExecutionAllowed({risk:'high-risk-write',approved});

    const result=await this.client.request<{
      payload?:{
        ShipmentId?:string;
        Status?:string;
      };
      errors?:unknown;
    }>(
      {
        ...CANCEL,
        path:CANCEL.path.replace(
          '{shipmentId}',
          encodeURIComponent(shipmentId)
        )
      },
      marketplaceId
    );

    const status=result.payload?.Status;
    const accepted=new Set([
      'RefundPending',
      'RefundApplied'
    ]);
    const mismatches:string[]=[];

    if(result.payload?.ShipmentId!==shipmentId){
      mismatches.push(
        '$.payload.ShipmentId: expected '+
        JSON.stringify(shipmentId)+
        ', got '+
        JSON.stringify(result.payload?.ShipmentId)
      );
    }

    if(!status||!accepted.has(status)){
      mismatches.push(
        '$.payload.Status: expected RefundPending or RefundApplied, got '+
        JSON.stringify(status)
      );
    }

    return {
      result,
      ...verificationEvidence(result,mismatches)
    };
  }
}
