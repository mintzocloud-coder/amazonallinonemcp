import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';

export const SUMMARY: OperationDescriptor = {
  id:'inventory.getInventorySummaries', method:'GET', path:'/fba/inventory/v1/summaries',
  risk:'read', defaultRatePerSecond:2, defaultBurst:2
};

export class InventoryService {
  constructor(private readonly client: AmazonClient) {}
  getSummaries(marketplaceId: string, input: { sellerSkus?: string[]; nextToken?: string }={}) {
    return this.client.request(SUMMARY, marketplaceId, { query:{
      granularityType:'Marketplace',
      granularityId:marketplaceId,
      marketplaceIds:marketplaceId,
      details:true,
      sellerSkus:input.sellerSkus?.slice(0,50).join(','),
      nextToken:input.nextToken
    }});
  }
}
