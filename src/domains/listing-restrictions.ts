import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const GET: OperationDescriptor = {
  id:'listings.getListingsRestrictions.2021-08-01', method:'GET', path:'/listings/2021-08-01/restrictions',
  risk:'read', defaultRatePerSecond:5, defaultBurst:10
};

export class ListingRestrictionsService {
  constructor(private readonly client: AmazonClient, private readonly sellerId: string) {}
  get(marketplaceId: string, input: {
    asin: string; conditionType?: string; reasonLocale?: string; productType?: string;
  }) {
    return this.client.request(GET, marketplaceId, { query:{
      asin:input.asin,
      sellerId:this.sellerId,
      marketplaceIds:marketplaceId,
      conditionType:input.conditionType,
      reasonLocale:input.reasonLocale,
      productType:input.productType
    }});
  }
}
