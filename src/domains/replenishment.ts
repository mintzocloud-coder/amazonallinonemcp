import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const OFFER:OperationDescriptor={
  id:'replenishment.listOfferMetrics.2022-11-07',method:'POST',
  path:'/replenishment/2022-11-07/offers/metrics/search',risk:'read',
  defaultRatePerSecond:1,defaultBurst:1
};
export const PARTNER:OperationDescriptor={
  id:'replenishment.getSellingPartnerMetrics.2022-11-07',method:'POST',
  path:'/replenishment/2022-11-07/sellingPartners/metrics/search',risk:'read',
  defaultRatePerSecond:1,defaultBurst:1
};
export const OFFERS:OperationDescriptor={
  id:'replenishment.listOffers.2022-11-07',method:'POST',
  path:'/replenishment/2022-11-07/offers/search',risk:'read',
  defaultRatePerSecond:1,defaultBurst:1
};

function assertMarketplaceScope(
  marketplaceId:string,
  body:unknown
):void {
  if(!body||typeof body!=='object'||Array.isArray(body))return;
  const record=body as Record<string,unknown>;
  const direct=record.marketplaceId;
  const filters=record.filters;
  const filtered=
    filters&&typeof filters==='object'&&!Array.isArray(filters)
      ? (filters as Record<string,unknown>).marketplaceId
      : undefined;
  const embedded=
    typeof direct==='string'
      ? direct
      : (typeof filtered==='string' ? filtered : undefined);

  if(embedded&&embedded!==marketplaceId){
    throw new Error(
      'Replenishment body marketplaceId does not match authenticated tool marketplace scope'
    );
  }
}

export class ReplenishmentService {
  constructor(private readonly client:AmazonClient) {}
  listOfferMetrics(marketplaceId:string,body:unknown) {
    assertMarketplaceScope(marketplaceId,body);
    return this.client.request(OFFER,marketplaceId,{body});
  }
  getSellingPartnerMetrics(marketplaceId:string,body:unknown) {
    assertMarketplaceScope(marketplaceId,body);
    return this.client.request(PARTNER,marketplaceId,{body});
  }
  listOffers(marketplaceId:string,body:unknown) {
    assertMarketplaceScope(marketplaceId,body);
    return this.client.request(OFFERS,marketplaceId,{body});
  }
}
