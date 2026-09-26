import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

const COMPETITIVE: OperationDescriptor = {
  id:'pricing.getCompetitiveSummary.2022-05-01', method:'POST',
  path:'/products/pricing/2022-05-01/items/competitiveSummary',
  risk:'read', defaultRatePerSecond:0.5, defaultBurst:5
};
const FOEP: OperationDescriptor = {
  id:'pricing.getFeaturedOfferExpectedPriceBatch.2022-05-01', method:'POST',
  path:'/products/pricing/2022-05-01/offer/featuredOfferExpectedPrice',
  risk:'read', defaultRatePerSecond:0.5, defaultBurst:5
};

export class PricingService {
  constructor(private readonly client: AmazonClient, private readonly sellerId: string) {}
  competitiveSummary(marketplaceId: string, asins: string[]) {
    return this.client.request(COMPETITIVE, marketplaceId, {
      body:{ requests: asins.slice(0,20).map(asin => ({
        uri:`/products/pricing/2022-05-01/items/${encodeURIComponent(asin)}/competitiveSummary`,
        method:'GET',
        marketplaceId,
        includedData:['featuredBuyingOptions','referencePrices','competitivePrices']
      }))}
    });
  }
  featuredOfferExpectedPrice(marketplaceId: string, requests: Array<{sku:string;price:{currencyCode:string;amount:number}}>) {
    return this.client.request(FOEP, marketplaceId, {
      body:{ requests: requests.slice(0,40).map(r => ({
        sellerId:this.sellerId, marketplaceId, sku:r.sku,
        expectedPrice:{currencyCode:r.price.currencyCode,amount:r.price.amount}
      }))}
    });
  }
}
