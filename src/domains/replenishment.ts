import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const OFFER:OperationDescriptor={
  id:'replenishment.listOfferMetrics.2022-11-07',method:'POST',
  path:'/replenishment/2022-11-07/offers/metrics/search',risk:'read',
  defaultRatePerSecond:1,defaultBurst:1
};
const PARTNER:OperationDescriptor={
  id:'replenishment.getSellingPartnerMetrics.2022-11-07',method:'POST',
  path:'/replenishment/2022-11-07/sellingPartners/metrics/search',risk:'read',
  defaultRatePerSecond:1,defaultBurst:1
};

export class ReplenishmentService {
  constructor(private readonly client:AmazonClient) {}
  listOfferMetrics(marketplaceId:string,body:unknown) {
    return this.client.request(OFFER,marketplaceId,{body});
  }
  getSellingPartnerMetrics(marketplaceId:string,body:unknown) {
    return this.client.request(PARTNER,marketplaceId,{body});
  }
}
