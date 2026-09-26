import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const PREVIEW:OperationDescriptor={
  id:'fbaInboundEligibility.getItemEligibilityPreview.v1',
  method:'GET',
  path:'/fba/inbound/v1/eligibility/itemPreview',
  risk:'read',
  defaultRatePerSecond:1,
  defaultBurst:1
};

export class FbaInboundEligibilityService {
  constructor(private readonly client:AmazonClient) {}
  getItemEligibilityPreview(
    marketplaceId:string,
    input:{asin:string;program:'INBOUND'|'COMMINGLING'}
  ) {
    return this.client.request(PREVIEW,marketplaceId,{query:{
      asin:input.asin,
      program:input.program,
      marketplaceIds:input.program==='INBOUND'?marketplaceId:undefined
    }});
  }
}
